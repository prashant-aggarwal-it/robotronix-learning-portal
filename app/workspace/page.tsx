"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {getSupabaseBrowserClient,setAcademyBrowserOrganizationContext} from "@/lib/supabase/browser";
import {loadAuthDeployment} from "@/lib/platform/auth-client";
import {suiteModuleById} from "@/lib/platform/suite-modules";
import {SuiteOrganizationSwitcher} from "@/components/SuiteOrganizationSwitcher";
import {SignOutButton} from "@/components/SignOutButton";
import {ThemeSwitcher} from "@/components/ThemeSwitcher";
import {TenantIdentity} from "@/components/TenantIdentity";
import {TenantVendorAttribution} from "@/components/TenantVendorAttribution";
import {useTenantBranding} from "@/components/TenantBrandingProvider";

type Workspace={id:string;slug:string;name:string;role:string;modules:string[];crmAccess:boolean;tasksAccess:boolean};
type ModuleLinks={crm:{status:string;tenantId:string|null};tasks:{status:string;workspaces:{id:string;role:string}[]}};
export default function WorkspacePage(){
 const router=useRouter();
 const {branding}=useTenantBranding();
 const [workspaces,setWorkspaces]=useState<Workspace[]>([]);
 const [current,setCurrent]=useState("");
 const [familyOrgs,setFamilyOrgs]=useState<string[]>([]);
 const [links,setLinks]=useState<ModuleLinks|null>(null);
 const [entitlements,setEntitlements]=useState<Record<string,boolean>|null>(null);
 const [entitlementError,setEntitlementError]=useState(false);
 const [linksStatus,setLinksStatus]=useState<"loading"|"ready"|"error">("loading");
 const [status,setStatus]=useState<"loading"|"ready"|"error">("loading");
 const [message,setMessage]=useState("");
 useEffect(()=>{let live=true;(async()=>{try{
  const client=getSupabaseBrowserClient();if(!client)throw Error("Authentication unavailable.");
  const {data:{session}}=await client.auth.getSession();
  if(!session){router.replace("/login");return;}
  const config=await loadAuthDeployment();
  if(config.mode!=="combined"||config.legacyDefault){router.replace("/");return;}
  const {data,error}=await client.rpc("saas_my_workspaces");
  if(error)throw error;
  const rows=Array.isArray(data)?data as Workspace[]:[];
  if(!rows.length){router.replace("/onboarding/organization");return;}
  const response=await fetch("/api/platform/organizations",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
  // A stale selection is discarded by the server, never treated as authorization.
  if(!response.ok)throw Error("Organization selection unavailable.");
  const selection=await response.json();
  const suggested=rows.find(x=>x.id===selection.selectedOrganizationId)?.id||(rows.length===1?rows[0].id:"");
  if(suggested&&suggested!==selection.selectedOrganizationId){
   const save=await fetch("/api/platform/organizations",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({organizationId:suggested}),cache:"no-store"});
   if(!save.ok)throw Error("Organization selection was rejected.");
  }
  setAcademyBrowserOrganizationContext(suggested||null);
  const family=await client.rpc("saas_my_academy_family");
  if(family.error)throw family.error;
  const familyIds=Array.isArray(family.data)?family.data.map((x:{organizationId?:string})=>x.organizationId).filter(Boolean) as string[]:[];
  if(live){setWorkspaces(rows);setCurrent(suggested);setFamilyOrgs(familyIds);setStatus("ready");}
 }catch{if(live){setMessage("Your workspace could not be loaded. Please refresh or sign in again.");setStatus("error");}}
 })();return()=>{live=false};},[router]);
 useEffect(()=>{let live=true;
  setLinks(null);setLinksStatus("loading");setEntitlements(null);setEntitlementError(false);
  if(!current)return()=>{live=false};
  (async()=>{try{
   const client=getSupabaseBrowserClient(),session=(await client?.auth.getSession())?.data.session;
   if(!session)throw Error("Sign in first");
   const response=await fetch("/api/platform/organization-modules?organizationId="+encodeURIComponent(current),{
    headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"
   });
   const access=await response.json().catch(()=>null);
   if(!response.ok||!access?.ok||!access.modules)throw Error("Organization entitlements unavailable");
   if(live)setEntitlements(access.modules as Record<string,boolean>);
   const linksResponse=await fetch("/api/platform/organization-links?organizationId="+encodeURIComponent(current),{
    headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"
   });
   const body=await linksResponse.json().catch(()=>null);
   if(!linksResponse.ok||!body?.ok||!body.links)throw Error("Organization module links unavailable");
   if(live){setLinks(body.links as ModuleLinks);setLinksStatus("ready");}
  }catch{if(live){setLinksStatus("error");setEntitlementError(true);}}})();
  return()=>{live=false};
 },[current]);
 const org=workspaces.find(x=>x.id===current);
 const familyAccess=Boolean(org&&familyOrgs.includes(org.id));
 const academyHref=org&&["owner","admin"].includes(org.role)?"/"+org.slug+"/manage":
  org?.role==="trainer"?"/"+org.slug+"/trainer":familyAccess?"/"+org?.slug+"/family":null;
 const entries=org?[
  {id:"academy",href:academyHref,description:"Students, trainers, courses and learning operations.",detail:academyHref?"Open Academy":"Access setup pending"},
  {id:"crm",href:linksStatus==="ready"&&org.crmAccess&&links?.crm.status==="ready"&&links.crm.tenantId?
    "/connect?suiteTenant="+encodeURIComponent(links.crm.tenantId):null,
   description:"Enquiries, admissions and communication.",detail:linksStatus==="loading"?"Checking CRM access…":"CRM workspace unavailable"},
  {id:"tasks",href:linksStatus==="ready"&&org.tasksAccess&&links?.tasks.status==="ready"&&links.tasks.workspaces?.length?
    "/tasks/connected?view=teams&suiteWorkspace="+encodeURIComponent(links.tasks.workspaces[0].id):null,
   description:"Priorities, planning and collaborative tasks.",detail:linksStatus==="loading"?"Checking Tasks access…":"Tasks workspace unavailable"}
 ].filter(x=>entitlements?.[x.id]===true):[];
 return <main className="suiteHome">
  <header className="suiteHomeHeader">
   <div><span className="suiteEyebrow">{branding?.name||"Robotronix Education Suite"}</span>
    <h1>Education Suite</h1><p>{org?"Welcome to "+org.name+" · "+org.role+" workspace":"Your connected learning workspace"}</p>
    {branding?.logoUrl&&<TenantIdentity/>}<TenantVendorAttribution/></div>
   <div className="suiteHomeControls"><SuiteOrganizationSwitcher/><ThemeSwitcher/><SignOutButton/></div>
  </header>
  {status==="loading"&&<p role="status">Loading authorized organizations…</p>}
  {status==="error"&&<p role="alert" className="suiteOrgError">{message}</p>}
  {status==="ready"&&!org&&<p role="status">Select an organization to open its applications.</p>}
  {status==="ready"&&org&&<>
   <h2>Your applications</h2>
   {entitlements===null&&linksStatus==="loading"&&<p role="status">Verifying your subscription and applications…</p>}
   {entitlementError&&entitlements===null&&<p role="alert" className="suiteOrgError">Module permissions could not be verified. Refresh this page to retry.</p>}
   <div className="suiteHomeGrid" aria-label="Your enabled applications">
    {entries.map(entry=>{
     const module=suiteModuleById(entry.id==="academy"?"portal":entry.id==="crm"?"crm":"tasks");
     const body=<><span className="suiteHomeIcon" aria-hidden="true">{module.icon}</span>
      <strong>{module.label}</strong><span>{entry.description}</span>
      <small>{entry.href?"Open application →":entry.detail}</small></>;
     return entry.href?<Link key={entry.id} className="suiteHomeCard" href={entry.href}>{body}</Link>:
      <div key={entry.id} className="suiteHomeCard" aria-disabled="true">{body}</div>;
    })}
   </div>
   {linksStatus==="error"&&entitlements!==null&&(entitlements.crm||entitlements.tasks)&&
    <p role="alert" className="suiteOrgError">CRM and Tasks access could not be verified. Refresh this page to retry.</p>}
   {org.role==="owner"&&<section className="suiteWorkspaceSettings">
    <h2>Organization settings</h2>
    <nav aria-label="Organization settings">
     <Link href="/workspace/invitations">Invite team members</Link>
     {entitlements?.academy===true&&<><Link href="/workspace/families">Invite families</Link>
      <Link href="/workspace/trainers">Link trainers</Link>
      <Link href="/onboarding/branding">Academy branding</Link>
      <Link href={"/"+org.slug}>Academy entry page</Link></>}
     <Link href="/onboarding/products">Product configuration</Link>
    </nav>
   </section>}
  </>}
  <p className="suiteHomeNote">Each application verifies access independently. Legacy Academy administration is not exposed to SaaS organizations until tenant isolation is certified.</p>
 </main>;
}
