-- Batch 3: ensure deleting a learner cannot cascade-delete any linked
-- academic, finance, session, family, portal or communication records.
-- Only a fully unreferenced student with no login may be physically removed.
BEGIN;
DO $upgrade$
DECLARE
 signature regprocedure:='public.saas_academy_student_profile_v1(uuid,uuid,text,uuid,jsonb)'::regprocedure;
 definition text; anchor text:='  DELETE FROM public.student_guardians WHERE student_id=v_id;';
 guard text:=$check$
  <<linked_record_guard>>
  DECLARE dependent record; found_link boolean;
  BEGIN
   FOR dependent IN
    SELECT ns.nspname AS schema_name, cl.relname AS table_name, att.attname AS column_name
    FROM pg_constraint fk
    JOIN pg_class cl ON cl.oid=fk.conrelid
    JOIN pg_namespace ns ON ns.oid=cl.relnamespace
    JOIN unnest(fk.conkey) AS keys(attnum) ON true
    JOIN pg_attribute att ON att.attrelid=cl.oid AND att.attnum=keys.attnum
    WHERE fk.contype='f' AND fk.confrelid='public.students'::regclass
      AND NOT (ns.nspname='public' AND cl.relname='student_guardians')
      AND NOT (ns.nspname='saas' AND cl.relname='academy_students')
   LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM %I.%I WHERE %I=$1)',
     dependent.schema_name,dependent.table_name,dependent.column_name)
     INTO found_link USING v_id;
    IF found_link THEN RAISE EXCEPTION 'Student has related history; archive instead' USING ERRCODE='23503'; END IF;
   END LOOP;
  END linked_record_guard;
$check$;
BEGIN
 definition:=pg_get_functiondef(signature);
 IF position('<<linked_record_guard>>' IN definition)>0 THEN RETURN; END IF;
 IF position(anchor IN definition)=0 THEN
  RAISE EXCEPTION 'Unexpected student profile delete predicate'; END IF;
 EXECUTE replace(definition,anchor,guard||chr(10)||anchor);
 IF position('<<linked_record_guard>>' IN pg_get_functiondef(signature))=0 THEN
  RAISE EXCEPTION 'Student delete cascade guard not installed'; END IF;
END $upgrade$;
COMMIT;
