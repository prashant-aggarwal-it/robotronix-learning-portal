import {NextRequest} from "next/server";
import {studentProfileOperation} from "@/lib/server/saas/student-profile-service";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 return studentProfileOperation(request,"list",request.nextUrl.searchParams.get("organizationId")||"");
}
export async function POST(request:NextRequest){
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
  return Response.json({ok:false,error:"JSON required"},{status:415});
 const body:unknown=await request.json().catch(()=>null);
 if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({ok:false,error:"Invalid request"},{status:400});
 const {organizationId,student}=body as {organizationId?:string;student?:Record<string,unknown>};
 return studentProfileOperation(request,"create",organizationId||"",undefined,student);
}
