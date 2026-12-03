"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useEffect,useState} from "react";
import {AppShell} from "@/components/AppShell";
import {AdminPageHeader} from "@/components/admin/AdminPageHeader";
import {StudentForm} from "@/components/admin/StudentForm";
import {useTenantStudentAccess} from "@/features/academy/students/use-tenant-student-access";
import {getTenantStudent} from "@/features/academy/students/student-directory-data";
import type {StudentAdminRecord} from "@/lib/types";
export default function TenantStudentProfilePage(){
 const {academySlug,id}=useParams<{academySlug:string;id:string}>();
 const {access,loading,error}=useTenantStudentAccess(academySlug);
 const [record,setRecord]=useState<StudentAdminRecord|null>(null);
 const [status,setStatus]=useState("Verifying student ownership…");
 useEffect(()=>{
  if(!access){setRecord(null);return;}
  let live=true;setStatus("Loading student profile…");
  void getTenantStudent(access.organizationId,id).then(student=>{
   if(live){setRecord(student);setStatus(student?"":"Student not found");}
  }).catch(e=>{if(live){setRecord(null);setStatus(e instanceof Error?e.message:"Unable to load student");}});
  return()=>{live=false};
 },[access?.organizationId,id]);
 if(loading)return <main className="authPage"><div className="authCard" role="status">Verifying Academy permissions…</div></main>;
 if(!access)return <main className="authPage"><section className="authCard" role="alert">{error||"Academy unavailable"} <Link href="/workspace">Return to Suite</Link></section></main>;
 if(!record)return <AppShell role="admin" tenantAcademy={{slug:academySlug}}>
  <div className="panel" role="status">{status||"Student not found"}</div>
  <Link href={"/"+academySlug+"/manage/students"}>Back to Students</Link>
 </AppShell>;
 return <AppShell role="admin" tenantAcademy={{slug:academySlug}}>
  <AdminPageHeader eyebrow="STUDENT PROFILE" title={record.fullName}
   description={[record.grade,record.school,record.city,record.country].filter(Boolean).join(" · ")}
   actions={<Link className="button ghost" href={"/"+academySlug+"/manage/students"}>Student Directory</Link>}/>
  <section className="panel formPanel"><StudentForm record={record} tenant={{slug:academySlug,organizationId:access.organizationId}}/></section>
  <p className="suiteHomeNote">Enrollment, class progress, parent account controls and scheduling panels are available in the original Academy; their tenant-safe detail integrations are planned separately.</p>
 </AppShell>;
}
