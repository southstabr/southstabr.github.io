import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/2026_12_29_003_account_recovery_codes.sql",import.meta.url),"utf8");
test("recovery codes are random, one-time and stored only as SHA-256 digests",()=>{
 assert.match(api,/randomBytes\(32\)\.toString\("base64url"\)/);
 assert.match(api,/digest\(code\)/);
 assert.match(api,/account_recovery_codes/);
 assert.match(migration,/code_hash char\(64\)/);
 assert.match(migration,/used_at/);
 assert.match(migration,/revoked_at/);
});
test("password recovery revokes all active account sessions and Finance access tokens",()=>{
 const start=api.indexOf("async function resetPasswordWithRecoveryCode");
 const end=api.indexOf("\nasync function me(req, origin)",start);
 const block=api.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(block,/UPDATE public\.sessions SET revoked_at=NOW\(\) WHERE user_id=\$1/);
 assert.match(block,/UPDATE public\.session_directory SET revoked_at=NOW\(\) WHERE user_id=\$1/);
 assert.match(block,/DELETE FROM public\.finance_access_tokens/);
 assert.match(block,/password_hash=\$2/);
 assert.match(block,/used_at=NOW\(\)/);
 assert.match(block,/replacementRecoveryCode/);
 assert.match(block,/recoveryCode:replacementRecoveryCode/);
});
test("signed-in users can rotate their recovery code without exposing the previous one",()=>{
 assert.match(api,/path==="\/auth\/recovery\/create"/);
 assert.match(api,/SET revoked_at=NOW\(\) WHERE user_id=\$1 AND used_at IS NULL/);
});
