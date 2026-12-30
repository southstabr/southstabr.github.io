const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FRIEND_LIMIT=10;
const REQUEST_LIMIT=10;

export function createFriendManagementHandlers({directoryPool,accountPools,identity,refreshUserSession,effectiveEntitlementUserId,bodyOf,json}) {
  const accountDatabase=shardId=>accountPools?.[shardId]||null;

  async function publicAccount(userId) {
    const route=await directoryPool.query(
      "SELECT shard_id,account_status FROM public.account_directory WHERE user_id=$1 LIMIT 1",
      [userId]
    );
    const row=route.rows[0];
    if(!row||row.account_status!=="active")return null;
    const database=accountDatabase(row.shard_id);
    if(!database)return null;
    const profile=await database.query(
      "SELECT u.id,u.username,u.status,ap.public_profile_id,ap.display_name FROM public.users u JOIN public.account_profiles ap ON ap.user_id=u.id WHERE u.id=$1 LIMIT 1",
      [userId]
    );
    const item=profile.rows[0];
    if(!item||item.status!=="active")return null;
    return {id:item.id,username:item.username,publicProfileId:item.public_profile_id,displayName:item.display_name||item.username};
  }

  async function resolveTarget(identifier) {
    const value=typeof identifier==="string"?identifier.trim():"";
    if(!value||value.length>100)return null;
    if(UUID.test(value)) {
      for(const database of Object.values(accountPools||{})) {
        if(!database)continue;
        const result=await database.query(
          "SELECT u.id FROM public.account_profiles ap JOIN public.users u ON u.id=ap.user_id WHERE ap.public_profile_id=$1 AND u.status='active' LIMIT 1",
          [value]
        );
        if(result.rowCount)return publicAccount(result.rows[0].id);
      }
      return null;
    }
    const username=value.replace(/^@/,"").toLowerCase();
    if(!/^[a-z0-9._-]{3,50}$/.test(username))return null;
    const result=await directoryPool.query(
      "SELECT user_id FROM public.account_directory WHERE username_normalized=$1 AND account_status='active' LIMIT 1",
      [username]
    );
    return result.rows[0]?publicAccount(result.rows[0].user_id):null;
  }

  async function lockPeople(client,userIds) {
    const ids=[...new Set(userIds)].sort();
    const locked=await client.query(
      "SELECT user_id,account_status FROM public.account_directory WHERE user_id=ANY($1::uuid[]) ORDER BY user_id FOR UPDATE",
      [ids]
    );
    if(locked.rowCount!==ids.length||locked.rows.some(row=>row.account_status!=="active"))return false;
    return true;
  }

  async function countFriends(client,userId) {
    const result=await client.query(
      "SELECT count(*)::int AS total FROM public.account_friendships WHERE user_low_id=$1 OR user_high_id=$1",
      [userId]
    );
    return Number(result.rows[0]?.total||0);
  }

  async function hasFriendFeature(userId) {
    const entitlementUserId=await effectiveEntitlementUserId(userId);
    const route=await directoryPool.query(
      "SELECT shard_id FROM public.account_directory WHERE user_id=$1 AND account_status='active' LIMIT 1",
      [entitlementUserId]
    );
    const database=accountDatabase(route.rows[0]?.shard_id);
    if(!database)return false;
    const result=await database.query(
      "SELECT EXISTS(SELECT 1 FROM public.subscriptions sub JOIN public.plan_feature_values feature ON feature.plan_id=sub.plan_id AND feature.product_code IN ('CORE','HUB') AND feature.feature_code='social.friends' AND feature.feature_value='true'::jsonb WHERE sub.user_id=$1 AND sub.status='active' AND (sub.current_period_end IS NULL OR sub.current_period_end>NOW()) AND public.subscription_has_valid_entitlement(sub.id)) AS enabled",
      [entitlementUserId]
    );
    return result.rows[0]?.enabled===true;
  }

  async function requireFriendFeature(user,origin) {
    return await hasFriendFeature(user.id)
      ? null
      : json({error:"friend_feature_not_included",message:"Friend requests and favourites are included with eligible individual plans."},403,origin);
  }

  async function overview(req,origin) {
    const user=await identity(req);
    if(!user)return json({error:"unauthorized"},401,origin);
    const featureError=await requireFriendFeature(user,origin);if(featureError)return featureError;
    const headers=await refreshUserSession(req,user);
    const [me,friendships,incoming,outgoing]=await Promise.all([
      publicAccount(user.id),
      directoryPool.query("SELECT user_low_id,user_high_id,created_at FROM public.account_friendships WHERE user_low_id=$1 OR user_high_id=$1 ORDER BY created_at DESC",[user.id]),
      directoryPool.query("SELECT id,requester_user_id,created_at FROM public.account_friend_requests WHERE recipient_user_id=$1 AND status='pending' ORDER BY created_at DESC",[user.id]),
      directoryPool.query("SELECT id,recipient_user_id,created_at FROM public.account_friend_requests WHERE requester_user_id=$1 AND status='pending' ORDER BY created_at DESC",[user.id])
    ]);
    if(!me)return json({error:"profile_unavailable"},503,origin,headers);
    const friendIds=friendships.rows.map(row=>row.user_low_id===user.id?row.user_high_id:row.user_low_id);
    const [profiles,favouriteRows]=await Promise.all([
      Promise.all(friendIds.map(id=>publicAccount(id))),
      directoryPool.query("SELECT friend_user_id FROM public.account_friend_favourites WHERE user_id=$1",[user.id])
    ]);
    const favourites=new Set(favouriteRows.rows.map(row=>row.friend_user_id));
    const friends=profiles.filter(Boolean).map(profile=>({...profile,isFavourite:favourites.has(profile.id)}));
    const [incomingProfiles,outgoingProfiles]=await Promise.all([
      Promise.all(incoming.rows.map(row=>publicAccount(row.requester_user_id))),
      Promise.all(outgoing.rows.map(row=>publicAccount(row.recipient_user_id)))
    ]);
    return json({
      ok:true,
      profile:{id:me.publicProfileId,displayName:me.displayName,username:me.username},
      friendLimit:FRIEND_LIMIT,
      friendCount:friends.length,
      friends,
      incoming:incoming.rows.map((row,index)=>({id:row.id,createdAt:row.created_at,profile:incomingProfiles[index]})).filter(row=>row.profile),
      outgoing:outgoing.rows.map((row,index)=>({id:row.id,createdAt:row.created_at,profile:outgoingProfiles[index]})).filter(row=>row.profile)
    },200,origin,headers);
  }

  async function updateDisplayName(req,origin) {
    const user=await identity(req);
    if(!user)return json({error:"unauthorized"},401,origin);
    const headers=await refreshUserSession(req,user);
    const body=await bodyOf(req);
    const displayName=typeof body.displayName==="string"?body.displayName.trim():"";
    if(displayName.length>80)return json({error:"invalid_display_name",message:"Your public display name must be 80 characters or fewer."},400,origin,headers);
    const route=await directoryPool.query("SELECT shard_id FROM public.account_directory WHERE user_id=$1 AND account_status='active'",[user.id]);
    const database=accountDatabase(route.rows[0]?.shard_id);
    if(!database)return json({error:"profile_unavailable"},503,origin,headers);
    const saved=await database.query(
      "UPDATE public.account_profiles SET display_name=$2,updated_at=NOW() WHERE user_id=$1 RETURNING public_profile_id,display_name",
      [user.id,displayName||null]
    );
    if(!saved.rowCount)return json({error:"profile_unavailable"},503,origin,headers);
    return json({ok:true,profile:{id:saved.rows[0].public_profile_id,displayName:saved.rows[0].display_name||user.username}},200,origin,headers);
  }

  async function sendRequest(req,origin) {
    const user=await identity(req);
    if(!user)return json({error:"unauthorized"},401,origin);
    const featureError=await requireFriendFeature(user,origin);if(featureError)return featureError;
    const headers=await refreshUserSession(req,user),body=await bodyOf(req);
    const target=await resolveTarget(body.profileId||body.username);
    if(!target)return json({error:"profile_not_found",message:"No active Southstabr profile matched that username or profile ID."},404,origin,headers);
    if(target.id===user.id)return json({error:"cannot_add_self"},409,origin,headers);
    if(!await hasFriendFeature(target.id))return json({error:"recipient_friend_feature_not_included",message:"The other account must have an eligible individual plan to accept a friendship."},409,origin,headers);
    const client=await directoryPool.connect();
    try{
      await client.query("BEGIN");
      if(!await lockPeople(client,[user.id,target.id])){
        await client.query("ROLLBACK");return json({error:"account_unavailable"},409,origin,headers);
      }
      if(await countFriends(client,user.id)>=FRIEND_LIMIT){
        await client.query("ROLLBACK");return json({error:"friend_limit_reached",friendLimit:FRIEND_LIMIT},409,origin,headers);
      }
      const existing=await client.query(
        "SELECT user_low_id,user_high_id FROM public.account_friendships WHERE user_low_id=$1 AND user_high_id=$2 OR user_low_id=$2 AND user_high_id=$1 LIMIT 1",
        user.id<target.id?[user.id,target.id]:[target.id,user.id]
      );
      if(existing.rowCount){await client.query("ROLLBACK");return json({error:"already_friends"},409,origin,headers);}
      const pending=await client.query(
        "SELECT id,requester_user_id,recipient_user_id FROM public.account_friend_requests WHERE status='pending' AND ((requester_user_id=$1 AND recipient_user_id=$2) OR (requester_user_id=$2 AND recipient_user_id=$1)) LIMIT 1",
        [user.id,target.id]
      );
      if(pending.rowCount){
        await client.query("ROLLBACK");
        return json({error:pending.rows[0].recipient_user_id===user.id?"incoming_request_exists":"request_already_pending",requestId:pending.rows[0].id},409,origin,headers);
      }
      const count=await client.query("SELECT count(*)::int AS total FROM public.account_friend_requests WHERE requester_user_id=$1 AND status='pending'",[user.id]);
      if(Number(count.rows[0]?.total||0)>=REQUEST_LIMIT){
        await client.query("ROLLBACK");return json({error:"pending_request_limit",requestLimit:REQUEST_LIMIT},409,origin,headers);
      }
      const recent=await client.query("SELECT count(*)::int AS total FROM public.account_friend_requests WHERE requester_user_id=$1 AND created_at>NOW()-INTERVAL '24 hours'",[user.id]);
      if(Number(recent.rows[0]?.total||0)>=REQUEST_LIMIT){
        await client.query("ROLLBACK");return json({error:"friend_request_rate_limited",requestLimit:REQUEST_LIMIT,windowHours:24},409,origin,headers);
      }
      const saved=await client.query(
        "INSERT INTO public.account_friend_requests(requester_user_id,recipient_user_id,status) VALUES($1,$2,'pending') RETURNING id,created_at",
        [user.id,target.id]
      );
      await client.query("COMMIT");
      return json({ok:true,request:{id:saved.rows[0].id,createdAt:saved.rows[0].created_at,profile:target}},201,origin,headers);
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      if(error.code==="23505")return json({error:"request_already_pending"},409,origin,headers);
      throw error;
    }finally{client.release();}
  }

  async function respondRequest(req,origin,decision) {
    const user=await identity(req);
    if(!user)return json({error:"unauthorized"},401,origin);
    const featureError=await requireFriendFeature(user,origin);if(featureError)return featureError;
    const headers=await refreshUserSession(req,user),body=await bodyOf(req);
    const requestId=typeof body.requestId==="string"?body.requestId:"";
    if(!UUID.test(requestId))return json({error:"invalid_request"},400,origin,headers);
    const client=await directoryPool.connect();
    try{
      await client.query("BEGIN");
      const request=await client.query(
        "SELECT id,requester_user_id,recipient_user_id,status FROM public.account_friend_requests WHERE id=$1 FOR UPDATE",
        [requestId]
      );
      const row=request.rows[0];
      if(!row||row.status!=="pending"){
        await client.query("ROLLBACK");return json({error:"request_not_pending"},409,origin,headers);
      }
      const isRecipient=row.recipient_user_id===user.id,isRequester=row.requester_user_id===user.id;
      if((decision==="accept"||decision==="decline")&&!isRecipient||(decision==="cancel"&&!isRequester)){
        await client.query("ROLLBACK");return json({error:"forbidden"},403,origin,headers);
      }
      if(decision==="accept"){
        const [requesterEligible,recipientEligible]=await Promise.all([
          hasFriendFeature(row.requester_user_id),hasFriendFeature(row.recipient_user_id)
        ]);
        if(!requesterEligible||!recipientEligible){
          await client.query("ROLLBACK");return json({error:"friend_feature_not_included",message:"Both accounts must retain an eligible individual plan to confirm a friendship."},409,origin,headers);
        }
      }
      if(decision==="accept"){
        if(!await lockPeople(client,[row.requester_user_id,row.recipient_user_id])){
          await client.query("ROLLBACK");return json({error:"account_unavailable"},409,origin,headers);
        }
        const [requesterCount,recipientCount]=await Promise.all([
          countFriends(client,row.requester_user_id),countFriends(client,row.recipient_user_id)
        ]);
        if(requesterCount>=FRIEND_LIMIT||recipientCount>=FRIEND_LIMIT){
          await client.query("ROLLBACK");
          return json({error:"friend_limit_reached",friendLimit:FRIEND_LIMIT,requesterCount,recipientCount},409,origin,headers);
        }
        const [low,high]=[row.requester_user_id,row.recipient_user_id].sort();
        await client.query(
          "INSERT INTO public.account_friendships(user_low_id,user_high_id,accepted_request_id) VALUES($1,$2,$3) ON CONFLICT(user_low_id,user_high_id) DO NOTHING",
          [low,high,row.id]
        );
        await client.query(
          "INSERT INTO public.account_friend_favourites(user_id,friend_user_id) VALUES($1,$2),($2,$1) ON CONFLICT DO NOTHING",
          [row.requester_user_id,row.recipient_user_id]
        );
        await client.query("UPDATE public.account_friend_requests SET status='accepted',responded_at=NOW() WHERE id=$1 AND status='pending'",[row.id]);
      }else{
        await client.query("UPDATE public.account_friend_requests SET status=$2,responded_at=NOW() WHERE id=$1 AND status='pending'",[row.id,decision==="decline"?"declined":"cancelled"]);
      }
      await client.query("COMMIT");
      return json({ok:true,status:decision==="accept"?"accepted":decision==="decline"?"declined":"cancelled"},200,origin,headers);
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      throw error;
    }finally{client.release();}
  }

  async function setFavourite(req,origin) {
    const user=await identity(req);
    if(!user)return json({error:"unauthorized"},401,origin);
    const featureError=await requireFriendFeature(user,origin);if(featureError)return featureError;
    const headers=await refreshUserSession(req,user),body=await bodyOf(req);
    const friendId=typeof body.friendUserId==="string"?body.friendUserId:"";
    if(!UUID.test(friendId)||friendId===user.id||typeof body.isFavourite!=="boolean")return json({error:"invalid_favourite"},400,origin,headers);
    const client=await directoryPool.connect();
    try{
      await client.query("BEGIN");
      const [low,high]=[user.id,friendId].sort();
      const edge=await client.query("SELECT 1 FROM public.account_friendships WHERE user_low_id=$1 AND user_high_id=$2 LIMIT 1",[low,high]);
      if(!edge.rowCount){await client.query("ROLLBACK");return json({error:"friendship_required"},409,origin,headers);}
      if(body.isFavourite)await client.query("INSERT INTO public.account_friend_favourites(user_id,friend_user_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[user.id,friendId]);
      else await client.query("DELETE FROM public.account_friend_favourites WHERE user_id=$1 AND friend_user_id=$2",[user.id,friendId]);
      await client.query("COMMIT");
      return json({ok:true,isFavourite:body.isFavourite},200,origin,headers);
    }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;}
    finally{client.release();}
  }

  async function removeFriend(req,origin) {
    const user=await identity(req);
    if(!user)return json({error:"unauthorized"},401,origin);
    const featureError=await requireFriendFeature(user,origin);if(featureError)return featureError;
    const headers=await refreshUserSession(req,user),body=await bodyOf(req);
    const friendId=typeof body.friendUserId==="string"?body.friendUserId:"";
    if(!UUID.test(friendId)||friendId===user.id)return json({error:"invalid_friend"},400,origin,headers);
    const client=await directoryPool.connect();
    try{
      await client.query("BEGIN");
      const [low,high]=[user.id,friendId].sort();
      const removed=await client.query("DELETE FROM public.account_friendships WHERE user_low_id=$1 AND user_high_id=$2 RETURNING user_low_id",[low,high]);
      if(!removed.rowCount){await client.query("ROLLBACK");return json({error:"friend_not_found"},404,origin,headers);}
      await client.query("DELETE FROM public.account_friend_favourites WHERE (user_id=$1 AND friend_user_id=$2) OR (user_id=$2 AND friend_user_id=$1)",[user.id,friendId]);
      await client.query("COMMIT");
      return json({ok:true,removed:true},200,origin,headers);
    }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;}
    finally{client.release();}
  }

  return {overview,updateDisplayName,sendRequest,acceptRequest:(req,origin)=>respondRequest(req,origin,"accept"),
    declineRequest:(req,origin)=>respondRequest(req,origin,"decline"),cancelRequest:(req,origin)=>respondRequest(req,origin,"cancel"),
    setFavourite,removeFriend};
}
