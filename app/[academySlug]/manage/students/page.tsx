"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {StudentDirectory} from "@/features/academy/students/StudentDirectory";
import {useTenantStudentAccess} from "@/features/academy/students/use-tenant-student-access";
export default function TenantStudentsPage(){
 const {academySlug}=useParams<{academySlug:string}>();
 const {access,loading,error}=useTenantStudentAccess(academySlug);
 if(loading)return <main className="authPage"><div className="authCard" role="status">Verifying Academy Student Directory…</div></main>;
 if(!access)return <main className="authPage"><section className="authCard" role="alert">{error||"Academy unavailable"} <Link href="/workspace">Return to Suite</Link></section></main>;
 return <StudentDirectory tenant={{slug:academySlug,organizationId:access.organizationId}}/>;
}
