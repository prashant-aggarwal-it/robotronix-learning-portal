"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useEffect,useState} from "react";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
import {AppShell} from "@/components/AppShell";
import {AdminPageHeader} from "@/components/admin/AdminPageHeader";
import {KpiCard} from "@/components/admin/KpiCard";
import {MiniBars} from "@/components/admin/MiniBars";
type Overview={organizationId:string;name:string;slug:string;students:number;trainers:number;courses:number;enrollments:number};
import {useTenantAcademyAccess} from "@/lib/platform/use-tenant-academy-access";
const recordKinds=["students","trainers","courses","enrollments"] as const;
/** The original Academy shell and KPI components, backed ONLY by a live
 * organization-scoped and subscription-guarded overview. The original /admin
 * repositories must not be used for new SaaS customers until certified. */
export default function AcademyManagement(){
 const {academySlug}=useParams<{academySlug:string}>();
 const {access,loading,error:accessError}=useTenantAcademyAccess(academySlug);
 const [info,setInfo]=useState<Overview|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(true);
 useEffect(()=>{let live=true;setBusy(true);setInfo(null);setError("");if(!access)return()=>{live=false};
  (async()=>{try{
   const client=getSupabaseBrowserClient();if(!client)throw Error("Authentication unavailable");
   const {data,error}=await client.rpc("saas_admin_academy_overview",{p_organization_id:access.organizationId});
   if(error||!data||data.organizationId!==access.organizationId||data.slug!==access.slug)throw Error("Academy overview unavailable for this organization");
   if(live)setInfo(data as Overview);
  }catch(e){if(live)setError(e instanceof Error?e.message:"Unable to open Academy");}
  finally{if(live)setBusy(false);}})();return()=>{live=false};},[access]);
 if(loading)return <main className="authPage"><div className="authCard" role="status">Verifying Academy access…</div></main>;
 if(!access)return <main className="authPage"><section className="authCard" role="alert"><h1>Academy access unavailable</h1><p>{accessError||"Organization access is not enabled."}</p><Link href="/workspace">Return to Education Suite</Link></section></main>;
 if(busy||(info&&info.slug!==academySlug))return <main className="authPage"><div className="authCard" role="status">Verifying Academy access…</div></main>;
 if(error||!info)return <main className="authPage"><section className="authCard" role="alert"><h1>Academy access unavailable</h1><p>{error||"Organization access is not enabled."}</p><Link href="/workspace">Return to Education Suite</Link></section></main>;
 const base="/"+academySlug+"/manage";
 return <AppShell role="admin" tenantAcademy={{slug:academySlug}}>
  <AdminPageHeader eyebrow="ACADEMY · ORGANIZATION" title="Dashboard" description={"Manage "+info.name+"'s learners, trainers, courses and enrollments in one connected workspace."}
   actions={<Link className="button" href={base+"/students"}>Manage learners</Link>}/>
  <section className="dashboardKpis adminCommandKpis" aria-label="Academy operational metrics">
   {recordKinds.map((kind,i)=><Link key={kind} className="adminKpiLink" href={(kind==="students"?base+"/students":base+"/records?kind="+kind)}>
    <KpiCard label={kind[0].toUpperCase()+kind.slice(1)} value={info[kind]} tone={(["teal","slate","purple","amber"] as const)[i]} detail="Open organization records"/>
   </Link>)}
  </section>
  <section className="dashboardGrid dashboardGridTwo adminCommandGrid">
   <div className="panel adminCommandPanel">
    <div className="panelHeader"><div><h2>Learning operations</h2><p>Manage records with verified organization access.</p></div></div>
    <div className="actionList adminCommandActions">
     {recordKinds.map(kind=><Link key={kind} href={(kind==="students"?base+"/students":base+"/records?kind="+kind)}><span className="adminAttentionDot"/>
       <span><b>{kind[0].toUpperCase()+kind.slice(1)}</b><small>View and maintain {kind} for {info.name}</small></span><span className="adminAttentionArrow">→</span>
      </Link>)}
    </div>
   </div>
   <div className="panel">
    <div className="panelHeader"><div><h2>Academy at a glance</h2><p>Live counts for the selected organization</p></div></div>
    <MiniBars items={recordKinds.map(kind=>({label:kind[0].toUpperCase()+kind.slice(1),value:info[kind]}))}/>
   </div>
  </section>
  <section className="panel" style={{marginTop:24}}>
   <div className="panelHeader"><div><h2>Academy administration</h2><p>Organization-scoped settings and team management.</p></div></div>
   <div className="actionList adminCommandActions">
    <Link href="/workspace/invitations"><span><b>Invite team members</b><small>Assign your organization's staff access</small></span><span className="adminAttentionArrow">→</span></Link>
    <Link href="/workspace/families"><span><b>Invite families</b><small>Connect parents and learners</small></span><span className="adminAttentionArrow">→</span></Link>
    <Link href="/workspace/trainers"><span><b>Link trainers</b><small>Assign trainer accounts</small></span><span className="adminAttentionArrow">→</span></Link>
    <Link href={base+"/email"}><span><b>Academy email</b><small>Configure your organization's email connection</small></span><span className="adminAttentionArrow">→</span></Link>
   </div>
  </section>
 </AppShell>;
}
