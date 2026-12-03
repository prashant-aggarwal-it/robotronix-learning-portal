-- Option 1 Batch 3: respect established organization immutability trigger.
-- The existing saas_academy_v1 create RPC atomically establishes ownership in
-- saas.academy_students; never reassign students.saas_org_id after creation.
BEGIN;
DO $fix$
DECLARE sig regprocedure:='public.saas_academy_student_profile_v1(uuid,uuid,text,uuid,jsonb)'::regprocedure;
 definition text;
 old_fragment text:='  saas_org_id=p_organization_id,updated_at=now()';
 new_fragment text:='  updated_at=now()';
BEGIN
 definition:=pg_get_functiondef(sig);
 IF position(old_fragment IN definition)=0 THEN
  IF position(new_fragment IN definition)=0 THEN
   RAISE EXCEPTION 'Unexpected profile SQL structure'; END IF;
  RETURN;
 END IF;
 EXECUTE replace(definition,old_fragment,new_fragment);
 IF position(old_fragment IN pg_get_functiondef(sig))>0 THEN
  RAISE EXCEPTION 'Immutable organization trigger protection not preserved'; END IF;
END $fix$;
COMMIT;
