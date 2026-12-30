export function stripeEventMatchesConfiguredMode(event, secretKey = "") {
  const key=String(secretKey||"");
  if(/^(?:sk|rk)_test_[A-Za-z0-9]+$/.test(key))return event?.livemode===false;
  if(/^(?:sk|rk)_live_[A-Za-z0-9]+$/.test(key))return event?.livemode===true;
  return key.length===0&&event?.livemode===true;
}
