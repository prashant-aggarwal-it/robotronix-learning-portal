import {NextRequest} from "next/server";
import {studentProfileOperation} from "@/lib/server/saas/student-profile-service";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{id:string}>};
export async function GET(request:NextRequest,{params}:Context){
 const {id}=await params;
 return studentProfileOperation(request,"get",request.nextUrl.searchParams.get("organizationId")||"",id);
}
export async function PATCH(request:NextRequest,{params}:Context){
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
  return Response.json({ok:false,error:"JSON required"},{status:415});
 const body:unknown=await request.json().catch(()=>null);
 if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({ok:false,error:"Invalid request"},{status:400});
 const {organizationId,student}=body as {organizationId?:string;student?:Record<string,unknown>};
 const {id}=await params;
 return studentProfileOperation(request,"update",organizationId||"",id,student);
}
export async function DELETE(request:NextRequest,{params}:Context){
 const {id}=await params;
 return studentProfileOperation(request,"delete",request.nextUrl.searchParams.get("organizationId")||"",id);
}
