"use client";
import {useParams} from "next/navigation";
import {useTenantAcademyAccess} from "@/lib/platform/use-tenant-academy-access";
import {CourseDetails} from "@/features/academy/courses/CourseDetails";
export default function Page(){const {academySlug,id}=useParams<{academySlug:string;id:string}>();const {access}=useTenantAcademyAccess(academySlug);if(!access)return null;return <CourseDetails key={access.organizationId+id} id={id} tenant={{slug:academySlug,organizationId:access.organizationId}}/>;}
