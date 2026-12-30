-- ACCOUNTS C canonical bootstrap snapshot. Static schema/catalogue only; no customer, session, subscription or payment records are copied.

BEGIN;

CREATE TABLE public.account_charge_events (id uuid DEFAULT gen_random_uuid() NOT NULL, provider character varying(20) NOT NULL, provider_event_id character varying(255) NOT NULL, event_type character varying(80) NOT NULL, charge_id uuid, payload_sha256 character(64) NOT NULL, processing_status character varying(24) DEFAULT 'received'::character varying NOT NULL, received_at timestamp with time zone DEFAULT now() NOT NULL, processed_at timestamp with time zone, result jsonb DEFAULT '{}'::jsonb NOT NULL);

CREATE TABLE public.account_charges (id uuid DEFAULT gen_random_uuid() NOT NULL, owner_user_id uuid NOT NULL, charge_type character varying(32) NOT NULL, status character varying(24) DEFAULT 'draft'::character varying NOT NULL, provider character varying(20) DEFAULT 'stripe'::character varying NOT NULL, provider_order_id character varying(150), checkout_session_id character varying(150), payment_intent_id character varying(150), idempotency_key character varying(150) NOT NULL, amount_cents bigint NOT NULL, currency character(3) DEFAULT 'BRL'::bpchar NOT NULL, checkout_url text, related_occurrence_id uuid, metadata jsonb DEFAULT '{}'::jsonb NOT NULL, due_at timestamp with time zone, created_at timestamp with time zone DEFAULT now() NOT NULL, paid_at timestamp with time zone, updated_at timestamp with time zone DEFAULT now() NOT NULL, provider_customer_id character varying(150), provider_product_id character varying(150), provider_price_id character varying(150), provider_payment_method character varying(40));

