"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {AppShell} from "@/components/AppShell";
import {AdminPageHeader} from "@/components/admin/AdminPageHeader";
import {StudentForm} from "@/components/admin/StudentForm";
import {useTenantStudentAccess} from "@/features/academy/students/use-tenant-student-access";
export default function TenantNewStudentPage(){
 const {academySlug}=useParams<{academySlug:string}>();
 const {access,loading,error}=useTenantStudentAccess(academySlug);
 if(loading)return <main className="authPage"><div className="authCard" role="status">Verifying student creation permissions…</div></main>;
 if(!access)return <main className="authPage"><section className="authCard" role="alert">{error||"Academy unavailable"} <Link href="/workspace">Return to Suite</Link></section></main>;
 return <AppShell role="admin" tenantAcademy={{slug:academySlug}}>
  <AdminPageHeader eyebrow="STUDENT DIRECTORY" title="Add student manually"
   description="Use the original full student and guardian form. Student creation remains strictly inside this Academy."/>
  <section className="panel formPanel"><StudentForm tenant={{slug:academySlug,organizationId:access.organizationId}}/></section>
 </AppShell>;
}
