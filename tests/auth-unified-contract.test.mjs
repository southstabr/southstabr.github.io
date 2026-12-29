import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const account=await readFile(new URL("../account/index.html",import.meta.url),"utf8");
const register=await readFile(new URL("../register/index.html",import.meta.url),"utf8");
const app=await readFile(new URL("../assets/js/auth/auth-app.mjs",import.meta.url),"utf8");
const css=await readFile(new URL("../assets/css/system/auth-unified.css",import.meta.url),"utf8");
test("account and register are entry routes to one shared authentication experience",()=>{
 for(const page of [account,register]){
  assert.match(page,/id="auth-app"/);
  assert.match(page,/assets\/js\/auth\/auth-app\.mjs/);
  assert.match(page,/assets\/css\/system\/auth-unified\.css/);
  assert.match(page,/assets\/brand\/star\.svg/);
  assert.match(page,/global-compatibility\.js/);
 }
 assert.equal(account,register);
 assert.doesNotMatch(account,/signin-form|register-form/);
});
test("authentication modes switch in place and cover login, individual registration, Family guests and recovery",()=>{
 for(const mode of ["login","register","guest","recover"])assert.ok(app.includes('"'+mode+'"')||app.includes('data-mode="'+mode+'"'));
 assert.match(app,/data-mode/);
 assert.match(app,/\/auth\/login/);
 assert.match(app,/\/checkout\/create/);
 assert.match(app,/\/account\/invitations\/register/);
 assert.match(app,/\/auth\/recovery\/reset/);
 assert.match(app,/termsAccepted/);
 assert.match(app,/privacyAccepted/);
});
test("Essential registration uses the server catalogue and waits for signed Stripe confirmation",()=>{
 assert.match(app,/essential-monthly/);
 assert.match(app,/is_purchasable===true/);
 assert.match(app,/\/payments\/current/);
 assert.match(app,/safeLink/);
 assert.match(app,/Opening Checkout is not proof of payment|signed payment confirmation/);
});
test("the unified auth surface remains responsive and retains only the shared preference header",()=>{
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(account,/class="access-header"/);
 assert.doesNotMatch(account,/dashboard-nav|header-username|signout-button/);
});

test("an existing account can authenticate and accept a Family invitation without creating a second identity",()=>{
 assert.match(app,/\/account\/invitations\/accept/);
 assert.match(app,/pendingInvitationCode/);
 assert.match(app,/Already have an account\? Sign in to accept the invitation/);
});


test("the redesigned account experience keeps the shared preference header and adds a responsive brand panel",()=>{
 assert.match(app,/auth-experience/);
 assert.match(app,/auth-story__steps/);
 assert.match(css,/auth-story__steps/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(account,/class="access-header"/);
});
test("payment status checks back off, pause in hidden tabs and remain manually available",()=>{
 assert.match(app,/pollDelay=5000/);
 assert.match(app,/Math\.min\(Math\.round\(pollDelay\*1\.7\),60000\)/);
 assert.match(app,/document\.visibilityState==="hidden"/);
 assert.match(app,/id="check-payment"/);
 assert.doesNotMatch(app,/setInterval\(\(\)=>void checkPayment\(\),5000\)/);
});