CREATE TABLE public.account_families (id uuid DEFAULT gen_random_uuid() NOT NULL, owner_user_id uuid NOT NULL, status character varying(20) DEFAULT 'active'::character varying NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.account_invitations (id uuid DEFAULT gen_random_uuid() NOT NULL, owner_user_id uuid NOT NULL, token_hash character(64) NOT NULL, status character varying(20) DEFAULT 'pending'::character varying NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, expires_at timestamp with time zone NOT NULL, accepted_by_user_id uuid, accepted_at timestamp with time zone, revoked_at timestamp with time zone);

CREATE TABLE public.account_memberships (id uuid DEFAULT gen_random_uuid() NOT NULL, owner_user_id uuid NOT NULL, member_user_id uuid NOT NULL, role character varying(20) DEFAULT 'guest'::character varying NOT NULL, status character varying(20) DEFAULT 'active'::character varying NOT NULL, invited_at timestamp with time zone DEFAULT now() NOT NULL, joined_at timestamp with time zone, removed_at timestamp with time zone, created_at timestamp with time zone DEFAULT now() NOT NULL, family_id uuid, permissions jsonb DEFAULT '["product_access"]'::jsonb NOT NULL);

CREATE TABLE public.account_occurrences (id uuid DEFAULT gen_random_uuid() NOT NULL, owner_user_id uuid NOT NULL, related_user_id uuid, occurrence_number smallint NOT NULL, occurrence_type character varying(40) NOT NULL, status character varying(24) DEFAULT 'recorded'::character varying NOT NULL, context jsonb DEFAULT '{}'::jsonb NOT NULL, detected_at timestamp with time zone DEFAULT now() NOT NULL, resolved_at timestamp with time zone, created_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.account_recovery_codes (id uuid DEFAULT gen_random_uuid() NOT NULL, user_id uuid NOT NULL, code_hash character(64) NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, used_at timestamp with time zone, revoked_at timestamp with time zone);

CREATE TABLE public.account_relationship_history (id uuid DEFAULT gen_random_uuid() NOT NULL, family_id uuid, owner_user_id uuid NOT NULL, member_user_id uuid, actor_user_id uuid, action character varying(32) NOT NULL, details jsonb DEFAULT '{}'::jsonb NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.account_session_events (id uuid DEFAULT gen_random_uuid() NOT NULL, owner_user_id uuid NOT NULL, user_id uuid, session_id uuid, device_key_hash character(64), event_type character varying(32) NOT NULL, context jsonb DEFAULT '{}'::jsonb NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.account_warnings (id uuid DEFAULT gen_random_uuid() NOT NULL, occurrence_id uuid NOT NULL, owner_user_id uuid NOT NULL, warning_level smallint NOT NULL, policy_version character varying(40) NOT NULL, state character varying(20) DEFAULT 'issued'::character varying NOT NULL, issued_at timestamp with time zone DEFAULT now() NOT NULL, acknowledged_at timestamp with time zone);

CREATE TABLE public.audit_log (id bigint GENERATED ALWAYS AS IDENTITY NOT NULL, actor_user_id uuid, event_type character varying(80) NOT NULL, entity_type character varying(40) NOT NULL, entity_id uuid, details jsonb DEFAULT '{}'::jsonb NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.auth_login_attempts (attempt_key character(64) NOT NULL, failures integer DEFAULT 0 NOT NULL, window_started_at timestamp with time zone DEFAULT now() NOT NULL, blocked_until timestamp with time zone, updated_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.billing_currencies (currency character(3) NOT NULL, provider character varying(20) DEFAULT 'stripe'::character varying NOT NULL, enabled boolean DEFAULT false NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.billing_customers (id uuid DEFAULT gen_random_uuid() NOT NULL, user_id uuid NOT NULL, provider character varying(20) DEFAULT 'stripe'::character varying NOT NULL, provider_customer_id character varying(150) NOT NULL, currency character(3) NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.finance_access_tokens (id uuid DEFAULT gen_random_uuid() NOT NULL, token_hash character(64) NOT NULL, user_id uuid NOT NULL, session_id uuid NOT NULL, scope character varying(40) DEFAULT 'finance:readwrite'::character varying NOT NULL, expires_at timestamp with time zone NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, last_used_at timestamp with time zone);

CREATE TABLE public.payment_events (id uuid DEFAULT gen_random_uuid() NOT NULL, provider character varying(40) NOT NULL, provider_event_id character varying(255) NOT NULL, payment_id uuid, event_type character varying(40) NOT NULL, processing_status character varying(24) DEFAULT 'received'::character varying NOT NULL, payload_sha256 character(64) NOT NULL, received_at timestamp with time zone DEFAULT now() NOT NULL, processed_at timestamp with time zone, result jsonb DEFAULT '{}'::jsonb NOT NULL);

CREATE TABLE public.payments (id uuid DEFAULT gen_random_uuid() NOT NULL, user_id uuid NOT NULL, subscription_id uuid, provider character varying(30) DEFAULT 'pix_manual'::character varying NOT NULL, provider_payment_id character varying(150) NOT NULL, amount_cents bigint NOT NULL, currency character(3) DEFAULT 'BRL'::bpchar NOT NULL, status character varying(20) DEFAULT 'pending_review'::character varying NOT NULL, due_at timestamp with time zone, paid_at timestamp with time zone, reviewed_at timestamp with time zone, reviewed_by uuid, rejection_reason text, created_at timestamp with time zone DEFAULT now() NOT NULL, provider_order_id character varying(150), provider_transaction_id character varying(150), provider_invoice_slug character varying(150), checkout_url text, provider_capture_method character varying(40), provider_paid_amount_cents bigint, provider_receipt_url text, payment_confirmed_at timestamp with time zone, checkout_attempted_at timestamp with time zone, provider_customer_id character varying(150), provider_product_id character varying(150), provider_price_id character varying(150));

CREATE TABLE public.plan_change_requests (id uuid DEFAULT gen_random_uuid() NOT NULL, user_id uuid NOT NULL, current_subscription_id uuid NOT NULL, requested_plan_id uuid NOT NULL, fee_amount_cents bigint, fee_currency character(3) DEFAULT 'BRL'::bpchar NOT NULL, status character varying(28) DEFAULT 'requested'::character varying NOT NULL, charge_id uuid, created_at timestamp with time zone DEFAULT now() NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL, confirmed_at timestamp with time zone, completed_at timestamp with time zone);

CREATE TABLE public.plan_feature_values (plan_id uuid NOT NULL, product_code character varying(30) NOT NULL, feature_code character varying(80) NOT NULL, feature_value jsonb NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.plan_system_access (plan_id uuid NOT NULL, system_id uuid NOT NULL);

CREATE TABLE public.plans (id uuid DEFAULT gen_random_uuid() NOT NULL, code character varying(40) NOT NULL, name character varying(100) NOT NULL, description text, price_cents bigint, currency character(3) DEFAULT 'BRL'::bpchar NOT NULL, billing_interval character varying(20) NOT NULL, is_active boolean DEFAULT true NOT NULL, sort_order integer DEFAULT 0 NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, tier_code character varying(50) NOT NULL, family_seats integer DEFAULT 0 NOT NULL, is_purchasable boolean DEFAULT false NOT NULL, stripe_product_id character varying(150), stripe_price_id character varying(150));

CREATE TABLE public.schema_migrations (version character varying(80) NOT NULL, description text NOT NULL, applied_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.sessions (id uuid DEFAULT gen_random_uuid() NOT NULL, user_id uuid NOT NULL, token_hash character(64) NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, expires_at timestamp with time zone NOT NULL, revoked_at timestamp with time zone, device_key_hash character(64), user_agent_hash character(64), client_ip_hash character(64), last_seen_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.subscription_grants (id uuid DEFAULT gen_random_uuid() NOT NULL, subscription_id uuid NOT NULL, grant_type character varying(32) NOT NULL, reason character varying(240) NOT NULL, granted_by character varying(80) NOT NULL, starts_at timestamp with time zone DEFAULT now() NOT NULL, ends_at timestamp with time zone NOT NULL, revoked_at timestamp with time zone, created_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.subscription_replacements (new_subscription_id uuid NOT NULL, previous_subscription_id uuid NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, activated_at timestamp with time zone);

CREATE TABLE public.subscriptions (id uuid DEFAULT gen_random_uuid() NOT NULL, user_id uuid NOT NULL, plan_id uuid NOT NULL, status character varying(20) DEFAULT 'pending_review'::character varying NOT NULL, price_cents bigint NOT NULL, currency character(3) DEFAULT 'BRL'::bpchar NOT NULL, starts_at timestamp with time zone, current_period_start timestamp with time zone, current_period_end timestamp with time zone, cancel_at_period_end boolean DEFAULT false NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.systems (id uuid DEFAULT gen_random_uuid() NOT NULL, code character varying(40) NOT NULL, name character varying(100) NOT NULL, description text, is_active boolean DEFAULT true NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL);

CREATE TABLE public.terms_acceptances (id bigint GENERATED ALWAYS AS IDENTITY NOT NULL, user_id uuid NOT NULL, terms_version character varying(30) NOT NULL, privacy_version character varying(30) NOT NULL, accepted_at timestamp with time zone DEFAULT now() NOT NULL, acceptance_source character varying(40) NOT NULL);

CREATE TABLE public.users (id uuid DEFAULT gen_random_uuid() NOT NULL, username character varying(50) NOT NULL, password_hash text NOT NULL, role character varying(20) DEFAULT 'customer'::character varying NOT NULL, status character varying(20) DEFAULT 'pending'::character varying NOT NULL, created_at timestamp with time zone DEFAULT now() NOT NULL, updated_at timestamp with time zone DEFAULT now() NOT NULL, last_login_at timestamp with time zone, preferred_language character varying(5), preferred_language_updated_at timestamp with time zone, preferred_theme character varying(5) DEFAULT 'light'::character varying NOT NULL, preferred_theme_updated_at timestamp with time zone, username_normalized character varying(50) NOT NULL, account_type character varying(24) DEFAULT 'individual'::character varying NOT NULL);

ALTER TABLE public.account_charge_events ADD CONSTRAINT account_charge_events_pkey PRIMARY KEY (id);

ALTER TABLE public.account_charge_events ADD CONSTRAINT account_charge_events_provider_provider_event_id_key UNIQUE (provider, provider_event_id);

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_idempotency_key_key UNIQUE (idempotency_key);

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_pkey PRIMARY KEY (id);

ALTER TABLE public.account_families ADD CONSTRAINT account_families_owner_user_id_key UNIQUE (owner_user_id);

ALTER TABLE public.account_families ADD CONSTRAINT account_families_pkey PRIMARY KEY (id);

ALTER TABLE public.account_invitations ADD CONSTRAINT account_invitations_pkey PRIMARY KEY (id);

ALTER TABLE public.account_invitations ADD CONSTRAINT account_invitations_token_hash_key UNIQUE (token_hash);

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_member_user_id_key UNIQUE (member_user_id);

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_pkey PRIMARY KEY (id);

ALTER TABLE public.account_occurrences ADD CONSTRAINT account_occurrences_pkey PRIMARY KEY (id);

ALTER TABLE public.account_recovery_codes ADD CONSTRAINT account_recovery_codes_code_hash_key UNIQUE (code_hash);

ALTER TABLE public.account_recovery_codes ADD CONSTRAINT account_recovery_codes_pkey PRIMARY KEY (id);

ALTER TABLE public.account_relationship_history ADD CONSTRAINT account_relationship_history_pkey PRIMARY KEY (id);

ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_pkey PRIMARY KEY (id);

ALTER TABLE public.account_warnings ADD CONSTRAINT account_warnings_occurrence_id_key UNIQUE (occurrence_id);

ALTER TABLE public.account_warnings ADD CONSTRAINT account_warnings_pkey PRIMARY KEY (id);

ALTER TABLE public.audit_log ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id);

ALTER TABLE public.auth_login_attempts ADD CONSTRAINT auth_login_attempts_pkey PRIMARY KEY (attempt_key);

ALTER TABLE public.billing_currencies ADD CONSTRAINT billing_currencies_pkey PRIMARY KEY (currency);

ALTER TABLE public.billing_customers ADD CONSTRAINT billing_customers_pkey PRIMARY KEY (id);

ALTER TABLE public.billing_customers ADD CONSTRAINT billing_customers_provider_provider_customer_id_key UNIQUE (provider, provider_customer_id);

ALTER TABLE public.finance_access_tokens ADD CONSTRAINT finance_access_tokens_pkey PRIMARY KEY (id);

ALTER TABLE public.finance_access_tokens ADD CONSTRAINT finance_access_tokens_token_hash_key UNIQUE (token_hash);

ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_pkey PRIMARY KEY (id);

ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_provider_event_unique UNIQUE (provider, provider_event_id);

ALTER TABLE public.payments ADD CONSTRAINT payments_pkey PRIMARY KEY (id);

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_pkey PRIMARY KEY (id);

ALTER TABLE public.plan_feature_values ADD CONSTRAINT plan_feature_values_pkey PRIMARY KEY (plan_id, product_code, feature_code);

ALTER TABLE public.plan_system_access ADD CONSTRAINT plan_system_access_pkey PRIMARY KEY (plan_id, system_id);

ALTER TABLE public.plans ADD CONSTRAINT plans_code_key UNIQUE (code);

ALTER TABLE public.plans ADD CONSTRAINT plans_pkey PRIMARY KEY (id);

ALTER TABLE public.schema_migrations ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);

ALTER TABLE public.sessions ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);

ALTER TABLE public.sessions ADD CONSTRAINT sessions_token_hash_key UNIQUE (token_hash);

ALTER TABLE public.subscription_grants ADD CONSTRAINT subscription_grants_one_per_subscription UNIQUE (subscription_id);

ALTER TABLE public.subscription_grants ADD CONSTRAINT subscription_grants_pkey PRIMARY KEY (id);

ALTER TABLE public.subscription_replacements ADD CONSTRAINT subscription_replacements_pkey PRIMARY KEY (new_subscription_id);

ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);

ALTER TABLE public.systems ADD CONSTRAINT systems_code_key UNIQUE (code);

ALTER TABLE public.systems ADD CONSTRAINT systems_pkey PRIMARY KEY (id);

ALTER TABLE public.terms_acceptances ADD CONSTRAINT terms_acceptances_pkey PRIMARY KEY (id);

ALTER TABLE public.terms_acceptances ADD CONSTRAINT terms_acceptances_user_id_terms_version_privacy_version_key UNIQUE (user_id, terms_version, privacy_version);

ALTER TABLE public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE public.account_charge_events ADD CONSTRAINT account_charge_events_processing_status_check CHECK (((processing_status)::text = ANY ((ARRAY['received'::character varying, 'processed'::character varying, 'ignored'::character varying, 'failed'::character varying, 'manual_review'::character varying])::text[])));

ALTER TABLE public.account_charge_events ADD CONSTRAINT account_charge_events_provider_check CHECK (((provider)::text = 'stripe'::text));

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_amount_cents_check CHECK ((amount_cents > 0));

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_charge_type_check CHECK (((charge_type)::text = ANY ((ARRAY['plan_change_fee'::character varying, 'penalty'::character varying, 'other'::character varying])::text[])));

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_provider_check CHECK (((provider)::text = 'stripe'::text));

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'awaiting_payment'::character varying, 'paid'::character varying, 'failed'::character varying, 'cancelled'::character varying, 'refunded'::character varying, 'overdue'::character varying, 'manual_review'::character varying])::text[])));

ALTER TABLE public.account_families ADD CONSTRAINT account_families_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'suspended'::character varying, 'closed'::character varying])::text[])));

