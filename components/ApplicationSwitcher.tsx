"use client";
import Link from "next/link";
import {useAuthorizedProducts} from "@/lib/platform/use-authorized-products";
import type {ProductId} from "@/lib/platform/deployment";
import {suiteModuleById} from "@/lib/platform/suite-modules";

const icons:Record<ProductId,string>={
 portal:suiteModuleById("portal").icon,
 crm:suiteModuleById("crm").icon,
 tasks:suiteModuleById("tasks").icon
};
const currentId:Record<"portal"|"connect"|"tasks",ProductId>={
 portal:"portal",connect:"crm",tasks:"tasks"
};
const order:readonly ProductId[]=["crm","portal","tasks"];

/** A single, horizontal application launcher shared by all three application headers.
 * Unavailable products are never displayed; destinations are resolved by the
 * existing membership-, entitlement- and subscription-aware discovery endpoint.
 */
export function ApplicationSwitcher({current}:{current:"portal"|"connect"|"tasks"}){
 const products=useAuthorizedProducts();
 const selected=currentId[current];
 if(!products.some(product=>product.id===selected))return null;
 const visible=[...products].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
 return <nav className="suiteUnifiedApps" aria-label="Switch application">
  {visible.map(product=>product.id===selected?
   <span key={product.id} className="suiteUnifiedApp active" aria-current="page" title={product.label}>
    <span aria-hidden="true">{icons[product.id]}</span><span>{product.label}</span>
   </span>:
   <Link key={product.id} href={product.href} className="suiteUnifiedApp" title={"Open "+product.label}>
    <span aria-hidden="true">{icons[product.id]}</span><span>{product.label}</span>
   </Link>)}
  <Link href="/workspace" className="suiteUnifiedMore" aria-label="Open available applications and settings" title="Explore available applications">More Apps <span aria-hidden="true">▦</span></Link>
 </nav>;
}
