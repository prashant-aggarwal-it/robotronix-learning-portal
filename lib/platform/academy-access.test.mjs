import test from "node:test";
import assert from "node:assert/strict";
import {createOrganizationSelectionQueue,resolveAcademyAccess} from "./academy-access.mjs";
function fixture(){
 const calls=[],selected=[];let live=true;
 const request=async(path,init)=>{calls.push([path,init]);return init?{selectedOrganizationId:"A"}:path.includes("organization-modules")?{organizationId:"A",modules:{academy:true}}:{organizations:[{id:"A",slug:"a",role:"owner"},{id:"B",slug:"b",role:"trainer"}]};};
 const deps={request,isCurrent:()=>live,applySelection:id=>selected.push(id),enqueue:createOrganizationSelectionQueue()};
 return {calls,selected,deps,cancel:()=>{live=false}};
}
test("verified membership and entitlement precede selection",async()=>{const f=fixture();assert.deepEqual(await resolveAcademyAccess("a",f.deps),{organizationId:"A",slug:"a"});assert.equal(f.calls.length,3);assert.deepEqual(f.selected,["A"]);});
test("foreign and non-admin routes cannot select an organization",async()=>{const f=fixture();for(const slug of ["b","foreign"])await assert.rejects(resolveAcademyAccess(slug,f.deps),/administrator/);assert.deepEqual(f.selected,[]);assert.equal(f.calls.length,2);});
test("disabled and mismatched entitlements deny access",async()=>{for(const enabled of [{organizationId:"A",modules:{academy:false}},{organizationId:"B",modules:{academy:true}}]){const f=fixture();await assert.rejects(resolveAcademyAccess("a",{...f.deps,request:(p,i)=>p.includes("organization-modules")?Promise.resolve(enabled):f.deps.request(p,i)}),/subscription/);assert.deepEqual(f.selected,[]);}});
test("stale in-flight selection does not publish context; next switch runs after it",async()=>{const f=fixture();let entered,release;const started=new Promise(r=>entered=r),hold=new Promise(r=>release=r);const old=resolveAcademyAccess("a",{...f.deps,request:async(p,i)=>{if(i){entered();await hold;}return f.deps.request(p,i);}});await started;f.cancel();const next=f.deps.enqueue(async()=>f.selected.push("B"));release();assert.equal(await old,null);await next;assert.deepEqual(f.selected,["B"]);});
test("failed selection and queue failure do not publish context or poison next request",async()=>{const f=fixture();await assert.rejects(resolveAcademyAccess("a",{...f.deps,request:(p,i)=>i?Promise.resolve({selectedOrganizationId:"B"}):f.deps.request(p,i)}),/select/);assert.deepEqual(f.selected,[]);assert.equal((await resolveAcademyAccess("a",f.deps)).organizationId,"A");});
