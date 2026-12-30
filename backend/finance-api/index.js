const ALLOWED_ORIGIN = "https://southstabr.github.io";
const HUB_VERIFY_URL = "https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech/finance/token/verify";
const HUB_WRITE_CONFLICT_URL = HUB_VERIFY_URL.replace("/finance/token/verify","/commercial/write-conflict");
const WRITE_LEASE_MS = 180000;
const MAX_BODY_BYTES = 8000000;
const MAX_RECORDS = 12000;
const MAX_CHUNK = 200;
const COLLECTIONS = new Set([
  "accounts","incomeItems","expenses","transfers","paymentPlans","clients","clientVisits",
  "incomeSources","budgets","bills","subscriptions","goals","reserves","debts","purchasePlans",
  "assets","quotes","products","shoppingLists","priceObservations","shoppingHistory","financialWorkspace"
]);
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function response(body,status,origin,extra) {
  const headers = new Headers({
    "Content-Type":"application/json; charset=utf-8",
    "Cache-Control":"no-store",
    "X-Content-Type-Options":"nosniff",
    "Referrer-Policy":"no-referrer",
    "Vary":"Origin"
  });
  if (origin === ALLOWED_ORIGIN) {
    headers.set("Access-Control-Allow-Origin",ALLOWED_ORIGIN);
    headers.set("Access-Control-Allow-Credentials","true");
    headers.set("Access-Control-Allow-Methods","GET,POST,PUT,DELETE,OPTIONS");
    headers.set("Access-Control-Allow-Headers","Authorization,Content-Type,X-Request-ID");
    headers.set("Access-Control-Max-Age","600");
  }
  if (extra) for (const [key,value] of Object.entries(extra)) headers.set(key,String(value));
  return new Response(status===204?null:JSON.stringify(body),{status,headers});
}
function b64url(bytes) {
  let raw = "";
  for (let i=0;i<bytes.length;i+=1) raw += String.fromCharCode(bytes[i]);
  return btoa(raw).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function fromB64url(value) {
  const normal = String(value).replace(/-/g,"+").replace(/_/g,"/");
  const padded = normal + "=".repeat((4-normal.length%4)%4);
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i=0;i<raw.length;i+=1) out[i]=raw.charCodeAt(i);
  return out;
}
function hex(bytes) {
  return Array.from(bytes).map(value=>value.toString(16).padStart(2,"0")).join("");
}
function validCurrency(value) {
  return value === "BRL" || value === "CAD" || value === "USD";
}
function safeId(value,max=180) {
  return typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value);
}
async function readJson(request) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) throw Object.assign(new Error("Request body is too large."),{status:413});
  const raw = await request.text();
  if (encoder.encode(raw).byteLength > MAX_BODY_BYTES) throw Object.assign(new Error("Request body is too large."),{status:413});
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a JSON object.");
    return value;
  } catch {
    throw Object.assign(new Error("Invalid JSON request."),{status:400});
  }
}
function decodeJwtPart(value) {
  try { return JSON.parse(decoder.decode(fromB64url(value))); }
  catch { return null; }
}
export async function verifySignedFinanceToken(token,env) {
  const parts=token.split(".");
  if(parts.length!==3)return null;
  if(typeof env.AUTH_TOKEN_SECRET!=="string"||env.AUTH_TOKEN_SECRET.length<32) {
    throw Object.assign(new Error("The Finance token verification key is unavailable."),{status:503});
  }
  const [encodedHeader,encodedPayload,encodedSignature]=parts;
  const header=decodeJwtPart(encodedHeader);
  const claims=decodeJwtPart(encodedPayload);
  if(!header||header.alg!=="HS256"||header.typ!=="JWT"||!claims)return null;
  let signature;
  try { signature=fromB64url(encodedSignature); }
  catch { return null; }
  const key=await crypto.subtle.importKey(
    "raw",encoder.encode(env.AUTH_TOKEN_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]
  );
  let valid=false;
  try {
    valid=await crypto.subtle.verify("HMAC",key,signature,encoder.encode(encodedHeader+"."+encodedPayload));
  } catch { return null; }
  if(!valid)return null;
  const now=Math.floor(Date.now()/1000);
  if(claims.iss!=="southstabr-hub"||claims.aud!=="southstabr-finance"||
     claims.scope!=="finance:readwrite"||
     typeof claims.sub!=="string"||!/^[0-9a-f-]{36}$/i.test(claims.sub)||
     typeof claims.sid!=="string"||!/^[0-9a-f-]{36}$/i.test(claims.sid)||
     !Number.isInteger(claims.iat)||!Number.isInteger(claims.exp)||
     claims.iat>now+30||claims.exp<=now||
     claims.exp<=claims.iat||claims.exp-claims.iat>120||
     typeof claims.jti!=="string"||claims.jti.length<16||claims.jti.length>80)return null;
  return {userId:claims.sub,sessionId:claims.sid,expiresAt:new Date(claims.exp*1000).toISOString()};
}
export async function authenticate(request,env) {
  const match = /^Bearer ([A-Za-z0-9_.-]{40,2048})$/.exec(request.headers.get("authorization") || "");
  if (!match) return null;
  const token=match[1];
  if(token.includes(".")){
    const localIdentity=await verifySignedFinanceToken(token,env);
    if(!localIdentity)return null;
  }
  let verified;
  try {
    verified = await fetch(HUB_VERIFY_URL,{
      method:"POST",
      headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json","Cache-Control":"no-store"},
      body:"{}",
      redirect:"error"
    });
  } catch {
    throw Object.assign(new Error("The HUB could not verify Finance access."),{status:503});
  }
  let identity;
  try{identity=await verified.json();}catch{
    throw Object.assign(new Error("The HUB returned an invalid Finance identity response."),{status:503});
  }
  if(verified.status===401)return null;
  if(verified.status===403){
    if(identity?.error==="account_restricted")throw Object.assign(new Error("This account's contracted modules are temporarily restricted. The dashboard and contest tools remain available in Southstabr Core."),{status:423});
    return null;
  }
  if(!verified.ok)throw Object.assign(new Error("The HUB could not verify Finance access."),{status:503});
  if(identity.authenticated!==true||typeof identity.userId!=="string"||!/^[0-9a-f-]{36}$/i.test(identity.userId)||
     typeof identity.sessionId!=="string"||!/^[0-9a-f-]{36}$/i.test(identity.sessionId)||identity.scope!=="finance:readwrite")
    return null;
  return {userId:identity.userId,sessionId:identity.sessionId,expiresAt:identity.expiresAt};
}

