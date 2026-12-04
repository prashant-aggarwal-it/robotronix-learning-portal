"use client";
import {useParams,usePathname} from "next/navigation";
import type {ReactNode} from "react";
import {TenantAcademyRouteBoundary} from "@/components/TenantAcademyRouteBoundary";
/** Protect every current and future management page before mounting its client effects.
 * Path changes remount the boundary, reverify live access and discard old page state. */
export default function AcademyManagementLayout({children}:{children:ReactNode}){
 const {academySlug}=useParams<{academySlug:string}>();
 const pathname=usePathname();
 return <TenantAcademyRouteBoundary key={pathname} slug={academySlug}>{children}</TenantAcademyRouteBoundary>;
}
