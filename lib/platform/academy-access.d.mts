export type AcademyAccess={organizationId:string;slug:string};
export type SelectionQueue=<T>(work:()=>Promise<T>)=>Promise<T>;
export function createOrganizationSelectionQueue():SelectionQueue;
export const enqueueOrganizationSelection:SelectionQueue;
export function resolveAcademyAccess(slug:string,deps:{request:(path:string,init?:RequestInit)=>Promise<any>;isCurrent:()=>boolean;applySelection:(id:string)=>void;enqueue:SelectionQueue}):Promise<AcademyAccess|null>;