ALTER TABLE public.account_invitations ADD CONSTRAINT account_invitations_check CHECK ((expires_at > created_at));

ALTER TABLE public.account_invitations ADD CONSTRAINT account_invitations_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'accepted'::character varying, 'revoked'::character varying, 'expired'::character varying])::text[])));

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_check CHECK ((owner_user_id <> member_user_id));

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_permissions_array CHECK ((jsonb_typeof(permissions) = 'array'::text));

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_role_check CHECK (((role)::text = 'guest'::text));

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'suspended'::character varying, 'removed'::character varying])::text[])));

ALTER TABLE public.account_occurrences ADD CONSTRAINT account_occurrences_occurrence_number_check CHECK (((occurrence_number >= 1) AND (occurrence_number <= 4)));

ALTER TABLE public.account_occurrences ADD CONSTRAINT account_occurrences_occurrence_type_check CHECK (((occurrence_type)::text = 'simultaneous_profile_use'::text));

ALTER TABLE public.account_occurrences ADD CONSTRAINT account_occurrences_status_check CHECK (((status)::text = ANY ((ARRAY['recorded'::character varying, 'warning_issued'::character varying, 'penalty_pending'::character varying, 'resolved'::character varying, 'void'::character varying])::text[])));

ALTER TABLE public.account_relationship_history ADD CONSTRAINT account_relationship_history_action_check CHECK (((action)::text = ANY ((ARRAY['family_created'::character varying, 'guest_invited'::character varying, 'guest_joined'::character varying, 'guest_removed'::character varying, 'guest_left'::character varying, 'guest_suspended'::character varying, 'guest_restored'::character varying, 'ownership_changed'::character varying])::text[])));

ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_event_type_check CHECK (((event_type)::text = ANY ((ARRAY['session_started'::character varying, 'session_ended'::character varying, 'concurrent_use_detected'::character varying, 'session_revoked'::character varying, 'warning_issued'::character varying, 'penalty_created'::character varying])::text[])));

