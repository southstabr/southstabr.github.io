export const AUDIT_SQL = Object.freeze({
  registrationCreated: `
    INSERT INTO public.audit_log(event_type,entity_type,entity_id,details)
    VALUES('checkout_created','user',$1,
      jsonb_build_object('plan_id',$2::text,'provider','stripe','provider_order_id',$3::text))
  `,
  renewalCheckoutCreated: `
    INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details)
    VALUES($1,'membership_renewal_checkout_created','subscription',$2,
      jsonb_build_object('plan_id',$3::text,'provider','stripe','provider_order_id',$4::text))
  `,
  paymentConfirmed: `
    INSERT INTO public.audit_log(event_type,entity_type,entity_id,details)
    VALUES('stripe_payment_confirmed','payment',$1,
      jsonb_build_object('provider','stripe','provider_order_id',$2::text,
        'checkout_session_id',$3::text,'payment_link_id',$4::text,'amount_cents',$5::bigint))
  `,
  systemOpened: `
    INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details)
    VALUES($1,'system_opened','system',$2,
      jsonb_build_object('system_code',$3::text))
  `,
});
