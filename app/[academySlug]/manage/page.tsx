"use client";
import {useParams} from "next/navigation";
import {useTenantAcademyAccess} from "@/lib/platform/use-tenant-academy-access";
import {AcademyDashboard} from "@/features/academy/AcademyDashboard";
export default function AcademyManagement(){
 const {academySlug}=useParams<{academySlug:string}>();
 const {access}=useTenantAcademyAccess(academySlug);
 if(!access)return null;
 return <AcademyDashboard key={access.organizationId} tenant={{slug:academySlug,organizationId:access.organizationId}}/>;
}
