-- Central friend relationships are independent from Family memberships and invitations.
BEGIN;
CREATE TABLE IF NOT EXISTS public.account_friend_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
  recipient_user_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
  status varchar(16) NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT NOW(),
  responded_at timestamptz,
  CONSTRAINT account_friend_requests_not_self CHECK(requester_user_id <> recipient_user_id),
  CONSTRAINT account_friend_requests_status_check CHECK(status IN ('pending','accepted','declined','cancelled'))
);
CREATE UNIQUE INDEX IF NOT EXISTS account_friend_requests_pending_pair
  ON public.account_friend_requests(requester_user_id,recipient_user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS account_friend_requests_inbox_idx
  ON public.account_friend_requests(recipient_user_id,created_at DESC) WHERE status='pending';
CREATE INDEX IF NOT EXISTS account_friend_requests_outbox_idx
  ON public.account_friend_requests(requester_user_id,created_at DESC) WHERE status='pending';

CREATE TABLE IF NOT EXISTS public.account_friendships (
  user_low_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
  user_high_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
  accepted_request_id uuid REFERENCES public.account_friend_requests(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT account_friendships_pair_order CHECK(user_low_id < user_high_id),
  PRIMARY KEY(user_low_id,user_high_id)
);
CREATE INDEX IF NOT EXISTS account_friendships_high_idx ON public.account_friendships(user_high_id,user_low_id);

CREATE TABLE IF NOT EXISTS public.account_friend_favourites (
  user_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
  friend_user_id uuid NOT NULL REFERENCES public.account_directory(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT account_friend_favourites_not_self CHECK(user_id <> friend_user_id),
  PRIMARY KEY(user_id,friend_user_id)
);
CREATE INDEX IF NOT EXISTS account_friend_favourites_friend_idx
  ON public.account_friend_favourites(friend_user_id,user_id);

INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_002_friend_relationships','Central cross-shard friend requests, mutual friendships and per-user favourites with a ten-friend application limit')
ON CONFLICT(version) DO NOTHING;
COMMIT;
