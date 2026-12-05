import {checkServerModule} from "@/lib/platform/server-access";
import {NextRequest,NextResponse} from "next/server";
import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {resolveDeploymentConfig} from "@/lib/platform/deployment";
import {getAuthorizedOrganizations,getAuthorizedModuleEntitlements} from "@/lib/server/saas/organization-context";

export const noStore={"Cache-Control":"no-store"};
export type TaskSession={db:SupabaseClient;userId:string;verifiedEmail:string|null};
export function taskError(message:string,status:number){
 return NextResponse.json({ok:false,error:message},{status,headers:noStore});
}
export function isTaskSession(value:TaskSession|NextResponse):value is TaskSession{
 return !(value instanceof NextResponse);
}
export const isUuid=(value:unknown):value is string=>
 typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export async function taskSession(request:NextRequest):Promise<TaskSession|NextResponse>{
 const capability=checkServerModule(request.nextUrl.pathname);
 if(!capability.ok)return taskError(capability.message,capability.status);
 const token=request.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
 if(!token)return taskError("Sign in to use My Tasks.",401);
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return taskError("Task service is unavailable.",503);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await db.auth.getUser(token);
 if(error||!user||user.is_anonymous)return taskError("Session expired or invalid.",401);
 // Explicit modular deployments must never require the Learning Portal tables.
 // Preserve the existing Portal-disabled restriction for the legacy combined deployment.
 const deployment=resolveDeploymentConfig(process.env);
 if(!deployment.legacyDefault&&!user.email_confirmed_at)
  return taskError("Verify your account email before using My Tasks.",403);
 if(!deployment.legacyDefault&&deployment.mode==="combined"&&deployment.products.includes("portal")){
  try{
   const {organizations}=await getAuthorizedOrganizations(token);
   if(organizations.length){
    const saved=request.cookies.get("robotronix_active_org")?.value;
    const selected=organizations.find(org=>org.id===saved)??(organizations.length===1?organizations[0]:null);
    if(saved&&!selected)return taskError("Select an authorized organization in the Education Suite first.",403);
    // Multi-organization members may legitimately work across linked Tasks teams.
    // With no selected tenant, only allow account-level access if EVERY active
    // SaaS membership has a verified Tasks entitlement and mapped workspace.
    // An unavailable organization must never leak through this fallback.
    const candidates=selected?[selected]:organizations;
    for(const organization of candidates){
     const {modules}=await getAuthorizedModuleEntitlements(token,organization.id);
     if(modules.tasks!==true)return taskError("My Tasks is not enabled for this organization.",403);
     const {data:links,error:linkError}=await db.rpc("saas_resolve_module_links",{
      p_actor_id:user.id,p_organization_id:organization.id
     });
     if(linkError||!links||typeof links!=="object")
      return taskError("My Tasks organization access could not be verified.",503);
     if(links.tasks?.status!=="ready"||!Array.isArray(links.tasks?.workspaces)||links.tasks.workspaces.length===0)
      return taskError("My Tasks workspace is not available to this account.",403);
    }
   }
  }catch{return taskError("Organization permissions unavailable.",503);}
 }

 let legacyPortalActive=false;
 if(deployment.legacyDefault){
  const {data:profile,error:profileError}=await db.from("profiles").select("active").eq("id",user.id).maybeSingle();
  if(profileError)return taskError("Account verification is unavailable.",503);
  if(profile&&!profile.active)return taskError("Your Portal account is disabled.",403);
  legacyPortalActive=Boolean(profile?.active);
 }
 const {data:taskAccount,error:accountError}=await db.rpc("task_account_get",{p_actor_id:user.id});
 if(accountError)return taskError("Task account verification is unavailable.",503);
 if(taskAccount?.status==="suspended")return taskError("Task account is suspended.",403);
 if(taskAccount?.status!=="active"&&!legacyPortalActive)
  return taskError("Complete My Tasks onboarding to continue.",403);
 return {db,userId:user.id,verifiedEmail:user.email_confirmed_at&&user.email?user.email.trim().toLowerCase():null};
}

export function taskDbError(code?:string){
 if(code==="23503"||code==="23514"||code==="22P02"||code==="22007"||code==="22008")return taskError("Invalid task details.",400);
 if(code==="23505")return taskError("An item with this name already exists.",409);
 return taskError("Task operation failed.",500);
}
