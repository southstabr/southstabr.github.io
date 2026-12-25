import { createPaymentHandlers } from "../modules/payment-flow.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../modules/payment-flow.mjs", import.meta.url), "utf8");

test("an already approved order authenticates only with its exact provider references",()=>{
  assert.match(source,/payment\.provider_transaction_id !== transactionNsu/);
  assert.match(source,/payment\.provider_invoice_slug !== invoiceSlug/);
  assert.match(source,/return \{ok:true,alreadyConfirmed:true,userId:payment\.user_id\}/);
});

test("webhook approval uses an independent InfinitePay status check",()=>{
  assert.match(source,/requestInfinitePayStatus\(orderNsu,transactionNsu,invoiceSlug\)/);
  assert.match(source,/result\.success !== true \|\| result\.paid !== true/);
  assert.match(source,/Number\(result\.amount\) !== Number\(payment\.amount_cents\)/);
});

test("payment return parameters cannot create a browser session without a matching checkout session",()=>{
  assert.match(source,/const browserSession = await getSessionForRequest\(req\)/);
  assert.match(source,/if \(!browserSession\)/);
  assert.match(source,/browserSession\.user_id !== result\.userId/);
  assert.match(source,/extendSession\(browserSession\.id\)/);
});

test("negative webhook changes entitlements only after provider verification",()=>{
  assert.match(source,/checked\?\.httpOk !== true \|\| result\.success !== true \|\| result\.paid !== false/);
  assert.match(source,/invoiceSlug,checked\)/);
  assert.match(source,/UPDATE public\.subscriptions SET status='canceled'/);
  assert.match(source,/processing_status/);
});


test("payment handler factory binds the browser session dependencies it calls",()=>{
  assert.match(source,/getSessionForRequest,extendSession/);
  assert.match(source,/const browserSession = await getSessionForRequest\(req\)/);
  assert.match(source,/await extendSession\(browserSession\.id\)/);
});


test("unsigned negative webhook events never revoke access based only on paid=false",()=>{
  assert.match(source,/negative_event_requires_manual_review/);
  assert.match(source,/processing_status='manual_review'/);
  assert.doesNotMatch(source,/applyNegativeInfinitePayEvent/);
  assert.doesNotMatch(source,/UPDATE public\\.subscriptions SET status='canceled'/);
});
