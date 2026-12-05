"use client";
import {navigation,type Section} from "@/features/connect/model";
import {SuiteContextLink} from "@/components/SuiteContextLink";
import {SuiteHeader} from "@/components/SuiteHeader";

type Props={section:Section;loading:boolean;canOpenPortal:boolean;onRefresh:()=>void};

/** Keep all Connect CRM functionality and use the shared Suite header.
 * Do not link directly to global /admin: App switcher resolves authorized
 * legacy vs SaaS Academy destinations through server product discovery.
 */
export function ConnectTopbar({section,loading,onRefresh}:Props){
 return <SuiteHeader current="connect"
  context={<div className="cx-breadcrumb"><SuiteContextLink module="crm"/><span aria-hidden="true">/</span><strong>{navigation.find(n=>n.id===section)?.label}</strong></div>}
  actions={<div className="cx-top-actions">
   <span className="cx-sync">{loading?"Refreshing…":"CRM workspace"}</span>
   <button className="cx-icon-button" aria-label="Refresh CRM data" title="Refresh data" onClick={onRefresh}>↻</button>
  </div>}/>;
}
