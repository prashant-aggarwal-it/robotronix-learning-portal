// Client selection coordination only. Server APIs and RLS remain authoritative.
export function createOrganizationSelectionQueue(){
 let tail=Promise.resolve();
 return function enqueue(work){
  const result=tail.then(work);
  tail=result.then(()=>undefined,()=>undefined);
  return result;
 };
}
export const enqueueOrganizationSelection=createOrganizationSelectionQueue();
export async function resolveAcademyAccess(slug,{request,isCurrent,applySelection,enqueue}){
 return enqueue(async()=>{
  if(!isCurrent())return null;
  const membership=await request("/api/platform/organizations");
  if(!isCurrent())return null;
  const org=Array.isArray(membership.organizations)&&membership.organizations.find(x=>x.slug===slug&&["owner","admin"].includes(x.role));
  if(!org)throw Error("Academy administrator access required");
  if(typeof org.id!=="string"||!org.id)throw Error("Academy membership unavailable");
  const enabled=await request("/api/platform/organization-modules?organizationId="+encodeURIComponent(org.id));
  if(!isCurrent())return null;
  if(enabled.organizationId!==org.id||enabled.modules?.academy!==true)throw Error("Academy subscription unavailable");
  const selection=await request("/api/platform/organizations",{method:"POST",body:JSON.stringify({organizationId:org.id})});
  if(!isCurrent())return null;
  if(selection.selectedOrganizationId!==org.id)throw Error("Unable to select this organization");
  applySelection(org.id);
  return {organizationId:org.id,slug:org.slug};
 });
}
