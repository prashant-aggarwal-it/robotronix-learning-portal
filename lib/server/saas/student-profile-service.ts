import "server-only";
import {createClient} from "@supabase/supabase-js";
import {NextRequest,NextResponse} from "next/server";
import {requireAuthorizedTenantCapability,readBearerToken,SaaSAccessError} from "@/lib/server/saas/organization-context";

type Action="list"|"get"|"create"|"update"|"delete";
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers={"Cache-Control":"private, no-store","Vary":"Authorization, Cookie"};
const bad=(error:string,status:number)=>NextResponse.json({ok:false,error},{status,headers});
/** All operations require active membership, capability and subscription.
 * The service-only RPC atomically validates record ownership and persists
 * both students and guardians; no client-supplied scope grants access.
 */
export async function studentProfileOperation(
 request:NextRequest,action:Action,orgId:string,id?:string,student:Record<string,unknown>={}
){
 if(!validId.test(orgId))return bad("Valid organizationId required",400);
 if(id&&!validId.test(id))return bad("Invalid student ID",400);
 if(!student||typeof student!=="object"||Array.isArray(student))return bad("Invalid student profile",400);
 try{
  const token=readBearerToken(request.headers.get("authorization"));
  const {userId}=await requireAuthorizedTenantCapability(token,orgId,"academy","academy.students.manage");
  const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return bad("Academy service unavailable",503);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.rpc("saas_academy_student_profile_v1",{
   p_actor_id:userId,p_organization_id:orgId,p_action:action,
   p_record_id:id??null,p_data:student
  });
  if(error){
   if(error.code==="42501")return bad("Student not accessible",403);
   if(["22023","22P02","23502","23514","22007","22008"].includes(error.code))return bad("Invalid student information",400);
   if(error.code==="23503")return bad("Student has linked history. Archive instead of deleting.",409);
   if(error.code==="23505")return bad("Student record conflicts with an existing record",409);
   return bad("Student operation unavailable",503);
  }
  return NextResponse.json({ok:true,organizationId:orgId,data},{headers,status:action==="create"?201:200});
 }catch(e){
  if(e instanceof SaaSAccessError)return bad(e.message,e.status);
  return bad("Student operation unavailable",503);
 }
}
