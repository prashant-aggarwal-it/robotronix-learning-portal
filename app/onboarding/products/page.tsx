"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
import {loadAuthDeployment} from "@/lib/platform/auth-client";

type Organization={id:string;displayName:string;role:string};
type Setup={name:string;modules:string[];organizationId:string};
const labels:Record<string,string>={academy:"Academy",crm:"Connect CRM",tasks:"My Tasks"};
/** Subscription configuration is owned by Platform Super Admin.
 * Customer owners can review their entitlements, not provision paid modules. */
export default function ProductSetup(){
 const router=useRouter();
 const [setup,setSetup]=useState<Setup|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{let active=true;(async()=>{try{
  const client=getSupabaseBrowserClient();
  if(!client)throw Error("Authentication unavailable");
  const {data:{session}}=await client.auth.getSession();
  if(!session){router.replace("/login");return;}
  const deployment=await loadAuthDeployment();
  if(deployment.mode!=="combined"||deployment.legacyDefault){router.replace("/");return;}
  const authorized=async(path:string)=>{
   const response=await fetch(path,{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
   const body=await response.json().catch(()=>null);
   if(!response.ok||!body?.ok)throw Error(body?.error||"Organization access unavailable");
   return body;
  };
  const organizations=await authorized("/api/platform/organizations");
  const selected=(organizations.organizations as Organization[]).find(x=>x.id===organizations.selectedOrganizationId);
  if(!selected){if(active)setError("Select your organization from the workspace before reviewing applications.");return;}
  if(!["owner","admin"].includes(selected.role)){
   if(active)setError("Only organization owners and administrators can review applications.");
   return;
  }
  const result=await authorized("/api/platform/organization-modules?organizationId="+encodeURIComponent(selected.id));
  if(active)setSetup({name:selected.displayName,organizationId:selected.id,
   modules:Object.entries(result.modules as Record<string,boolean>).filter(([,enabled])=>enabled===true).map(([key])=>key)});
 }catch(e){if(active)setError(e instanceof Error?e.message:"Unable to load applications");}
 finally{if(active)setLoading(false);}
 })();return()=>{active=false};},[router]);
 return <main className="authPage"><section className="authCard">
  <Link href="/workspace" className="authBrand"><img src="/brand/robotronix-horizontal.png" alt="Robotronix"/></Link>
  <div className="formStepHead"><span>ORGANIZATION SETTINGS</span><h1>Your applications</h1>
   <p>Review the applications enabled for your organization. Subscription changes are managed by the Robotronix Education Suite platform administrator.</p></div>
  {loading&&<p role="status">Checking organization applications…</p>}
  {setup&&<div className="infoBanner">
   <strong>{setup.name}</strong>
   <p>{setup.modules.length?"Enabled applications:":"No applications are currently enabled."}</p>
   {setup.modules.length>0&&<ul>{setup.modules.map(key=><li key={key}>{labels[key]||key}</li>)}</ul>}
   <p>To add or change applications, contact your platform administrator. No subscription changes can be made from this page.</p>
  </div>}
  {error&&<div role="alert" className="errorBanner">{error}</div>}
  <p style={{marginTop:20}}><Link href="/workspace">← Back to your workspace</Link></p>
 </section></main>;
}
