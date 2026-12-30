import test from "node:test";
import assert from "node:assert/strict";
import { stripeEventMatchesConfiguredMode } from "../modules/stripe-mode.mjs";

test("live credentials accept only live webhook events",()=>{
  assert.equal(stripeEventMatchesConfiguredMode({livemode:true},"sk_live_example"),true);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:false},"sk_live_example"),false);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:true},"rk_live_example"),true);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:false},"rk_live_example"),false);
});
test("test credentials accept only test webhook events",()=>{
  assert.equal(stripeEventMatchesConfiguredMode({livemode:false},"sk_test_example"),true);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:true},"sk_test_example"),false);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:false},"rk_test_example"),true);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:true},"rk_test_example"),false);
});
test("legacy live Payment Link webhooks work without an API key, but invalid keys and malformed mode fail closed",()=>{
  assert.equal(stripeEventMatchesConfiguredMode({livemode:true},""),true);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:false},""),false);
  assert.equal(stripeEventMatchesConfiguredMode({livemode:true},"not-a-secret"),false);
  assert.equal(stripeEventMatchesConfiguredMode({},""),false);
});
