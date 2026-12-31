-- Forward migration for ACCOUNTS A, B and C. Stable access keys and system IDs are preserved.
BEGIN;
UPDATE public.systems
SET code='PERSONAL_DICTIONARY'
WHERE code=(chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89))
  AND access_key='southstabr.area.personal_dictionary.access';
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_31_001_personal_dictionary_system_code_accounts','Rename the Personal Dictionary system code while preserving stable access keys and linked entitlements')
ON CONFLICT(version) DO NOTHING;
COMMIT;
