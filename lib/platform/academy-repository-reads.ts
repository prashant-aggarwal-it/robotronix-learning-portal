"use client";
import {createClient} from "@supabase/supabase-js";
import {getSupabaseBrowserClient,getAcademyBrowserOrganizationContext} from "@/lib/supabase/browser";
import {listAdminStudents,listAdminCourses,listAdminTrainers,listAdminEnrollments,listAdminCohorts,listScheduleEvents,createAdminCourse} from "@/lib/repository";

/** Explicit request-local tenant scope, using the ordinary authenticated token.
 * No service key, global role change or parallel data model. RLS authorizes every row.
 * Only explicitly verified single-operation mutations may use this client; never use it for authentication operations. */
async function scopedReads(organizationId:string){
 const browser=getSupabaseBrowserClient();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!browser||!url||!key||getAcademyBrowserOrganizationContext()!==organizationId)throw Error("Verified Academy organization required");
 const {data:{session},error}=await browser.auth.getSession();
 if(error||!session)throw Error("Sign in first");
 const token=session.access_token,userId=session.user.id;
 const assertCurrent=async()=>{
  const current=(await browser.auth.getSession()).data.session;
  if(!current||current.user.id!==userId||getAcademyBrowserOrganizationContext()!==organizationId)throw Error("Academy organization or session changed");
 };
 await assertCurrent();
 const client=createClient(url,key,{accessToken:async()=>token,global:{headers:{"x-organization-id":organizationId}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 return {client,assertCurrent};
}
export async function loadAcademyDirectoryReads(organizationId:string,includeStudents:boolean){
 const {client,assertCurrent}=await scopedReads(organizationId);
 const [students,courses,trainers,enrollments,cohorts]=await Promise.all([
  includeStudents?listAdminStudents(client):Promise.resolve([]),
  listAdminCourses(client),listAdminTrainers(client),listAdminEnrollments(client),listAdminCohorts(client)
 ]);
 await assertCurrent();
 return {students,courses,trainers,enrollments,cohorts};
}

/** Reuse certified read functions only. Onboarding and progress dependencies are not yet certified. */
export async function loadAcademyDashboardReads(organizationId:string){
 const {client,assertCurrent}=await scopedReads(organizationId);
 const [students,trainers,courses,enrollments,events]=await Promise.all([
  listAdminStudents(client),listAdminTrainers(client),listAdminCourses(client),listAdminEnrollments(client),listScheduleEvents(undefined,true,client)
 ]);
 await assertCurrent();
 return {students,trainers,courses,enrollments,events};
}

/** Existing INSERT RLS and ownership triggers authorize and attach a new course atomically. */
export async function createAcademyCourse(organizationId:string,input:Parameters<typeof createAdminCourse>[0]){
 const {client,assertCurrent}=await scopedReads(organizationId);
 await assertCurrent();
 const result=await createAdminCourse(input,client);
 await assertCurrent();
 return result;
}
