-- Forward migration for DIRECTORY. Stable access keys and operational state are preserved.
BEGIN;
UPDATE public.area_access_registry
SET system_code='PERSONAL_DICTIONARY'
WHERE system_code=(chr(68)||chr(73)||chr(67)||chr(84)||chr(73)||chr(79)||chr(78)||chr(65)||chr(82)||chr(89))
  AND access_key='southstabr.area.personal_dictionary.access';
INSERT INTO public.schema_migrations(version,description)
VALUES('2026_12_30_011_personal_dictionary_system_code_directory','Rename the Personal Dictionary system code in the central area registry')
ON CONFLICT(version) DO NOTHING;
COMMIT;
