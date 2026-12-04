"use client";
import {usePathname} from "next/navigation";
import type {ReactNode} from "react";
import {RoleGuard} from "@/components/RoleGuard";
/** Keep the original global profile-role policy. Never authorize a SaaS owner
 * as a global Admin merely because they have organization membership. */
export default function LegacyAdminLayout({children}:{children:ReactNode}){
 const pathname=usePathname();
 return <RoleGuard key={pathname} allow={["admin"]}>{children}</RoleGuard>;
}
