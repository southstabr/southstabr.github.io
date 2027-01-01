import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const admin=await readFile(new URL("../modules/admin-control.mjs",import.meta.url),"utf8");

test("customer sessions persist across browser restarts with a rolling 400-day idle window and no absolute-age cutoff",()=>{
 assert.match(api,/const SESSION_DAYS = 400;/);
 assert.match(api,/const SESSION_MAX_AGE = SESSION_DAYS \* 24 \* 60 \* 60;/);
 assert.doesNotMatch(api,/SESSION_ABSOLUTE_DAYS/);
 assert.doesNotMatch(api,/created_at>NOW\(\)-\(\$\d::int\*INTERVAL '1 day'\)/);
 assert.match(api,/expires_at<NOW\(\)\+INTERVAL '30 days'/);
 assert.match(api,/expires_at>NOW\(\)/);
 assert.match(api,/u\.role<>'admin'/);
});

test("customer session creation and renewal use parameterised rolling lifetimes and hashed device signals",()=>{
 assert.match(api,/INSERT INTO public\.sessions\(user_id,token_hash,expires_at,device_key_hash,user_agent_hash,client_ip_hash,last_seen_at\) VALUES\(\$1,\$2,NOW\(\)\+\(\$3::int\*INTERVAL '1 day'\),\$4,\$5,\$6,NOW\(\)\)/);
 assert.match(api,/UPDATE public\.sessions SET expires_at=NOW\(\)\+\(\$2::int\*INTERVAL '1 day'\) WHERE id=\$1 AND revoked_at IS NULL RETURNING expires_at,token_hash/);
 assert.match(api,/created_at>NOW\(\)-INTERVAL '90 days'/);
});

test("customer session revocation remains available to logout and account-security flows",()=>{
 assert.match(api,/UPDATE public\.sessions SET revoked_at=NOW\(\) WHERE token_hash=\$1 AND revoked_at IS NULL/);
 assert.match(api,/UPDATE public\.sessions SET revoked_at=NOW\(\) WHERE user_id=\$1 AND revoked_at IS NULL/);
 assert.match(api,/UPDATE public\.session_directory SET revoked_at=NOW\(\) WHERE user_id=\$1 AND revoked_at IS NULL/);
});

test("pending registration sessions remain limited to 48 hours and include device hashes",()=>{
 assert.match(api,/INSERT INTO public\.sessions\(user_id,token_hash,expires_at,device_key_hash,user_agent_hash,client_ip_hash,last_seen_at\) VALUES\(\$1,\$2,NOW\(\)\+INTERVAL '48 hours',\$3,\$4,\$5,NOW\(\)\)/);
});

test("administrator sessions retain their separate 30-minute idle and 12-hour absolute limits",()=>{
 assert.match(admin,/const IDLE_SECONDS = 30 \* 60;/);
 assert.match(admin,/const ABSOLUTE_SECONDS = 12 \* 60 \* 60;/);
 assert.match(admin,/idle_expires_at>NOW\(\) AND s\.absolute_expires_at>NOW\(\)/);
 assert.match(admin,/NOW\(\)\+INTERVAL '30 minutes',absolute_expires_at/);
});
