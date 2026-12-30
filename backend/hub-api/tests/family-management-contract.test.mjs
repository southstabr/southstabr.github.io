import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [api,moduleSource,dashboard,html,authApp,accountPage]=await Promise.all([
 readFile(new URL("../index.mjs",import.meta.url),"utf8"),
 readFile(new URL("../modules/family-management.mjs",import.meta.url),"utf8"),
 readFile(new URL("../../../assets/js/dashboard.js",import.meta.url),"utf8"),
 readFile(new URL("../../../dashboard/index.html",import.meta.url),"utf8"),
 readFile(new URL("../../../assets/js/auth/auth-app.mjs",import.meta.url),"utf8"),
 readFile(new URL("../../../account/index.html",import.meta.url),"utf8")
]);

test("Core exposes server-authoritative family lifecycle routes",()=>{
 for(const route of [
  "/account/family/members/permissions",
  "/account/family/leave",
  "/account/family/convert"
 ])assert.ok(api.includes(route),"Missing family route: "+route);
});
test("Guest removal retains identity and owned data while revoking sessions",()=>{
 assert.match(moduleSource,/await client\.query\("BEGIN"\)/);
 assert.match(moduleSource,/FOR UPDATE OF m,u/);
 assert.match(moduleSource,/DELETE FROM public\.account_memberships/);
 assert.match(moduleSource,/UPDATE public\.users SET account_type='individual'/);
 assert.match(moduleSource,/UPDATE public\.sessions SET revoked_at/);
 assert.match(moduleSource,/UPDATE public\.session_directory SET revoked_at/);
 assert.match(moduleSource,/identityPreserved:true/);
 assert.match(moduleSource,/dataPreserved:true/);
});
test("Self conversion does not create a replacement identity or transfer the family subscription",()=>{
 assert.match(moduleSource,/requestedAction/);
 assert.match(moduleSource,/subscriptionTransferred:false/);
 assert.match(moduleSource,/individualPlanAvailable/);
 assert.doesNotMatch(moduleSource,/INSERT INTO public\.users/);
 assert.doesNotMatch(moduleSource,/UPDATE public\.subscriptions/);
});
test("Product authorisation resolves only explicitly permitted active Family guests",()=>{
 assert.match(api,/permissions @> /);
 assert.match(api,/async function effectiveEntitlementUserId/);
});
test("Dashboard exposes owner management and guest self-service controls",()=>{
 assert.ok(html.includes('id="family-management"'));
 assert.ok(dashboard.includes("/account/family"));
 assert.ok(dashboard.includes("/account/family/invitations"));
 assert.ok(dashboard.includes("/account/family/members/permissions"));
 assert.ok(dashboard.includes("/account/family/remove"));
 assert.ok(dashboard.includes("/account/family/convert"));
 assert.ok(dashboard.includes('profile.user?.accountType!=="family_guest"'));
});

test("Family owners can override individual area keys without granting areas outside their plan",()=>{
 assert.match(moduleSource,/areaPermissions/);
 assert.match(moduleSource,/account_membership_area_permissions/);
 assert.match(moduleSource,/area_not_in_family_plan/);
 assert.match(moduleSource,/\["inherit","allow","deny","custom"\]/);
 assert.match(api,/area_permission\.decision/);
 assert.match(api,/family_area_disabled/);
 assert.match(dashboard,/family\.availableAreas/);
 assert.match(dashboard,/accessKey:area\.access_key/);
});
test("Invitation verification reports unavailable Family capacity before confirmation",()=>{
 assert.match(api,/AS active_guests/);
 assert.match(api,/Number\(result\.rows\[0\]\.active_guests\) >= Number\(result\.rows\[0\]\.family_seats\)/);
 assert.match(api,/availableSeats: Number\(result\.rows\[0\]\.family_seats\) - Number\(result\.rows\[0\]\.active_guests\)/);
});
test("Generated Family invitation links open the existing guest account flow",()=>{
 assert.ok(api.includes('/account/?mode=guest&code='));
 assert.ok(authApp.includes('pendingInvitationCode = params.get("code")'));
 assert.ok(authApp.includes('function guest()'));
 assert.ok(accountPage.includes('/assets/js/auth/auth-app.mjs'));
});

test("Family invitation revocation is atomic with its relationship audit event",()=>{
 const start=api.indexOf("async function revokeFamilyInvitation");
 const end=api.indexOf("async function verifyFamilyInvitation",start);
 const source=api.slice(start,end);
 assert.ok(start>=0&&end>start,"Family invitation revocation handler must exist");
 assert.match(source,/await client\.query\("BEGIN"\)/);
 assert.match(source,/FOR UPDATE/);
 assert.match(source,/status='revoked'/);
 assert.match(source,/account_relationship_history/);
 assert.match(source,/'invitation_revoked'/);
 assert.match(source,/await client\.query\("COMMIT"\)/);
 assert.match(source,/revokeDirectoryInvitation/);
});

test("Family invitation verification and registration use the shared IP rate limit",()=>{
 assert.match(api,/function familyInvitationAttemptKey\(req\)/);
 assert.match(api,/loginAttemptKey\("family-invitation",clientAddress\(req\)\)/);
 assert.match(api,/async function familyInvitationRateLimit\(req\)/);
 const verify=api.slice(api.indexOf("async function verifyFamilyInvitation"),api.indexOf("async function acceptFamilyInvitationForUser"));
 const registration=api.slice(api.indexOf("async function registerFamilyInvitation"),api.indexOf("let publicPlansCache"));
 assert.match(verify,/familyInvitationRateLimit\(req\)/);
 assert.match(verify,/recordLoginFailure\(attempt\.key\)/);
 assert.match(registration,/familyInvitationRateLimit\(req\)/);
 assert.match(registration,/recordLoginFailure\(invitationAttempt\.key\)/);
 assert.match(registration,/clearLoginFailures\(invitationAttempt\.key\)/);
});
