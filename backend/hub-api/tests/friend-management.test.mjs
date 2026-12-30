import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const moduleSource=await readFile(new URL("../modules/friend-management.mjs",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/2026_12_30_002_friend_relationships.sql",import.meta.url),"utf8");
const api=await readFile(new URL("../index.mjs",import.meta.url),"utf8");
const dashboard=await readFile(new URL("../../../assets/js/dashboard.js",import.meta.url),"utf8");
const html=await readFile(new URL("../../../dashboard/index.html",import.meta.url),"utf8");

test("friend relationships are separate from Family memberships and use central directory identities",()=>{
 assert.match(migration,/account_friend_requests/);
 assert.match(migration,/account_friendships/);
 assert.match(migration,/account_friend_favourites/);
 assert.match(moduleSource,/directoryPool/);
 assert.doesNotMatch(moduleSource,/account_memberships/);
 assert.doesNotMatch(moduleSource,/account_invitations/);
});
test("friend invitations are distinct from Family invitations and require explicit acceptance",()=>{
 assert.match(moduleSource,/status='pending'/);
 assert.match(moduleSource,/status='accepted'/);
 assert.match(moduleSource,/decision==="accept"/);
 assert.match(moduleSource,/decision==="decline"/);
 assert.match(moduleSource,/decision==="cancel"/);
});
test("Friend feature is read from each account's active plan entitlement",()=>{
 assert.match(moduleSource,/effectiveEntitlementUserId/);
 assert.match(moduleSource,/social\.friends/);
 assert.match(moduleSource,/friend_feature_not_included/);
 assert.match(moduleSource,/subscription_has_valid_entitlement/);
});
test("friend count is capped at ten on both sides and concurrent accepts lock both identities",()=>{
 assert.match(moduleSource,/const FRIEND_LIMIT=10/);
 assert.match(moduleSource,/lockPeople\(client,\[row\.requester_user_id,row\.recipient_user_id\]\)/);
 assert.match(moduleSource,/requesterCount>=FRIEND_LIMIT\|\|recipientCount>=FRIEND_LIMIT/);
 assert.match(moduleSource,/ORDER BY user_id FOR UPDATE/);
});
test("acceptance favourites both friends and lets each person manage favourites independently",()=>{
 assert.match(moduleSource,/VALUES\(\$1,\$2\),\(\$2,\$1\)/);
 assert.match(moduleSource,/async function setFavourite/);
 assert.match(moduleSource,/async function removeFriend/);
});
test("friend endpoints and dashboard section are wired",()=>{
 for(const route of ["/account/friends","/account/friends/requests","/account/friends/requests/accept","/account/friends/requests/decline","/account/friends/requests/cancel","/account/friends/favourites","/account/friends/remove","/account/profile/display-name"])assert.ok(api.includes(route),"missing "+route);
 assert.ok(html.includes('id="friend-management"'));
 assert.ok(dashboard.includes("/account/friends"));
 assert.ok(dashboard.includes("friendLimit:10")||dashboard.includes("friendLimit"));
});
