"use client";
import {useParams} from "next/navigation";
import {useTenantAcademyAccess} from "@/lib/platform/use-tenant-academy-access";
import {TrainerDirectory} from "@/features/academy/trainers/TrainerDirectory";
export default function TenantTrainerReadPilot(){
 const {academySlug}=useParams<{academySlug:string}>();
 const {access}=useTenantAcademyAccess(academySlug);
 if(!access)return null;
 return <TrainerDirectory key={access.organizationId} tenant={{slug:academySlug,organizationId:access.organizationId}}/>;
}
