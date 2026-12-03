import {resolveDeploymentConfig} from "@/lib/platform/deployment";
import {NextRequest,NextResponse} from "next/server";
import {connectSession,isConnectSession,connectFailure,connectRpcFailure,invokeConnect,noStore} from "@/lib/server/connect-auth";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const auth=await connectSession(request);if(!isConnectSession(auth))return auth;
 const result=await invokeConnect<Array<{tenant_id:string;slug:string;workspace_name:string;tenant_status:string;membership_role:string}>>(auth,"connect_my_workspaces",{p_actor_id:auth.actorId});
 if(result.error)return connectRpcFailure(result.error,result.code);
 const workspaces=result.data||[];
 // Hide SaaS-linked CRM tenants with revoked membership or disabled subscriptions.
 const deployment=resolveDeploymentConfig(process.env);
 if(deployment.legacyDefault||deployment.mode!=="combined"||!deployment.products.includes("portal"))
  return NextResponse.json({ok:true,workspaces},{headers:noStore});
 const permissions=await Promise.all(workspaces.map(w=>auth.admin.rpc("saas_connect_tenant_allowed_v1",{
  p_actor_id:auth.actorId,p_tenant_id:w.tenant_id
 })));
 if(permissions.some(p=>p.error))return connectFailure("Workspace permissions unavailable.",503);
 return NextResponse.json({ok:true,workspaces:workspaces.filter((_,i)=>permissions[i].data===true)},{headers:noStore});
}
export async function POST(request:NextRequest){
 const auth=await connectSession(request);if(!isConnectSession(auth))return auth;
 // SaaS organization customers cannot create unbilled standalone CRM tenants.
 const deployment=resolveDeploymentConfig(process.env);
 if(!deployment.legacyDefault&&deployment.mode==="combined"&&deployment.products.includes("portal")){
  const {data:orgs,error:orgError}=await auth.admin.rpc("saas_authorized_organizations",{p_actor_id:auth.actorId});
  if(orgError)return connectFailure("Organization access verification unavailable.",503);
  if(Array.isArray(orgs)&&orgs.length>0)return connectFailure("Contact the platform administrator to manage organization workspaces.",403);
 }
 const body=await request.json().catch(()=>null);
 if(!body||typeof body!=="object"||Array.isArray(body))return connectFailure("Invalid workspace request.",400);
 const name=typeof body.name==="string"?body.name.trim():"";
 const slug=typeof body.slug==="string"?body.slug.trim().toLowerCase():"";
 if(name.length<2||name.length>120||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>80)
  return connectFailure("Enter a workspace name (2–120 characters) and a valid slug.",400);
 const result=await invokeConnect<string>(auth,"connect_create_workspace",{p_actor_id:auth.actorId,p_slug:slug,p_name:name});
 if(result.error)return connectRpcFailure(result.error,result.code);
 return NextResponse.json({ok:true,workspaceId:result.data},{status:201,headers:noStore});
}
