"use client";
import type {ReactNode} from "react";
import Link from "next/link";
import {TenantIdentity} from "@/components/TenantIdentity";
import {ApplicationSwitcher} from "@/components/ApplicationSwitcher";
import {SuiteOrganizationSwitcher} from "@/components/SuiteOrganizationSwitcher";
import {ThemeSwitcher} from "@/components/ThemeSwitcher";
import {SignOutButton} from "@/components/SignOutButton";

/** Shared platform navigation; app-specific sidebar and data never live here.
 * Product links come from server-verified /api/platform/my-products.
 * Organization choice is server validated; switching returns to /workspace.
 */
export function SuiteHeader({
 current,context,actions,accountActions=true
}:{
 current:"portal"|"connect"|"tasks";
 context?:ReactNode;
 actions?:ReactNode;
 accountActions?:boolean;
}){
 return <header className="suiteUnifiedHeader" aria-label="Education Suite navigation">
  <div className="suiteUnifiedHeaderIdentity">
   <Link className="suiteUnifiedBrand" href="/suite" aria-label="Education Suite home">
    <TenantIdentity fallback="Robotronix Education Suite"/>
   </Link>
   <span className="suiteUnifiedPlatformName">Education Suite</span>
  </div>
  <ApplicationSwitcher current={current}/>
  <div className="suiteUnifiedHeaderControls">
   <SuiteOrganizationSwitcher/>
   {context&&<div className="suiteUnifiedContext">{context}</div>}
   {actions&&<div className="suiteUnifiedActions">{actions}</div>}
   {accountActions&&<div className="suiteUnifiedAccount"><ThemeSwitcher/><SignOutButton/></div>}
  </div>
 </header>;
}
