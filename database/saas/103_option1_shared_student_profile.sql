-- Option 1 / Batch 3: atomic, service-only original Academy student profile workflow.
-- Uses the existing student, student_guardians and SaaS ownership tables.
-- Existing legacy student repository and permissions remain unchanged.
BEGIN;
CREATE OR REPLACE FUNCTION public.saas_academy_student_profile_v1(
 p_actor_id uuid,p_organization_id uuid,p_action text,p_record_id uuid DEFAULT NULL,p_data jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $profile$
DECLARE
 v_role text; v_id uuid; v_created jsonb; v_result jsonb; v_name text;
BEGIN
 IF p_actor_id IS NULL OR p_organization_id IS NULL OR p_action NOT IN ('list','get','create','update','delete')
 THEN RAISE EXCEPTION 'Invalid Academy student operation' USING ERRCODE='22023'; END IF;
 IF NOT public.saas_subscription_access_v1(p_organization_id) THEN
  RAISE EXCEPTION 'Subscription inactive' USING ERRCODE='42501'; END IF;
 SELECT m.role_key INTO v_role FROM saas.memberships m
 JOIN saas.organizations o ON o.id=m.organization_id
 JOIN saas.module_entitlements ent ON ent.organization_id=m.organization_id AND ent.module_key='academy' AND ent.enabled
 WHERE m.user_id=p_actor_id AND m.organization_id=p_organization_id AND m.status='active' AND o.status='active';
 IF v_role NOT IN ('owner','admin') OR v_role IS NULL THEN
  RAISE EXCEPTION 'Academy student access denied' USING ERRCODE='42501'; END IF;
 IF p_action='list' THEN
  SELECT COALESCE(jsonb_agg(to_jsonb(s)||jsonb_build_object('guardian',to_jsonb(g)) ORDER BY s.full_name),'[]'::jsonb)
  INTO v_result FROM saas.academy_students link
  JOIN public.students s ON s.id=link.student_id
  LEFT JOIN public.student_guardians g ON g.student_id=s.id
  WHERE link.organization_id=p_organization_id;
  RETURN v_result;
 END IF;
 IF p_action <> 'create' THEN
  IF p_record_id IS NULL THEN RAISE EXCEPTION 'Student ID required' USING ERRCODE='22023'; END IF;
  SELECT s.id INTO v_id FROM public.students s
  JOIN saas.academy_students link ON link.student_id=s.id AND link.organization_id=p_organization_id
  WHERE s.id=p_record_id FOR UPDATE OF s;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Student not accessible' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_action='get' THEN
  SELECT to_jsonb(s)||jsonb_build_object('guardian',to_jsonb(g)) INTO v_result
  FROM public.students s LEFT JOIN public.student_guardians g ON g.student_id=s.id WHERE s.id=v_id;
  RETURN COALESCE(v_result,'null'::jsonb);
 END IF;
 IF p_action='delete' THEN
  IF EXISTS(SELECT 1 FROM public.enrollments WHERE student_id=v_id)
   OR EXISTS(SELECT 1 FROM public.schedule_events WHERE student_id=v_id)
   OR EXISTS(SELECT 1 FROM public.class_attendance WHERE student_id=v_id)
   OR EXISTS(SELECT 1 FROM public.learner_projects WHERE student_id=v_id)
   OR EXISTS(SELECT 1 FROM public.students WHERE id=v_id AND profile_id IS NOT NULL)
  THEN RAISE EXCEPTION 'Student has linked history or login; archive instead' USING ERRCODE='23503'; END IF;
  DELETE FROM public.student_guardians WHERE student_id=v_id;
  DELETE FROM saas.academy_students WHERE student_id=v_id AND organization_id=p_organization_id;
  DELETE FROM public.students WHERE id=v_id;
  RETURN jsonb_build_object('id',v_id,'deleted',true);
 END IF;

 IF p_data IS NULL OR jsonb_typeof(p_data)<>'object' THEN
  RAISE EXCEPTION 'Student profile object required' USING ERRCODE='22023'; END IF;
 v_name=nullif(trim(p_data->>'fullName'),'');
 IF v_name IS NULL OR length(v_name)>160
  OR nullif(p_data->>'dob','') IS NULL
  OR nullif(trim(p_data->>'grade'),'') IS NULL
  OR nullif(trim(p_data->>'city'),'') IS NULL
  OR nullif(trim(p_data->>'country'),'') IS NULL
  OR nullif(trim(p_data->>'timezone'),'') IS NULL
  OR nullif(trim(p_data->>'primaryGuardianName'),'') IS NULL
  OR nullif(trim(p_data->>'primaryGuardianMobile'),'') IS NULL
  OR nullif(trim(p_data->>'primaryWhatsApp'),'') IS NULL
  OR nullif(trim(p_data->>'source'),'') IS NULL
 THEN RAISE EXCEPTION 'Required student and guardian fields missing' USING ERRCODE='22023'; END IF;
 IF length(p_data->>'grade')>30 OR length(p_data->>'school')>160
   OR length(p_data->>'primaryGuardianMobile')>32
   OR length(p_data->>'primaryWhatsApp')>32 THEN
  RAISE EXCEPTION 'Student field length exceeded' USING ERRCODE='22023'; END IF;
 IF COALESCE(p_data->>'recordStatus','active') NOT IN ('active','inactive','archived')
 THEN RAISE EXCEPTION 'Invalid student status' USING ERRCODE='22023'; END IF;
 IF COALESCE(p_data->>'primaryContact','guardian') NOT IN ('guardian','mother','father')
 THEN RAISE EXCEPTION 'Invalid guardian contact' USING ERRCODE='22023'; END IF;
 IF COALESCE(p_data->>'primaryGuardianRelationship','guardian') NOT IN ('guardian','mother','father','grandparent','relative','other')
  OR (nullif(p_data->>'secondaryGuardianRelationship','') IS NOT NULL
   AND p_data->>'secondaryGuardianRelationship' NOT IN ('guardian','mother','father','grandparent','relative','other'))
 THEN RAISE EXCEPTION 'Invalid guardian relationship' USING ERRCODE='22023'; END IF;
 IF p_action='create' THEN
  -- Existing RPC atomically establishes the SaaS organization ownership link.
  v_created:=public.saas_academy_v1(p_actor_id,p_organization_id,'students','create',NULL,
   jsonb_build_object('full_name',v_name,'grade',p_data->>'grade','school',COALESCE(p_data->>'school','')));
  v_id:=(v_created->>'id')::uuid;
 END IF;
 UPDATE public.students SET
  full_name=v_name,dob=(p_data->>'dob')::date,grade=p_data->>'grade',
  school=COALESCE(p_data->>'school',''),city=p_data->>'city',
  country=p_data->>'country',state=COALESCE(p_data->>'state',''),
  timezone=p_data->>'timezone',
  preferred_class_days=COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_data->'preferredClassDays')),'{}'::text[]),
  preferred_time_windows=COALESCE(p_data->>'preferredTimeWindows',''),
  interests=COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_data->'interests')),'{}'::text[]),
  previous_experience=COALESCE(p_data->>'previousExperience',''),
  source=p_data->>'source',
  record_status=COALESCE(p_data->>'recordStatus','active'),
  saas_org_id=p_organization_id,updated_at=now()
 WHERE id=v_id;
 INSERT INTO public.student_guardians(
  student_id,mother_name,mother_mobile,father_name,father_mobile,primary_contact,primary_whatsapp,
  alternate_whatsapp,parent_login_email,primary_guardian_name,primary_guardian_relationship,
  primary_guardian_mobile,secondary_guardian_name,secondary_guardian_relationship,
  secondary_guardian_mobile,billing_name,billing_email,billing_phone,billing_address_line1,
  billing_address_line2,billing_city,billing_state,billing_postal_code,billing_country
 ) VALUES(
  v_id,COALESCE(p_data->>'motherName',''),COALESCE(p_data->>'motherMobile',''),
  COALESCE(p_data->>'fatherName',''),COALESCE(p_data->>'fatherMobile',''),
  COALESCE(p_data->>'primaryContact','guardian'),p_data->>'primaryWhatsApp',
  COALESCE(p_data->>'alternateWhatsApp',''),COALESCE(p_data->>'parentLoginEmail',''),
  p_data->>'primaryGuardianName',COALESCE(p_data->>'primaryGuardianRelationship','guardian'),
  p_data->>'primaryGuardianMobile',COALESCE(p_data->>'secondaryGuardianName',''),
  NULLIF(p_data->>'secondaryGuardianRelationship',''),COALESCE(p_data->>'secondaryGuardianMobile',''),
  COALESCE(p_data->>'billingName',''),COALESCE(p_data->>'billingEmail',''),
  COALESCE(p_data->>'billingPhone',''),COALESCE(p_data->>'addressLine1',''),
  COALESCE(p_data->>'addressLine2',''),p_data->>'city',COALESCE(p_data->>'state',''),
  COALESCE(p_data->>'postalCode',''),p_data->>'country'
 )
 ON CONFLICT(student_id) DO UPDATE SET
  mother_name=EXCLUDED.mother_name,mother_mobile=EXCLUDED.mother_mobile,
  father_name=EXCLUDED.father_name,father_mobile=EXCLUDED.father_mobile,
  primary_contact=EXCLUDED.primary_contact,primary_whatsapp=EXCLUDED.primary_whatsapp,
  alternate_whatsapp=EXCLUDED.alternate_whatsapp,parent_login_email=EXCLUDED.parent_login_email,
  primary_guardian_name=EXCLUDED.primary_guardian_name,
  primary_guardian_relationship=EXCLUDED.primary_guardian_relationship,
  primary_guardian_mobile=EXCLUDED.primary_guardian_mobile,
  secondary_guardian_name=EXCLUDED.secondary_guardian_name,
  secondary_guardian_relationship=EXCLUDED.secondary_guardian_relationship,
  secondary_guardian_mobile=EXCLUDED.secondary_guardian_mobile,
  billing_name=EXCLUDED.billing_name,billing_email=EXCLUDED.billing_email,
  billing_phone=EXCLUDED.billing_phone,billing_address_line1=EXCLUDED.billing_address_line1,
  billing_address_line2=EXCLUDED.billing_address_line2,billing_city=EXCLUDED.billing_city,
  billing_state=EXCLUDED.billing_state,billing_postal_code=EXCLUDED.billing_postal_code,
  billing_country=EXCLUDED.billing_country,updated_at=now();
 SELECT to_jsonb(s)||jsonb_build_object('guardian',to_jsonb(g)) INTO v_result
 FROM public.students s LEFT JOIN public.student_guardians g ON g.student_id=s.id WHERE s.id=v_id;
 RETURN COALESCE(v_result,'null'::jsonb);
END $profile$;
REVOKE ALL ON FUNCTION public.saas_academy_student_profile_v1(uuid,uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.saas_academy_student_profile_v1(uuid,uuid,text,uuid,jsonb) TO service_role;
COMMIT;
