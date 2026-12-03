"use client";
import Link from "next/link";
import {FormEvent,Suspense,useEffect,useState} from "react";
import {useParams,useSearchParams,useRouter} from "next/navigation";
import {AppShell} from "@/components/AppShell";
import {AdminPageHeader} from "@/components/admin/AdminPageHeader";
import {GridSearch} from "@/components/admin/GridFilterControls";
import {Pagination} from "@/components/admin/Pagination";
import {SortableTh} from "@/components/admin/SortableTh";
import {getSupabaseBrowserClient} from "@/lib/supabase/browser";
type Kind="students"|"trainers"|"courses"|"enrollments";
type Row={id:string;full_name?:string;grade?:string;school?:string;title?:string;slug?:string;code?:string;status?:string;record_status?:string;designation?:string;student_id?:string;course_id?:string;trainer_id?:string};
type Org={id:string;slug:string;role:string;modules:string[]};
const kinds:Kind[]=["students","trainers","courses","enrollments"];
const fields:Record<Kind,string[]>={
 students:["full_name","grade","school"],trainers:["full_name"],
 courses:["title","slug","code","category","grade_from","grade_to","total_sessions"],
 enrollments:["student_id","course_id","trainer_id"]
};
const label=(name:string)=>name.replaceAll("_"," ").replace(/\b\w/g,x=>x.toUpperCase());
function AcademyRecords(){
 const searchParams=useSearchParams();
 const router=useRouter();
 const {academySlug}=useParams<{academySlug:string}>();
 const [orgId,setOrgId]=useState(""),[kind,setKind]=useState<Kind>("students");
 const [accessLoading,setAccessLoading]=useState(true);
 const [verifiedSlug,setVerifiedSlug]=useState("");
 const [rows,setRows]=useState<Row[]>([]),[lookups,setLookups]=useState<Record<string,Row[]>>({});
 const [form,setForm]=useState<Record<string,string>>({}),[editing,setEditing]=useState("");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [search,setSearch]=useState(""),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(25);
 const [sortKey,setSortKey]=useState("name"),[sortDir,setSortDir]=useState<"asc"|"desc">("asc");
 async function authorizedFetch(url:string,init?:RequestInit){
  const client=getSupabaseBrowserClient(),session=(await client?.auth.getSession())?.data.session;
  if(!session)throw Error("Sign in first");
  const res=await fetch(url,{...init,headers:{...init?.headers,Authorization:"Bearer "+session.access_token},cache:"no-store"});
  const response=await res.json().catch(()=>null);
  if(!res.ok||!response?.ok)throw Error(response?.error||"Academy operation unavailable");
  return response.data as Row[];
 }
 useEffect(()=>{let live=true;setAccessLoading(true);setOrgId("");setVerifiedSlug("");setRows([]);setLookups({});setError("");(async()=>{try{
  const client=getSupabaseBrowserClient();if(!client)throw Error("Authentication unavailable");
  const session=(await client.auth.getSession()).data.session;
  if(!session)throw Error("Sign in first");
  const headers={Authorization:"Bearer "+session.access_token};
  const orgResponse=await fetch("/api/platform/organizations",{headers,cache:"no-store"});
  const memberships=await orgResponse.json().catch(()=>null);
  if(!orgResponse.ok||!memberships?.ok)throw Error("Unable to verify organization membership");
  const org=(memberships.organizations as Org[]).find(x=>x.slug===academySlug&&["owner","admin"].includes(x.role));
  if(!org)throw Error("Academy administrator access required");
  const moduleResponse=await fetch("/api/platform/organization-modules?organizationId="+encodeURIComponent(org.id),{headers,cache:"no-store"});
  const enabled=await moduleResponse.json().catch(()=>null);
  if(!moduleResponse.ok||!enabled?.ok||enabled.modules?.academy!==true)throw Error("Academy subscription unavailable");
  if(live){setOrgId(org.id);setVerifiedSlug(academySlug);}
 }catch(e){if(live)setError(e instanceof Error?e.message:"Academy unavailable");}
 finally{if(live)setAccessLoading(false)}})();return()=>{live=false};},[academySlug]);
 useEffect(()=>{
  const requested=searchParams.get("kind");
  if(requested&&kinds.includes(requested as Kind))setKind(requested as Kind);
 },[searchParams]);
 // Backward-compatible legacy SaaS records link: never render a second Students CRUD UI.
 useEffect(()=>{
  if(orgId&&kind==="students")router.replace("/"+academySlug+"/manage/students");
 },[orgId,kind,academySlug,router]);
 async function refresh(which:Kind=kind,id:string=orgId){
  if(!id)return;
  try{const data=await authorizedFetch("/api/platform/academy-records?organizationId="+encodeURIComponent(id)+"&kind="+which);
   setRows(Array.isArray(data)?data:[]);
   if(which==="enrollments"){
    const [students,courses,trainers]=await Promise.all(
     (["students","courses","trainers"] as Kind[]).map(k=>authorizedFetch("/api/platform/academy-records?organizationId="+encodeURIComponent(id)+"&kind="+k)));
    setLookups({students,courses,trainers});
   }
  }catch(e){setError(e instanceof Error?e.message:"Unable to load records");}
 }
 useEffect(()=>{void refresh(kind,orgId);setForm({});setEditing("");setSearch("");setPage(1);},[kind,orgId]);
 function edit(row:Row){
  setEditing(row.id);setError("");setMessage("");
  if(kind==="students")setForm({full_name:row.full_name||"",grade:row.grade||"",school:row.school||""});
  else if(kind==="trainers")setForm({full_name:row.full_name||""});
  else if(kind==="courses")setForm({title:row.title||""});
  else setForm({status:row.status||"active"});
 }
 async function save(e:FormEvent){
  e.preventDefault();if(!orgId||busy)return;setBusy(true);setMessage("");setError("");
  try{
   const payload:Record<string,unknown>={...form};
   if(!editing&&kind==="courses"){
    for(const key of ["grade_from","grade_to","total_sessions"])payload[key]=Number(form[key]||0);
   }
   const session=(await getSupabaseBrowserClient()?.auth.getSession())?.data.session;
   if(!session)throw Error("Sign in first");
   const r=await fetch("/api/platform/academy-records",{method:"POST",
    headers:{"content-type":"application/json",Authorization:"Bearer "+session.access_token},
    body:JSON.stringify({organizationId:orgId,kind,action:editing?"update":"create",recordId:editing||null,data:payload})});
   const data=await r.json();if(!r.ok)throw Error(data.error||"Save failed");
   setForm({});setEditing("");setMessage(editing?"Record updated":"Record created");
   await refresh();
  }catch(err){setError(err instanceof Error?err.message:"Unable to save");}
  finally{setBusy(false);}
 }
 const activeFields=editing?(kind==="students"?fields.students:kind==="trainers"?fields.trainers:kind==="courses"?["title"]:["status"]):fields[kind];
 const rowTitle=(row:Row)=>row.full_name||row.title||row.id;
 const displayLinked=(ref:"students"|"courses"|"trainers",id?:string)=>{
  if(!id)return "Unassigned";
  const found=lookups[ref]?.find(item=>item.id===id);
  return found?.full_name||found?.title||"Linked record";
 };
 const rowDetail=(row:Row)=>kind==="students"?[row.grade,row.school].filter(Boolean).join(" · "):
  kind==="courses"?row.code||"":kind==="trainers"?row.designation||"":
  kind==="enrollments"?[displayLinked("students",row.student_id),displayLinked("courses",row.course_id),displayLinked("trainers",row.trainer_id)].join(" · "):"";
 const filtered=rows.filter(row=>(rowTitle(row)+" "+rowDetail(row)+" "+(row.status||"")).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>{
  const left=sortKey==="status"?(a.status||""):rowTitle(a),right=sortKey==="status"?(b.status||""):rowTitle(b);
  return left.localeCompare(right)*(sortDir==="asc"?1:-1);
 });
 const paged=filtered.slice((page-1)*pageSize,page*pageSize);
 const toggleSort=(column:string)=>{if(sortKey===column)setSortDir(d=>d==="asc"?"desc":"asc");else{setSortKey(column);setSortDir("asc");}setPage(1)};
 if(accessLoading||verifiedSlug!==academySlug)return <main className="authPage"><div role="status" className="authCard">Verifying Academy permissions…</div></main>;
 if(!orgId)return <main className="authPage"><div className="authCard" role="alert">{error||"Academy unavailable"} <Link href="/workspace">Return to Suite</Link></div></main>;
 if(kind==="students")return <main className="authPage"><div className="authCard" role="status">Opening shared Student Directory…</div></main>;
 return <AppShell role="admin" tenantAcademy={{slug:academySlug,activeKind:kind}}>
  <AdminPageHeader title="Academy records" description="Manage students, trainers, courses and enrollments with organization-specific permissions."/>
  <div style={{maxWidth:1180,margin:"auto"}}>

  <nav aria-label="Record types" style={{display:"flex",gap:10,margin:"24px 0",flexWrap:"wrap"}}>{kinds.map(k=><Link key={k} href={"/"+academySlug+"/manage/records?kind="+k} className={"button "+(k===kind?"":"secondary")} aria-current={k===kind?"page":undefined}>{label(k)}</Link>)}</nav>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:24}}>
   <section style={{background:"white",borderRadius:16,padding:24,border:"1px solid #dce4f0"}}>
    <h2>{editing?"Edit record":"Create "+label(kind).slice(0,-1)}</h2>
    <form onSubmit={save} style={{display:"grid",gap:14}}>
    {activeFields.map(field=><label key={field} style={{display:"grid",gap:5}}>{label(field)}
     {field==="status"?<select className="input" value={form.status||"active"} onChange={e=>setForm({...form,status:e.target.value})}>{["active","on_hold","completed","cancelled"].map(v=><option key={v} value={v}>{label(v)}</option>)}</select>:
      ["student_id","course_id","trainer_id"].includes(field)?
      <select className="input" required value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}>
       <option value="">Select {label(field)}</option>{(lookups[field.replace("_id","")+"s"]||[]).map(item=>
        <option key={item.id} value={item.id}>{item.full_name||item.title||item.id}</option>)}
      </select>:
      <input className="input" required={field==="full_name"||field==="title"||field==="slug"||field==="code"}
       type={["grade_from","grade_to","total_sessions"].includes(field)?"number":"text"}
       min={["grade_from","grade_to","total_sessions"].includes(field)?0:undefined}
       value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>}
     </label>)}
     <button className="button" type="submit" disabled={!orgId||busy}>{busy?"Saving…":editing?"Save changes":"Create record"}</button>
     {editing&&<button className="button secondary" type="button" onClick={()=>{setEditing("");setForm({});}}>Cancel editing</button>}
    </form>
   </section>
   <section className="panel" style={{minWidth:0}}>
    <div className="panelHeader"><div><h2>{label(kind)} ({rows.length})</h2><p>Authorized records for this organization</p></div></div>
    <GridSearch value={search} onChange={value=>{setSearch(value);setPage(1)}} placeholder={"Search "+label(kind).toLowerCase()} />
    <div style={{overflowX:"auto",marginTop:16}}>
     <table className="dataTable" style={{width:"100%"}}>
      <thead><tr>
       <SortableTh label={kind==="courses"?"Course":kind==="enrollments"?"Enrollment":"Name"} column="name" sortKey={sortKey} direction={sortDir} onSort={toggleSort}/>
       <th scope="col">Details</th>
       <SortableTh label="Status" column="status" sortKey={sortKey} direction={sortDir} onSort={toggleSort}/>
       <th scope="col">Action</th>
      </tr></thead>
      <tbody>{paged.map(row=><tr key={row.id}>
       <td><strong>{rowTitle(row)}</strong></td>
       <td>{rowDetail(row)||"—"}</td>
       <td>{row.status||row.record_status||"—"}</td>
       <td><button className="button ghost" type="button" onClick={()=>edit(row)}>Edit</button></td>
      </tr>)}</tbody>
     </table>
     {filtered.length===0&&<p role="status" style={{padding:16}}>{search?"No matching records.":"No records yet for this academy."}</p>}
    </div>
    <Pagination page={page} total={filtered.length} pageSize={pageSize} onPage={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1);}}/>
   </section>
  </div>
  {error&&<p role="alert" style={{marginTop:20,color:"#a11c35"}}>{error}</p>}
  {message&&<p role="status" style={{marginTop:20}}>{message}</p>}
 </div></AppShell>;
}
export default function AcademyRecordsPage(){
 return <Suspense fallback={<main className="authPage"><div role="status" className="authCard">Loading Academy records…</div></main>}>
  <AcademyRecords/>
 </Suspense>;
}
