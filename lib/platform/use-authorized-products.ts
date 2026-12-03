"use client";
import {useEffect,useState} from "react";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
import type {ProductId} from "@/lib/platform/deployment";

export type AuthorizedProduct={id:ProductId;label:string;href:string};
type Org={id:string;slug:string;role:string};
type OrganizationResult={ok:boolean;organizations:Org[];selectedOrganizationId:string|null};
type Entitlements={ok:boolean;modules:Record<string,boolean>};
type ModuleLinks={ok:boolean;links:{crm:{status:string;tenantId:string|null};tasks:{status:string;workspaces:{id:string}[]}}};

/** Navigation only; each destination must independently authorize membership and records.
 * SaaS customer navigation is scoped to verified organization entitlements and
 * module memberships. Legacy product discovery is retained for standalone deployments. */
export function useAuthorizedProducts():readonly AuthorizedProduct[]{
 const [products,setProducts]=useState<AuthorizedProduct[]>([]);
 useEffect(()=>{
  let mounted=true,sequence=0;
  const client=getSupabaseBrowserClient();
  if(!client)return;
  async function authorizedGet(path:string,token:string){
   const response=await fetch(path,{cache:"no-store",headers:{Authorization:"Bearer "+token}});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.ok)throw Error("Access unavailable");
   return data;
  }
  const load=async(token:string|null|undefined)=>{
   const generation=++sequence;
   if(!token){if(mounted)setProducts([]);return;}
   try{
    const capabilities=await authorizedGet("/api/platform/capabilities",token);
    let verified:AuthorizedProduct[]=[];
    if(capabilities.mode==="combined"&&capabilities.legacyDefault!==true){
     // Never fall back to legacy /admin navigation when SaaS membership is present.
     const organizations=await authorizedGet("/api/platform/organizations",token) as OrganizationResult;
     const selected=organizations.organizations.find(x=>x.id===organizations.selectedOrganizationId);
     if(organizations.organizations.length){
      if(selected){
       const [access,mappings]=await Promise.all([
        authorizedGet("/api/platform/organization-modules?organizationId="+encodeURIComponent(selected.id),token) as Promise<Entitlements>,
        authorizedGet("/api/platform/organization-links?organizationId="+encodeURIComponent(selected.id),token) as Promise<ModuleLinks>
       ]);
       if(access.modules.academy===true&&/^[a-z0-9][a-z0-9-]*$/.test(selected.slug)){
        const route=["owner","admin"].includes(selected.role)?"/"+selected.slug+"/manage":
         selected.role==="trainer"?"/"+selected.slug+"/trainer":null;
        if(route)verified.push({id:"portal",label:"Academy",href:route});
       }
       if(access.modules.crm===true&&mappings.links.crm.status==="ready"&&mappings.links.crm.tenantId)
        verified.push({id:"crm",label:"Connect CRM",href:"/connect?suiteTenant="+encodeURIComponent(mappings.links.crm.tenantId)});
       if(access.modules.tasks===true&&mappings.links.tasks.status==="ready"&&mappings.links.tasks.workspaces?.length)
        verified.push({id:"tasks",label:"My Tasks",href:"/tasks/connected?view=teams&suiteWorkspace="+encodeURIComponent(mappings.links.tasks.workspaces[0].id)});
      }
      if(mounted&&generation===sequence)setProducts(verified);
      return;
     }
    }
    const legacy=await authorizedGet("/api/platform/my-products",token);
    const entries:unknown=legacy.products;
    if(!Array.isArray(entries))throw Error("Invalid product navigation");
    verified=entries.filter(x=>
     x&&typeof x==="object"&&["portal","crm","tasks"].includes(x.id)&&
     typeof x.label==="string"&&typeof x.href==="string"&&
     new RegExp("^/(?:admin|trainer|parent|student|connect|tasks)$").test(x.href)
    ) as AuthorizedProduct[];
    if(mounted&&generation===sequence)setProducts(verified);
   }catch{if(mounted&&generation===sequence)setProducts([]);}
  };
  void client.auth.getSession().then(({data})=>load(data.session?.access_token));
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
   void load(session?.access_token);
  });
  const refresh=()=>{void client.auth.getSession().then(({data})=>load(data.session?.access_token));};
  window.addEventListener("robotronix:organization-changed",refresh);
  return()=>{mounted=false;sequence++;subscription.unsubscribe();window.removeEventListener("robotronix:organization-changed",refresh);};
 },[]);
 return products;
}
