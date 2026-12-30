const ACCESS_KEY=/^southstabr\.area\.[a-z0-9_]+\.access$/;
const AREA_CODE=/^[A-Z0-9_-]{2,30}$/;
const STATES=new Set(["available","degraded","maintenance","offline","capacity_limited"]);

const isObject=value=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value);
const boundedObject=(value,max=12000)=>isObject(value)&&JSON.stringify(value).length<=max;

function policyForState(state,provided){
  if(provided!==undefined){
    if(!isObject(provided))return null;
    const allowed=["allow_new_sessions","allow_reads","allow_writes"];
    if(allowed.some(key=>typeof provided[key]!=="boolean"))return null;
    for(const key of ["max_concurrent_sessions","requests_per_minute","writes_per_minute"]){
      if(provided[key]!==undefined&&(!Number.isInteger(provided[key])||provided[key]<0||provided[key]>1000000))return null;
    }
    return provided;
  }
  if(state==="available")return {allow_new_sessions:true,allow_reads:true,allow_writes:true};
  if(state==="degraded")return {allow_new_sessions:true,allow_reads:true,allow_writes:false};
  return {allow_new_sessions:false,allow_reads:false,allow_writes:false};
}

export function createAreaOperationsHandlers({directoryPool,accountPools,identity,adminIdentity=identity,bodyOf,json}){
  async function admin(req,origin){
    const user=await adminIdentity(req);
    if(!user)return {response:json({error:"unauthorized"},401,origin)};
    return user.role==="admin"?{user}:{response:json({error:"forbidden",message:"Administrator access is required."},403,origin)};
  }

  async function status(_req,origin){
    try{
      const result=await directoryPool.query(
        "SELECT access_key,system_code,display_name,operational_state,status_message,reason_code,retry_after,access_policy,state_changed_at FROM public.area_access_registry ORDER BY display_name"
      );
      return json({ok:true,areas:result.rows},200,origin);
    }catch{
      return json({error:"area_status_unavailable",message:"Area availability could not be verified."},503,origin);
    }
  }

  async function saveArea(req,origin){
    const auth=await admin(req,origin);if(auth.response)return auth.response;
    const body=await bodyOf(req,30000);
    const systemCode=typeof body.systemCode==="string"?body.systemCode.trim().toUpperCase():"";
    const accessKey=typeof body.accessKey==="string"?body.accessKey.trim():"";
    const displayName=typeof body.displayName==="string"?body.displayName.trim():"";
    const description=typeof body.description==="string"?body.description.trim().slice(0,2000):"";
    const metadata=body.metadata===undefined?{}:body.metadata;
    const entitlementTemplate=body.entitlementTemplate===undefined?{capabilities:["read","write"],limits:{},features:{}}:body.entitlementTemplate;
    const state=body.operationalState===undefined?"available":body.operationalState;
    const message=typeof body.statusMessage==="string"?body.statusMessage.trim().slice(0,500):"";
    const reasonCode=typeof body.reasonCode==="string"&&/^[a-z0-9_-]{2,40}$/.test(body.reasonCode)?body.reasonCode:"admin_configuration";
    const retryAfter=body.retryAfter?new Date(body.retryAfter):null;
    const policy=policyForState(state,body.accessPolicy);
    if(!AREA_CODE.test(systemCode)||!ACCESS_KEY.test(accessKey)||displayName.length<2||displayName.length>100||
      (body.description!==undefined&&typeof body.description!=="string")||
      !boundedObject(metadata)||!boundedObject(entitlementTemplate)||!STATES.has(state)||!policy||
      (retryAfter&&Number.isNaN(retryAfter.getTime()))||
      (body.retryAfter!==undefined&&body.retryAfter!==null&&!retryAfter)){
      return json({error:"invalid_area_configuration",message:"Provide a valid system code, stable access key, name, metadata, entitlement template and operational state."},400,origin);
    }
    const targets=accountPools?Object.entries(accountPools):[];
    if(targets.length!==3)return json({error:"area_shards_unavailable",message:"All three account shards must be connected before registering or changing an area."},503,origin);
    const clients=[],committed=[];
    try{
      for(const [shardId,database] of targets){
        const client=await database.connect();clients.push({shardId,database,client});
        await client.query("BEGIN");
        const found=await client.query(
          "SELECT id,code,access_key FROM public.systems WHERE code=$1 OR access_key=$2 FOR UPDATE",
          [systemCode,accessKey]
        );
        if(found.rows.length>1)throw Object.assign(new Error("The system code and access key resolve to different area records."),{code:"area_identity_conflict"});
        const existing=found.rows[0]||null;
        if(existing&&existing.code!==systemCode)throw Object.assign(new Error("An access key is already assigned to another area."),{code:"area_key_conflict"});
        if(existing&&existing.access_key!==accessKey)throw Object.assign(new Error("An area's access key is immutable after creation. Create a new area with a new key instead."),{code:"area_key_immutable"});
        if(existing){
          await client.query(
            "UPDATE public.systems SET name=$2,description=$3,area_metadata=$4::jsonb,entitlement_template=$5::jsonb,is_active=TRUE WHERE id=$1",
            [existing.id,displayName,description||null,JSON.stringify(metadata),JSON.stringify(entitlementTemplate)]
          );
        }else{
          await client.query(
            "INSERT INTO public.systems(code,name,description,is_active,access_key,area_metadata,entitlement_template) VALUES($1,$2,$3,TRUE,$4,$5::jsonb,$6::jsonb)",
            [systemCode,displayName,description||null,accessKey,JSON.stringify(metadata),JSON.stringify(entitlementTemplate)]
          );
        }
      }
      for(const entry of clients){await entry.client.query("COMMIT");committed.push(entry.shardId);}
    }catch(error){
      for(const entry of clients)if(!committed.includes(entry.shardId))await entry.client.query("ROLLBACK").catch(()=>{});
      if(committed.length){
        // A partially replicated system is deliberately made inactive on every committed shard.
        await Promise.all(Object.values(accountPools).map(database=>database.query("UPDATE public.systems SET is_active=FALSE WHERE code=$1",[systemCode]).catch(()=>{})));
      }
      const code=error.code||"area_save_failed";
      return json({error:code,message:error.message||"The area could not be replicated across all account shards."},code==="area_identity_conflict"||code==="area_key_conflict"||code==="area_key_immutable"?409:503,origin);
    }finally{for(const entry of clients)entry.client.release();}

    const directoryClient=await directoryPool.connect();
    try{
      await directoryClient.query("BEGIN");
      const prior=await directoryClient.query("SELECT operational_state FROM public.area_access_registry WHERE access_key=$1 FOR UPDATE",[accessKey]);
      const saved=await directoryClient.query(
        "INSERT INTO public.area_access_registry(access_key,system_code,display_name,description,metadata,operational_state,status_message,reason_code,retry_after,access_policy,updated_by,updated_at,state_changed_at) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10::jsonb,$11,NOW(),NOW()) ON CONFLICT(access_key) DO UPDATE SET display_name=EXCLUDED.display_name,description=EXCLUDED.description,metadata=EXCLUDED.metadata,operational_state=EXCLUDED.operational_state,status_message=EXCLUDED.status_message,reason_code=EXCLUDED.reason_code,retry_after=EXCLUDED.retry_after,access_policy=EXCLUDED.access_policy,updated_by=EXCLUDED.updated_by,updated_at=NOW(),state_changed_at=CASE WHEN public.area_access_registry.operational_state<>EXCLUDED.operational_state THEN NOW() ELSE public.area_access_registry.state_changed_at END WHERE public.area_access_registry.system_code=EXCLUDED.system_code RETURNING access_key,system_code,display_name,operational_state",
        [accessKey,systemCode,displayName,description||null,JSON.stringify(metadata),state,message||null,reasonCode,retryAfter,JSON.stringify(policy),auth.user.id]
      );
      if(!saved.rowCount)throw Object.assign(new Error("The central area registry has a conflicting system code."),{code:"area_registry_conflict"});
      await directoryClient.query(
        "INSERT INTO public.area_access_audit(access_key,actor_user_id,action,previous_state,new_state,reason_code,details) VALUES($1,$2,'configuration_saved',$3,$4,$5,$6::jsonb)",
        [accessKey,auth.user.id,prior.rows[0]?.operational_state||null,state,reasonCode,JSON.stringify({systemCode,displayName,metadataKeys:Object.keys(metadata),entitlementKeys:Object.keys(entitlementTemplate)})]
      );
      await directoryClient.query(
        "INSERT INTO public.area_capacity_policies(scope_key,enabled) VALUES($1,FALSE) ON CONFLICT(scope_key) DO NOTHING",
        [accessKey]
      );
      await directoryClient.query("COMMIT");
      return json({ok:true,area:saved.rows[0],shards:committed},200,origin);
    }catch(error){
      await directoryClient.query("ROLLBACK").catch(()=>{});
      return json({error:error.code||"area_registry_failed",message:"The area exists on the account shards but the central operations registry could not be saved. Access checks fail closed until this record is repaired."},503,origin);
    }finally{directoryClient.release();}
  }

  async function getCapacityPolicies(req,origin){
    const auth=await admin(req,origin);if(auth.response)return auth.response;
    const result=await directoryPool.query(
      "SELECT scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,last_triggered_at,last_recovered_at,updated_at FROM public.area_capacity_policies ORDER BY scope_key"
    );
    return json({ok:true,policies:result.rows},200,origin);
  }

  function validMetricPolicy(value){
    if(!isObject(value))return false;
    const allowed=["requests_per_minute","active_sessions","queue_depth","error_rate_percent"];
    if(Object.keys(value).some(key=>!allowed.includes(key)))return false;
    return allowed.every(key=>value[key]===undefined||value[key]===null||
      (Number.isFinite(Number(value[key]))&&Number(value[key])>=0&&Number(value[key])<=100000000));
  }

  async function saveCapacityPolicy(req,origin){
    const auth=await admin(req,origin);if(auth.response)return auth.response;
    const body=await bodyOf(req,20000);
    const scopeKey=typeof body.scopeKey==="string"?body.scopeKey.trim():"";
    const enabled=body.enabled===true;
    const sampleWindow=Number(body.sampleWindowSeconds);
    const triggerWindows=Number(body.consecutiveTriggerWindows);
    const recoveryWindows=Number(body.consecutiveRecoveryWindows);
    const cooldown=Number(body.cooldownSeconds);
    const targetState=body.targetState||"capacity_limited";
    if(!(scopeKey==="*"||ACCESS_KEY.test(scopeKey))||
      typeof body.enabled!=="boolean"||!Number.isInteger(sampleWindow)||sampleWindow<5||sampleWindow>3600||
      !Number.isInteger(triggerWindows)||triggerWindows<1||triggerWindows>20||
      !Number.isInteger(recoveryWindows)||recoveryWindows<1||recoveryWindows>50||
      !Number.isInteger(cooldown)||cooldown<0||cooldown>86400||
      !["capacity_limited","degraded","maintenance"].includes(targetState)||
      !validMetricPolicy(body.triggerPolicy)||!validMetricPolicy(body.recoveryPolicy)){
      return json({error:"invalid_capacity_policy",message:"Provide valid scope, metric thresholds, sample window, hysteresis windows, cooldown and target state."},400,origin);
    }
    const client=await directoryPool.connect();
    try{
      await client.query("BEGIN");
      if(scopeKey!=="*"){
        const area=await client.query("SELECT 1 FROM public.area_access_registry WHERE access_key=$1 LIMIT 1",[scopeKey]);
        if(!area.rowCount){await client.query("ROLLBACK");return json({error:"area_not_found"},404,origin);}
      }
      const saved=await client.query(
        "INSERT INTO public.area_capacity_policies(scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,updated_by,updated_at) VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10,NOW()) ON CONFLICT(scope_key) DO UPDATE SET enabled=EXCLUDED.enabled,sample_window_seconds=EXCLUDED.sample_window_seconds,trigger_policy=EXCLUDED.trigger_policy,recovery_policy=EXCLUDED.recovery_policy,consecutive_trigger_windows=EXCLUDED.consecutive_trigger_windows,consecutive_recovery_windows=EXCLUDED.consecutive_recovery_windows,cooldown_seconds=EXCLUDED.cooldown_seconds,target_state=EXCLUDED.target_state,updated_by=EXCLUDED.updated_by,updated_at=NOW() RETURNING scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,updated_at",
        [scopeKey,enabled,sampleWindow,JSON.stringify(body.triggerPolicy),JSON.stringify(body.recoveryPolicy),triggerWindows,recoveryWindows,cooldown,targetState,auth.user.id]
      );
      await client.query(
        "INSERT INTO public.area_access_audit(access_key,actor_user_id,action,reason_code,details) VALUES($1,$2,'capacity_policy_saved','capacity_policy_configuration',$3::jsonb)",
        [scopeKey,auth.user.id,JSON.stringify({enabled,sampleWindowSeconds:sampleWindow,targetState,consecutiveTriggerWindows:triggerWindows,consecutiveRecoveryWindows:recoveryWindows,cooldownSeconds:cooldown})]
      );
      await client.query("COMMIT");
      return json({ok:true,policy:saved.rows[0]},200,origin);
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      return json({error:"capacity_policy_save_failed",message:error.message||"Capacity policy could not be saved."},503,origin);
    }finally{client.release();}
  }

  async function setOperations(req,origin){
    const auth=await admin(req,origin);if(auth.response)return auth.response;
    const body=await bodyOf(req,12000);
    const scope=body.scope==="all"?"all":"area";
    const accessKey=typeof body.accessKey==="string"?body.accessKey.trim():"";
    const state=body.operationalState;
    const message=typeof body.statusMessage==="string"?body.statusMessage.trim().slice(0,500):"";
    const reasonCode=typeof body.reasonCode==="string"&&/^[a-z0-9_-]{2,40}$/.test(body.reasonCode)?body.reasonCode:(scope==="all"?"capacity_defence":"admin_operation");
    const retryAfter=body.retryAfter?new Date(body.retryAfter):null;
    const policy=policyForState(state,body.accessPolicy);
    if(!STATES.has(state)||!policy||(scope==="area"&&!ACCESS_KEY.test(accessKey))||
      (retryAfter&&Number.isNaN(retryAfter.getTime()))||(body.retryAfter!==undefined&&body.retryAfter!==null&&!retryAfter)){
      return json({error:"invalid_area_operation",message:"Choose a valid area scope, operational state, retry time and access policy."},400,origin);
    }
    const client=await directoryPool.connect();
    try{
      await client.query("BEGIN");
      const selected=scope==="all"
        ? await client.query("SELECT access_key,operational_state FROM public.area_access_registry ORDER BY access_key FOR UPDATE")
        : await client.query("SELECT access_key,operational_state FROM public.area_access_registry WHERE access_key=$1 FOR UPDATE",[accessKey]);
      if(!selected.rowCount){await client.query("ROLLBACK");return json({error:"area_not_found"},404,origin);}
      const changed=[];
      for(const area of selected.rows){
        const result=await client.query(
          "UPDATE public.area_access_registry SET operational_state=$2,status_message=$3,reason_code=$4,retry_after=$5,access_policy=$6::jsonb,state_changed_at=CASE WHEN operational_state<>$2 THEN NOW() ELSE state_changed_at END,updated_by=$7,updated_at=NOW() WHERE access_key=$1 RETURNING access_key,system_code,display_name,operational_state,status_message,reason_code,retry_after,access_policy,state_changed_at",
          [area.access_key,state,message||null,reasonCode,retryAfter,JSON.stringify(policy),auth.user.id]
        );
        changed.push(result.rows[0]);
        await client.query(
          "INSERT INTO public.area_access_audit(access_key,actor_user_id,action,previous_state,new_state,reason_code,details) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)",
          [area.access_key,auth.user.id,scope==="all"?"bulk_operational_override":"operational_override",area.operational_state,state,reasonCode,JSON.stringify({scope,statusMessage:message,retryAfter:retryAfter?.toISOString()||null,accessPolicy:policy})]
        );
      }
      await client.query("COMMIT");
      return json({ok:true,scope,updatedCount:changed.length,areas:changed},200,origin);
    }catch(error){
      await client.query("ROLLBACK").catch(()=>{});
      return json({error:"area_operation_failed",message:error.message||"Area operational state could not be updated."},503,origin);
    }finally{client.release();}
  }

  return {status,saveArea,setOperations,getCapacityPolicies,saveCapacityPolicy};
}
