"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useTenantAcademyAccess} from "@/lib/platform/use-tenant-academy-access";
import {AppShell} from "@/components/AppShell";
import {AdminPageHeader} from "@/components/admin/AdminPageHeader";
import {CourseForm} from "@/components/admin/CourseForm";
export default function Page(){const {academySlug}=useParams<{academySlug:string}>();const {access}=useTenantAcademyAccess(academySlug);if(!access)return null;return <AppShell role="admin" tenantAcademy={{slug:academySlug,activeKind:"courses"}}><AdminPageHeader title="Add Course" description="Create a course in your organization." actions={<Link className="button ghost" href={"/"+academySlug+"/manage/courses"}>Back to courses</Link>}/><section className="panel formPanel"><CourseForm key={access.organizationId} tenant={{slug:academySlug,organizationId:access.organizationId}}/></section></AppShell>;}
