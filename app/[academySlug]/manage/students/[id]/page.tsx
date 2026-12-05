"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useTenantStudentAccess} from "@/features/academy/students/use-tenant-student-access";
import {StudentProfile} from "@/features/academy/students/StudentProfile";
export default function TenantStudentProfilePage(){
 const {academySlug,id}=useParams<{academySlug:string;id:string}>();
 const {access,loading,error}=useTenantStudentAccess(academySlug);
 if(loading)return <main className="authPage"><div className="authCard" role="status">Verifying Academy student permissions…</div></main>;
 if(!access)return <main className="authPage"><section className="authCard" role="alert">{error||"Academy unavailable"} <Link href="/workspace">Return to Suite</Link></section></main>;
 return <StudentProfile key={access.organizationId+":"+id} id={id} tenant={{slug:academySlug,organizationId:access.organizationId}}/>;
}
