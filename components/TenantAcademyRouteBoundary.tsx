"use client";
import Link from "next/link";
import {useEffect,useState,type ReactNode} from "react";
import {useResolveTenantAcademyAccess,TenantAcademyAccessContext} from "@/lib/platform/use-tenant-academy-access";
import {getAcademyBrowserOrganizationContext,getSupabaseBrowserClient} from "@/lib/supabase/browser";

/** Client render boundary only. Every API and RLS operation still authorizes independently. */
export function TenantAcademyRouteBoundary({slug,children}:{slug:string;children:ReactNode}){
 const state=useResolveTenantAcademyAccess(slug);
 const [invalidated,setInvalidated]=useState(false);
 const organizationId=state.access?.organizationId;
 useEffect(()=>{
  if(!organizationId)return;
  const check=()=>{if(getAcademyBrowserOrganizationContext()!==organizationId)setInvalidated(true);};
  window.addEventListener("robotronix:organization-changed",check);
  check();
  const client=getSupabaseBrowserClient();
  let sessionUser:string|undefined;
  const {data:{subscription}}=client?.auth.onAuthStateChange((event,session)=>{
   if(!session||event==="SIGNED_OUT"||(sessionUser&&session.user.id!==sessionUser))setInvalidated(true);
   if(session)sessionUser=session.user.id;
  })??{data:{subscription:null}};
  return()=>{window.removeEventListener("robotronix:organization-changed",check);subscription?.unsubscribe();};
 },[organizationId]);
 if(state.loading)return <main className="authPage"><div className="authCard" role="status">Verifying Academy access…</div></main>;
 if(invalidated||!state.access)return <main className="authPage"><section className="authCard" role="alert"><h1>Academy access unavailable</h1><p>{invalidated?"Organization or session changed. Reopen Academy from the Suite.":state.error||"Organization access is not enabled."}</p><Link href="/workspace">Return to Education Suite</Link></section></main>;
 return <TenantAcademyAccessContext.Provider value={state}>{children}</TenantAcademyAccessContext.Provider>;
}
