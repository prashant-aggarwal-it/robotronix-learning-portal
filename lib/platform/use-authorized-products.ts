"use client";
import {useEffect,useState} from "react";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
import type {ProductId} from "@/lib/platform/deployment";

export type AuthorizedProduct={id:ProductId;label:string;href:string};
/** Pure navigation state; the server resolves selected SaaS organization,
 * subscription entitlements, and CRM/Tasks module memberships. Legacy
 * standalone product discovery remains supported by the same endpoint.
 * All destination endpoints independently enforce record authorization. */
export function useAuthorizedProducts():readonly AuthorizedProduct[]{
 const [products,setProducts]=useState<AuthorizedProduct[]>([]);
 useEffect(()=>{
  let mounted=true,sequence=0;
  const client=getSupabaseBrowserClient();
  if(!client)return;
  const load=async(token:string|null|undefined)=>{
   const generation=++sequence;
   if(!token){if(mounted)setProducts([]);return;}
   try{
    const response=await fetch("/api/platform/my-products",{
     cache:"no-store",headers:{Authorization:"Bearer "+token}
    });
    const payload=await response.json().catch(()=>null);
    if(!response.ok||!payload?.ok||!Array.isArray(payload.products))throw Error("Access unavailable");
    const verified=payload.products.filter((x:unknown)=>{
     if(!x||typeof x!=="object")return false;
     const product=x as Partial<AuthorizedProduct>;
     if(!["portal","crm","tasks"].includes(product.id||"")||typeof product.label!=="string"||typeof product.href!=="string")return false;
     // Accept only known relative module route shapes; never caller-supplied URLs.
     return new RegExp("^/(?:admin|trainer|parent|student|connect|tasks)$").test(product.href)||
      new RegExp("^/[a-z0-9][a-z0-9-]*/(?:manage|trainer|family)$").test(product.href)||
      new RegExp("^/connect\\?suiteTenant=[0-9a-f-]{36}$").test(product.href)||
      new RegExp("^/tasks/connected\\?view=teams&suiteWorkspace=[0-9a-f-]{36}$").test(product.href);
    }) as AuthorizedProduct[];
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
