"use client";
import {useEffect,useState} from "react";
import {getSupabaseBrowserClient,setAcademyBrowserOrganizationContext} from "@/lib/supabase/browser";
type Membership={id:string;slug:string;role:string};
export type TenantStudentAccess={organizationId:string;slug:string};
export function useTenantStudentAccess(slug:string){
 const [access,setAccess]=useState<TenantStudentAccess|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{
  let live=true;setLoading(true);setAccess(null);setError("");
  (async()=>{
   const client=getSupabaseBrowserClient();if(!client)throw Error("Authentication unavailable");
   const {data:{session}}=await client.auth.getSession();if(!session)throw Error("Sign in first");
   const headers={Authorization:"Bearer "+session.access_token};
   const response=await fetch("/api/platform/organizations",{headers,cache:"no-store"});
   const membership=await response.json().catch(()=>null);
   if(!response.ok||!membership?.ok)throw Error("Academy membership unavailable");
   const org=(membership.organizations as Membership[]).find(x=>x.slug===slug&&["owner","admin"].includes(x.role));
   if(!org)throw Error("Academy administrator access required");
   const modules=await fetch("/api/platform/organization-modules?organizationId="+encodeURIComponent(org.id),{headers,cache:"no-store"});
   const enabled=await modules.json().catch(()=>null);
   if(!modules.ok||!enabled?.ok||enabled.modules?.academy!==true)
    throw Error("Academy subscription unavailable");
   const selection=await fetch("/api/platform/organizations",{
    method:"POST",headers:{"Content-Type":"application/json",...headers},
    body:JSON.stringify({organizationId:org.id}),cache:"no-store"
   });
   if(!selection.ok)throw Error("Unable to select this organization");
   setAcademyBrowserOrganizationContext(org.id);
   window.dispatchEvent(new Event("robotronix:organization-changed"));
   if(live)setAccess({organizationId:org.id,slug:org.slug});
  })().catch(e=>{if(live)setError(e instanceof Error?e.message:"Academy unavailable");})
    .finally(()=>{if(live)setLoading(false);});
  return()=>{live=false};
 },[slug]);
 return{access,loading,error};
}
