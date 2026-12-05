import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {resolveDeploymentConfig,type ProductId} from "@/lib/platform/deployment";
import {getAuthorizedOrganizations,getAuthorizedModuleEntitlements,SaaSAccessError} from "@/lib/server/saas/organization-context";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const noStore={"Cache-Control":"no-store"};
type ProductNavigation={id:ProductId;label:string;href:string};
function portalDestination(role:unknown):string|null{
 return role==="admin"?"/admin":role==="trainer"?"/trainer":
  role==="parent"?"/parent":role==="student"?"/student":null;
}
/** Only return products that are both installed and associated with this user.
 * A CRM user without a workspace must first complete CRM onboarding; this is not
 * a product switch entitlement. Supabase service-role credentials never leave server.
 */
export async function GET(request:NextRequest){
 let deployment;
 try{deployment=resolveDeploymentConfig(process.env);}
 catch{return NextResponse.json({ok:false,error:"Module configuration unavailable"},{status:503,headers:noStore});}
 const token=request.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
 if(!token)return NextResponse.json({ok:false,error:"Sign in first"},{status:401,headers:noStore});
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return NextResponse.json({ok:false,error:"Account service unavailable"},{status:503,headers:noStore});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await db.auth.getUser(token);
 if(error||!user||user.is_anonymous)
  return NextResponse.json({ok:false,error:"Session invalid"},{status:401,headers:noStore});
 // SaaS organizations have their own membership and subscription model.
 // Resolve those first; a legacy global /admin role must never substitute
 // for the selected organization's Academy authorization.
 if(!deployment.legacyDefault&&deployment.mode==="combined"&&deployment.products.includes("portal")){
  try{
   const {organizations}=await getAuthorizedOrganizations(token);
   if(organizations.length){
    const saved=request.cookies.get("robotronix_active_org")?.value??null;
    const selected=organizations.find(o=>o.id===saved)??(organizations.length===1?organizations[0]:null);
    if(!selected)return NextResponse.json({ok:true,products:[],requiresOrganizationSelection:true},{headers:noStore});
    const {modules}=await getAuthorizedModuleEntitlements(token,selected.id);
    const scoped:ProductNavigation[]=[];
    if(deployment.products.includes("portal")&&modules.academy===true){
     const href=["owner","admin"].includes(selected.role)?"/"+selected.slug+"/manage":
      selected.role==="trainer"?"/"+selected.slug+"/trainer":
      selected.role==="parent"?"/"+selected.slug+"/family":null;
     if(href)scoped.push({id:"portal",label:"Academy",href});
    }
    if((deployment.products.includes("crm")&&modules.crm===true)||
       (deployment.products.includes("tasks")&&modules.tasks===true)){
     const {data:links,error:linkError}=await db.rpc("saas_resolve_module_links",{p_actor_id:user.id,p_organization_id:selected.id});
     if(linkError||!links||typeof links!=="object")
      return NextResponse.json({ok:false,error:"Module workspace mappings unavailable"},{status:503,headers:noStore});
     if(deployment.products.includes("crm")&&modules.crm===true&&links.crm?.status==="ready"&&links.crm?.tenantId)
      scoped.push({id:"crm",label:"Connect CRM",href:"/connect?suiteTenant="+encodeURIComponent(links.crm.tenantId)});
     const task=links.tasks?.workspaces?.[0]?.id;
     if(deployment.products.includes("tasks")&&modules.tasks===true&&links.tasks?.status==="ready"&&task)
      scoped.push({id:"tasks",label:"My Tasks",href:"/tasks/connected?view=teams&suiteWorkspace="+encodeURIComponent(task)});
    }
    return NextResponse.json({ok:true,products:scoped,organizationId:selected.id},{headers:noStore});
   }
  }catch(e){
   const status=e instanceof SaaSAccessError?e.status:503;
   return NextResponse.json({ok:false,error:"Organization access unavailable"},{status,headers:noStore});
  }
 }
 const products:ProductNavigation[]=[];
 let disabledPortal=false;
 if(deployment.products.includes("portal")){
  const {data:profile,error:profileError}=await db.from("profiles")
   .select("active,role").eq("id",user.id).maybeSingle();
  if(profileError)return NextResponse.json({ok:false,error:"Portal access unavailable"},{status:503,headers:noStore});
  disabledPortal=profile?.active===false;
  const href=profile?.active?portalDestination(profile.role):null;
  if(href){
   // Trainer access can be separately disabled even when the profile is active.
   let active=true;
   if(profile?.role==="trainer"){
    const {data:trainer,error:trainerError}=await db.from("trainers").select("id").eq("profile_id",user.id).maybeSingle();
    if(trainerError)return NextResponse.json({ok:false,error:"Portal access unavailable"},{status:503,headers:noStore});
    if(trainer?.id){
     const {data:access,error:accessError}=await db.from("portal_access_requests").select("status")
       .eq("target_type","trainer").eq("target_id",trainer.id).maybeSingle();
     if(accessError)return NextResponse.json({ok:false,error:"Portal access unavailable"},{status:503,headers:noStore});
     active=access?.status!=="disabled";
    }
   }
   if(active)products.push({id:"portal",label:"Learning Portal",href});
  }
 }
 // Preserve legacy global disabled Portal policy.
 if(disabledPortal&&deployment.legacyDefault)
  return NextResponse.json({ok:true,products:[]},{headers:noStore});
 if(deployment.products.includes("crm")){
  const {data,error:workspaceError}=await db.rpc("connect_my_workspaces",{p_actor_id:user.id});
  if(workspaceError)return NextResponse.json({ok:false,error:"CRM access unavailable"},{status:503,headers:noStore});
  if(Array.isArray(data)&&data.length>0)
   products.push({id:"crm",label:"Connect CRM",href:"/connect"});
 }
 if(deployment.products.includes("tasks")){
  const {data,error:tasksError}=await db.rpc("task_account_get",{p_actor_id:user.id});
  if(tasksError)return NextResponse.json({ok:false,error:"Tasks access unavailable"},{status:503,headers:noStore});
  if(data?.status==="active")
   products.push({id:"tasks",label:"My Tasks",href:"/tasks"});
 }
 return NextResponse.json({ok:true,products},{headers:noStore});
}