async function encryptionKey(env) {
  if (!env.FINANCE_DATA_ENCRYPTION_KEY) throw new Error("Finance encryption key is unavailable.");
  const raw = fromB64url(env.FINANCE_DATA_ENCRYPTION_KEY);
  if (raw.byteLength !== 32) throw new Error("Finance encryption key has an invalid length.");
  return crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function encryptValue(value,aad,key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = encoder.encode(JSON.stringify(value));
  const cipher = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(aad)},key,data);
  return {ciphertext:b64url(new Uint8Array(cipher)),iv:b64url(iv),byteSize:data.byteLength};
}
async function decryptValue(ciphertext,iv,aad,key) {
  const clear = await crypto.subtle.decrypt(
    {name:"AES-GCM",iv:fromB64url(iv),additionalData:encoder.encode(aad)},
    key,fromB64url(ciphertext)
  );
  return JSON.parse(decoder.decode(clear));
}
function profileAad(userId,currency) {
  return userId+"|"+currency+"|profile";
}
function recordAad(userId,currency,collection,recordId) {
  return userId+"|"+currency+"|"+collection+"|"+recordId;
}
function backupAad(userId,currency,backupId) {
  return userId+"|"+currency+"|backup|"+backupId;
}
async function checksum(value) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(JSON.stringify(value)))));
}
function getCurrency(request) {
  const currency = new URL(request.url).searchParams.get("currency") || "BRL";
  return validCurrency(currency) ? currency : null;
}
async function readProfile(env,userId,currency,key) {
  const profileRow = await env.FINANCE_DB.prepare(
    "SELECT profile_id,profile_ciphertext,profile_iv,schema_version,revision,updated_at FROM finance_profiles WHERE user_id=?1 AND currency=?2"
  ).bind(userId,currency).first();
  if (!profileRow) return {profile:null,collections:{},revision:0,updatedAt:null};
  const profile = await decryptValue(profileRow.profile_ciphertext,profileRow.profile_iv,profileAad(userId,currency),key);
  if(!profile || typeof profile!=="object" || !safeId(profile.id,180) || Number(profileRow.revision)<1){
    return {profile:null,collections:{},revision:Number(profileRow.revision)||0,updatedAt:profileRow.updated_at};
  }
  const result = await env.FINANCE_DB.prepare(
    "SELECT collection,record_id,record_order,payload_ciphertext,payload_iv FROM finance_records WHERE user_id=?1 AND currency=?2 ORDER BY collection,record_order,record_id"
  ).bind(userId,currency).all();
  const collections = {};
  for (const row of result.results || []) {
    if (!collections[row.collection]) collections[row.collection]=[];
    const value = await decryptValue(
      row.payload_ciphertext,row.payload_iv,
      recordAad(userId,currency,row.collection,row.record_id),key
    );
    collections[row.collection].push(value);
  }
  return {
    profile,
    collections,
    revision:Number(profileRow.revision)||0,
    updatedAt:profileRow.updated_at,
    schemaVersion:Number(profileRow.schema_version)||1
  };
}
async function storeBackup(env,userId,currency,snapshot,key,type) {
  const backupId = crypto.randomUUID();
  const payload = {profile:snapshot.profile,collections:snapshot.collections,schemaVersion:snapshot.schemaVersion || 1};
  const encrypted = await encryptValue(payload,backupAad(userId,currency,backupId),key);
  const digest = await checksum(payload);
  await env.FINANCE_DB.prepare(
    "INSERT INTO finance_backups(backup_id,user_id,currency,backup_type,schema_version,record_count,payload_ciphertext,payload_iv,checksum_sha256,byte_size) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)"
  ).bind(
    backupId,userId,currency,type,payload.schemaVersion,
    Object.values(payload.collections||{}).reduce((sum,rows)=>sum+(Array.isArray(rows)?rows.length:0),0),
    encrypted.ciphertext,encrypted.iv,digest,encrypted.byteSize
  ).run();
  return {backupId,checksum:digest,byteSize:encrypted.byteSize};
}
async function maybeCreateDailyBackup(env,userId,currency,snapshot,key) {
  if (!snapshot.profile) return null;
  const recent = await env.FINANCE_DB.prepare(
    "SELECT backup_id FROM finance_backups WHERE user_id=?1 AND currency=?2 AND backup_type='automatic' AND created_at>=datetime('now','-1 day') ORDER BY created_at DESC LIMIT 1"
  ).bind(userId,currency).first();
  if (recent) return null;
  return storeBackup(env,userId,currency,snapshot,key,"automatic");
}
async function signWriteConflict(env,timestamp,rawBody) {
  if(typeof env.AUTH_TOKEN_SECRET!=="string"||env.AUTH_TOKEN_SECRET.length<32)
    throw Object.assign(new Error("The Core write-conflict verification key is unavailable."),{status:503});
  const key=await crypto.subtle.importKey("raw",encoder.encode(env.AUTH_TOKEN_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,encoder.encode(timestamp+"."+rawBody));
  return hex(new Uint8Array(signature));
}

async function sendWriteConflictToCore(env,conflict) {
  const timestamp=String(Date.now()),rawBody=JSON.stringify(conflict);
  const signature=await signWriteConflict(env,timestamp,rawBody);
  const result=await fetch(HUB_WRITE_CONFLICT_URL,{
    method:"POST",
    headers:{
      "Content-Type":"application/json","Cache-Control":"no-store",
      "X-Southstabr-Timestamp":timestamp,"X-Southstabr-Signature":signature
    },
    body:rawBody,redirect:"error"
  });
  const payload=await result.json().catch(()=>({}));
  if(!result.ok)throw Object.assign(new Error(payload?.message||"The Core API could not record the concurrent write evidence."),{status:result.status});
  return payload;
}

async function releaseWriteLease(env,identity,operationId) {
  await env.FINANCE_DB.prepare(
    "DELETE FROM finance_write_leases WHERE user_id=?1 AND session_id=?2 AND operation_id=?3"
  ).bind(identity.userId,identity.sessionId,operationId).run().catch(error=>{
    console.error("Finance write lease release failed",{code:error?.name||"lease_release_error"});
  });
}

async function acquireWriteLease(env,identity,currency,operationId,operationType) {
  if(!safeId(identity.sessionId,80))
    throw Object.assign(new Error("The authenticated Finance session could not be identified."),{status:503});
  const now=new Date().toISOString();
  const expiresAt=new Date(Date.now()+WRITE_LEASE_MS).toISOString();
  const acquire=()=>env.FINANCE_DB.prepare(
    "INSERT INTO finance_write_leases(user_id,session_id,operation_id,operation_type,currency,acquired_at,expires_at) VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(user_id) DO UPDATE SET session_id=excluded.session_id,operation_id=excluded.operation_id,operation_type=excluded.operation_type,currency=excluded.currency,acquired_at=excluded.acquired_at,expires_at=excluded.expires_at WHERE finance_write_leases.expires_at<=?6 RETURNING user_id"
  ).bind(identity.userId,identity.sessionId,operationId,operationType,currency,now,expiresAt).first();
  if(await acquire())return {ok:true};
  const active=await env.FINANCE_DB.prepare(
    "SELECT session_id,operation_id,operation_type,currency,expires_at FROM finance_write_leases WHERE user_id=?1 AND expires_at>?2"
  ).bind(identity.userId,now).first();
  if(!active){
    if(await acquire())return {ok:true};
    return {ok:false,response:response({error:"write_in_progress",message:"Another Finance operation is being finalised. Reload and retry."},409,ALLOWED_ORIGIN)};
  }
  if(active.session_id===identity.sessionId)
    return {ok:false,response:response({error:"write_in_progress",message:"This session already has a Finance write in progress. Wait for it to finish before retrying."},409,ALLOWED_ORIGIN)};
  const conflict={
    userId:identity.userId,activeSessionId:active.session_id,requestingSessionId:identity.sessionId,
    activeOperationId:active.operation_id,operationId,operationType,currency
  };
  const conflictKey=await checksum(conflict);
  const inserted=await env.FINANCE_DB.prepare(
    "INSERT INTO finance_write_conflicts(conflict_key,user_id,active_session_id,requesting_session_id,active_operation_id,operation_id,operation_type,currency,detected_at,report_status) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,'pending') ON CONFLICT(conflict_key) DO NOTHING RETURNING conflict_key"
  ).bind(conflictKey,identity.userId,active.session_id,identity.sessionId,active.operation_id,operationId,operationType,currency,now).first();
  let reportStatus="already_recorded";
  if(inserted){
    try{
      await sendWriteConflictToCore(env,conflict);
      reportStatus="reported";
      await env.FINANCE_DB.prepare(
        "UPDATE finance_write_conflicts SET report_status='reported',reported_at=?2,report_result='accepted' WHERE conflict_key=?1"
      ).bind(conflictKey,new Date().toISOString()).run();
    }catch(error){
      reportStatus="failed";
      await env.FINANCE_DB.prepare(
        "UPDATE finance_write_conflicts SET report_status='failed',report_result=?2 WHERE conflict_key=?1"
      ).bind(conflictKey,String(error?.status||error?.name||"report_failed").slice(0,120)).run().catch(()=>{});
      console.error("Finance write conflict report failed",{code:error?.name||"conflict_report_error"});
    }
  }else{
    const prior=await env.FINANCE_DB.prepare(
      "SELECT report_status FROM finance_write_conflicts WHERE conflict_key=?1"
    ).bind(conflictKey).first();
    if(prior?.report_status==="failed"){
      try{
        await sendWriteConflictToCore(env,conflict);
        reportStatus="reported";
        await env.FINANCE_DB.prepare(
          "UPDATE finance_write_conflicts SET report_status='reported',reported_at=?2,report_result='accepted' WHERE conflict_key=?1"
        ).bind(conflictKey,new Date().toISOString()).run();
      }catch(error){
        reportStatus="failed";
        await env.FINANCE_DB.prepare("UPDATE finance_write_conflicts SET report_result=?2 WHERE conflict_key=?1")
          .bind(conflictKey,String(error?.status||error?.name||"report_failed").slice(0,120)).run().catch(()=>{});
      }
    }
  }
  return {ok:false,response:response({
    error:"concurrent_session_write",
    message:"Another authenticated session is currently writing to this account. This write was blocked to protect your data.",
    evidenceRecorded:reportStatus==="reported"||reportStatus==="already_recorded",
    evidenceReportStatus:reportStatus
  },409,ALLOWED_ORIGIN)};
}

async function writeProfile(request,env,identity,currency) {
  const body = await readJson(request);
  if (!body.profile || typeof body.profile !== "object" || body.profile.currency !== currency ||
      !safeId(body.profile.id,180) || !body.collections || typeof body.collections !== "object" ||
      Array.isArray(body.collections)) {
    return response({error:"invalid_finance_profile"},400,ALLOWED_ORIGIN);
  }
  if (!Number.isInteger(body.expectedRevision) || body.expectedRevision < 0) {
    return response({error:"revision_required"},428,ALLOWED_ORIGIN);
  }
  if(typeof body.operationId!=="string"||!/^[a-f0-9]{64}$/.test(body.operationId)){
    return response({error:"idempotency_key_required"},428,ALLOWED_ORIGIN);
  }
  const priorOperation=await env.FINANCE_DB.prepare(
    "SELECT operation_type,result_json FROM finance_sync_operations WHERE user_id=?1 AND operation_id=?2 AND currency=?3"
  ).bind(identity.userId,body.operationId,currency).first();
  if(priorOperation){
    if(priorOperation.operation_type!=="profile_save")return response({error:"idempotency_key_conflict"},409,ALLOWED_ORIGIN);
    try{return response(JSON.parse(priorOperation.result_json),200,ALLOWED_ORIGIN);}
    catch{return response({error:"idempotency_result_invalid"},500,ALLOWED_ORIGIN);}
  }
  const names = Object.keys(body.collections);
  if (names.some(name=>!COLLECTIONS.has(name))) return response({error:"unsupported_collection"},400,ALLOWED_ORIGIN);
  let total = 0;
  for (const name of names) {
    const rows = body.collections[name];
    if (!Array.isArray(rows)) return response({error:"invalid_collection",collection:name},400,ALLOWED_ORIGIN);
    total += rows.length;
    for (const item of rows) {
      if (!item || typeof item !== "object" || Array.isArray(item) || !safeId(item.id,180)) {
        return response({error:"invalid_record",collection:name},400,ALLOWED_ORIGIN);
      }
    }
  }
  if (total > MAX_RECORDS) return response({error:"too_many_records",limit:MAX_RECORDS},413,ALLOWED_ORIGIN);
  const operationType=body.operationType==="import"?"import":"profile_save";
  const lease=await acquireWriteLease(env,identity,currency,body.operationId,operationType);
  if(!lease.ok)return lease.response;
  try {
  const key = await encryptionKey(env);
  const userId = identity.userId;
  const placeholder = await encryptValue({},profileAad(userId,currency),key);
  await env.FINANCE_DB.prepare(
    "INSERT OR IGNORE INTO finance_profiles(user_id,currency,profile_id,profile_ciphertext,profile_iv,schema_version,revision) VALUES(?1,?2,?3,?4,?5,1,0)"
  ).bind(userId,currency,body.profile.id,placeholder.ciphertext,placeholder.iv).run();

  const current = await env.FINANCE_DB.prepare(
    "SELECT revision FROM finance_profiles WHERE user_id=?1 AND currency=?2"
  ).bind(userId,currency).first();
  const currentRevision = Number(current?.revision)||0;
  if (currentRevision !== body.expectedRevision) {
    return response({error:"revision_conflict",currentRevision},409,ALLOWED_ORIGIN);
  }
  const lockToken = crypto.randomUUID();
  const lock = await env.FINANCE_DB.prepare(
    "UPDATE finance_profiles SET lock_token=?1,lock_expires_at=datetime('now','+90 seconds') WHERE user_id=?2 AND currency=?3 AND revision=?4 AND (lock_token IS NULL OR lock_expires_at<=datetime('now')) RETURNING revision"
  ).bind(lockToken,userId,currency,currentRevision).first();
  if (!lock) return response({error:"write_in_progress",message:"Another Finance save is in progress. Reload the latest data and retry."},409,ALLOWED_ORIGIN);

  try {
    const previous = await readProfile(env,userId,currency,key);
    const hasExistingProfile = Boolean(previous.profile && previous.revision > 0);
    const backup = hasExistingProfile
      ? await maybeCreateDailyBackup(env,userId,currency,previous,key)
      : null;
    const uploadId = crypto.randomUUID();
    await env.FINANCE_DB.prepare(
      "INSERT INTO finance_staging_uploads(upload_id,user_id,currency,expected_revision,lock_token,record_count,created_at) VALUES(?1,?2,?3,?4,?5,?6,strftime('%Y-%m-%dT%H:%M:%fZ','now'))"
    ).bind(uploadId,userId,currency,currentRevision,lockToken,total).run();

    const statements = [];
    for (const collection of names) {
      const rows=body.collections[collection];
      for (let recordOrder=0;recordOrder<rows.length;recordOrder+=1) {
        const record=rows[recordOrder];
        const encrypted = await encryptValue(record,recordAad(userId,currency,collection,record.id),key);
        statements.push(env.FINANCE_DB.prepare(
          "INSERT INTO finance_record_staging(upload_id,user_id,currency,collection,record_id,record_order,payload_ciphertext,payload_iv) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)"
        ).bind(uploadId,userId,currency,collection,record.id,recordOrder,encrypted.ciphertext,encrypted.iv));
      }
    }
    for (let i=0;i<statements.length;i+=MAX_CHUNK) {
      await env.FINANCE_DB.batch(statements.slice(i,i+MAX_CHUNK));
    }

    const encryptedProfile = await encryptValue(body.profile,profileAad(userId,currency),key);
    const updatedAt = new Date().toISOString();
    const saveResult={ok:true,revision:currentRevision+1,recordCount:total,backupCreated:!!backup};
    const finalStatements = [
      env.FINANCE_DB.prepare("DELETE FROM finance_records WHERE user_id=?1 AND currency=?2").bind(userId,currency),
      env.FINANCE_DB.prepare(
        "INSERT INTO finance_records(user_id,currency,collection,record_id,record_order,payload_ciphertext,payload_iv,created_at,updated_at) SELECT user_id,currency,collection,record_id,record_order,payload_ciphertext,payload_iv,created_at,?2 FROM finance_record_staging WHERE upload_id=?1"
      ).bind(uploadId,updatedAt),
      env.FINANCE_DB.prepare(
        "UPDATE finance_profiles SET profile_id=?1,profile_ciphertext=?2,profile_iv=?3,schema_version=?4,revision=revision+1,lock_token=NULL,lock_expires_at=NULL,updated_at=?5 WHERE user_id=?6 AND currency=?7 AND lock_token=?8"
      ).bind(body.profile.id,encryptedProfile.ciphertext,encryptedProfile.iv,Number(body.schemaVersion)||1,updatedAt,userId,currency,lockToken),
      env.FINANCE_DB.prepare("DELETE FROM finance_record_staging WHERE upload_id=?1").bind(uploadId),
      env.FINANCE_DB.prepare("DELETE FROM finance_staging_uploads WHERE upload_id=?1").bind(uploadId),
      env.FINANCE_DB.prepare(
        "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,metadata_json) VALUES(?1,?2,?3,'profile_saved','finance_profile',?4)"
      ).bind(crypto.randomUUID(),userId,currency,JSON.stringify({records:total,expectedRevision:currentRevision})),
      env.FINANCE_DB.prepare(
        "INSERT INTO finance_sync_operations(user_id,operation_id,currency,operation_type,result_json) VALUES(?1,?2,?3,'profile_save',?4)"
      ).bind(userId,body.operationId,currency,JSON.stringify(saveResult))
    ];
    await env.FINANCE_DB.batch(finalStatements);
    return response(saveResult,200,ALLOWED_ORIGIN);
  } catch (error) {
    await env.FINANCE_DB.prepare("DELETE FROM finance_record_staging WHERE upload_id IN (SELECT upload_id FROM finance_staging_uploads WHERE lock_token=?1)").bind(lockToken).run().catch(()=>{});
    await env.FINANCE_DB.prepare("DELETE FROM finance_staging_uploads WHERE lock_token=?1").bind(lockToken).run().catch(()=>{});
    await env.FINANCE_DB.prepare("UPDATE finance_profiles SET lock_token=NULL,lock_expires_at=NULL WHERE user_id=?1 AND currency=?2 AND lock_token=?3").bind(userId,currency,lockToken).run().catch(()=>{});
    throw error;
  }
  } finally {
    await releaseWriteLease(env,identity,body.operationId);
  }
}
async function createManualBackup(request,env,identity,currency) {
  const operationId=request.headers.get("X-Request-ID")||"";
  if(!/^[a-f0-9]{64}$/.test(operationId))return response({error:"idempotency_key_required"},428,ALLOWED_ORIGIN);
  const prior=await env.FINANCE_DB.prepare(
    "SELECT operation_type,result_json FROM finance_sync_operations WHERE user_id=?1 AND operation_id=?2 AND currency=?3"
  ).bind(identity.userId,operationId,currency).first();
  if(prior){
    if(prior.operation_type!=="manual_backup")return response({error:"idempotency_key_conflict"},409,ALLOWED_ORIGIN);
    try{return response(JSON.parse(prior.result_json),200,ALLOWED_ORIGIN);}
    catch{return response({error:"idempotency_result_invalid"},500,ALLOWED_ORIGIN);}
  }
  const lease=await acquireWriteLease(env,identity,currency,operationId,"manual_backup");
  if(!lease.ok)return lease.response;
  try {
  const key=await encryptionKey(env);
  const snapshot=await readProfile(env,identity.userId,currency,key);
  if(!snapshot.profile)return response({error:"finance_profile_not_found"},404,ALLOWED_ORIGIN);
  const backupId=crypto.randomUUID();
  const payload={profile:snapshot.profile,collections:snapshot.collections,schemaVersion:snapshot.schemaVersion||1};
  const encrypted=await encryptValue(payload,backupAad(identity.userId,currency,backupId),key);
  const digestValue=await checksum(payload);
  const recordCount=Object.values(payload.collections||{}).reduce((sum,rows)=>sum+(Array.isArray(rows)?rows.length:0),0);
  const backup={backupId,checksum:digestValue,byteSize:encrypted.byteSize};
  const result={ok:true,...backup};
  try{
    await env.FINANCE_DB.batch([
      env.FINANCE_DB.prepare(
        "INSERT INTO finance_backups(backup_id,user_id,currency,backup_type,schema_version,record_count,payload_ciphertext,payload_iv,checksum_sha256,byte_size) VALUES(?1,?2,?3,'manual',?4,?5,?6,?7,?8,?9)"
      ).bind(backupId,identity.userId,currency,payload.schemaVersion,recordCount,encrypted.ciphertext,encrypted.iv,digestValue,encrypted.byteSize),
      env.FINANCE_DB.prepare(
        "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,entity_id,metadata_json) VALUES(?1,?2,?3,'manual_backup_created','finance_backup',?4,?5)"
      ).bind(crypto.randomUUID(),identity.userId,currency,backupId,JSON.stringify({checksum:digestValue,byteSize:encrypted.byteSize})),
      env.FINANCE_DB.prepare(
        "INSERT INTO finance_sync_operations(user_id,operation_id,currency,operation_type,result_json) VALUES(?1,?2,?3,'manual_backup',?4)"
      ).bind(identity.userId,operationId,currency,JSON.stringify(result))
    ]);
    return response(result,201,ALLOWED_ORIGIN);
  }catch(error){
    const committed=await env.FINANCE_DB.prepare(
      "SELECT operation_type,result_json FROM finance_sync_operations WHERE user_id=?1 AND operation_id=?2 AND currency=?3"
    ).bind(identity.userId,operationId,currency).first().catch(()=>null);
    if(committed?.operation_type==="manual_backup"){
      try{return response(JSON.parse(committed.result_json),200,ALLOWED_ORIGIN);}catch{}
    }
    throw error;
  }
  } finally {
    await releaseWriteLease(env,identity,operationId);
  }
}
async function listBackups(env,identity,currency) {
  const rows = await env.FINANCE_DB.prepare(
    "SELECT backup_id,backup_type,schema_version,record_count,checksum_sha256,byte_size,created_at FROM finance_backups WHERE user_id=?1 AND currency=?2 ORDER BY created_at DESC LIMIT 50"
  ).bind(identity.userId,currency).all();
  return response({backups:rows.results||[]},200,ALLOWED_ORIGIN);
}
async function readBackup(env,identity,currency,backupId) {
  const row = await env.FINANCE_DB.prepare(
    "SELECT backup_id,payload_ciphertext,payload_iv,checksum_sha256,record_count,created_at FROM finance_backups WHERE backup_id=?1 AND user_id=?2 AND currency=?3"
  ).bind(backupId,identity.userId,currency).first();
  if (!row) return response({error:"backup_not_found"},404,ALLOWED_ORIGIN);
  const key = await encryptionKey(env);
  const snapshot = await decryptValue(row.payload_ciphertext,row.payload_iv,backupAad(identity.userId,currency,backupId),key);
  if (await checksum(snapshot) !== row.checksum_sha256) return response({error:"backup_integrity_failed"},500,ALLOWED_ORIGIN);
  return response({backupId,createdAt:row.created_at,checksum:row.checksum_sha256,snapshot},200,ALLOWED_ORIGIN);
}
async function status(env,identity,currency) {
  const profile = await env.FINANCE_DB.prepare(
    "SELECT revision,updated_at FROM finance_profiles WHERE user_id=?1 AND currency=?2"
  ).bind(identity.userId,currency).first();
  const records = await env.FINANCE_DB.prepare(
    "SELECT count(*) AS count FROM finance_records WHERE user_id=?1 AND currency=?2"
  ).bind(identity.userId,currency).first();
  const latest = await env.FINANCE_DB.prepare(
    "SELECT created_at,backup_type FROM finance_backups WHERE user_id=?1 AND currency=?2 ORDER BY created_at DESC LIMIT 1"
  ).bind(identity.userId,currency).first();
  return response({saved:!!profile,revision:Number(profile?.revision)||0,recordCount:Number(records?.count)||0,updatedAt:profile?.updated_at||null,lastBackup:latest||null},200,ALLOWED_ORIGIN);
}
export async function cleanupStaleStaging(env,now=Date.now()) {
  const cutoff=new Date(now-24*60*60*1000).toISOString();
  const results=await env.FINANCE_DB.batch([
    env.FINANCE_DB.prepare(
      "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,metadata_json) SELECT lower(hex(randomblob(16))),user_id,currency,'stale_staging_cleaned','finance_staging_uploads',json_object('uploads',COUNT(*),'cutoff',?1) FROM finance_staging_uploads WHERE created_at<?1 GROUP BY user_id,currency"
    ).bind(cutoff),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_record_staging WHERE upload_id IN (SELECT upload_id FROM finance_staging_uploads WHERE created_at<?1)"
    ).bind(cutoff),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_staging_uploads WHERE created_at<?1"
    ).bind(cutoff),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_sync_operations WHERE created_at<datetime('now','-90 days')"
    )
  ]);
  return {
    auditEvents:Number(results?.[0]?.meta?.changes)||0,
    deletedRecords:Number(results?.[1]?.meta?.changes)||0,
    deletedUploads:Number(results?.[2]?.meta?.changes)||0,
    deletedIdempotencyKeys:Number(results?.[3]?.meta?.changes)||0,
    cutoff
  };
}
export async function reconcileOrphanedFinanceRows(env,now=Date.now()) {
  const stagingCutoff=new Date(now-24*60*60*1000).toISOString();
  const backupCutoff=new Date(now-90*24*60*60*1000).toISOString();
  const statements=[
    // Preserve an owner-scoped audit trail before removing structurally orphaned rows.
    env.FINANCE_DB.prepare(
      "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,metadata_json) SELECT lower(hex(randomblob(16))),s.user_id,s.currency,'orphan_reconciled','finance_staging',json_object('records',COUNT(*)) FROM finance_record_staging s LEFT JOIN finance_staging_uploads u ON u.upload_id=s.upload_id WHERE u.upload_id IS NULL GROUP BY s.user_id,s.currency"
    ),
    env.FINANCE_DB.prepare(
      "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,metadata_json) SELECT lower(hex(randomblob(16))),r.user_id,r.currency,'orphan_reconciled','finance_records',json_object('records',COUNT(*)) FROM finance_records r LEFT JOIN finance_profiles p ON p.user_id=r.user_id AND p.currency=r.currency WHERE p.user_id IS NULL GROUP BY r.user_id,r.currency"
    ),
    env.FINANCE_DB.prepare(
      "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,metadata_json) SELECT lower(hex(randomblob(16))),u.user_id,u.currency,'orphan_reconciled','finance_staging_uploads',json_object('uploads',COUNT(*),'cutoff',?1) FROM finance_staging_uploads u LEFT JOIN finance_profiles p ON p.user_id=u.user_id AND p.currency=u.currency WHERE p.user_id IS NULL AND u.created_at<?1 GROUP BY u.user_id,u.currency"
    ).bind(stagingCutoff),
    env.FINANCE_DB.prepare(
      "INSERT INTO finance_audit_log(event_id,user_id,currency,event_type,entity_type,metadata_json) SELECT lower(hex(randomblob(16))),b.user_id,b.currency,'orphan_reconciled','finance_backups',json_object('automatic_backups',COUNT(*),'retention_days',90) FROM finance_backups b LEFT JOIN finance_profiles p ON p.user_id=b.user_id AND p.currency=b.currency WHERE p.user_id IS NULL AND b.backup_type='automatic' AND b.created_at<?1 GROUP BY b.user_id,b.currency"
    ).bind(backupCutoff),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_record_staging WHERE NOT EXISTS (SELECT 1 FROM finance_staging_uploads u WHERE u.upload_id=finance_record_staging.upload_id)"
    ),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_records WHERE NOT EXISTS (SELECT 1 FROM finance_profiles p WHERE p.user_id=finance_records.user_id AND p.currency=finance_records.currency)"
    ),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_staging_uploads WHERE created_at<?1 AND NOT EXISTS (SELECT 1 FROM finance_profiles p WHERE p.user_id=finance_staging_uploads.user_id AND p.currency=finance_staging_uploads.currency)"
    ).bind(stagingCutoff),
    env.FINANCE_DB.prepare(
      "DELETE FROM finance_backups WHERE created_at<?1 AND backup_type='automatic' AND NOT EXISTS (SELECT 1 FROM finance_profiles p WHERE p.user_id=finance_backups.user_id AND p.currency=finance_backups.currency)"
    ).bind(backupCutoff)
  ];
  const results=await env.FINANCE_DB.batch(statements);
  return {
    cutoffStaging:stagingCutoff,
    cutoffAutomaticBackups:backupCutoff,
    deletedStagingRecords:Number(results?.[4]?.meta?.changes)||0,
    deletedFinanceRecords:Number(results?.[5]?.meta?.changes)||0,
    deletedStagingUploads:Number(results?.[6]?.meta?.changes)||0,
    deletedAutomaticBackups:Number(results?.[7]?.meta?.changes)||0
  };
}
async function runScheduledBackups(env) {
  const profiles=await env.FINANCE_DB.prepare(
    "SELECT user_id,currency FROM finance_profiles WHERE revision>0 ORDER BY user_id,currency"
  ).all();
  const results={checked:0,created:0,failed:0};
  for(const row of profiles.results||[]){
    results.checked+=1;
    try{
      const key=await encryptionKey(env);
      const snapshot=await readProfile(env,row.user_id,row.currency,key);
      const backup=await maybeCreateDailyBackup(env,row.user_id,row.currency,snapshot,key);
      if(backup)results.created+=1;
      await env.FINANCE_DB.prepare(
        "DELETE FROM finance_backups WHERE user_id=?1 AND currency=?2 AND backup_type='automatic' AND created_at<datetime('now','-90 days')"
      ).bind(row.user_id,row.currency).run();
    }catch(error){
      results.failed+=1;
      console.error("Finance scheduled backup failed for one profile",{
        currency:row.currency,
        code:error?.name||"backup_error"
      });
    }
  }
  return results;
}