ALTER TABLE public.account_warnings ADD CONSTRAINT account_warnings_state_check CHECK (((state)::text = ANY ((ARRAY['issued'::character varying, 'acknowledged'::character varying, 'withdrawn'::character varying])::text[])));

ALTER TABLE public.account_warnings ADD CONSTRAINT account_warnings_warning_level_check CHECK (((warning_level >= 1) AND (warning_level <= 3)));

ALTER TABLE public.auth_login_attempts ADD CONSTRAINT auth_login_attempts_failures_check CHECK ((failures >= 0));

ALTER TABLE public.billing_currencies ADD CONSTRAINT billing_currencies_provider_check CHECK (((provider)::text = 'stripe'::text));

ALTER TABLE public.billing_customers ADD CONSTRAINT billing_customers_provider_check CHECK (((provider)::text = 'stripe'::text));

ALTER TABLE public.finance_access_tokens ADD CONSTRAINT finance_access_tokens_scope_check CHECK (((scope)::text = 'finance:readwrite'::text));

ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_processing_status_check CHECK (((processing_status)::text = ANY ((ARRAY['received'::character varying, 'processed'::character varying, 'ignored'::character varying, 'failed'::character varying, 'manual_review'::character varying])::text[])));

ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_provider_stripe_only CHECK (((provider)::text = 'stripe'::text)) NOT VALID NOT VALID;

ALTER TABLE public.payments ADD CONSTRAINT payments_positive_amount CHECK ((amount_cents > 0));

ALTER TABLE public.payments ADD CONSTRAINT payments_provider_stripe_only CHECK (((provider)::text = 'stripe'::text)) NOT VALID NOT VALID;

ALTER TABLE public.payments ADD CONSTRAINT payments_review_consistency CHECK (((((status)::text = 'rejected'::text) AND (reviewed_at IS NOT NULL) AND (rejection_reason IS NOT NULL)) OR ((status)::text <> 'rejected'::text)));

ALTER TABLE public.payments ADD CONSTRAINT payments_valid_currency CHECK ((currency = 'BRL'::bpchar));

ALTER TABLE public.payments ADD CONSTRAINT payments_valid_status CHECK (((status)::text = ANY ((ARRAY['pending_review'::character varying, 'approved'::character varying, 'rejected'::character varying, 'refunded'::character varying, 'disputed'::character varying, 'expired'::character varying])::text[])));

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_fee_amount_cents_check CHECK (((fee_amount_cents IS NULL) OR (fee_amount_cents > 0)));

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_status_check CHECK (((status)::text = ANY ((ARRAY['requested'::character varying, 'awaiting_confirmation'::character varying, 'awaiting_payment'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'expired'::character varying])::text[])));

ALTER TABLE public.plans ADD CONSTRAINT plans_active_price_required CHECK (((NOT is_active) OR (price_cents IS NOT NULL)));

ALTER TABLE public.plans ADD CONSTRAINT plans_family_seats_check CHECK (((family_seats >= 0) AND (family_seats <= 20)));

ALTER TABLE public.plans ADD CONSTRAINT plans_positive_price CHECK (((price_cents IS NULL) OR (price_cents >= 100)));

ALTER TABLE public.plans ADD CONSTRAINT plans_subscription_only CHECK (((billing_interval)::text = ANY ((ARRAY['monthly'::character varying, 'yearly'::character varying])::text[])));

ALTER TABLE public.plans ADD CONSTRAINT plans_valid_currency CHECK ((currency = 'BRL'::bpchar));

ALTER TABLE public.subscription_grants ADD CONSTRAINT subscription_grants_grant_type_check CHECK (((grant_type)::text = ANY ((ARRAY['complimentary'::character varying, 'promotion'::character varying, 'support'::character varying])::text[])));

ALTER TABLE public.subscription_grants ADD CONSTRAINT subscription_grants_reason_check CHECK (((length(btrim((reason)::text)) >= 8) AND (length(btrim((reason)::text)) <= 240)));

ALTER TABLE public.subscription_grants ADD CONSTRAINT subscription_grants_valid_period CHECK ((ends_at > starts_at));

ALTER TABLE public.subscription_replacements ADD CONSTRAINT subscription_replacements_check CHECK ((new_subscription_id <> previous_subscription_id));

ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_positive_price CHECK ((price_cents > 0));

ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_valid_currency CHECK ((currency = 'BRL'::bpchar));

ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_valid_status CHECK (((status)::text = ANY ((ARRAY['pending_review'::character varying, 'active'::character varying, 'past_due'::character varying, 'canceled'::character varying, 'expired'::character varying])::text[])));

ALTER TABLE public.users ADD CONSTRAINT users_account_type_check CHECK (((account_type)::text = ANY ((ARRAY['individual'::character varying, 'family_owner'::character varying, 'family_guest'::character varying])::text[])));

ALTER TABLE public.users ADD CONSTRAINT users_preferred_language_check CHECK (((preferred_language IS NULL) OR ((preferred_language)::text = ANY ((ARRAY['pt-BR'::character varying, 'es-AR'::character varying, 'en-CA'::character varying])::text[]))));

ALTER TABLE public.users ADD CONSTRAINT users_preferred_theme_check CHECK (((preferred_theme)::text = ANY ((ARRAY['light'::character varying, 'dark'::character varying])::text[])));

ALTER TABLE public.users ADD CONSTRAINT users_username_length CHECK (((char_length((username)::text) >= 3) AND (char_length((username)::text) <= 50)));

ALTER TABLE public.users ADD CONSTRAINT users_valid_role CHECK (((role)::text = ANY ((ARRAY['customer'::character varying, 'admin'::character varying])::text[])));

ALTER TABLE public.users ADD CONSTRAINT users_valid_status CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'active'::character varying, 'blocked'::character varying])::text[])));

ALTER TABLE public.account_charge_events ADD CONSTRAINT account_charge_events_charge_id_fkey FOREIGN KEY (charge_id) REFERENCES account_charges(id) ON DELETE RESTRICT;

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_currency_fkey FOREIGN KEY (currency) REFERENCES billing_currencies(currency);

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.account_charges ADD CONSTRAINT account_charges_related_occurrence_id_fkey FOREIGN KEY (related_occurrence_id) REFERENCES account_occurrences(id) ON DELETE RESTRICT;

