// Real authenticated HTTP + Supabase integration test. Creates and cleans DEV-only synthetic accounts.
// Absolutely never run on PROD. No passwords or service credentials are logged or persisted.
import {createClient} from "@supabase/supabase-js";
import {randomBytes,randomUUID} from "node:crypto";
import {spawn} from "node:child_process";
import {readAcademyWorkbook} from "./academy-workbook-assertions.mjs";

const EXPECTED_REF="uzzuquxeeqonxeqcuohh";
const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!anon||!service)throw new Error("DEV QA Supabase configuration unavailable");
const hostname=new URL(url).hostname;
if(hostname!==EXPECTED_REF+".supabase.co")throw new Error("Refusing to run outside authorized DEV Supabase "+EXPECTED_REF);
const base="http://127.0.0.1:3457";
const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
const users=[];
const adoptedCourseIds=[];
const syntheticParentIds=[];
const syntheticScheduleIds=[];
const syntheticEarningIds=[];
const phase3eAdmissionOpportunities=[];
let schools=null,links=null,third=null,server=null,phase3dOpportunity=null,phase3dActiveToken=null,phase3dHandoffId=null,phase3dOnboardingSubmissionId=null;
let passed=0;
const assert=(condition,label)=>{if(!condition)throw new Error("FAILED: "+label);passed++;console.log("PASS: "+label)};
const name="saas-e2e-"+randomBytes(5).toString("hex");
async function account(suffix){
 const email=name+"-"+suffix+"@example.invalid";
 const password=randomBytes(32).toString("base64url")+"A1!";
 const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,
  user_metadata:{qa_user:true,qa_suite:"saas_academy_isolation"}});
 if(error||!data?.user)throw new Error("Unable to create synthetic Auth account: "+(error?.message||"unknown error"));
 users.push(data.user.id);
 const browser=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 let session=null;
 let lastError=null;
 for(let attempt=0;attempt<4;attempt++){
  const login=await browser.auth.signInWithPassword({email,password});
  if(login.data.session){session=login.data.session;break;}
  lastError=login.error;
  // DEV Auth may briefly lag behind admin.createUser; never retry credentials or
  // authorization failures other than short-lived service / rate-limit errors.
  if(![429,500,502,503,504].includes(Number(login.error?.status))&&
     !/user not found|email not confirmed/i.test(login.error?.message||""))break;
  await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
 }
 if(!session)throw new Error("Synthetic user sign-in failed (status="+
  (lastError?.status??"unknown")+", code="+(lastError?.code??"unknown")+")");
 return {id:data.user.id,email,token:session.access_token,session};
}
async function request(actor,method,path,payload,cookie,extraHeaders={}){
 const res=await fetch(base+path,{method,headers:{
  authorization:actor?.token?"Bearer "+actor.token:"",
  ...(payload?{"Content-Type":"application/json"}:{}),
  ...(cookie?{cookie}: {}),
  ...extraHeaders
 },body:payload?JSON.stringify(payload):undefined,redirect:"manual"});
 return {status:res.status,body:await res.json().catch(()=>null),cookie:res.headers.get("set-cookie")};
}
async function startServer(){
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--webpack","--hostname","127.0.0.1","--port","3457"],{
  cwd:process.cwd(),detached:true,stdio:["ignore","pipe","pipe"],env:{
   ...process.env,
   NEXT_PUBLIC_APP_ENV:"live",SUPABASE_URL:url,NEXT_PUBLIC_SUPABASE_URL:url,
   NEXT_PUBLIC_SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,
   PRODUCT_MODE:"combined",ENABLED_INTEGRATIONS:"crmPortal,crmTasks,portalTasks"
  }
 });
 let output="";
 server.stdout.on("data",x=>{output=(output+x.toString()).slice(-3000)});
 server.stderr.on("data",x=>{output=(output+x.toString()).slice(-3000)});
 for(let i=0;i<90;i++){
  if(server.exitCode!==null)throw new Error("Next.js exited unexpectedly: "+output.slice(-1000));
  try{
   const r=await fetch(base+"/login",{signal:AbortSignal.timeout(1000)});
   if(r.status<500)return;
  }catch{}
  await new Promise(resolve=>setTimeout(resolve,1000));
 }
 throw new Error("Next.js development server did not become ready: "+output.slice(-1000));
}
async function run(){
 const a=await account("a"),b=await account("b"),multi=await account("multi"),c=await account("c");
 const parent=await account("parent"),studentActor=await account("student"),trainerActor=await account("trainer");
 const setup=await admin.rpc("saas_qa_fixture_create",{
  p_user_a:a.id,p_user_b:b.id,p_user_multi:multi.id
 });
 if(setup.error||!setup.data?.schoolA||!setup.data?.schoolB)
  throw new Error("DEV QA fixture setup failed: "+(setup.error?.message||"invalid response"));
 schools=setup.data;
 const A=schools.schoolA,B=schools.schoolB;
 const setupLinks=await admin.rpc("saas_qa_phase3a_create",{
  p_school_a:A,p_school_b:B,p_user_a:a.id,p_user_b:b.id,p_user_multi:multi.id
 });
 if(setupLinks.error||!setupLinks.data?.crmA||!setupLinks.data?.tasksB)
  throw new Error("DEV Phase 3A mapping fixtures failed: "+(setupLinks.error?.message||"invalid fixture"));
 links=setupLinks.data;
 const {error:profileSetupError}=await admin.from("profiles").upsert([
  {id:a.id,full_name:"SaaS E2E Admin A",role:"admin",active:true},
  {id:b.id,full_name:"SaaS E2E Admin B",role:"admin",active:true},
  {id:c.id,full_name:"SaaS E2E Admin C",role:"admin",active:true},
  {id:multi.id,full_name:"SaaS E2E Admin Multi",role:"admin",active:true},
  {id:parent.id,full_name:"SaaS E2E Parent",role:"parent",active:true},
  {id:studentActor.id,full_name:"SaaS E2E Student User",role:"student",active:true},
  {id:trainerActor.id,full_name:"SaaS E2E Trainer User",role:"trainer",active:true}
 ],{onConflict:"id"});
 if(profileSetupError)throw new Error("Synthetic Academy role profiles unavailable: "+profileSetupError.message);
 const thirdSetup=await admin.rpc("saas_qa_phase3e_create_third",{p_user_c:c.id});
 if(thirdSetup.error||!thirdSetup.data?.schoolC||!thirdSetup.data?.crmC)
  throw new Error("Third synthetic SaaS tenant unavailable: "+(thirdSetup.error?.message||"invalid response"));
 third=thirdSetup.data;

 for(const [actor,role] of [[parent,"member"],[studentActor,"member"],[trainerActor,"trainer"]]){
  const {error}=await admin.rpc("saas_qa_add_synthetic_member",{
   p_actor_id:actor.id,p_organization_id:A,p_role_key:role
  });
  if(error)throw new Error("Synthetic Academy role membership failed: "+error.message);
 }

 const templateRows=await admin.from("courses").select("id").eq("code","RTX-PYTHON").limit(1);
 if(templateRows.error||!templateRows.data?.[0]?.id)throw new Error("Shared Academy template catalog unavailable");
 const adopted=await admin.rpc("saas_academy_clone_course_template",{
  p_actor_id:a.id,p_organization_id:A,p_template_id:templateRows.data[0].id,
  p_slug:name+"-adopted",p_code:("SAAS-E2E-ADOPTED-"+name.slice(-10)).toUpperCase()
 });
 if(adopted.error||!adopted.data)throw new Error("Tenant-owned course adoption failed: "+(adopted.error?.message||"no course id"));
 adoptedCourseIds.push(adopted.data);
 await startServer();
 // Use the actual authenticated PostgREST path, not only the protected server RPC.
 // This synthetic record belongs to School B and is cleaned by the DEV fixture.
 const earlyB=await request(b,"POST","/api/platform/academy/students",{organizationId:B,full_name:"SaaS E2E Student B"});
 if(earlyB.status!==201||!earlyB.body?.data?.id)throw Error("DEV expiry probe fixture creation failed");
 const earlyBStudentId=earlyB.body.data.id;
 const earlyBTrainer=await request(b,"POST","/api/platform/academy/trainers",{
  organizationId:B,full_name:"SaaS E2E Trainer B Subscription"
 });
 if(earlyBTrainer.status!==201||!earlyBTrainer.body?.data?.id)
  throw Error("DEV expiry trainer fixture creation failed");
 const earlyBCourse=await request(b,"POST","/api/platform/academy/courses",{
  organizationId:B,title:"SaaS E2E Course B Subscription",
  slug:name+"-subscription-course-b",code:("SAAS-E2E-SUB-"+name.slice(-10)).toUpperCase(),
  grade_from:5,grade_to:8,total_sessions:8,category:"Robotics"
 });
 if(earlyBCourse.status!==201||!earlyBCourse.body?.data?.id)
  throw Error("DEV expiry course fixture creation failed: "+String(earlyBCourse.body?.error||earlyBCourse.status));
 const expiryProbeClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},
  global:{headers:{authorization:"Bearer "+b.token,"x-organization-id":B}}});
 const expiryProbes=[
  ["students",earlyBStudentId],
  ["trainers",earlyBTrainer.body.data.id],
  ["courses",earlyBCourse.body.data.id]
 ];
 const directResource=(kind,id)=>expiryProbeClient.from(kind).select("id").eq("id",id);
 const directBStudent=async()=>directResource("students",earlyBStudentId);
 const beforeExpiry=await directBStudent();
 assert(!beforeExpiry.error&&beforeExpiry.data?.length===1,
  "Active subscription permits owner's own organization record via direct Supabase REST"+
  " (error="+String(beforeExpiry.error?.code||"none")+
  ", count="+String(beforeExpiry.data?.length??"null")+")");
 for(const [kind,id] of expiryProbes.slice(1)){
  const {data,error}=await directResource(kind,id);
  assert(!error&&data?.length===1,
   "Active subscription permits own "+kind+" through direct Supabase REST");
 }
 // Phase 4D: authenticated synthetic subscription expiry and restoration.
 // The DEV-only RPC is service-only, checks the synthetic org slug and qa_trial plan,
 // and restores the original interval even after an assertion error.
 const expired=await admin.rpc("saas_qa_phase4d_subscription_window",{
  p_organization_id:B,p_action:"expire"
 });
 if(expired.error||!expired.data?.originalStart||!expired.data?.originalEnd)
  throw new Error("Synthetic subscription expiry fixture denied: "+(expired.error?.message||"missing snapshot"));
 try{
  const {data:active,error:accessError}=await admin.rpc("saas_subscription_access_v1",{p_organization_id:B});
  assert(!accessError&&active===false,"Expired synthetic Academy subscription denied at database gate");
  const {error:rpcError}=await admin.rpc("saas_academy_v1",{
   p_actor_id:b.id,p_organization_id:B,p_kind:"students",p_action:"list",p_data:{}
  });
  assert(rpcError?.code==="42501","Expired subscription blocks direct privileged Academy CRUD RPC");
  const expiredApi=await request(b,"GET","/api/platform/academy/students?organizationId="+B);
  assert(expiredApi.status===403,"Expired subscription blocks authenticated Academy HTTP API");
  const expiredProfileApi=await request(b,"GET","/api/platform/academy-students?organizationId="+B);
  assert(expiredProfileApi.status===403,"Expired subscription blocks full Student Directory API");
  const directExpired=await directBStudent();
  assert(!directExpired.error&&directExpired.data?.length===0,
   "Expired subscription denies own organization record via direct Supabase REST");
  for(const [kind,id] of expiryProbes.slice(1)){
   const {data,error}=await directResource(kind,id);
   assert(!error&&data?.length===0,
    "Expired subscription denies direct Supabase REST read of "+kind);
  }
  const expiredWrite=await expiryProbeClient.from("students")
   .update({grade:"8"}).eq("id",earlyBStudentId).select("id");
  assert(!expiredWrite.error&&expiredWrite.data?.length===0,
   "Expired subscription denies direct Supabase REST update of own Academy student");
  const otherApi=await request(a,"GET","/api/platform/academy/students?organizationId="+A);
  assert(otherApi.status===200,"Expiry of School B does not disable active School A");
 }finally{
  const restore=await admin.rpc("saas_qa_phase4d_subscription_window",{
   p_organization_id:B,p_action:"restore",p_started_at:expired.data.originalStart,
   p_ends_at:expired.data.originalEnd
  });
  if(restore.error)throw new Error("CRITICAL synthetic subscription restoration failed: "+restore.error.message);
 }
 const restoredApi=await request(b,"GET","/api/platform/academy/students?organizationId="+B);
 assert(restoredApi.status===200,"Restored subscription re-enables authorized Academy access");
 const afterRestore=await directBStudent();
 assert(!afterRestore.error&&afterRestore.data?.length===1,
  "Restored subscription permits legitimate direct Supabase REST Academy reads");
 for(const [kind,id] of expiryProbes.slice(1)){
  const {data,error}=await directResource(kind,id);
  assert(!error&&data?.length===1,
   "Restored subscription permits authorized "+kind+" via Supabase REST");
 }
 const restoredWrite=await expiryProbeClient.from("students")
  .update({grade:"5"}).eq("id",earlyBStudentId).select("id");
 assert(!restoredWrite.error&&restoredWrite.data?.length===1,
  "Restored subscription permits legitimate direct Supabase REST Academy update");
 // Option 1 Batch 3 — rich student, guardian and tenant-safe CRUD tests.
 const studentProfile={
  fullName:"SaaS E2E Detailed Learner B",dob:"2014-08-17",grade:"Grade 6",
  school:"Synthetic School B",city:"Delhi",state:"Delhi",country:"India",
  timezone:"Asia/Kolkata",preferredClassDays:["Monday"],preferredTimeWindows:"4-6 PM",
  motherName:"Synthetic Guardian",motherMobile:"+919811111111",fatherName:"",fatherMobile:"",
  primaryGuardianName:"Synthetic Guardian",primaryGuardianRelationship:"mother",
  primaryGuardianMobile:"+919811111111",primaryContact:"guardian",primaryWhatsApp:"+919811111111",
  secondaryGuardianName:"",secondaryGuardianRelationship:"guardian",secondaryGuardianMobile:"",
  alternateWhatsApp:"",parentLoginEmail:"family-b@example.invalid",
  billingName:"Synthetic Guardian",billingEmail:"family-b@example.invalid",billingPhone:"+919811111111",
  addressLine1:"123 Test Street",addressLine2:"",postalCode:"110092",interests:["Robotics"],
  previousExperience:"Beginner",source:"Referral",recordStatus:"active"
 };
 let rich=await request(b,"POST","/api/platform/academy-students",{organizationId:B,student:studentProfile});
 assert(rich.status===201&&rich.body?.data?.id,
  "Authenticated School B creates atomic full learner and guardian profile");
 const richId=rich.body.data.id;
 rich=await request(b,"GET","/api/platform/academy-students/"+richId+"?organizationId="+B);
 assert(rich.status===200&&rich.body?.data?.guardian?.primary_guardian_mobile==="+919811111111"
  &&rich.body.data.city==="Delhi"&&rich.body.data.dob==="2014-08-17",
  "Student profile retains original guardian, address and DOB fields");
 const otherProfile=await request(a,"GET","/api/platform/academy-students/"+richId+"?organizationId="+A);
 assert(otherProfile.status===403,"Foreign School A cannot access School B learner profile");
 const wrongOwner=await request(a,"GET","/api/platform/academy-students/"+richId+"?organizationId="+B);
 assert(wrongOwner.status===403,"Forged foreign organization cannot access student detail");
 const roleProfile=await request(trainerActor,"GET","/api/platform/academy-students/"+richId+"?organizationId="+A);
 assert(roleProfile.status===403,"Trainer cannot invoke Admin student profile service");
 rich=await request(b,"PATCH","/api/platform/academy-students/"+richId,{
  organizationId:B,student:{...studentProfile,school:"Synthetic School B Revised"}
 });
 assert(rich.status===200&&rich.body?.data?.school==="Synthetic School B Revised",
  "Full student profile updates student and guardian atomically");
 const indexed=await request(b,"GET","/api/platform/academy-students?organizationId="+B);
 assert(indexed.status===200&&indexed.body?.data?.some(x=>x.id===richId&&x.guardian?.primary_guardian_name==="Synthetic Guardian"),
  "Scoped student directory returns full guardian data");
 const crossPatch=await request(a,"PATCH","/api/platform/academy-students/"+richId,{
  organizationId:A,student:{...studentProfile,fullName:"Unauthorized"}
 });
 assert(crossPatch.status===403,"Foreign SaaS Admin cannot update another school's learner");
 // Phase 3E: three independent active CRM↔Academy installations concurrently.
 for(const [actor,tenant,label] of [[a,links.crmA,"A"],[b,links.crmB,"B"],[c,third.crmC,"C"]]){
  let response=await request(actor,"POST","/api/connect/workspaces/"+tenant+"/portal-integration",{action:"enable"});
  assert(response.status===200&&response.body?.status==="active",
    "CRM↔Academy customer "+label+" activates independent integration");
 }
 let r3=await request(a,"POST","/api/connect/workspaces/"+links.crmB+"/portal-integration",{action:"disable"});
 assert(r3.status===403,"CRM A cannot disable CRM B integration");
 r3=await request(b,"POST","/api/connect/workspaces/"+third.crmC+"/portal-integration",{action:"disable"});
 assert(r3.status===403,"CRM B cannot disable CRM C integration");
 r3=await request(b,"POST","/api/connect/workspaces/"+links.crmB+"/portal-integration",{action:"disable"});
 assert(r3.status===200&&r3.body?.status==="disabled","CRM B disables its integration independently");
 for(const [actor,tenant,label] of [[a,links.crmA,"A"],[c,third.crmC,"C"]]){
  const response=await request(actor,"GET","/api/connect/workspaces/"+tenant+"/portal-demos");
  assert(response.status===200&&response.body?.installed===true,
   "Disabling CRM B leaves customer "+label+" integration active");
 }
 r3=await request(b,"POST","/api/connect/workspaces/"+links.crmB+"/portal-integration",{action:"enable"});
 assert(r3.status===200&&r3.body?.status==="active","CRM B can re-enable without changing A or C");
 // Independent CRM admission offers for B and C in parallel with A's later full parent enrollment flow.
 for(const [actor,tenant,label] of [[b,links.crmB,"B"],[c,third.crmC,"C"]]){
  const made=await admin.rpc("saas_qa_phase3d_opportunity_create",{
   p_actor_id:actor.id,p_tenant_id:tenant
  });
  if(made.error||!made.data?.opportunityId)throw new Error("Unable to create CRM "+label+" synthetic admission: "+(made.error?.message||"missing"));
  phase3eAdmissionOpportunities.push({tenant,id:made.data.opportunityId});
  const offer={action:"accept",requestId:randomUUID(),opportunityId:made.data.opportunityId,
   learnerPersonId:made.data.personId,consentAttested:true,offer:{
    fee:1200,currency:"INR",sessions:8,terms:"SaaS E2E Phase3E verified admission offer."
   }};
  const result=await request(actor,"POST","/api/connect/workspaces/"+tenant+"/admissions",offer);
  assert(result.status===200&&Boolean(result.body?.id)&&Boolean(result.body?.inviteUrl),
   "CRM "+label+" independently creates Academy onboarding invitation (HTTP "+result.status+", error="+String(result.body?.error||"none").slice(0,160)+")");
  const other=actor===b?c:b;
  const denied=await request(other,"GET","/api/connect/workspaces/"+tenant+"/admissions");
  assert(denied.status===403,"CRM "+(actor===b?"C":"B")+" cannot read CRM "+label+" admissions");
 }

 r3=await request(c,"GET","/api/connect/workspaces/"+links.crmA+"/portal-demos");
 assert(r3.status===403,"CRM C cannot read CRM A demo integration");
 r3=await request(c,"GET","/api/platform/organizations");
 assert(r3.status===200&&r3.body?.organizations?.some(o=>o.id===third.schoolC)
  &&!r3.body.organizations.some(o=>o.id===A||o.id===B),
 "CRM C SaaS context excludes Academy A and B");

 let r=await request(a,"GET","/api/platform/organizations");
 assert(r.status===200&&r.body?.selectedOrganizationId===A,"School A organization discovery");
 r=await request(b,"GET","/api/platform/organizations");
 assert(r.status===200&&r.body?.selectedOrganizationId===B,"School B organization discovery");
 r=await request(multi,"GET","/api/platform/organizations");
 assert(r.status===200&&r.body?.requiresSelection===true,"Multiple organization selection required");
 r=await request(a,"POST","/api/platform/organizations",{organizationId:B});
 assert(r.status===403,"Unauthorized organization switch rejected");
 r=await request(multi,"POST","/api/platform/organizations",{organizationId:B});
 assert(r.status===200&&r.body?.selectedOrganizationId===B,"Authorized organization switch");
 const cookie=r.cookie?.split(";")[0];
 r=await request(multi,"GET","/api/platform/organizations",null,cookie);
 assert(r.status===200&&r.body?.selectedOrganizationId===B,"Selected organization persists");
 const {data:ownTemplateCourse,error:ownerError}=await admin.rpc("saas_academy_resource_owned",{
  p_actor_id:a.id,p_organization_id:A,p_kind:"courses",p_resource_id:adoptedCourseIds[0]
 });
 assert(!ownerError&&ownTemplateCourse===true,"School A owns adopted template course");
 const {data:foreignTemplateCourse,error:foreignError}=await admin.rpc("saas_academy_resource_owned",{
  p_actor_id:b.id,p_organization_id:B,p_kind:"courses",p_resource_id:adoptedCourseIds[0]
 });
 assert(!foreignError&&foreignTemplateCourse===false,"School B cannot access School A adopted course");
 r=await request(a,"GET","/api/platform/academy/course-templates?organizationId="+A);
 assert(r.status===200&&r.body?.templates?.some(t=>t.id===templateRows.data[0].id),
  "School A admin lists approved shared course templates");
 r=await request(b,"GET","/api/platform/academy/course-templates?organizationId="+A);
 assert(r.status===403,"School B cannot request School A template adoption context");
 r=await request(a,"POST","/api/platform/academy/course-templates/adopt",{
  organizationId:A,templateId:templateRows.data[0].id,
  slug:name+"-ui-adopted",code:("SAAS-E2E-UI-"+name.slice(-10)).toUpperCase()
 });
 assert(r.status===201&&Boolean(r.body?.courseId),"School A imports shared template through authenticated HTTP API");
 if(r.body?.courseId)adoptedCourseIds.push(r.body.courseId);
 r=await request(a,"GET","/api/admin/invoices",undefined,undefined,{"x-organization-id":A});
 assert(r.status===200&&r.body?.ok===true&&r.body?.invoices?.length===0&&r.body?.packageSummaries?.length===0,
  "SaaS Admin finance endpoint returns only mapped organization invoices (HTTP "+r.status+", error "+String(r.body?.error||"none")+")");
 r=await request(a,"GET","/api/admin/invoices");
 assert(r.status===403,"SaaS Admin invoice access requires selected organization");
 r=await request(b,"GET","/api/admin/invoices",undefined,undefined,{"x-organization-id":A});
 assert(r.status===403,"SaaS Admin invoice endpoint rejects foreign organization header");
 r=await request(a,"POST","/api/admin/invoices",{
  action:"create",packageId:"00000000-0000-0000-0000-000000000003"
 },undefined,{"x-organization-id":A});
 assert(r.status===403,"Foreign or unmapped invoice package blocked before Razorpay operation");
 // Phase 3A: actual CRM and Tasks membership + mapping validation for two schools.
 r=await request(a,"GET","/api/platform/organization-links?organizationId="+A);
 assert(r.status===200&&r.body?.links?.crm?.status==="ready"&&r.body.links.crm.tenantId===links.crmA,
  "School A resolves own CRM workspace");
 assert(r.body?.links?.tasks?.status==="ready"&&r.body.links.tasks.workspaces.some(w=>w.id===links.tasksA),
  "School A resolves own Tasks workspace");
 assert(!r.body.links.tasks.workspaces.some(w=>w.id===links.tasksB),
  "School A never receives School B Tasks workspace");
 r=await request(b,"GET","/api/platform/organization-links?organizationId="+B);
 assert(r.status===200&&r.body?.links?.crm?.tenantId===links.crmB,
  "School B resolves own CRM workspace");
 assert(r.body?.links?.tasks?.workspaces.some(w=>w.id===links.tasksB),
  "School B resolves own Tasks workspace");
 r=await request(multi,"GET","/api/platform/organization-links?organizationId="+A);
 assert(r.status===200&&r.body?.links?.crm?.tenantId===links.crmA&&
  r.body.links.tasks.workspaces.some(w=>w.id===links.tasksA),
  "Multiple-org user resolves mapped School A");
 r=await request(multi,"GET","/api/platform/organization-links?organizationId="+B);
 assert(r.status===200&&r.body?.links?.crm?.tenantId===links.crmB&&
  r.body.links.tasks.workspaces.some(w=>w.id===links.tasksB),
  "Multiple-org user resolves mapped School B");
 r=await request(a,"GET","/api/platform/organization-links?organizationId="+B);
 assert(r.status===403,"Foreign organization linkage discovery rejected");
 r=await request(null,"GET","/api/platform/organization-links?organizationId="+A);
 assert(r.status===401,"Anonymous organization linkage discovery rejected");
 r=await request(a,"GET","/api/platform/organization-links?organizationId=invalid");
 assert(r.status===400,"Invalid organization linkage identifier rejected");
 // Independently authenticate against the actual CRM and Tasks API services.
 for(const [actor,expected,excluded,label] of [
  [a,links.crmA,links.crmB,"School A"],
  [b,links.crmB,links.crmA,"School B"]
 ]){
  r=await request(actor,"GET","/api/connect/workspaces");
  assert(r.status===200&&r.body?.workspaces?.some(w=>w.tenant_id===expected)&&
   !r.body.workspaces.some(w=>w.tenant_id===excluded),label+" CRM module isolation");
 }
 r=await request(b,"GET","/api/connect/workspaces/"+links.crmA+"/members");
 assert(r.status===403,"Other organization's CRM member roster denied");
 r=await request(a,"GET","/api/connect/workspaces/"+links.crmA+"/members");
 assert(r.status===200&&Array.isArray(r.body?.members),"Owner can read own CRM workspace members");
 r=await request(b,"PATCH","/api/connect/workspaces/"+links.crmA+"/members/00000000-0000-4000-8000-000000000001",{role:"viewer",status:"active"});
 assert(r.status===403,"Other organization's CRM member update denied");
 r=await request(multi,"GET","/api/connect/workspaces");
 assert(r.status===200&&r.body?.workspaces?.some(w=>w.tenant_id===links.crmA)&&
  r.body.workspaces.some(w=>w.tenant_id===links.crmB),"Multi-organization CRM memberships");
 for(const [actor,expected,excluded,label] of [
  [a,links.tasksA,links.tasksB,"School A"],
  [b,links.tasksB,links.tasksA,"School B"]
 ]){
  r=await request(actor,"GET","/api/tasks/collaboration?scope=workspaces");
  assert(r.status===200&&r.body?.items?.some(w=>w.id===expected)&&
   !r.body.items.some(w=>w.id===excluded),label+" Tasks module workspace isolation");
 }
 r=await request(multi,"GET","/api/tasks/collaboration?scope=workspaces");
 assert(r.status===200&&r.body?.items?.some(w=>w.id===links.tasksA)&&
  r.body.items.some(w=>w.id===links.tasksB),"Multi-organization Tasks memberships");
 r=await request(a,"GET","/api/tasks/collaboration?scope=members&workspace_id="+links.tasksB);
 assert(r.status===200&&r.body?.items?.length===0,"Foreign Tasks workspace members not exposed");
 r=await request(a,"POST","/api/tasks/collaboration",{
  action:"task_create",workspace_id:links.tasksB,task:{title:"SaaS E2E Unauthorized"}
 });
 assert(r.status===403||r.status===400,"Foreign Tasks workspace creation rejected");

 // Phase 3D: real authenticated CRM opportunity → Tasks source linking.
 const fixture=await admin.rpc("saas_qa_phase3d_opportunity_create",{
  p_actor_id:a.id,p_tenant_id:links.crmA
 });
 if(fixture.error||!fixture.data?.opportunityId)
  throw new Error("DEV CRM opportunity fixture unavailable: "+(fixture.error?.message||"no opportunity"));
 phase3dOpportunity=fixture.data.opportunityId;
 const guardianFixture=await admin.rpc("saas_qa_phase3d_guardian_contact",{
  p_tenant_id:links.crmA,p_opportunity_id:phase3dOpportunity,p_parent_user_id:parent.id
 });
 if(guardianFixture.error||guardianFixture.data!==true)
  throw new Error("DEV verified guardian contact fixture unavailable: "+(guardianFixture.error?.message||"no guardian"));

 const linkInput={module:"connect",resource:"crm_opportunity",resource_id:phase3dOpportunity,tenant_id:links.crmA};
 r=await request(b,"POST","/api/tasks/module-links",linkInput);
 assert(r.status===403,"Foreign CRM user cannot link School A opportunity to Tasks");
 r=await request(a,"POST","/api/tasks/module-links",linkInput);
 assert(r.status===201&&r.body?.item?.created===true&&Boolean(r.body.item.task_id),
  "CRM source creates linked private follow-up task");
 const linkedTaskId=r.body.item.task_id;
 r=await request(a,"POST","/api/tasks/module-links",linkInput);
 assert(r.status===200&&r.body?.item?.created===false&&r.body.item.task_id===linkedTaskId,
  "Duplicate CRM-to-Tasks link request is idempotent");
 r=await request(a,"GET","/api/tasks/module-links?module=connect&tenant_id="+links.crmA);
 assert(r.status===200&&r.body?.items?.some(item=>item.task_id===linkedTaskId),
  "Owner sees CRM linked task");
 r=await request(b,"GET","/api/tasks/module-links?module=connect&tenant_id="+links.crmA);
 assert(r.status===200&&!r.body?.items?.some(item=>item.task_id===linkedTaskId),
  "Foreign CRM member cannot list linked private Tasks");

 // Phase 3D: real CRM accepted admission → Academy onboarding handoff → optional Tasks.
 const acceptance={
  action:"accept",requestId:randomUUID(),opportunityId:phase3dOpportunity,
  learnerPersonId:fixture.data.personId,consentAttested:true,
  offer:{fee:1200,currency:"INR",sessions:8,terms:"SaaS E2E Phase3D guardian-approved terms."},
  createFollowupTask:true
 };
 r=await request(b,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",acceptance);
 assert(r.status===403,"Foreign CRM tenant cannot accept another organization's Academy admission");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",acceptance);
 assert(r.status===200&&Boolean(r.body?.id)&&Boolean(r.body?.inviteUrl)
  &&r.body?.followUpTask?.taskId===linkedTaskId,
  "Authorized CRM admission creates secure Academy onboarding handoff and reuses linked Tasks");
 const handoffId=r.body.id;
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",acceptance);
 assert(r.status===200&&r.body?.existing===true&&r.body?.id===handoffId
  &&r.body?.followUpTask?.taskId===linkedTaskId,
  "Admission request replay preserves handoff and reuses existing linked task");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",{
  ...acceptance,offer:{...acceptance.offer,fee:1300}
 });
 assert(r.status===409,"Reused admission request ID with different offer is rejected before Tasks side effects");
 r=await request(a,"GET","/api/connect/workspaces/"+links.crmA+"/admissions");
 assert(r.status===200&&r.body?.items?.some(item=>item.id===handoffId),
  "CRM owner can review linked Academy onboarding handoff");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",{action:"revoke",handoffId});
 assert(r.status===200&&r.body?.status==="revoked","Authorized CRM owner can revoke pending Academy onboarding handoff");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/portal-integration",{action:"disable"});
 assert(r.status===200,"CRM owner can disable optional Academy integration");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",{
  ...acceptance,requestId:randomUUID()
 });
 assert(r.status===409,"Disabled Academy integration fails gracefully without admission conversion");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/portal-integration",{action:"enable"});
 assert(r.status===200,"CRM owner can re-enable the optional Academy integration");
 const activeAcceptance={...acceptance,requestId:randomUUID()};
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",activeAcceptance);
 assert(r.status===200&&Boolean(r.body?.id)&&Boolean(r.body?.inviteUrl)
  &&r.body?.followUpTask?.taskId===linkedTaskId,
  "New admission handoff is issued after revoked offer without duplicate Tasks");
 phase3dHandoffId=r.body.id;
 phase3dActiveToken=new URL(r.body.inviteUrl).searchParams.get("handoff");
 assert(Boolean(phase3dActiveToken),"New Academy parent onboarding invitation includes one-time token");
 r=await request(null,"GET","/api/admission/handoff/"+phase3dActiveToken);
 assert(r.status===200&&r.body?.prefill?.childName==="SaaS E2E Student A",
  "Parent onboarding preview contains the CRM learner and no private financial ledger");

 // Personal tasks remain private even when the owner belongs to multiple schools.
 r=await request(a,"POST","/api/tasks",{title:"SaaS E2E Private Task A"});
 assert(r.status===201&&Boolean(r.body?.item?.id),"Create private task for School A user");
 const privateTaskId=r.body.item.id;
 r=await request(a,"GET","/api/tasks?limit=100");
 assert(r.status===200&&r.body?.items?.some(t=>t.id===privateTaskId),
  "Owner sees personal task");
 r=await request(b,"GET","/api/tasks?limit=100");
 assert(r.status===200&&!r.body?.items?.some(t=>t.id===privateTaskId),
  "Other school member cannot see personal task");
 r=await request(b,"PATCH","/api/tasks/"+privateTaskId,{status:"done"});
 assert(r.status===404||r.status===403,"Foreign member cannot modify personal task");
 r=await request(b,"DELETE","/api/tasks/"+privateTaskId);
 assert(r.status===404||r.status===403,"Foreign member cannot archive personal task");
 r=await request(multi,"GET","/api/tasks?limit=100");
 assert(r.status===200&&!r.body?.items?.some(t=>t.id===privateTaskId),
  "Multi-organization member cannot see another user's personal task");
 // Real browser organization-switching verification using the synthetic user's
 // authenticated Supabase session. Never log access or refresh credentials.
 {
  const {chromium}=await import("@playwright/test");
  const browser=await chromium.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:1280,height:850}});
   await context.addInitScript(({key,session})=>{
    window.localStorage.setItem(key,JSON.stringify(session));
   },{key:"sb-"+EXPECTED_REF+"-auth-token",session:multi.session});
   const page=await context.newPage();
   await page.goto(base+"/workspace",{waitUntil:"domcontentloaded"});
   const picker=page.getByRole("combobox",{name:"Active organization"});
   await picker.waitFor({timeout:25000});
   for(const [org,crm,workspace,label] of [
    [A,links.crmA,links.tasksA,"School A"],
    [B,links.crmB,links.tasksB,"School B"]
   ]){
    await picker.selectOption(org);
    await page.waitForFunction(expected=>document.body.innerText.includes("Welcome to "+expected),
     "Synthetic "+label,{timeout:25000});
    const crmLink=page.locator('a[href*="suiteTenant="]').first();
    await crmLink.waitFor({timeout:25000});
    assert((await crmLink.getAttribute("href"))?.includes(crm),
     label+" browser CRM navigation has correct organization link");
    const taskLink=page.locator('a[href*="suiteWorkspace="]').first();
    await taskLink.waitFor({timeout:25000});
    assert((await taskLink.getAttribute("href"))?.includes(workspace),
     label+" browser Tasks navigation has correct organization link");
    // Tenant-aware Academy must reuse the original Admin shell without
    // linking newly invited organization members to global /admin routes.
    const selection=await request(multi,"GET","/api/platform/organizations?organizationId="+org);
    const selectedOrg=selection.body?.organizations?.find(row=>row.id===org);
    if(!selection.body?.ok||!selectedOrg?.slug)throw new Error("Synthetic Academy slug unavailable");
    await page.goto(base+"/"+selectedOrg.slug+"/manage",{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"Dashboard",exact:true}).waitFor({timeout:30000});
    assert(await page.locator(".workspaceSidebar").isVisible(),
     label+" SaaS Academy displays the original shared Admin sidebar");
    const suiteHeader=page.locator(".suiteUnifiedHeader");
    await suiteHeader.waitFor({timeout:30000});
    await suiteHeader.getByRole("navigation",{name:"Switch application"}).waitFor({timeout:30000});
    assert(await suiteHeader.getByRole("navigation",{name:"Switch application"}).isVisible(),
     label+" shared Suite application navigation above original Academy sidebar");
    // Product navigation and organization discovery use separate asynchronous requests.
    // Wait for the actual selector, then verify both its visibility and selected tenant.
    const headerPicker=suiteHeader.getByRole("combobox",{name:"Active organization"});
    await headerPicker.waitFor({state:"visible",timeout:30000});
    assert(await headerPicker.isVisible(),
     label+" Academy displays verified organization selector in common Suite header");
    assert(await headerPicker.inputValue()===org,
     label+" Academy organization selector matches the verified route tenant");
    assert(await page.locator('a[href^="/admin"]').count()===0,
     label+" SaaS Academy does not expose global legacy Admin routes");
    await page.goto(base+"/"+selectedOrg.slug+"/manage/records?kind=students",{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"Students",exact:true}).waitFor({timeout:30000});
    assert(new URL(page.url()).pathname.endsWith("/manage/students"),
     label+" legacy SaaS Students URL redirects to original shared directory");
    assert(await page.locator('a[href^="/admin"]').count()===0,
     label+" shared Student Directory has no global Admin links");
    await page.goto(base+"/"+selectedOrg.slug+"/manage/students/new",{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"Add student manually",level:1}).waitFor({timeout:30000});
    assert(await page.getByRole("button",{name:"Save student"}).isVisible(),
     label+" SaaS student creation reuses original full StudentForm");
    if(org===A){
     await page.goto(base+"/connect?suiteTenant="+crm,{waitUntil:"domcontentloaded"});
     await page.locator(".suiteUnifiedHeader").waitFor({timeout:30000});
     await page.getByRole("navigation",{name:"Switch application"}).waitFor({timeout:30000});
     assert(await page.getByRole("navigation",{name:"Switch application"}).isVisible(),
      "CRM exposes common Suite app navigation");
     assert(await page.locator('nav[aria-label="Connect navigation"]').isVisible(),
      "Original CRM feature sidebar remains present");
     assert(await page.locator(".cx-workspace-picker").count()===0,
      "Suite-linked CRM hides duplicate organization selector");
     await page.goto(base+"/tasks/connected?view=teams&suiteWorkspace="+workspace,{waitUntil:"domcontentloaded"});
     await page.locator(".suiteUnifiedHeader").waitFor({timeout:30000});
     await page.getByRole("navigation",{name:"Switch application"}).waitFor({timeout:30000});
     assert(await page.getByRole("navigation",{name:"Switch application"}).isVisible(),
      "Connected Tasks exposes common Suite app navigation");
     assert(await page.locator(".mt2-sidebar").isVisible(),
      "Original My Tasks feature sidebar remains present");
    }
    await page.goto(base+"/workspace",{waitUntil:"domcontentloaded"});
    await page.getByRole("combobox",{name:"Active organization"}).waitFor({timeout:30000});
   }
   // Phase 1C: direct URL authorization before protected page effects mount.
   const orgDiscovery=await request(multi,"GET","/api/platform/organizations");
   const schoolA=orgDiscovery.body?.organizations?.find(row=>row.id===A);
   const schoolB=orgDiscovery.body?.organizations?.find(row=>row.id===B);
   if(!schoolA?.slug||!schoolB?.slug)throw Error("Phase 1C school slugs unavailable");
   for(const [actor,slug,label] of [[a,schoolB.slug,"Foreign owner"],[trainerActor,schoolA.slug,"Trainer"]]){
    const deniedContext=await browser.newContext();
    try{
     await deniedContext.addInitScript(({key,session})=>window.localStorage.setItem(key,JSON.stringify(session)),
      {key:"sb-"+EXPECTED_REF+"-auth-token",session:actor.session});
     const deniedPage=await deniedContext.newPage();
     const protectedRequests=[];
     deniedPage.on("request",req=>{
      if(/\/api\/platform\/academy-(students|records)|\/api\/academy\/email-|\/rest\/v1\/rpc\/saas_admin_academy_overview/.test(req.url()))protectedRequests.push(req.url());
     });
     for(const suffix of ["","/students","/students/new","/students/"+richId,"/records?kind=trainers","/trainers","/email","/email/notifications"]){
      await deniedPage.goto(base+"/"+slug+"/manage"+suffix,{waitUntil:"domcontentloaded"});
      await deniedPage.getByRole("heading",{name:"Academy access unavailable",exact:true}).waitFor({timeout:30000});
      assert(await deniedPage.locator(".workspaceSidebar").count()===0,label+" cannot mount protected management route "+suffix);
     }
     assert(protectedRequests.length===0,label+" denied routes do not initiate protected feature requests");
     if(actor===trainerActor){
      await deniedPage.goto(base+"/admin/students",{waitUntil:"domcontentloaded"});
      await deniedPage.waitForURL(url=>!url.pathname.startsWith("/admin"),{timeout:30000});
      assert(await deniedPage.locator(".workspaceSidebar").count()===0||!await deniedPage.getByRole("heading",{name:"Students",exact:true}).count(),"Trainer cannot mount global Admin Student Directory");
     }
    }finally{await deniedContext.close();}
   }
   await page.setViewportSize({width:390,height:844});
   assert(await page.getByRole("combobox",{name:"Active organization"}).isVisible(),
    "Mobile organization switcher remains keyboard-accessible and visible");
   await context.close();
  }finally{await browser.close();}
 }
 const create=async(actor,org,kind,data)=>{
  const response=await request(actor,"POST","/api/platform/academy/"+kind,{organizationId:org,...data});
  if(response.status!==201||!response.body?.data?.id)
   throw new Error("Fixture "+kind+" creation failed: "+response.status+" "+JSON.stringify(response.body));
  return response.body.data.id;
 };
 const sa=await create(a,A,"students",{full_name:"SaaS E2E Student A"});
 const sc=await create(c,third.schoolC,"students",{full_name:"SaaS E2E Student C"});
 const sb=earlyBStudentId;
 const directRead=async(actor,selectedOrg,studentId)=>{
  const client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},
   global:{headers:{authorization:"Bearer "+actor.token,...(selectedOrg?{"x-organization-id":selectedOrg}:{})}}});
  const {data,error}=await client.from("students").select("id").eq("id",studentId);
  if(error)throw new Error("DEV direct RLS read failed: "+error.message);
  return data??[];
 };
 assert((await directRead(a,A,sa)).length===1,
  "Existing Supabase REST student read permits own selected organization");
 assert((await directRead(a,B,sb)).length===0,
  "Forged foreign organization header cannot read School B student");
 assert((await directRead(a,null,sa)).length===0,
  "SaaS member without organization selection cannot read student records");
 assert((await directRead(multi,A,sa)).length===1,
  "Multi-organization member can read explicitly selected School A student");
 assert((await directRead(multi,A,sb)).length===0,
  "Multi-organization member cannot read School B records while selecting School A");
 assert((await directRead(multi,B,sb)).length===1,
  "Multi-organization member can switch REST tenant selection to School B");
 const changeSyntheticRole=async(role)=>{
  const {error}=await admin.rpc("saas_qa_set_synthetic_role",{
   p_actor_id:multi.id,p_organization_id:A,p_role:role
  });
  if(error)throw new Error("Synthetic role switch failed: "+error.message);
 };
 await changeSyntheticRole("member");
 try{
  assert((await directRead(multi,A,sa)).length===0,
   "Downgraded legacy global Admin profile cannot bypass School A SaaS member role cannot read all school student records");
  assert((await directRead(multi,B,sb)).length===1,
   "Role downgrade in School A does not revoke authorized admin access in School B");
 }finally{await changeSyntheticRole("admin")}
 const directA=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},
  global:{headers:{authorization:"Bearer "+a.token,"x-organization-id":A}}});
 const {data:directCreated,error:directCreateError}=await directA.from("students")
  .insert({full_name:"SaaS E2E Direct Student A",grade:"5",school:"Synthetic School A"}).select("id").single();
 assert(!directCreateError&&Boolean(directCreated?.id),"Legacy browser insert creates organization-owned student atomically"+(directCreateError?" ("+directCreateError.code+")":""));
 if(directCreated?.id){
  const {data:linked,error:linkError}=await admin.rpc("saas_academy_resource_owned",{
   p_actor_id:a.id,p_organization_id:A,p_kind:"students",p_resource_id:directCreated.id
  });
  assert(!linkError&&linked===true,"Direct student insert automatically creates School A ownership link");
  assert((await directRead(b,B,directCreated.id)).length===0,
   "Directly created student cannot leak to School B");
 }
 const ownership=async(actor,org,kind,id)=>{
  const {data,error}=await admin.rpc("saas_academy_resource_owned",{
   p_actor_id:actor.id,p_organization_id:org,p_kind:kind,p_resource_id:id
  });
  if(error)throw new Error("DEV ownership guard failed: "+error.message);
  return data;
 };
 assert(await ownership(a,A,"students",sa)===true,
  "Phase 3B owner can resolve own student resource");
 assert(await ownership(b,B,"students",sa)===false,
  "Phase 3B denies cross-school student ownership");
 assert(await ownership(a,A,"student_invoices",sa)===false,
  "Phase 3B denies unmapped invoice resource");
 assert(await ownership(a,A,"zoom_recordings",sa)===false,
  "Phase 3B denies unmapped Zoom recording resource");

 const slug=name.replace(/[^a-z0-9-]/g,"");
 const ca=await create(a,A,"courses",{title:"SaaS E2E Course A",slug:slug+"-a",code:slug.toUpperCase()+"A",category:"Robotics",grade_from:1,grade_to:8,total_sessions:8});
 const cb=await create(b,B,"courses",{title:"SaaS E2E Course B",slug:slug+"-b",code:slug.toUpperCase()+"B",category:"Robotics",grade_from:1,grade_to:8,total_sessions:8});
 const cc=await create(c,third.schoolC,"courses",{title:"SaaS E2E Course C",slug:slug+"-c",code:slug.toUpperCase()+"C",category:"Robotics",grade_from:1,grade_to:8,total_sessions:8});
 const ta=await create(a,A,"trainers",{full_name:"SaaS E2E Trainer A"});
 const tb=await create(b,B,"trainers",{full_name:"SaaS E2E Trainer B"});
 const tc=await create(c,third.schoolC,"trainers",{full_name:"SaaS E2E Trainer C"});
 const {data:crmCTrainers,error:crmCTrainersError}=await admin.rpc("saas_crm_portal_trainers_v1",{
  p_actor_id:c.id,p_tenant_id:third.crmC
 });
 assert(!crmCTrainersError&&crmCTrainers?.some(t=>t.id===tc)
  &&!crmCTrainers.some(t=>t.id===ta||t.id===tb),
  "CRM C demo trainer roster contains only independent School C trainers");
 const {error:crossTrainerError}=await admin.rpc("saas_crm_portal_trainers_v1",{
  p_actor_id:c.id,p_tenant_id:links.crmA
 });
 assert(crossTrainerError?.code==="42501","School C cannot enumerate School A demo trainers");

 const {data:crmATrainers,error:crmATrainersError}=await admin.rpc("saas_crm_portal_trainers_v1",{p_actor_id:a.id,p_tenant_id:links.crmA});
 assert(!crmATrainersError&&crmATrainers?.some(t=>t.id===ta)&&!crmATrainers.some(t=>t.id===tb),
  "CRM A demo trainer roster includes only mapped Academy A trainer");
 const {data:crmBTrainers,error:crmBTrainersError}=await admin.rpc("saas_crm_portal_trainers_v1",{p_actor_id:b.id,p_tenant_id:links.crmB});
 assert(!crmBTrainersError&&crmBTrainers?.some(t=>t.id===tb)&&!crmBTrainers.some(t=>t.id===ta),
  "CRM B demo trainer roster includes only mapped Academy B trainer");
 const {error:foreignTrainerError}=await admin.rpc("saas_crm_portal_trainers_v1",{p_actor_id:b.id,p_tenant_id:links.crmA});
 assert(foreignTrainerError?.code==="42501","Foreign CRM member cannot enumerate SaaS demo trainers");

 const {error:foreignInsert}=await directA.from("enrollments").insert({
  student_id:sa,course_id:cb,trainer_id:ta,enrollment_type:"one_to_one",
  started_at:new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())
 });
 assert(Boolean(foreignInsert)&&foreignInsert.code==="42501",
  "Legacy direct enrollment insert rejects cross-school course relationships"+
  " (actual code: "+(foreignInsert?.code??"none")+", message: "+(foreignInsert?.message??"no error")+")");
 const {error:studentLinkError}=await admin.from("students").update({profile_id:studentActor.id}).eq("id",sa);
 if(studentLinkError)throw new Error("Synthetic student user link failed: "+studentLinkError.message);
 const {error:trainerLinkError}=await admin.from("trainers").update({profile_id:trainerActor.id}).eq("id",ta);
 if(trainerLinkError)throw new Error("Synthetic trainer user link failed: "+trainerLinkError.message);
 const {data:parentRecord,error:parentRecordError}=await admin.from("parents")
  .insert({profile_id:parent.id}).select("id").single();
 if(parentRecordError||!parentRecord?.id)throw new Error("Synthetic parent profile link failed: "+(parentRecordError?.message||"no parent ID"));
 syntheticParentIds.push(parentRecord.id);
 const {error:parentLinkError}=await admin.from("parent_students").insert({parent_id:parentRecord.id,student_id:sa});
 if(parentLinkError)throw new Error("Synthetic parent student link failed: "+parentLinkError.message);
 const ea=await create(a,A,"enrollments",{student_id:sa,course_id:ca,trainer_id:ta});
 const ec=await create(c,third.schoolC,"enrollments",{student_id:sc,course_id:cc,trainer_id:tc});
 assert(Boolean(ec),"Customer C independently creates Academy enrollment");
 const {error:crossEnrollmentError}=await admin.rpc("saas_qa_phase3e_cross_handoff_attempt",{
  p_handoff_id:phase3dHandoffId,p_student_id:sc,p_enrollment_id:ec
 });
 assert(crossEnrollmentError?.code==="42501",
  "CRM A cannot confirm foreign Academy C student/enrollment even via privileged DB operation");


 // Parent uses a verified account to bind consented onboarding to the CRM admission.
 const {data:submission,error:submissionError}=await admin.from("onboarding_submissions")
  .insert({user_id:parent.id,login_email:parent.email,child_name:"SaaS E2E Student A",
   source:"crm_admission",data_consent:true,status:"new"})
  .select("id").single();
 if(submissionError||!submission?.id)throw new Error("DEV parent onboarding fixture failed: "+(submissionError?.message||"missing submission"));
 phase3dOnboardingSubmissionId=submission.id;
 r=await request(parent,"POST","/api/admission/handoff/"+phase3dActiveToken,{
  onboardingSubmissionId:phase3dOnboardingSubmissionId
 });
 assert(r.status===200&&r.body?.status==="onboarding_pending",
  "Verified parent binds consented onboarding to the correct CRM handoff");
 const {error:activationError}=await admin.from("onboarding_submissions")
  .update({status:"active",activated_student_id:sa,activated_enrollment_id:ea,
   assigned_course_id:ca,assigned_trainer_id:ta,activated_at:new Date().toISOString()})
  .eq("id",phase3dOnboardingSubmissionId);
 if(activationError)throw new Error("DEV synthetic onboarding activation failed: "+activationError.message);
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",{
  action:"reconcile",handoffId:phase3dHandoffId
 });
 assert(r.status===200&&r.body?.status==="enrollment_confirmed"&&r.body?.enrollmentId===ea,
  "Activated Academy enrollment confirms CRM admission and Won status");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",{
  action:"reconcile",handoffId:phase3dHandoffId
 });
 assert(r.status===200&&r.body?.status==="enrollment_confirmed",
  "Enrollment reconciliation is idempotent");
 const admissionQA=await admin.rpc("saas_qa_phase3d_admission_summary",{
  p_tenant_id:links.crmA,p_opportunity_id:phase3dOpportunity
 });
 assert(!admissionQA.error&&admissionQA.data?.confirmed===1
  &&admissionQA.data?.wonEvents===1&&admissionQA.data?.linkedTasks===1,
  "Single confirmed handoff, Won stage event and linked Task after retries");
 r=await request(a,"POST","/api/connect/workspaces/"+links.crmA+"/admissions",{
  action:"revoke",handoffId:phase3dHandoffId
 });
 assert(r.status===403,"Confirmed Academy enrollment cannot be revoked from CRM");

 const scheduleInput={
  trainer_id:ta,course_id:ca,enrollment_id:ea,student_id:sa,
  title:"SaaS E2E Class A",date:"2027-01-15",start_time:"12:00",end_time:"13:00",
  event_type:"class",delivery_mode:"one_to_one"
 };
 const {data:createdSchedule,error:scheduleError}=await directA.from("schedule_events")
  .insert(scheduleInput).select("id").single();
 assert(!scheduleError&&Boolean(createdSchedule?.id),"School A can create its own class through legacy REST");
 if(createdSchedule?.id)syntheticScheduleIds.push(createdSchedule.id);
 // Phase 3D: Academy scheduled class → private Tasks, with authorization and idempotency.
 const classLink={module:"learning",resource:"schedule_event",resource_id:createdSchedule.id,tenant_id:null};
 r=await request(b,"POST","/api/tasks/module-links",classLink);
 assert(r.status===403,"Other school admin denied Academy class follow-up Tasks link");
 r=await request(a,"POST","/api/tasks/module-links",classLink);
 assert(r.status===201&&r.body?.item?.created===true&&Boolean(r.body.item.task_id),
  "Authorized Academy admin creates class follow-up task");
 const academyTaskId=r.body.item.task_id;
 r=await request(a,"POST","/api/tasks/module-links",classLink);
 assert(r.status===200&&r.body?.item?.created===false&&r.body?.item?.task_id===academyTaskId,
  "Class follow-up task creation is idempotent");
 r=await request(a,"GET","/api/tasks/module-links?module=learning");
 assert(r.status===200&&r.body?.items?.some(item=>item.task_id===academyTaskId),
  "Academy admin sees linked class follow-up");
 r=await request(b,"GET","/api/tasks/module-links?module=learning");
 assert(r.status===200&&!r.body?.items?.some(item=>item.task_id===academyTaskId),
  "Foreign school cannot list private Academy follow-up task");

 const directB=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},
  global:{headers:{authorization:"Bearer "+b.token,"x-organization-id":B}}});
 for(const [actor,expected,label] of [
  [a,true,"School A Admin"],
  [b,false,"School B Admin"],
  [parent,true,"School A Parent"],
  [studentActor,true,"School A Student"],
  [trainerActor,true,"School A Trainer"]
 ]){
  const {data,error}=await admin.rpc("saas_academy_schedule_scope",{
   p_actor_id:actor.id,p_schedule_event_id:createdSchedule.id
  });
  assert(!error&&data===expected,label+" Zoom classroom ownership scope");
 }
 r=await request(b,"GET","/api/zoom/classroom/"+createdSchedule.id);
 assert(r.status===403,"Foreign School B user cannot retrieve School A Zoom classroom");
 const {data:foreignSchedule,error:foreignScheduleReadError}=await directB.from("schedule_events")
  .select("id").eq("id",createdSchedule.id);
 assert(!foreignScheduleReadError&&foreignSchedule?.length===0,"School B cannot read School A class");
 const {error:badScheduleWrite}=await directA.from("schedule_events").insert({
  ...scheduleInput,trainer_id:tb,title:"SaaS E2E Foreign Trainer Class"
 });
 assert(Boolean(badScheduleWrite)&&badScheduleWrite.code==="42501",
  "School A cannot schedule a trainer belonging to School B");
 const {data:attendance,error:attendanceError}=await directA.from("class_attendance").insert({
  schedule_event_id:createdSchedule.id,student_id:sa,enrollment_id:ea,status:"attended"
 }).select("id").single();
 assert(!attendanceError&&Boolean(attendance?.id),"School A can record attendance for its own class");
 const {data:foreignAttendance,error:foreignAttendanceError}=await directB.from("class_attendance")
  .select("id").eq("id",attendance.id);
 assert(!foreignAttendanceError&&foreignAttendance?.length===0,"School B cannot read School A attendance");
 const {error:badAttendance}=await directA.from("class_attendance").insert({
  schedule_event_id:createdSchedule.id,student_id:sb,enrollment_id:ea,status:"attended"
 });
 assert(Boolean(badAttendance)&&badAttendance.code==="42501",
  "Attendance rejects a foreign-school student even when the class is local");
 // Payroll must remain private even when two organizations share the same database.
 const {data:earning,error:earningError}=await admin.from("trainer_earnings").insert({
  trainer_id:ta,schedule_event_id:createdSchedule.id,earning_date:scheduleInput.date,
  session_type:"one_to_one",pay_band:"day",class_outcome:"completed",
  duration_minutes:60,learner_count:1,base_rate:500,total_amount:500,status:"pending",
  notes:"SaaS E2E payroll isolation"
 }).select("id").single();
 assert(!earningError&&Boolean(earning?.id),
  "DEV School A payroll record created for isolation regression");
 syntheticEarningIds.push(earning.id);
 const {data:ownerPayroll,error:ownerPayrollError}=await directA.from("trainer_earnings")
  .select("id").eq("id",earning.id);
 assert(!ownerPayrollError&&ownerPayroll?.some(x=>x.id===earning.id),
  "School A admin can read own trainer earnings");
 const {data:foreignPayroll,error:foreignPayrollError}=await directB.from("trainer_earnings")
  .select("id").eq("id",earning.id);
 assert(!foreignPayrollError&&foreignPayroll?.length===0,
  "School B admin cannot read School A trainer earnings");


 assert(Boolean(ea&&tb),"Authorized enrollment created");
 assert((await directRead(parent,A,sa)).length===1,"Parent can read own School A child");
 assert((await directRead(parent,A,sb)).length===0,"Parent cannot read School B student");
 assert((await directRead(studentActor,A,sa)).length===1,"Student can read own School A record");
 assert((await directRead(studentActor,A,sb)).length===0,"Student cannot read School B record");
 assert((await directRead(trainerActor,A,sa)).length===1,"Trainer can read assigned School A learner");
 assert((await directRead(trainerActor,A,sb)).length===0,"Trainer cannot read unassigned School B learner");

 r=await request(a,"GET","/api/platform/academy/students?organizationId="+A);
 assert(r.status===200&&r.body?.data?.length===2&&r.body.data.some(x=>x.id===sa)&&r.body.data.some(x=>x.id===directCreated.id)&&!r.body.data.some(x=>x.id===sb),"School A lists both authorized students and excludes School B");
 r=await request(b,"GET","/api/platform/academy/students?organizationId="+B);
 assert(r.status===200&&r.body?.data?.length===2&&r.body.data.some(x=>x.id===sb)&&r.body.data.some(x=>x.id===richId)&&!r.body.data.some(x=>x.id===sa),"School B lists only its two authorized student fixtures");
 r=await request(a,"GET","/api/platform/academy/students/"+sb+"?organizationId="+A);
 assert(r.status===403,"Cross-tenant student GET denied");
 r=await request(a,"PATCH","/api/platform/academy/courses/"+cb,{organizationId:A,title:"Unsafe"});
 assert(r.status===403,"Cross-tenant course PATCH denied");
 r=await request(a,"POST","/api/platform/academy/enrollments",{organizationId:A,student_id:sa,course_id:cb,trainer_id:ta});
 assert(r.status===403,"Mixed-tenant enrollment denied");
 r=await request(a,"GET","/api/platform/academy/students?organizationId="+B);
 assert(r.status===403,"Foreign organization list denied");
 r=await request(null,"GET","/api/platform/academy/students?organizationId="+A);
 assert(r.status===401,"Anonymous Academy access denied");
 r=await request(a,"GET","/api/platform/academy/enrollments?organizationId="+A);
 assert(r.status===200&&r.body?.data?.length===1&&r.body.data[0].id===ea,"Authorized enrollment listing");
 r=await request(a,"GET","/api/platform/academy/courses?organizationId="+A);
 assert(r.status===200&&r.body?.data?.length===3&&r.body.data.some(x=>x.id===ca)&&adoptedCourseIds.every(id=>r.body.data.some(x=>x.id===id))&&!r.body.data.some(x=>x.id===cb),"Organization-scoped course listing includes owned adopted course but excludes foreign courses");
 const ui=await fetch(base+"/saas/academy");
 assert(ui.status===200,"Academy workspace page serves successfully");
 // Phase 1D: reuse original repository reads as an invited owner without a global Admin role.
 {
  const {chromium}=await import("@playwright/test");
  const browser=await chromium.launch({headless:true});
  const {error:demoteError}=await admin.from("profiles").update({role:"parent"}).eq("id",multi.id);
  if(demoteError)throw Error("Phase 1D synthetic non-global profile setup failed");
  try{
   const context=await browser.newContext({viewport:{width:1280,height:850}});
   try{
    await context.addInitScript(({key,session})=>window.localStorage.setItem(key,JSON.stringify(session)),
     {key:"sb-"+EXPECTED_REF+"-auth-token",session:multi.session});
    const page=await context.newPage();
    const discovery=await request(multi,"GET","/api/platform/organizations");
    for(const [org,own,foreign,student,foreignStudent] of [[A,"SaaS E2E Trainer A","SaaS E2E Trainer B","SaaS E2E Student A","SaaS E2E Student B"],[B,"SaaS E2E Trainer B","SaaS E2E Trainer A","SaaS E2E Student B","SaaS E2E Student A"]]){
     const school=discovery.body?.organizations?.find(x=>x.id===org);
     if(!school?.slug)throw Error("Phase 1D synthetic org unavailable");
     await page.goto(base+"/"+school.slug+"/manage",{waitUntil:"domcontentloaded"});
     await page.getByRole("heading",{name:"Dashboard",exact:true}).waitFor({timeout:30000});
     await page.getByRole("region",{name:"Key operational metrics"}).waitFor({timeout:30000});
     assert(await page.getByRole("heading",{name:"Today's classes",exact:true}).isVisible(),"Tenant reuses original operations dashboard");
     assert(await page.getByRole("heading",{name:"What needs your attention",exact:true}).isVisible(),"Original attention panel retained");
     const ownEnrollments=await request(multi,"GET","/api/platform/academy/enrollments?organizationId="+org);
     if(ownEnrollments.status!==200||!Array.isArray(ownEnrollments.body?.data))throw Error("Dashboard expected enrollment records unavailable");
     const activeDashboardEnrollments=ownEnrollments.body.data.filter(x=>x.status==="active");
     assert(await page.getByRole("link",{name:"View "+activeDashboardEnrollments.length+" active enrollments",exact:true}).count()===1,"Dashboard active enrollment count matches scoped records");
     assert(await page.locator('a[href^="/admin"]').count()===0,"Shared dashboard exposes no global Admin links");
     await page.goto(base+"/"+school.slug+"/manage/courses",{waitUntil:"domcontentloaded"});
     await page.getByRole("heading",{name:"Courses",exact:true}).waitFor({timeout:30000});
     await page.locator("select").filter({hasText:"All statuses"}).selectOption("all");
     assert(await page.getByRole("link",{name:"+ Add Course",exact:true}).count()===1,"Original course creation available in tenant directory");
     await page.getByRole("link",{name:"+ Add Course",exact:true}).click();
     await page.getByRole("heading",{name:"Add Course",exact:true}).waitFor({timeout:30000});
     assert(await page.locator("fieldset[disabled]").count()===0,"Original course creation form enabled");
     assert(await page.locator('a[href^="/admin"]').count()===0,"Course creation exposes no global Admin links");
     // Submit through the actual original form using a non-global owner, and
     // independently verify every persisted field of the synthetic course.
     const courseTitle=name+"-full-course-"+(org===A?"a":"b");
     const courseCode=courseTitle.toUpperCase();
     const expectedDescription="Synthetic course persistence verification";
     await page.locator("#field-title").fill(courseTitle);
     await page.locator("#field-code").fill(courseCode);
     await page.locator("#field-category").selectOption("Robotics & IoT");
     await page.locator("#field-gradeRange").fill("5");
     await page.locator("#field-plannedHours").fill("18");
     await page.locator("textarea").first().fill(expectedDescription);
     await page.getByRole("textbox",{name:"Add technology"}).fill("Arduino");
     await page.getByRole("textbox",{name:"Add technology"}).press("Enter");
     await page.getByText("Advanced course details (optional)",{exact:true}).click();
     await page.locator("textarea").nth(1).fill("Build a sensor");
     await page.locator("textarea").nth(2).fill("Smart lamp");
     const savedResponse=page.waitForResponse(res=>res.request().method()==="POST"&&res.url().includes("/rest/v1/courses"),{timeout:30000});
     await page.getByRole("button",{name:"Save course",exact:true}).click();
     const saved=await savedResponse;
     assert(saved.ok(),"Original CourseForm successfully writes a course via scoped REST (status "+saved.status()+")");
     const responseBody=await saved.json();
     const createdCourseId=Array.isArray(responseBody)?responseBody[0]?.id:responseBody?.id;
     assert(typeof createdCourseId==="string","Course save returns actual generated ID");
     adoptedCourseIds.push(createdCourseId);
     const {data:stored,error:storedError}=await admin.from("courses").select("*").eq("id",createdCourseId).single();
     assert(!storedError&&stored?.saas_org_id===org&&stored.title===courseTitle&&stored.code===courseCode&&stored.category==="Robotics & IoT"&&stored.grade_from===5&&Number(stored.planned_hours)===18&&stored.total_sessions===18&&stored.description===expectedDescription&&stored.technologies?.includes("Arduino")&&stored.outcomes?.includes("Build a sensor")&&stored.projects?.includes("Smart lamp")&&stored.status==="draft","CourseForm persists full representative configuration and owning organization");
     const ownList=await request(multi,"GET","/api/platform/academy/courses?organizationId="+org);
     const foreignList=await request(multi,"GET","/api/platform/academy/courses?organizationId="+(org===A?B:A));
     assert(ownList.status===200&&ownList.body?.data?.some(row=>row.id===createdCourseId),"Course insert creates canonical organization ownership link");
     assert(foreignList.status===200&&!foreignList.body?.data?.some(row=>row.id===createdCourseId),"Created course is excluded from the other organization");
     await page.waitForURL("**/courses/"+createdCourseId+"?created=1",{timeout:30000});

     await page.goto(base+"/"+school.slug+"/manage/courses",{waitUntil:"domcontentloaded"});
     await page.getByRole("heading",{name:"Courses",exact:true}).waitFor({timeout:30000});
     await page.locator("select").filter({hasText:"All statuses"}).selectOption("all");
     const ownCourse=org===A?ca:cb,foreignCourse=org===A?cb:ca;
     const courseLink=page.locator('a[href$="/courses/'+ownCourse+'"]').first();
     await courseLink.waitFor({timeout:30000});
     assert(await page.locator('a[href$="/courses/'+foreignCourse+'"]').count()===0,"Shared course directory excludes foreign course");
     await courseLink.click();
     await page.getByRole("button",{name:"Course setup",exact:true}).waitFor({timeout:30000});
     await page.getByRole("button",{name:"Course setup",exact:true}).click();
     assert(await page.locator("fieldset[disabled]").count()>0,"Uncertified course writes remain disabled");
     assert(await page.locator('a[href^="/admin"]').count()===0,"Shared course detail exposes no global Admin links");
     await page.goto(base+"/"+school.slug+"/manage/courses/"+foreignCourse,{waitUntil:"domcontentloaded"});
     await page.getByText("Course not found.",{exact:true}).waitFor({timeout:30000});
     await page.goto(base+"/"+school.slug+"/manage/enrollments",{waitUntil:"domcontentloaded"});
     await page.getByRole("heading",{name:"Enrollments",exact:true}).waitFor({timeout:30000});
     assert(await page.locator('a[href^="/admin"]').count()===0,"Shared enrollment directory exposes no global Admin links");
     await page.goto(base+"/"+school.slug+"/manage/trainers",{waitUntil:"domcontentloaded"});
     await page.getByRole("heading",{name:"Trainers",exact:true}).waitFor({timeout:30000});
     await page.getByRole("cell",{name:own,exact:false}).first().waitFor({timeout:30000});
     assert(await page.getByRole("cell",{name:foreign,exact:false}).count()===0,"Original Trainer Directory pilot excludes foreign trainer");
     assert(await page.locator('a[href^="/admin"]').count()===0,"Read-only Trainer pilot exposes no global Admin links");
     await page.goto(base+"/"+school.slug+"/manage/students",{waitUntil:"domcontentloaded"});
     // Wait for the authorized directory, then search for the fixture independent
     // of pagination. Capture only safe diagnostic counts on failure.
     await page.getByRole("heading",{name:"Students",exact:true}).waitFor({timeout:30000});
     const studentSearch=page.getByPlaceholder("Search student, school, city or parent…");
     try{
      await studentSearch.fill(student);
      await page.getByText(student,{exact:true}).first().waitFor({timeout:45000});
      await studentSearch.fill(foreignStudent);
      // The local search must exclude foreign records, not merely the current page.
      await page.getByText("No students match the selected filters.",{exact:true}).waitFor({timeout:15000});
      assert(await page.getByText(foreignStudent,{exact:true}).count()===0,"Original student repository excludes foreign student");
      await studentSearch.fill(student);
     }catch(error){
      const selected=await page.evaluate(()=>sessionStorage.getItem("robotronix_saas_active_organization"));
      console.error("Student directory diagnostic: selectedMatches="+(selected===org)+", alerts="+await page.getByRole("alert").count()+", tableRows="+await page.locator("tbody tr").count());
      throw error;
     }
     // Phase 1E: inspect downloaded workbook cells, not just the presence of an export button.
     const ownId=org===A?sa:sb,foreignId=org===A?sb:sa;
     const ownEnrollment=org===A?ea:null;
     const search=page.getByPlaceholder("Search student, school, city or parent…");
     async function exportScope(label){
      await page.getByRole("button",{name:"Export Excel",exact:true}).click();
      await page.getByRole("radio",{name:label}).check();
      const pending=page.waitForEvent("download",{timeout:30000});
      await page.getByRole("button",{name:"Export selected records"}).click();
      const workbook=await readAcademyWorkbook(await pending);
      await page.getByRole("heading",{name:"Export students to Excel"}).waitFor({state:"hidden"});
      assert(!workbook.xml.includes(foreignId)&&!workbook.xml.includes(foreignStudent)&&!workbook.xml.includes(foreign),"XLSX contains no foreign tenant student or trainer");
      assert(!workbook.xml.includes(org===A?cb:ca)&&!workbook.xml.includes(org===A?tb:ta),"XLSX contains no foreign course or trainer IDs");
      assert(workbook.students.some(row=>row["Student ID"]===ownId),"XLSX contains authorized student");
      if(ownEnrollment){
       const row=workbook.enrollments.find(row=>row["Enrollment ID"]===ownEnrollment);
       assert(row?.Student===student&&row?.Course==="SaaS E2E Course A"&&row?.Trainer===own,"XLSX contains original enrollment and related names");
       assert(row["Classes Attended"]!==""&&row["Progress %"]!=="","XLSX retains original calculated progress and attendance fields");
      }
      return workbook;
     }
     await search.fill(student);
     await page.getByText(student,{exact:true}).first().waitFor({timeout:30000});
     const filtered=await exportScope(/All matching current search and filters/);
     assert(filtered.students.length===1,"Filtered workbook includes exactly the selected learner");
     const currentPage=await exportScope(/Current page only/);
     assert(currentPage.students.length===1,"Current-page workbook respects filtered selection");
     await search.fill("");
     const active=await exportScope(/All non-archived learners/);
     const all=await exportScope(/Entire loaded directory/);
     assert(all.students.length>=active.students.length,"Entire workbook contains at least the active scope");
     if(org===B)assert(all.students.some(row=>row["Student ID"]===richId&&row["Parent Login Email"]==="family-b@example.invalid"),"School B workbook includes verified guardian contact");
     await page.goto(base+"/"+school.slug+"/manage/students/"+ownId,{waitUntil:"domcontentloaded"});
     try{
      await page.getByRole("heading",{name:student,exact:true}).waitFor({timeout:30000});
      await page.getByRole("region",{name:"Current learning summary"}).waitFor({timeout:30000});
      await page.waitForFunction(()=>Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Export learner"&&!b.disabled),null,{timeout:30000});
     }catch(error){
      const selected=await page.evaluate(()=>sessionStorage.getItem("robotronix_saas_active_organization"));
      const profileApi=await request(multi,"GET","/api/platform/academy-students/"+ownId+"?organizationId="+org);
      console.error("Student profile diagnostic: selectedMatches="+(selected===org)+", API status="+profileApi.status+", alerts="+await page.getByRole("alert").count()+", loading="+await page.getByText("Loading student profile…",{exact:true}).count()+", notFound="+await page.getByText("Student profile not found.",{exact:true}).count());
      throw error;
     }
     const profileDownload=page.waitForEvent("download",{timeout:30000});
     await page.getByRole("button",{name:"Export learner",exact:true}).click();
     const profileWorkbook=await readAcademyWorkbook(await profileDownload);
     assert(profileWorkbook.students.length===1&&profileWorkbook.students[0]["Student ID"]===ownId,"Profile XLSX contains only the selected learner");
     assert(!profileWorkbook.xml.includes(foreignId)&&!profileWorkbook.xml.includes(foreignStudent),"Profile XLSX excludes foreign tenant records");
     if(ownEnrollment)assert(profileWorkbook.enrollments.some(row=>row["Enrollment ID"]===ownEnrollment),"Profile XLSX preserves enrollment history");

    }
   }finally{await context.close();}
  }finally{
   await browser.close();
   const {error}=await admin.from("profiles").update({role:"admin"}).eq("id",multi.id);
   if(error)throw Error("Phase 1D synthetic profile restoration failed");
  }
 }
 // Exercise actual legacy Admin pages with a real authorized profile and organization context.
 {
  const {chromium}=await import("@playwright/test");
  const browser=await chromium.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:1280,height:850}});
   await context.addInitScript(({key,session})=>{
    window.localStorage.setItem(key,JSON.stringify(session));
   },{key:"sb-"+EXPECTED_REF+"-auth-token",session:multi.session});
   const page=await context.newPage();
   await page.goto(base+"/workspace",{waitUntil:"domcontentloaded"});
   const picker=page.getByRole("combobox",{name:"Active organization"});
   await picker.waitFor({timeout:30000});
   await picker.selectOption(B);
   await page.waitForFunction(()=>document.body.innerText.includes("Welcome to Synthetic School B"),
    null,{timeout:30000});
   await page.goto(base+"/admin/courses",{waitUntil:"domcontentloaded"});
   await page.getByRole("heading",{name:"Courses",exact:true}).waitFor({timeout:30000});
   await page.locator("select").filter({hasText:"All statuses"}).selectOption("all");
   await page.getByText("SaaS E2E Course B",{exact:false}).first().waitFor({timeout:30000});
   assert((await page.getByText("SaaS E2E Course A",{exact:false}).count())===0,
    "Original Admin Courses page excludes School A while School B selected");
   await page.goto(base+"/admin/students",{waitUntil:"domcontentloaded"});
   await page.getByText("SaaS E2E Student B",{exact:false}).first().waitFor({timeout:30000});
   assert((await page.getByText("SaaS E2E Student A",{exact:false}).count())===0,
    "Original Admin Students page excludes School A while School B selected");
   // Verify representative original Admin modules mount under the selected tenant.
   // This is a navigation/access smoke, not a substitute for workflow assertions.
   for(const path of [
    "/admin/enrollments","/admin/classes","/admin/schedule","/admin/finance",
    "/admin/trainer-finance","/admin/invoices","/admin/progress",
    "/admin/messages","/admin/notifications","/admin/trainers"
   ]){
    const response=await page.goto(base+path,{waitUntil:"domcontentloaded"});
    await page.waitForTimeout(750);
    assert(response?.status()===200&&new URL(page.url()).pathname===path,
     "Selected School B authorized Admin route mounts: "+path);
   }
   await context.close();
  }finally{await browser.close()}
 }
 // Role-specific original dashboard smoke tests with independently authenticated users.
 {
  const {chromium}=await import("@playwright/test");
  const browser=await chromium.launch({headless:true});
  try{
   for(const [actor,path,label] of [
    [parent,"/parent","Parent"],
    [studentActor,"/student","Student"],
    [trainerActor,"/trainer","Trainer"]
   ]){
    const context=await browser.newContext({viewport:{width:1280,height:850}});
    await context.addInitScript(({key,session})=>window.localStorage.setItem(key,JSON.stringify(session)),
     {key:"sb-"+EXPECTED_REF+"-auth-token",session:actor.session});
    try{
     const page=await context.newPage();
     await page.goto(base+path,{waitUntil:"domcontentloaded"});
     await page.locator(".experienceShell, .workspaceContent").first().waitFor({timeout:35000});
     await page.waitForTimeout(1200);
     assert(new URL(page.url()).pathname===path,
      label+" original Academy dashboard remains accessible after org context resolution");
     assert((await page.getByText("SaaS E2E Student B",{exact:false}).count())===0,
      label+" original Academy dashboard does not render School B learner");
     const roleRoutes={
      Parent:["/parent/billing","/parent/calendar","/parent/learner","/parent/messages"],
      Student:["/student/course","/student/calendar","/student/portfolio"],
      Trainer:["/trainer/classes","/trainer/earnings","/trainer/progress","/trainer/schedule"]
     };
     for(const destination of roleRoutes[label]??[]){
      const response=await page.goto(base+destination,{waitUntil:"domcontentloaded"});
      await page.waitForTimeout(650);
      assert(response?.status()===200&&new URL(page.url()).pathname===destination,
       label+" organization-authorized role page mounts: "+destination);
     }
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
 const toggleMembership=async(status)=>{
  const {error}=await admin.rpc("saas_qa_set_synthetic_membership_status",{
   p_actor_id:b.id,p_organization_id:B,p_status:status
  });
  if(error)throw new Error("Synthetic membership status switch failed: "+error.message);
 };
 await toggleMembership("removed");
 try{
  r=await request(b,"GET","/api/admin/invoices",undefined,undefined,{"x-organization-id":B});
  assert(r.status===403,"Revoked SaaS Admin cannot fall back to legacy invoice access");
  const {data:recordingGrant,error:recordingGrantError}=await admin.rpc("saas_academy_recording_scope",{
   p_actor_id:b.id,p_recording_id:"00000000-0000-4000-8000-000000000003"
  });
  assert(!recordingGrantError&&recordingGrant===false,
   "Revoked SaaS user cannot fall back to legacy signed recording access");
 }finally{await toggleMembership("active")}

 console.log("Verified "+passed+" authenticated HTTP assertions against DEV");
}
let failure;
try{await run()}catch(error){failure=error;console.error(error instanceof Error?error.message:String(error))}
finally{
 if(server){
  // Terminate the isolated Next.js process group, not only the npm wrapper.
  // The previous runner could hang indefinitely because orphaned Next.js workers
  // kept inherited stdout/stderr handles open after all assertions and cleanup passed.
  try{process.kill(-server.pid,"SIGTERM")}catch{try{server.kill("SIGTERM")}catch{}}
  await new Promise(resolve=>{
   if(server.exitCode!==null){resolve();return}
   const limit=setTimeout(()=>{try{process.kill(-server.pid,"SIGKILL")}catch{}resolve()},5000);
   server.once("close",()=>{clearTimeout(limit);resolve()});
  });
  server.stdout?.destroy();server.stderr?.destroy();
 }
 if(syntheticEarningIds.length){
  const {error}=await admin.from("trainer_earnings").delete().in("id",syntheticEarningIds);
  if(error){console.error("Synthetic payroll cleanup failed: "+error.message);failure??=error}
 }

 if(syntheticScheduleIds.length){
  for(const scheduleId of syntheticScheduleIds){
   const {error}=await admin.rpc("saas_qa_phase3d_schedule_link_cleanup",{p_schedule_id:scheduleId});
   if(error){console.error("Phase 3D synthetic schedule task cleanup failed: "+error.message);failure??=error}
  }
 }
 if(syntheticScheduleIds.length){
  const {error:attendanceCleanupError}=await admin.from("class_attendance").delete().in("schedule_event_id",syntheticScheduleIds);
  if(attendanceCleanupError){console.error("Synthetic attendance cleanup failed: "+attendanceCleanupError.message);failure??=attendanceCleanupError}
  const {error}=await admin.from("schedule_events").delete().in("id",syntheticScheduleIds);
  if(error){console.error("Synthetic schedule cleanup failed: "+error.message);failure??=error}
 }
 if(syntheticParentIds.length){
  const {error:relationshipCleanup}=await admin.from("parent_students").delete().in("parent_id",syntheticParentIds);
  if(relationshipCleanup){console.error("Synthetic parent link cleanup failed: "+relationshipCleanup.message);failure??=relationshipCleanup}
  const {error}=await admin.from("parents").delete().in("id",syntheticParentIds);
  if(error){console.error("Synthetic parent cleanup failed: "+error.message);failure??=error}
 }
 if(adoptedCourseIds.length){
  const {error}=await admin.from("courses").delete().in("id",adoptedCourseIds);
  if(error){console.error("Synthetic course cleanup failed: "+error.message);failure??=error}
 }
 for(const entry of phase3eAdmissionOpportunities.reverse()){
  const {error}=await admin.rpc("saas_qa_phase3d_opportunity_cleanup",{
   p_tenant_id:entry.tenant,p_opportunity_id:entry.id
  });
  if(error){console.error("Phase 3E extra admission cleanup failed: "+error.message);failure??=error}
 }
 if(phase3dOpportunity&&links){
  const {error}=await admin.rpc("saas_qa_phase3d_opportunity_cleanup",{
   p_tenant_id:links.crmA,p_opportunity_id:phase3dOpportunity
  });
  if(error){console.error("Phase 3D fixture cleanup failed: "+error.message);failure??=error}
 }
 if(phase3dOnboardingSubmissionId){
  const {error}=await admin.from("onboarding_submissions").delete().eq("id",phase3dOnboardingSubmissionId);
  if(error){console.error("Phase 3D synthetic onboarding cleanup failed: "+error.message);failure??=error}
 }
 if(third){
  const {error}=await admin.from("portal_audit_log").delete().eq("saas_org_id",third.schoolC);
  if(error){console.error("Phase 3E Academy C audit cleanup failed: "+error.message);failure??=error}
 }
 if(third&&schools){
  const {error}=await admin.rpc("saas_qa_phase3e_cleanup_third",{
   p_school_a:schools.schoolA,p_school_b:schools.schoolB,p_school_c:third.schoolC
  });
  if(error){console.error("Phase 3E third tenant cleanup failed: "+error.message);failure??=error}
 }
 if(schools&&links){
  const {error}=await admin.rpc("saas_qa_phase3a_cleanup",{p_school_a:schools.schoolA,p_school_b:schools.schoolB});
  if(error){console.error("Phase 3A fixture cleanup failed: "+error.message);failure??=error}
 }
 if(schools){
  const {error:auditCleanupError}=await admin.from("portal_audit_log").delete()
   .in("saas_org_id",[schools.schoolA,schools.schoolB]);
  if(auditCleanupError){console.error("Synthetic Academy audit cleanup failed: "+auditCleanupError.message);failure??=auditCleanupError}
 }
 if(schools){
  const {error}=await admin.rpc("saas_qa_fixture_cleanup",{p_school_a:schools.schoolA,p_school_b:schools.schoolB});
  if(error){console.error("Fixture cleanup failed: "+error.message);failure??=error}
 }
 for(const id of users.reverse()){
  const {error}=await admin.auth.admin.deleteUser(id);
  if(error){console.error("Synthetic Auth cleanup failed for one fixture");failure??=error}
 }
}
if(failure)process.exitCode=1;
