"use client";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
import {loadAcademyDirectoryReads} from "@/lib/platform/academy-repository-reads";
import {guardiansFromRecord} from "@/lib/guardians";
import type {StudentAdminRecord,EnrollmentAdminRecord,CourseAdminRecord,TrainerAdminRecord,CohortAdminRecord} from "@/lib/types";

type RawStudent=Record<string,unknown>&{guardian?:Record<string,unknown>|null};
type ApiResponse<T>={ok:boolean;data:T;error?:string};
export type StudentDirectoryRecords={
 students:StudentAdminRecord[];courses:CourseAdminRecord[];trainers:TrainerAdminRecord[];
 enrollments:EnrollmentAdminRecord[];cohorts:CohortAdminRecord[];
};
function value(obj:Record<string,unknown>,key:string):string{
 return typeof obj[key]==="string"?obj[key] as string:"";
}
function array(value:unknown):string[]{return Array.isArray(value)?value.filter(x=>typeof x==="string"):[];}

/** Same legacy view model. Related profile/guardian rows never come from another
 * organization: the authenticated service RPC has verified SaaS ownership.
 */
export function studentFromTenantRecord(row:RawStudent):StudentAdminRecord{
 const g=row.guardian&&typeof row.guardian==="object"?row.guardian:{};
 const record:StudentAdminRecord={
  id:value(row,"id"),fullName:value(row,"full_name"),dob:value(row,"dob"),grade:value(row,"grade"),
  school:value(row,"school"),city:value(row,"city"),state:value(row,"state"),
  country:value(row,"country")||"India",timezone:value(row,"timezone")||"Asia/Kolkata",
  addressLine1:value(g,"billing_address_line1"),addressLine2:value(g,"billing_address_line2"),
  postalCode:value(g,"billing_postal_code"),billingName:value(g,"billing_name"),
  billingEmail:value(g,"billing_email"),billingPhone:value(g,"billing_phone"),
  preferredClassDays:array(row.preferred_class_days),
  preferredTimeWindows:value(row,"preferred_time_windows"),
  motherName:value(g,"mother_name"),motherMobile:value(g,"mother_mobile"),
  fatherName:value(g,"father_name"),fatherMobile:value(g,"father_mobile"),
  primaryGuardianName:value(g,"primary_guardian_name"),
  primaryGuardianRelationship:(value(g,"primary_guardian_relationship")||"guardian") as StudentAdminRecord["primaryGuardianRelationship"],
  primaryGuardianMobile:value(g,"primary_guardian_mobile"),
  secondaryGuardianName:value(g,"secondary_guardian_name"),
  secondaryGuardianRelationship:(value(g,"secondary_guardian_relationship")||"guardian") as StudentAdminRecord["secondaryGuardianRelationship"],
  secondaryGuardianMobile:value(g,"secondary_guardian_mobile"),
  primaryContact:(value(g,"primary_contact")||"guardian") as StudentAdminRecord["primaryContact"],
  primaryWhatsApp:value(g,"primary_whatsapp"),alternateWhatsApp:value(g,"alternate_whatsapp"),
  parentLoginEmail:value(g,"parent_login_email"),interests:array(row.interests),
  previousExperience:value(row,"previous_experience"),source:value(row,"source"),
  recordStatus:(value(row,"record_status")||"active") as StudentAdminRecord["recordStatus"],
  updatedAt:value(row,"updated_at")
 };
 const guardians=guardiansFromRecord(record);
 return {...record,primaryGuardianName:guardians.primary.name,
  primaryGuardianRelationship:guardians.primary.relationship,
  primaryGuardianMobile:guardians.primary.mobile,
  secondaryGuardianName:guardians.secondary?.name??"",
  secondaryGuardianRelationship:guardians.secondary?.relationship,
  secondaryGuardianMobile:guardians.secondary?.mobile??""};
}

async function authed<T>(path:string,init:RequestInit={}):Promise<T>{
 const client=getSupabaseBrowserClient();
 if(!client)throw Error("Sign in first");
 const {data:{session}}=await client.auth.getSession();
 if(!session)throw Error("Sign in first");
 const response=await fetch(path,{...init,cache:"no-store",headers:{
  ...init.headers,Authorization:"Bearer "+session.access_token,
  ...(init.body?{"Content-Type":"application/json"}:{})
 }});
 const body=(await response.json().catch(()=>null)) as ApiResponse<T>|null;
 if(!response.ok||!body?.ok)throw Error(body?.error||"Academy student service unavailable");
 return body.data;
}
export async function listTenantStudents(organizationId:string){
 const rows=await authed<RawStudent[]>("/api/platform/academy-students?organizationId="+encodeURIComponent(organizationId));
 return rows.map(studentFromTenantRecord);
}
export async function getTenantStudent(organizationId:string,id:string){
 const row=await authed<RawStudent>("/api/platform/academy-students/"+encodeURIComponent(id)+"?organizationId="+encodeURIComponent(organizationId));
 return row?studentFromTenantRecord(row):null;
}
export async function createTenantStudent(organizationId:string,student:Omit<StudentAdminRecord,"id"|"updatedAt">){
 try{
  const row=await authed<RawStudent>("/api/platform/academy-students",{
   method:"POST",body:JSON.stringify({organizationId,student})
  });
  return {ok:true as const,id:value(row,"id")};
 }catch(e){return{ok:false as const,error:e instanceof Error?e.message:"Unable to create student"};}
}
export async function updateTenantStudent(organizationId:string,id:string,student:Partial<StudentAdminRecord>){
 try{
  await authed<RawStudent>("/api/platform/academy-students/"+encodeURIComponent(id),{
   method:"PATCH",body:JSON.stringify({organizationId,student})
  });
  return{ok:true as const};
 }catch(e){return{ok:false as const,error:e instanceof Error?e.message:"Unable to update student"};}
}
export async function deleteTenantStudent(organizationId:string,id:string){
 try{
  await authed<unknown>("/api/platform/academy-students/"+encodeURIComponent(id)+"?organizationId="+encodeURIComponent(organizationId),{method:"DELETE"});
  return{ok:true as const};
 }catch(e){return{ok:false as const,error:e instanceof Error?e.message:"Unable to delete student"};}
}
/** Use the original repository read functions and calculations under pinned RLS scope.
 * Student writes and detail access retain the verified Batch 3 service. */
export async function loadTenantStudentDirectory(organizationId:string):Promise<StudentDirectoryRecords>{
 return loadAcademyDirectoryReads(organizationId,true);
}