ALTER TABLE public.account_families ADD CONSTRAINT account_families_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.account_invitations ADD CONSTRAINT account_invitations_accepted_by_user_id_fkey FOREIGN KEY (accepted_by_user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE public.account_invitations ADD CONSTRAINT account_invitations_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_family_id_fkey FOREIGN KEY (family_id) REFERENCES account_families(id) ON DELETE CASCADE;

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_member_user_id_fkey FOREIGN KEY (member_user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE public.account_memberships ADD CONSTRAINT account_memberships_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE public.account_occurrences ADD CONSTRAINT account_occurrences_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.account_occurrences ADD CONSTRAINT account_occurrences_related_user_id_fkey FOREIGN KEY (related_user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE public.account_recovery_codes ADD CONSTRAINT account_recovery_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE public.account_relationship_history ADD CONSTRAINT account_relationship_history_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE public.account_relationship_history ADD CONSTRAINT account_relationship_history_family_id_fkey FOREIGN KEY (family_id) REFERENCES account_families(id) ON DELETE SET NULL;

ALTER TABLE public.account_relationship_history ADD CONSTRAINT account_relationship_history_member_user_id_fkey FOREIGN KEY (member_user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE public.account_relationship_history ADD CONSTRAINT account_relationship_history_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_session_id_fkey FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL;

ALTER TABLE public.account_session_events ADD CONSTRAINT account_session_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE public.account_warnings ADD CONSTRAINT account_warnings_occurrence_id_fkey FOREIGN KEY (occurrence_id) REFERENCES account_occurrences(id) ON DELETE RESTRICT;

ALTER TABLE public.account_warnings ADD CONSTRAINT account_warnings_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.audit_log ADD CONSTRAINT audit_log_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.billing_customers ADD CONSTRAINT billing_customers_currency_fkey FOREIGN KEY (currency) REFERENCES billing_currencies(currency);

ALTER TABLE public.billing_customers ADD CONSTRAINT billing_customers_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.finance_access_tokens ADD CONSTRAINT finance_access_tokens_session_id_fkey FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE;

ALTER TABLE public.finance_access_tokens ADD CONSTRAINT finance_access_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT;

ALTER TABLE public.payments ADD CONSTRAINT payments_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.payments ADD CONSTRAINT payments_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE RESTRICT;

ALTER TABLE public.payments ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_charge_id_fkey FOREIGN KEY (charge_id) REFERENCES account_charges(id) ON DELETE RESTRICT;

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_current_subscription_id_fkey FOREIGN KEY (current_subscription_id) REFERENCES subscriptions(id) ON DELETE RESTRICT;

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_requested_plan_id_fkey FOREIGN KEY (requested_plan_id) REFERENCES plans(id) ON DELETE RESTRICT;

ALTER TABLE public.plan_change_requests ADD CONSTRAINT plan_change_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.plan_feature_values ADD CONSTRAINT plan_feature_values_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE;

ALTER TABLE public.plan_system_access ADD CONSTRAINT plan_system_access_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE;

ALTER TABLE public.plan_system_access ADD CONSTRAINT plan_system_access_system_id_fkey FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE RESTRICT;

ALTER TABLE public.sessions ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE public.subscription_grants ADD CONSTRAINT subscription_grants_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE RESTRICT;

ALTER TABLE public.subscription_replacements ADD CONSTRAINT subscription_replacements_new_subscription_id_fkey FOREIGN KEY (new_subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE;

ALTER TABLE public.subscription_replacements ADD CONSTRAINT subscription_replacements_previous_subscription_id_fkey FOREIGN KEY (previous_subscription_id) REFERENCES subscriptions(id) ON DELETE RESTRICT;

ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT;

ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE public.terms_acceptances ADD CONSTRAINT terms_acceptances_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

CREATE INDEX account_charges_owner_status_idx ON public.account_charges USING btree (owner_user_id, status, created_at DESC);

CREATE UNIQUE INDEX account_charges_provider_order_unique ON public.account_charges USING btree (provider, provider_order_id) WHERE (provider_order_id IS NOT NULL);

CREATE INDEX account_families_status_idx ON public.account_families USING btree (status, updated_at DESC);

CREATE INDEX account_invitations_owner_status_idx ON public.account_invitations USING btree (owner_user_id, status, expires_at);

CREATE INDEX account_memberships_family_status_idx ON public.account_memberships USING btree (family_id, status);

CREATE INDEX account_memberships_owner_status_idx ON public.account_memberships USING btree (owner_user_id, status);

CREATE INDEX account_occurrences_owner_idx ON public.account_occurrences USING btree (owner_user_id, detected_at DESC);

CREATE UNIQUE INDEX account_recovery_codes_one_active_idx ON public.account_recovery_codes USING btree (user_id) WHERE ((used_at IS NULL) AND (revoked_at IS NULL));

CREATE INDEX account_recovery_codes_user_created_idx ON public.account_recovery_codes USING btree (user_id, created_at DESC);

CREATE INDEX account_relationship_history_owner_idx ON public.account_relationship_history USING btree (owner_user_id, created_at DESC);

CREATE INDEX account_session_events_owner_idx ON public.account_session_events USING btree (owner_user_id, created_at DESC);

CREATE INDEX account_warnings_owner_idx ON public.account_warnings USING btree (owner_user_id, issued_at DESC);

CREATE INDEX audit_log_actor_created_idx ON public.audit_log USING btree (actor_user_id, created_at DESC);

CREATE INDEX audit_log_created_idx ON public.audit_log USING btree (created_at DESC);

CREATE INDEX auth_login_attempts_updated_idx ON public.auth_login_attempts USING btree (updated_at);

CREATE INDEX billing_customers_user_currency_idx ON public.billing_customers USING btree (user_id, provider, currency, created_at DESC);

CREATE INDEX finance_access_tokens_expiry_idx ON public.finance_access_tokens USING btree (expires_at);

CREATE INDEX finance_access_tokens_session_idx ON public.finance_access_tokens USING btree (session_id, expires_at DESC);

CREATE INDEX finance_access_tokens_user_idx ON public.finance_access_tokens USING btree (user_id, expires_at DESC);

CREATE INDEX payment_events_payment_received_idx ON public.payment_events USING btree (payment_id, received_at DESC);

CREATE INDEX payment_events_status_received_idx ON public.payment_events USING btree (processing_status, received_at DESC);

CREATE INDEX payments_pending_due_idx ON public.payments USING btree (due_at) WHERE ((status)::text = 'pending_review'::text);

CREATE UNIQUE INDEX payments_pix_transaction_unique ON public.payments USING btree (lower(btrim((provider_payment_id)::text))) WHERE ((provider)::text = 'pix_manual'::text);

CREATE UNIQUE INDEX payments_provider_order_unique ON public.payments USING btree (provider_order_id) WHERE (provider_order_id IS NOT NULL);

CREATE UNIQUE INDEX payments_provider_transaction_unique ON public.payments USING btree (provider_transaction_id) WHERE (provider_transaction_id IS NOT NULL);

CREATE INDEX payments_status_idx ON public.payments USING btree (status);

CREATE INDEX payments_subscription_idx ON public.payments USING btree (subscription_id);

CREATE INDEX payments_user_idx ON public.payments USING btree (user_id);

CREATE INDEX payments_user_provider_status_created_idx ON public.payments USING btree (user_id, provider, status, created_at DESC);

CREATE INDEX plan_change_requests_user_idx ON public.plan_change_requests USING btree (user_id, created_at DESC);

CREATE UNIQUE INDEX plans_stripe_price_unique ON public.plans USING btree (stripe_price_id) WHERE (stripe_price_id IS NOT NULL);

CREATE UNIQUE INDEX plans_stripe_product_unique ON public.plans USING btree (stripe_product_id) WHERE (stripe_product_id IS NOT NULL);

CREATE INDEX sessions_device_seen_idx ON public.sessions USING btree (device_key_hash, last_seen_at DESC) WHERE (revoked_at IS NULL);

CREATE INDEX sessions_expiry_idx ON public.sessions USING btree (expires_at);

CREATE INDEX sessions_user_idx ON public.sessions USING btree (user_id);

CREATE INDEX subscription_grants_active_lookup_idx ON public.subscription_grants USING btree (subscription_id, starts_at, ends_at) WHERE (revoked_at IS NULL);

CREATE INDEX subscription_replacements_previous_idx ON public.subscription_replacements USING btree (previous_subscription_id);

CREATE INDEX subscriptions_status_idx ON public.subscriptions USING btree (status);

CREATE INDEX subscriptions_user_idx ON public.subscriptions USING btree (user_id);

CREATE INDEX subscriptions_user_status_period_idx ON public.subscriptions USING btree (user_id, status, current_period_end DESC, created_at DESC);

CREATE UNIQUE INDEX users_username_normalized_unique ON public.users USING btree (username_normalized);

CREATE UNIQUE INDEX users_username_unique ON public.users USING btree (lower((username)::text));

CREATE OR REPLACE FUNCTION public.subscription_has_valid_entitlement(p_subscription_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.payments pay
      WHERE pay.subscription_id = p_subscription_id
        AND pay.status = 'approved'
    )
    OR EXISTS (
      SELECT 1
      FROM public.subscription_grants grant_record
      WHERE grant_record.subscription_id = p_subscription_id
        AND grant_record.revoked_at IS NULL
        AND grant_record.starts_at <= NOW()
        AND grant_record.ends_at > NOW()
    );
$function$
;

INSERT INTO public.plans ("id","code","name","description","price_cents","currency","billing_interval","is_active","sort_order","created_at","tier_code","family_seats","is_purchasable","stripe_product_id","stripe_price_id") VALUES ('c58997d7-4689-41e4-81a1-19df38cfe072','essential-monthly','Essential','Access to Essential for 30 days after a one-time payment.','1500','BRL','monthly',TRUE,1,'2026-12-25T19:24:07.910Z','essential',0,TRUE,'prod_VtUsNhqXnqXZNx','price_1Urht4RjnjJqSnyY4CY6OlM0');

INSERT INTO public.plans ("id","code","name","description","price_cents","currency","billing_interval","is_active","sort_order","created_at","tier_code","family_seats","is_purchasable","stripe_product_id","stripe_price_id") VALUES ('e2b0e061-ff59-404c-a87f-32e413b9c7b9','plus-monthly','Plus','Access to the Plus membership. Not currently available for purchase.','2500','BRL','monthly',TRUE,2,'2026-12-25T19:32:51.761Z','plus',0,FALSE,NULL,NULL);

INSERT INTO public.plans ("id","code","name","description","price_cents","currency","billing_interval","is_active","sort_order","created_at","tier_code","family_seats","is_purchasable","stripe_product_id","stripe_price_id") VALUES ('efe1df55-645a-4953-b351-621166221172','premium-monthly','Premium','Full individual access to all 20 individual Southstabr areas.','4000','BRL','monthly',TRUE,3,'2026-12-26T15:51:26.794Z','premium',0,FALSE,NULL,NULL);

INSERT INTO public.plans ("id","code","name","description","price_cents","currency","billing_interval","is_active","sort_order","created_at","tier_code","family_seats","is_purchasable","stripe_product_id","stripe_price_id") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','family-premium-monthly','Family Premium','25 Southstabr areas, including 20 shared individual areas and 5 Family-exclusive areas. Includes up to 2 additional guest accounts, excluding the paying owner (3 people total).','5500','BRL','monthly',TRUE,4,'2026-12-26T15:10:01.129Z','family-premium',2,FALSE,NULL,NULL);

INSERT INTO public.plans ("id","code","name","description","price_cents","currency","billing_interval","is_active","sort_order","created_at","tier_code","family_seats","is_purchasable","stripe_product_id","stripe_price_id") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','family-advanced-monthly','Family Advanced','25 Southstabr areas, including 20 shared individual areas and 5 Family-exclusive areas. Includes up to 4 additional guest accounts, excluding the paying owner (5 people total).','7000','BRL','monthly',TRUE,5,'2026-12-26T15:10:01.129Z','family-advanced',4,FALSE,NULL,NULL);

INSERT INTO public.plans ("id","code","name","description","price_cents","currency","billing_interval","is_active","sort_order","created_at","tier_code","family_seats","is_purchasable","stripe_product_id","stripe_price_id") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','family-ultimate-monthly','Family Ultimate','25 Southstabr areas, including 20 shared individual areas and 5 Family-exclusive areas.','6500','BRL','monthly',FALSE,999,'2026-12-26T15:10:01.129Z','family-ultimate',5,FALSE,NULL,NULL);

INSERT INTO public.systems ("id","code","name","description","is_active","created_at") VALUES ('88a2bb23-a97c-4fa9-927f-e3e6a731ac42','DICTIONARY','DICTIONARY','Personal vocabulary and reference workspace.',TRUE,'2026-12-25T18:58:55.710Z');

INSERT INTO public.systems ("id","code","name","description","is_active","created_at") VALUES ('5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7','FINANCE','Finance','Personal finance and money management system.',TRUE,'2026-12-25T18:58:55.710Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','CORE','areas.family_exclusive_limit',5,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','CORE','areas.individual_limit',20,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','CORE','areas.total_limit',25,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','CORE','family.extra_guest_accounts',2,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','CORE','areas.family_exclusive_limit',5,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','CORE','areas.individual_limit',20,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','CORE','areas.total_limit',25,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','CORE','family.extra_guest_accounts',5,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('c58997d7-4689-41e4-81a1-19df38cfe072','CORE','areas.family_exclusive_limit',0,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('c58997d7-4689-41e4-81a1-19df38cfe072','CORE','areas.individual_limit',4,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('c58997d7-4689-41e4-81a1-19df38cfe072','CORE','areas.total_limit',4,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('e2b0e061-ff59-404c-a87f-32e413b9c7b9','CORE','areas.family_exclusive_limit',0,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('e2b0e061-ff59-404c-a87f-32e413b9c7b9','CORE','areas.individual_limit',10,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('e2b0e061-ff59-404c-a87f-32e413b9c7b9','CORE','areas.total_limit',10,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','CORE','areas.family_exclusive_limit',5,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','CORE','areas.individual_limit',20,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','CORE','areas.total_limit',25,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','CORE','family.extra_guest_accounts',4,'2026-12-29T01:14:43.343Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('efe1df55-645a-4953-b351-621166221172','CORE','areas.family_exclusive_limit',0,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('efe1df55-645a-4953-b351-621166221172','CORE','areas.individual_limit',20,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_feature_values ("plan_id","product_code","feature_code","feature_value","updated_at") VALUES ('efe1df55-645a-4953-b351-621166221172','CORE','areas.total_limit',20,'2026-12-29T15:28:28.049Z');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('2a1e4f06-1a2f-4560-a37c-3fc3b92bc881','88a2bb23-a97c-4fa9-927f-e3e6a731ac42');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('42839d6e-8d79-4fea-aa29-dfc0b5c58311','88a2bb23-a97c-4fa9-927f-e3e6a731ac42');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('c58997d7-4689-41e4-81a1-19df38cfe072','5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('c58997d7-4689-41e4-81a1-19df38cfe072','88a2bb23-a97c-4fa9-927f-e3e6a731ac42');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('e2b0e061-ff59-404c-a87f-32e413b9c7b9','5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('e2b0e061-ff59-404c-a87f-32e413b9c7b9','88a2bb23-a97c-4fa9-927f-e3e6a731ac42');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('ede447e8-329d-44d8-9910-a07f9efb6b7c','88a2bb23-a97c-4fa9-927f-e3e6a731ac42');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('efe1df55-645a-4953-b351-621166221172','5ee579e7-5a5b-48ed-942c-ca6dec6f3ff7');

INSERT INTO public.plan_system_access ("plan_id","system_id") VALUES ('efe1df55-645a-4953-b351-621166221172','88a2bb23-a97c-4fa9-927f-e3e6a731ac42');

INSERT INTO public.billing_currencies (currency,provider,enabled) VALUES ('BRL','stripe',TRUE),('CAD','stripe',FALSE),('USD','stripe',FALSE);

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_25_001','Add idempotent payment events, checkout attempt claims, and login rate-limit storage','2026-12-25T20:35:43.579Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_25_002','Add an explicit expired payment state and index pending checkout deadlines','2026-12-25T21:07:25.804Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_25_003','Add explicit, time-bounded subscription grants without fabricated payments','2026-12-25T22:22:03.526Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_26_001','Create six-tier individual and Family membership catalogue with database-backed area and guest entitlements','2026-12-26T15:53:25.258Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_26_002','Reconciled migration ledger after verifying preferred_language columns and locale constraint were already applied; original application time was not recorded','2026-12-26T21:33:13.406Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_26_003','Reconciled after verifying preferred_theme and preferred_theme_updated_at columns plus the light/dark check constraint were already present; original application time was not recorded','2026-12-28T11:50:37.864Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_001','Enable Stripe Essential checkout and gate the other four plans; generalise payment uniqueness indexes.','2026-12-28T19:32:04.535Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_004','Short-lived opaque Finance access tokens verified by the HUB','2026-12-28T12:48:19.142Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_005','Rename the financial product catalogue code from MONETA to FINANCE without changing system IDs or plan entitlements','2026-12-28T12:53:08.678Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_006','Rename the five current plans, update BRL prices and family capacities, keep four plans visible but non-purchasable, and prepare Stripe checkout.','2026-12-28T19:03:35.645Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_007','Restrict new account payment and webhook records to Stripe while preserving historical rows.','2026-12-28T20:36:04.861Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_008','Standardise payment-provider constraints and preserve historical payment records.','2026-12-28T21:14:40.053Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_009','Restore and verify subscription entitlement function parity across account shards','2026-12-28T23:18:27.259Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_28_010','Rename persisted product feature discriminator from HUB to CORE with compatibility reads','2026-12-29T01:14:43.343Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_29_002_account_foundation','Account types, family ownership, device-aware sessions, commercial charge preparation and occurrence history','2026-12-29T17:21:32.608Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_29_003_account_recovery_codes','One-time account recovery codes stored as SHA-256 digests','2026-12-29T17:23:17.775Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_29_004_commercial_identifiers','Stripe customer, product, price and supported-currency mapping for independent charges','2026-12-29T17:28:36.077Z');

INSERT INTO public.schema_migrations ("version","description","applied_at") VALUES ('2026_12_29_005_stripe_customer_payment_mapping','Allow multiple Stripe customer IDs per account and retain provider customer/product/price IDs on each payment','2026-12-29T17:38:53.647Z');

-- Enforce family ownership and prevent cross-account commercial references.
BEGIN;
ALTER TABLE public.account_families
  ADD CONSTRAINT account_families_id_owner_unique UNIQUE (id, owner_user_id);
ALTER TABLE public.account_memberships
  DROP CONSTRAINT account_memberships_family_id_fkey;
ALTER TABLE public.account_memberships
  ALTER COLUMN family_id SET NOT NULL;
ALTER TABLE public.account_memberships
  ADD CONSTRAINT account_memberships_family_owner_fkey
  FOREIGN KEY (family_id, owner_user_id)
  REFERENCES public.account_families(id, owner_user_id)
  ON DELETE CASCADE;
ALTER TABLE public.account_memberships
  ADD CONSTRAINT account_memberships_guest_permissions_check
  CHECK (permissions <@ '["product_access"]'::jsonb);
ALTER TABLE public.account_invitations
  ADD CONSTRAINT account_invitations_owner_family_fkey
  FOREIGN KEY (owner_user_id)
  REFERENCES public.account_families(owner_user_id)
  ON DELETE CASCADE;
ALTER TABLE public.account_occurrences
  ADD CONSTRAINT account_occurrences_id_owner_unique UNIQUE (id, owner_user_id);
ALTER TABLE public.account_warnings
  DROP CONSTRAINT account_warnings_occurrence_id_fkey;
ALTER TABLE public.account_warnings
  ADD CONSTRAINT account_warnings_occurrence_owner_fkey
  FOREIGN KEY (occurrence_id, owner_user_id)
  REFERENCES public.account_occurrences(id, owner_user_id)
  ON DELETE RESTRICT;
ALTER TABLE public.account_charges
  DROP CONSTRAINT account_charges_related_occurrence_id_fkey;
ALTER TABLE public.account_charges
  ADD CONSTRAINT account_charges_occurrence_owner_fkey
  FOREIGN KEY (related_occurrence_id, owner_user_id)
  REFERENCES public.account_occurrences(id, owner_user_id)
  ON DELETE RESTRICT;
ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_id_user_unique UNIQUE (id, user_id);
ALTER TABLE public.plan_change_requests
  DROP CONSTRAINT plan_change_requests_current_subscription_id_fkey;
ALTER TABLE public.plan_change_requests
  ADD CONSTRAINT plan_change_requests_subscription_owner_fkey
  FOREIGN KEY (current_subscription_id, user_id)
  REFERENCES public.subscriptions(id, user_id)
  ON DELETE RESTRICT;
ALTER TABLE public.plan_change_requests
  ADD CONSTRAINT plan_change_requests_fee_currency_fkey
  FOREIGN KEY (fee_currency)
  REFERENCES public.billing_currencies(currency);
INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_29_006_account_relationship_integrity',
  'Enforce family guest linkage, non-admin permissions and owner-matched commercial records'
)
ON CONFLICT (version) DO NOTHING;

-- Preserve relationship history while ensuring it can only reference the matching owner's Family.
BEGIN;
ALTER TABLE public.account_relationship_history
  DROP CONSTRAINT account_relationship_history_family_id_fkey;
ALTER TABLE public.account_relationship_history
  ADD CONSTRAINT account_relationship_history_family_owner_fkey
  FOREIGN KEY (family_id, owner_user_id)
  REFERENCES public.account_families(id, owner_user_id)
  ON DELETE SET NULL (family_id);
INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_29_007_family_history_owner_integrity',
  'Tie Family relationship history to the matching owner while preserving history on Family deletion'
)
ON CONFLICT (version) DO NOTHING;

-- Ensure family_guest users and guest memberships cannot exist independently.
BEGIN;
CREATE OR REPLACE FUNCTION public.assert_user_family_guest_membership(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_account_type text;
  v_has_membership boolean;
BEGIN
  SELECT account_type INTO v_account_type
  FROM public.users
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.account_memberships
    WHERE member_user_id = p_user_id
      AND family_id IS NOT NULL
  ) INTO v_has_membership;

  IF v_account_type = 'family_guest' AND NOT v_has_membership THEN
    RAISE EXCEPTION 'family_guest accounts require a Family membership'
      USING ERRCODE = '23514';
  END IF;

  IF v_account_type <> 'family_guest' AND v_has_membership THEN
    RAISE EXCEPTION 'only family_guest accounts may have a guest membership'
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_family_guest_membership_invariant()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'users' THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM public.assert_user_family_guest_membership(OLD.id);
    ELSE
      PERFORM public.assert_user_family_guest_membership(NEW.id);
    END IF;
  ELSE
    IF TG_OP = 'DELETE' THEN
      PERFORM public.assert_user_family_guest_membership(OLD.member_user_id);
    ELSIF TG_OP = 'UPDATE' THEN
      PERFORM public.assert_user_family_guest_membership(OLD.member_user_id);
      PERFORM public.assert_user_family_guest_membership(NEW.member_user_id);
    ELSE
      PERFORM public.assert_user_family_guest_membership(NEW.member_user_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER users_family_guest_membership_guard
AFTER INSERT OR UPDATE OF account_type OR DELETE ON public.users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_family_guest_membership_invariant();

CREATE CONSTRAINT TRIGGER memberships_family_guest_account_type_guard
AFTER INSERT OR UPDATE OR DELETE ON public.account_memberships
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_family_guest_membership_invariant();

INSERT INTO public.schema_migrations(version, description)
VALUES (
  '2026_12_29_008_family_guest_account_invariant',
  'Enforce a two-way invariant between family_guest user accounts and Family memberships'
)
ON CONFLICT (version) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.account_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  public_profile_id uuid NOT NULL DEFAULT gen_random_uuid(),
  display_name varchar(80),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT account_profiles_public_profile_id_unique UNIQUE(public_profile_id),
  CONSTRAINT account_profiles_display_name_length CHECK(display_name IS NULL OR char_length(btrim(display_name)) BETWEEN 1 AND 80)
);
CREATE UNIQUE INDEX IF NOT EXISTS account_profiles_public_profile_id_idx ON public.account_profiles(public_profile_id);
INSERT INTO public.account_profiles(user_id) SELECT id FROM public.users ON CONFLICT(user_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.create_account_profile_after_user()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.account_profiles(user_id) VALUES(NEW.id) ON CONFLICT(user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS users_create_account_profile ON public.users;
CREATE TRIGGER users_create_account_profile AFTER INSERT ON public.users
FOR EACH ROW EXECUTE FUNCTION public.create_account_profile_after_user();
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_29_009_account_profiles','Separate account credentials from a shareable public profile identifier and optional display name')
ON CONFLICT(version) DO NOTHING;
COMMIT;