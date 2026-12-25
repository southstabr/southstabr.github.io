export const AUDIT_SQL = Object.freeze({
  registrationCreated: `
    INSERT INTO public.audit_log(event_type,entity_type,entity_id,details)
    VALUES('checkout_created','user',$1,
      jsonb_build_object('plan_id',$2::text,'provider','infinitepay','order_nsu',$3::text))
  `,
  renewalCheckoutCreated: `
    INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details)
    VALUES($1,'membership_renewal_checkout_created','subscription',$2,
      jsonb_build_object('plan_id',$3::text,'provider','infinitepay','order_nsu',$4::text))
  `,
  paymentConfirmed: `
    INSERT INTO public.audit_log(event_type,entity_type,entity_id,details)
    VALUES('infinitepay_payment_confirmed','payment',$1,
      jsonb_build_object('order_nsu',$2::text,'transaction_nsu',$3::text,
        'invoice_slug',$4::text,'amount',$5::bigint))
  `,
  systemOpened: `
    INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details)
    VALUES($1,'system_opened','system',$2,
      jsonb_build_object('system_code',$3::text))
  `,
});
