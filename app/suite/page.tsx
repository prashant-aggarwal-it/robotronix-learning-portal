"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
import {suiteModuleById,type SuiteModuleId} from "@/lib/platform/suite-modules";
import {SuiteOrganizationSwitcher} from "@/components/SuiteOrganizationSwitcher";
import {SignOutButton} from "@/components/SignOutButton";
import {ThemeSwitcher} from "@/components/ThemeSwitcher";
import {useTenantBranding} from "@/components/TenantBrandingProvider";
import {TenantIdentity} from "@/components/TenantIdentity";
import {TenantVendorAttribution} from "@/components/TenantVendorAttribution";

type Product={id:SuiteModuleId;label:string;href:string};
type OrgResponse={ok:boolean;organizations:{id:string;displayName:string;role:string}[];selectedOrganizationId:string|null;requiresSelection:boolean};
type ModulesResponse={ok:boolean;modules:Record<string,boolean>};
type LinksResponse={links:{crm:{status:string;tenantId:string|null};tasks:{status:string;workspaces:{id:string;role:string}[]}}};
async function request(path:string){
 const client=getSupabaseBrowserClient();
 if(!client)throw new Error("Authentication unavailable");
 const {data:{session}}=await client.auth.getSession();
 if(!session)throw new Error("Please sign in");
 const res=await fetch(path,{cache:"no-store",headers:{Authorization:"Bearer "+session.access_token}});
 const body=await res.json().catch(()=>null);
 if(!res.ok||!body?.ok)throw new Error(body?.error||"Unable to verify access");
 return body;
}
/** Landing page for verified module discovery. Never treats links as authorization. */
export default function SuiteHome(){
 const router=useRouter();
 const {branding}=useTenantBranding();
 const [products,setProducts]=useState<Product[]>([]);
 const [modules,setModules]=useState<Record<string,boolean>|null>(null);
 const [links,setLinks]=useState<LinksResponse["links"]|null>(null);
 const [organizationName,setOrganizationName]=useState("");
 const [hasOrganizations,setHasOrganizations]=useState(false);
 const [organizationUnavailable,setOrganizationUnavailable]=useState(false);
 const [needsSelection,setNeedsSelection]=useState(false);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(true);
 const [orgRevision,setOrgRevision]=useState(0);
 const [adminAccess,setAdminAccess]=useState(false);
 const [organizationError,setOrganizationError]=useState("");
 useEffect(()=>{
  const refresh=()=>setOrgRevision(n=>n+1);
  window.addEventListener("robotronix:organization-changed",refresh);
  return()=>window.removeEventListener("robotronix:organization-changed",refresh);
 },[]);
 useEffect(()=>{
  let active=true;
  setLoading(true);setOrganizationName("");setNeedsSelection(false);setModules(null);setLinks(null);setOrganizationUnavailable(false);setHasOrganizations(false);setOrganizationError("");setError("");
  void request("/api/platform-admin/access").then(()=>{if(active)setAdminAccess(true)}).catch(()=>{if(active)setAdminAccess(false)});
  (async()=>{
   const capabilities=await request("/api/platform/capabilities");
   // SaaS memberships use the unified customer workspace. Keep legacy /suite
   // discovery untouched for standalone installations and accounts without a SaaS organization.
   if(capabilities.mode==="combined"&&capabilities.legacyDefault!==true){
    try{
     const orgs=await request("/api/platform/organizations") as OrgResponse;
     if(orgs.organizations.length){router.replace("/workspace");return;}
    }catch{
     // The existing Suite logic below remains fail-closed if org discovery fails.
    }
   }
   const p=await request("/api/platform/my-products");
   const singleModule=capabilities.legacyDefault!==true&&capabilities.products?.length===1;
   if(!active)return;
   const verified=(p.products||[]).filter((x:Product)=>["portal","crm","tasks"].includes(x.id));
   setProducts(verified);
   // Legacy standalone CRM/Tasks deployments may intentionally not install SaaS.
   // When SaaS discovery is unavailable, existing product authorization still applies.
   try{
    const org=await request("/api/platform/organizations") as OrgResponse;
    if(!active)return;
    setHasOrganizations(org.organizations.length>0);
    setNeedsSelection(org.requiresSelection);
    const selected=org.organizations.find(x=>x.id===org.selectedOrganizationId);
    if(selected){
     setOrganizationName(selected.displayName);
     const access=await request("/api/platform/organization-modules?organizationId="+encodeURIComponent(selected.id)) as ModulesResponse;
     if(active)setModules(access.modules);
     const mapping=await request("/api/platform/organization-links?organizationId="+encodeURIComponent(selected.id)) as LinksResponse;
     if(active)setLinks(mapping.links);
    }
   }catch(e){if(active){setHasOrganizations(false);setModules(null);setLinks(null);setOrganizationUnavailable(!singleModule);setOrganizationError(e instanceof Error?e.message:"Organization access could not be verified")}}
  })().catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load your applications")})
  .finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[orgRevision,router]);
 const visible=products.filter(p=>!organizationUnavailable&&(!hasOrganizations||(!needsSelection&&modules?.[suiteModuleById(p.id).entitlement]===true)));
 return <main className="suiteHome">
  <header className="suiteHomeHeader">
   <div><span className="suiteEyebrow">{branding?.name||"Robotronix"}</span><h1>Education Suite</h1><p>{branding?.tagline||"Choose a workspace you are authorized to use."}</p>{branding?.logoUrl&&<TenantIdentity/>}<TenantVendorAttribution/></div>
   <div className="suiteHomeControls"><SuiteOrganizationSwitcher/><ThemeSwitcher/><SignOutButton/></div>
  </header>
  {loading&&<p role="status">Checking your workspace access…</p>}
  {error&&<p role="alert" className="suiteOrgError">{error}</p>}
  {!loading&&!error&&organizationUnavailable&&<div role="alert" className="suiteOrgError"><p>Unable to verify organization access: {organizationError||"Organization service unavailable"}.</p><button type="button" onClick={()=>setOrgRevision(v=>v+1)}>Retry access check</button></div>}
  {!loading&&adminAccess&&<p><Link href="/platform-admin">Open Super Admin Control Centre</Link></p>}
  {!loading&&!error&&!organizationUnavailable&&!hasOrganizations&&<p role="status">No academy membership is linked to this account. An academy owner can invite you, or use the Super Admin Control Centre if you have platform access.</p>}
  {!loading&&!error&&needsSelection&&<p role="status">Select an organization to view its enabled modules.</p>}
  {!loading&&!error&&hasOrganizations&&!needsSelection&&!modules&&<p role="alert">Module permissions could not be verified. Access is unavailable.</p>}
  {!loading&&!error&&organizationName&&<p>Active organization: <strong>{organizationName}</strong></p>}
  {!loading&&!error&&!organizationUnavailable&&hasOrganizations&&visible.length===0&&!needsSelection&&<p>No enabled modules are available for the selected academy.</p>}
  <div className="suiteHomeGrid" aria-label="Your enabled applications">
   {!loading&&!error&&visible.map(p=>{
    const module=suiteModuleById(p.id);
    const mappedOrg=hasOrganizations&&Boolean(modules);
    const unavailable=mappedOrg&&((p.id==="crm"&&links?.crm.status!=="ready")||(p.id==="tasks"&&links?.tasks.status!=="ready"));
    const href=p.id==="crm"&&mappedOrg&&links?.crm.tenantId
     ?p.href+"?suiteTenant="+encodeURIComponent(links.crm.tenantId)
     :p.id==="tasks"&&mappedOrg&&links?.tasks.workspaces?.length
      ?"/tasks/connected?view=teams&suiteWorkspace="+encodeURIComponent(links.tasks.workspaces[0].id)
      :p.href;
    const body=<><span className="suiteHomeIcon" aria-hidden="true">{module.icon}</span><strong>{module.label}</strong><span>{module.description}</span><small>{unavailable?"Organization workspace unavailable":"Open module →"}</small></>;
    return unavailable?<div className="suiteHomeCard" aria-disabled="true" key={p.id}>{body}</div>:<Link className="suiteHomeCard" href={href} key={p.id}>
     {body}
    </Link>;
   })}
  </div>
  <p className="suiteHomeNote">Navigation visibility is informational. Each module enforces access independently. Legacy Academy pages are not yet certified for multi-organization data isolation.</p>
 </main>;
}