export async function route(request,env) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (request.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) return new Response(null,{status:403});
    return response({},204,origin);
  }
  if (origin && origin !== ALLOWED_ORIGIN) return response({error:"origin_not_allowed"},403,null);
  const path = url.pathname.replace(/\/+$/,"") || "/";
  if (path === "/health" && request.method === "GET") {
    try {
      await env.FINANCE_DB.prepare("SELECT 1").first();
      const schema = await env.FINANCE_DB.prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('finance_profiles','finance_records','finance_backups','finance_audit_log','finance_staging_uploads','finance_record_staging','finance_schema_migrations','finance_sync_operations','finance_write_leases','finance_write_conflicts')"
      ).all();
      const required = [
        "finance_profiles","finance_records","finance_backups","finance_audit_log",
        "finance_staging_uploads","finance_record_staging","finance_schema_migrations","finance_sync_operations",
        "finance_write_leases","finance_write_conflicts"
      ];
      const present = new Set((schema.results || []).map(row=>row.name));
      const missing = required.filter(name=>!present.has(name));
      const migration = await env.FINANCE_DB.prepare(
        "SELECT version FROM finance_schema_migrations ORDER BY version DESC LIMIT 1"
      ).first();
      await encryptionKey(env);
      const tokenVerification=typeof env.AUTH_TOKEN_SECRET==="string"&&env.AUTH_TOKEN_SECRET.length>=32?"ready":"missing";
      if (missing.length || migration?.version !== "2026_12_30_001" || tokenVerification!=="ready") {
        return response({
          ok:false,
          service:"SOUTHSTABR Finance API",
          database:"connected",
          schema:missing.length?"incomplete":"outdated",
          encryption:"ready",
          tokenVerification
        },503,origin);
      }
      return response({
        ok:true,
        service:"SOUTHSTABR Finance API",
        database:"connected",
        schema:"ready",
        encryption:"ready",
        tokenVerification,
        region:"ENAM"
      },200,origin);
    } catch {
      return response({
        ok:false,
        service:"SOUTHSTABR Finance API",
        database:"unavailable_or_not_ready"
      },503,origin);
    }
  }
  if (!path.startsWith("/v1/finance/")) return response({error:"not_found"},404,origin);
  const identity = await authenticate(request,env);
  if (!identity) return response({error:"unauthorized"},401,origin);
  const currency = getCurrency(request);
  if (!currency) return response({error:"unsupported_currency"},400,origin);
  if (path === "/v1/finance/profile" && request.method === "GET") {
    const snapshot = await readProfile(env,identity.userId,currency,await encryptionKey(env));
    return response(snapshot,200,origin);
  }
  if (path === "/v1/finance/profile" && request.method === "PUT") {
    return writeProfile(request,env,identity,currency);
  }
  if (path === "/v1/finance/status" && request.method === "GET") {
    return status(env,identity,currency);
  }
  if (path === "/v1/finance/backups" && request.method === "GET") {
    return listBackups(env,identity,currency);
  }
  if (path === "/v1/finance/backups" && request.method === "POST") {
    return createManualBackup(request,env,identity,currency);
  }
  const backupMatch = /^\/v1\/finance\/backups\/([a-f0-9-]{36})$/.exec(path);
  if (backupMatch && request.method === "GET") return readBackup(env,identity,currency,backupMatch[1]);
  return response({error:"not_found"},404,origin);
}
export default {
  async fetch(request,env) {
    try {
      return await route(request,env);
    } catch (error) {
      const status = Number(error?.status) >= 400 && Number(error?.status) <= 599 ? Number(error.status) : 500;
      return response({error:status===500?"finance_service_error":"request_error",message:status===500?"The Finance service could not complete this request.":error.message},status,request.headers.get("origin"));
    }
  },
  async scheduled(controller,env,context) {
    if(controller.cron==="*/15 * * * *"){
      context.waitUntil(cleanupStaleStaging(env).then(result=>{
        console.log("Finance stale staging cleanup completed",result);
      }).catch(error=>{
        console.error("Finance stale staging cleanup failed",{code:error?.name||"cleanup_error"});
      }));
      return;
    }
    context.waitUntil(runScheduledBackups(env).then(result=>{
      console.log("Finance scheduled backup run completed",result);
    }).catch(error=>{
      console.error("Finance scheduled backup run failed",{code:error?.name||"backup_error"});
    }));
    context.waitUntil(reconcileOrphanedFinanceRows(env).then(result=>{
      console.log("Finance orphan reconciliation completed",result);
    }).catch(error=>{
      console.error("Finance orphan reconciliation failed",{code:error?.name||"reconciliation_error"});
    }));
  }
};
