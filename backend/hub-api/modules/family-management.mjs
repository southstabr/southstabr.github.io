/**
 * Family membership lifecycle operations.
 * The existing user identity and user-owned data remain in place. The family
 * owner's subscription and private records are never copied to a guest.
 */
export function createFamilyManagementHandlers({pool,directoryPool,identity,refreshUserSession,bodyOf,json}) {
  async function removeGuest(req,origin) {
    const owner=await identity(req);
    if(!owner)return json({error:"unauthorized"},401,origin);
    const headers=await refreshUserSession(req,owner);
    const body=await bodyOf(req);
    const membershipId=typeof body.membershipId==="string"?body.membershipId.trim():"";
    if(!/^[0-9a-f-]{36}$/i.test(membershipId))return json({error:"invalid_membership"},400,origin,headers);
    const client=await pool.connect();
    let removed=null,revokedSessionCount=0,financeTokenHashes=[];
    try {
      await client.query("BEGIN");
      const actorMembership=await client.query("SELECT 1 FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",[owner.id]);
      if(actorMembership.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"family_guest_cannot_manage_members"},403,origin,headers);
      }
      const selected=await client.query(
        "SELECT m.id,m.family_id,m.owner_user_id,m.member_user_id,m.permissions,u.username,u.account_type FROM public.account_memberships m JOIN public.users u ON u.id=m.member_user_id WHERE m.id=$1 AND m.owner_user_id=$2 AND m.status='active' FOR UPDATE OF m,u",
        [membershipId,owner.id]
      );
      if(!selected.rowCount) {
        const prior=await client.query("SELECT 1 FROM public.account_relationship_history WHERE owner_user_id=$1 AND action='guest_removed' AND details->>'membershipId'=$2 LIMIT 1",[owner.id,membershipId]);
        await client.query("ROLLBACK");
        return prior.rowCount?json({ok:true,alreadyRemoved:true,identityPreserved:true,dataPreserved:true},200,origin,headers):json({error:"guest_not_found"},404,origin,headers);
      }
      const row=selected.rows[0];
      if(row.account_type!=="family_guest") {
        await client.query("ROLLBACK");
        return json({error:"family_identity_inconsistent"},409,origin,headers);
      }
      await client.query(
        "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$2,'guest_removed',jsonb_build_object('membershipId',$4::text,'permissions',$5::jsonb,'identityPreserved',true))",
        [row.family_id,owner.id,row.member_user_id,row.id,JSON.stringify(row.permissions||[])]
      );
      const tokens=await client.query("DELETE FROM public.finance_access_tokens WHERE user_id=$1 RETURNING token_hash",[row.member_user_id]);
      financeTokenHashes=tokens.rows.map(item=>item.token_hash);
      const sessions=await client.query("UPDATE public.sessions SET revoked_at=COALESCE(revoked_at,NOW()) WHERE user_id=$1 AND revoked_at IS NULL RETURNING id",[row.member_user_id]);
      revokedSessionCount=sessions.rowCount;
      await client.query("DELETE FROM public.account_memberships WHERE id=$1 AND owner_user_id=$2",[row.id,owner.id]);
      const changed=await client.query("UPDATE public.users SET account_type='individual',updated_at=NOW() WHERE id=$1 AND account_type='family_guest' RETURNING id",[row.member_user_id]);
      if(!changed.rowCount)throw Object.assign(new Error("The guest identity could not be detached safely."),{status:409});
      await client.query("COMMIT");
      removed={membershipId:row.id,userId:row.member_user_id,username:row.username};
    } catch(error) {
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    } finally {
      client.release();
    }
    let directoryCleanupPending=false;
    try {
      await directoryPool.query("UPDATE public.session_directory SET revoked_at=COALESCE(revoked_at,NOW()) WHERE user_id=$1 AND revoked_at IS NULL",[removed.userId]);
      for(const tokenHash of financeTokenHashes) {
        await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=COALESCE(revoked_at,NOW()) WHERE token_hash=$1",[tokenHash]);
      }
    } catch(error) {
      directoryCleanupPending=true;
      console.error("[southstabr-core-api] family removal directory cleanup pending",error.message);
    }
    return json({ok:true,removed:{membershipId:removed.membershipId,username:removed.username},memberAccountType:"individual",identityPreserved:true,dataPreserved:true,revokedSessionCount,directoryCleanupPending},200,origin,headers);
  }

  async function setGuestPermissions(req,origin) {
    const owner=await identity(req);
    if(!owner)return json({error:"unauthorized"},401,origin);
    const headers=await refreshUserSession(req,owner);
    const body=await bodyOf(req);
    const membershipId=typeof body.membershipId==="string"?body.membershipId.trim():"";
    const hasProductAccess=Object.prototype.hasOwnProperty.call(body,"productAccess");
    const hasAreaPermissions=Array.isArray(body.areaPermissions);
    const areaPermissions=hasAreaPermissions?body.areaPermissions:[];
    const accessKeyPattern=/^southstabr\.area\.[a-z0-9_]+\.access$/;
    if(!/^[0-9a-f-]{36}$/i.test(membershipId)||
      (hasProductAccess&&typeof body.productAccess!=="boolean")||
      (!hasProductAccess&&!hasAreaPermissions)||areaPermissions.length>100||
      areaPermissions.some(item=>!item||typeof item!=="object"||
        typeof item.accessKey!=="string"||!accessKeyPattern.test(item.accessKey)||
        !["inherit","allow","deny","custom"].includes(item.decision)||
        (item.settings!==undefined&&(!item.settings||typeof item.settings!=="object"||Array.isArray(item.settings)||JSON.stringify(item.settings).length>8000)))){
      return json({error:"invalid_permission_request"},400,origin,headers);
    }
    const client=await pool.connect();
    try {
      await client.query("BEGIN");
      const actorMembership=await client.query("SELECT 1 FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",[owner.id]);
      if(actorMembership.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"family_guest_cannot_manage_permissions"},403,origin,headers);
      }
      const current=await client.query("SELECT id,family_id,member_user_id,permissions FROM public.account_memberships WHERE id=$1 AND owner_user_id=$2 AND status='active' FOR UPDATE",[membershipId,owner.id]);
      if(!current.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"guest_not_found"},404,origin,headers);
      }
      let permissions=Array.isArray(current.rows[0].permissions)?current.rows[0].permissions:[];
      if(hasProductAccess)permissions=body.productAccess?["product_access"]:[];
      if(hasProductAccess){
        await client.query("UPDATE public.account_memberships SET permissions=$1::jsonb WHERE id=$2 AND owner_user_id=$3 AND status='active'",[JSON.stringify(permissions),membershipId,owner.id]);
      }
      if(hasAreaPermissions){
        const included=await client.query(
          "SELECT pae.access_key FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key JOIN public.subscriptions sub ON sub.plan_id=pae.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) AND s.is_active=TRUE AND pae.enabled=TRUE",
          [owner.id]
        );
        const allowedKeys=new Set(included.rows.map(row=>row.access_key));
        if(areaPermissions.some(item=>!allowedKeys.has(item.accessKey))){
          await client.query("ROLLBACK");
          return json({error:"area_not_in_family_plan",message:"A Family owner can only manage area keys included in the active Family plan."},409,origin,headers);
        }
        for(const item of areaPermissions){
          if(item.decision==="inherit"){
            await client.query("DELETE FROM public.account_membership_area_permissions WHERE membership_id=$1 AND access_key=$2",[membershipId,item.accessKey]);
          }else{
            const settings=item.settings&&typeof item.settings==="object"?item.settings:{};
            await client.query(
              "INSERT INTO public.account_membership_area_permissions(membership_id,access_key,decision,settings,updated_by,updated_at) VALUES($1,$2,$3,$4::jsonb,$5,NOW()) ON CONFLICT(membership_id,access_key) DO UPDATE SET decision=EXCLUDED.decision,settings=EXCLUDED.settings,updated_by=EXCLUDED.updated_by,updated_at=NOW()",
              [membershipId,item.accessKey,item.decision,JSON.stringify(settings),owner.id]
            );
          }
        }
      }
      const action=hasAreaPermissions&&!hasProductAccess?"guest_area_permissions_updated":
        hasProductAccess&&!body.productAccess?"guest_suspended":
        hasProductAccess&&body.productAccess?"guest_restored":"guest_area_permissions_updated";
      await client.query(
        "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$2,$4,$5::jsonb)",
        [current.rows[0].family_id,owner.id,current.rows[0].member_user_id,action,JSON.stringify({membershipId,permissions,areaPermissions})]
      );
      await client.query("COMMIT");
      return json({ok:true,permissions,areaPermissions,cacheInvalidated:true},200,origin,headers);
    } catch(error) {
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    } finally {
      client.release();
    }
  }

  async function leaveFamily(req,origin,requestedAction="leave") {
    const guest=await identity(req);
    if(!guest)return json({error:"unauthorized"},401,origin);
    const headers=await refreshUserSession(req,guest);
    const body=await bodyOf(req);
    if(body.confirm!==true)return json({error:"confirmation_required",message:"Confirm that you want to end the Family relationship and continue with this same identity as an individual account."},400,origin,headers);
    if(guest.account_type==="family_owner")return json({error:"family_owner_cannot_leave"},409,origin,headers);
    const client=await pool.connect();
    let familyId=null,ownerUserId=null,individualPlanAvailable=false;
    try {
      await client.query("BEGIN");
      const account=await client.query("SELECT id,account_type FROM public.users WHERE id=$1 FOR UPDATE",[guest.id]);
      if(!account.rowCount) {
        await client.query("ROLLBACK");
        return json({error:"account_not_found"},404,origin,headers);
      }
      const member=await client.query("SELECT id,family_id,owner_user_id,status,permissions FROM public.account_memberships WHERE member_user_id=$1 ORDER BY joined_at DESC NULLS LAST,id DESC LIMIT 1 FOR UPDATE",[guest.id]);
      if(!member.rowCount) {
        await client.query("ROLLBACK");
        return account.rows[0].account_type==="individual"?json({ok:true,alreadyIndependent:true,accountType:"individual",identityPreserved:true,dataPreserved:true},200,origin,headers):json({error:"family_relationship_inconsistent"},409,origin,headers);
      }
      if(account.rows[0].account_type!=="family_guest") {
        await client.query("ROLLBACK");
        return json({error:"family_relationship_inconsistent"},409,origin,headers);
      }
      const row=member.rows[0];
      familyId=row.family_id;ownerUserId=row.owner_user_id;
      const plan=await client.query("SELECT EXISTS(SELECT 1 FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats=0 AND public.subscription_has_valid_entitlement(sub.id)) AS available",[guest.id]);
      individualPlanAvailable=plan.rows[0]?.available===true;
      await client.query(
        "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$3,'guest_left',jsonb_build_object('membershipId',$4::text,'requestedAction',$5,'identityPreserved',true,'subscriptionTransferred',false))",
        [row.family_id,row.owner_user_id,guest.id,row.id,requestedAction]
      );
      await client.query("DELETE FROM public.account_memberships WHERE id=$1 AND member_user_id=$2",[row.id,guest.id]);
      const changed=await client.query("UPDATE public.users SET account_type='individual',updated_at=NOW() WHERE id=$1 AND account_type='family_guest' RETURNING id",[guest.id]);
      if(!changed.rowCount)throw Object.assign(new Error("The account could not be converted safely."),{status:409});
      await client.query("COMMIT");
    } catch(error) {
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    } finally {
      client.release();
    }
    return json({ok:true,accountType:"individual",familyId,formerOwnerUserId:ownerUserId,identityPreserved:true,dataPreserved:true,subscriptionTransferred:false,individualPlanAvailable},200,origin,headers);
  }
  return {removeGuest,setGuestPermissions,leaveFamily};
}
