"use client";
import {useParams} from "next/navigation";
import {useTenantAcademyAccess} from "@/lib/platform/use-tenant-academy-access";
import {EnrollmentDirectory} from "@/features/academy/enrollments/EnrollmentDirectory";
export default function Page(){const {academySlug}=useParams<{academySlug:string}>();const {access}=useTenantAcademyAccess(academySlug);if(!access)return null;return <EnrollmentDirectory key={access.organizationId} tenant={{slug:academySlug,organizationId:access.organizationId}}/>;}
