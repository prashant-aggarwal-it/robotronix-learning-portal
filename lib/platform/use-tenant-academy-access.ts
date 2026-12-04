"use client";
import {createContext,useContext,useEffect,useState} from "react";
import {getSupabaseBrowserClient,setAcademyBrowserOrganizationContext} from "@/lib/supabase/browser";
import {enqueueOrganizationSelection,resolveAcademyAccess,type AcademyAccess} from "./academy-access.mjs";
type State={slug:string;access:AcademyAccess|null;loading:boolean;error:string};
/** Mount tenant content only after verified access. Never grants global Admin. */
export function useResolveTenantAcademyAccess(slug:string){
 const [state,setState]=useState<State>({slug,access:null,loading:true,error:""});
 useEffect(()=>{
  let live=true;
  setState({slug,access:null,loading:true,error:""});
  async function request(path:string,init:RequestInit={}){
   const client=getSupabaseBrowserClient();if(!client)throw Error("Authentication unavailable");
   const {data:{session}}=await client.auth.getSession();if(!session)throw Error("Sign in first");
   const response=await fetch(path,{...init,cache:"no-store",headers:{Authorization:"Bearer "+session.access_token,...(init.body?{"Content-Type":"application/json"}:{})}});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.ok)throw Error(data?.error||"Academy access unavailable");
   return data;
  }
  resolveAcademyAccess(slug,{request,isCurrent:()=>live,enqueue:enqueueOrganizationSelection,applySelection:id=>{
   setAcademyBrowserOrganizationContext(id);
   window.dispatchEvent(new Event("robotronix:organization-changed"));
  }}).then(access=>{if(live)setState({slug,access,loading:false,error:""});})
   .catch(error=>{if(live)setState({slug,access:null,loading:false,error:error instanceof Error?error.message:"Academy unavailable"});});
  return()=>{live=false};
 },[slug]);
 // A new route must never render the previous organization's verified state.
 return state.slug===slug?state:{slug,access:null,loading:true,error:""};
}

// Only the Academy layout resolves access; route adapters consume the result.
export const TenantAcademyAccessContext=createContext<State|null>(null);
export function useTenantAcademyAccess(slug:string):State{
 const state=useContext(TenantAcademyAccessContext);
 if(!state)return {slug,access:null,loading:false,error:"Academy authorization boundary required"};
 return state.slug===slug?state:{slug,access:null,loading:true,error:""};
}
