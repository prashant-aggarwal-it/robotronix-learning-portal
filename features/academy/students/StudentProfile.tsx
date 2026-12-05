"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {getTenantStudent} from "./student-directory-data";
import {loadAcademyDirectoryReads} from "@/lib/platform/academy-repository-reads";
import {AppShell} from "@/components/AppShell";
import {RoleGuard} from "@/components/RoleGuard";
import {AdminPageHeader} from "@/components/admin/AdminPageHeader";
import {SessionCycleProgress} from "@/components/SessionCycleProgress";
import {dayNames,formatClock,shortTimeZoneLabel,timeZoneLabel,zonedRangeParts,IST_TIMEZONE} from "@/lib/timezones";
import {exportStudentWorkbook} from "@/lib/export-students";
import {StudentForm} from "@/components/admin/StudentForm";
import {PortalAccessPanel} from "@/components/admin/PortalAccessPanel";
import {FamilyStudentAccess} from "@/components/admin/FamilyStudentAccess";
import {getAdminStudent,listOnboardingSubmissions,listAdminCohorts,listAdminCourses,listAdminEnrollments,listAdminTrainers,listScheduleEvents} from "@/lib/repository";
import type {CohortAdminRecord,CourseAdminRecord,EnrollmentAdminRecord,ScheduleEvent,StudentAdminRecord,TrainerAdminRecord} from "@/lib/types";
import {displayLabel} from "@/lib/display";
import {todayIstDate} from "@/lib/ist-date";
import {enrollmentLearningLabel} from "@/lib/learner-lifecycle";
export function StudentProfile({id,tenant}:{id:string;tenant?:{slug:string;organizationId:string}}){
 const baseUrl=tenant?"/"+tenant.slug+"/manage/students":"/admin/students";const[onboardingId,setOnboardingId]=useState<string>("");const[record,setRecord]=useState<StudentAdminRecord|null|undefined>(undefined);const[scheduledClasses,setScheduledClasses]=useState<ScheduleEvent[]>([]);const[enrollments,setEnrollments]=useState<EnrollmentAdminRecord[]>([]);const[courses,setCourses]=useState<CourseAdminRecord[]>([]);const[trainers,setTrainers]=useState<TrainerAdminRecord[]>([]);const[cohorts,setCohorts]=useState<CohortAdminRecord[]>([]);const[exporting,setExporting]=useState(false);const[msg,setMsg]=useState("");
 const[profileError,setProfileError]=useState("");const[historyState,setHistoryState]=useState<"loading"|"ready"|"error">(tenant?"loading":"ready");const[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;
  setRecord(undefined);setOnboardingId("");setScheduledClasses([]);setProfileError("");setHistoryState("loading");setEnrollments([]);setCourses([]);setTrainers([]);setCohorts([]);
  (async()=>{
   if(tenant){
    // Authorize the requested student independently before loading related records.
    const student=await getTenantStudent(tenant.organizationId,id);
    if(!active)return;
    setRecord(student);
    if(!student)return;
    try{
     // No need to read the entire student/guardian directory for one profile.
     const directory=await loadAcademyDirectoryReads(tenant.organizationId,false);
     if(!active)return;
     setEnrollments(directory.enrollments.filter(e=>e.studentId===id));
     setCourses(directory.courses);setTrainers(directory.trainers);setCohorts(directory.cohorts);
     setHistoryState("ready");
    }catch{
     if(active)setHistoryState("error");
    }
   }else{
    const [r,e,c,t,h,events,submissions]=await Promise.all([
     getAdminStudent(id),listAdminEnrollments(),listAdminCourses(),listAdminTrainers(),
     listAdminCohorts(),listScheduleEvents(),listOnboardingSubmissions()
    ]);
    if(!active)return;
    setRecord(r);setOnboardingId(submissions.find(item=>item.activatedStudentId===id)?.id||"");
    const own=e.filter(x=>x.studentId===id);
    setEnrollments(own);setCourses(c);setTrainers(t);setCohorts(h);
    setScheduledClasses(events.filter(ev=>ev.studentId===id||own.some(en=>en.id===ev.enrollmentId||Boolean(en.cohortId&&en.cohortId===ev.cohortId))));setHistoryState("ready");
   }
  })().catch(()=>{if(active){setProfileError("Unable to load the student profile. Check your access or retry.");setRecord(null);setHistoryState("error");}});
  if(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("created")==="1")
   setMsg("Student created successfully.");
  return()=>{active=false};
 },[id,tenant?.organizationId,attempt]);
 const wrap=(body:React.ReactNode)=>tenant?
  <AppShell role="admin" tenantAcademy={{slug:tenant.slug}}>{body}</AppShell>:
  <RoleGuard allow={["admin"]}><AppShell role="admin">{body}</AppShell></RoleGuard>;
 if(record===undefined)return wrap(<div className="panel">Loading student profile…</div>);if(!record)return wrap(profileError?<div className="errorBanner" role="alert">{profileError} <button className="button ghost" onClick={()=>setAttempt(v=>v+1)}>Retry</button></div>:<div className="emptyState">Student profile not found.</div>);
 async function exportLearner(){if(historyState!=="ready")return;setExporting(true);try{await exportStudentWorkbook({students:[record!],enrollments,courses,trainers,cohorts});}finally{setExporting(false)}}
 const current=enrollments.find(e=>e.status==="active")??enrollments.find(e=>e.status==="on_hold");const course=courses.find(c=>c.id===current?.courseId);const trainer=trainers.find(t=>t.id===current?.trainerId);const cohort=current?.cohortId?cohorts.find(c=>c.id===current.cohortId):undefined;const nextClass=scheduledClasses.filter(ev=>ev.eventType==="class"&&(!current||ev.enrollmentId===current.id||Boolean(current.cohortId&&ev.cohortId===current.cohortId))&&!["cancelled","rescheduled","blocked"].includes(ev.status)&&zonedRangeParts(ev.date,ev.startTime,ev.endTime,ev.timezone||IST_TIMEZONE,IST_TIMEZONE).endInstant.getTime()>Date.now()).sort((a,b)=>a.date.localeCompare(b.date)||a.startTime.localeCompare(b.startTime))[0];const learningLifecycle=enrollmentLearningLabel(current,todayIstDate());const nextClassIst=nextClass?zonedRangeParts(nextClass.date,nextClass.startTime,nextClass.endTime,nextClass.timezone||IST_TIMEZONE,IST_TIMEZONE):null;const courseName=(x:string)=>courses.find(c=>c.id===x)?.shortTitle||courses.find(c=>c.id===x)?.title||"Course";const trainerName=(x:string)=>trainers.find(t=>t.id===x)?.fullName||"Unassigned";
 const body=<>
  <AdminPageHeader eyebrow="STUDENT PROFILE" title={record.fullName.split("|").map(x=>x.trim()).filter(Boolean).at(-1)||record.fullName} description={[record.grade,record.school,[record.city,record.state&&record.state.toLowerCase()!==record.city.toLowerCase()?record.state:null].filter(Boolean).join(", "),timeZoneLabel(record.timezone)].filter(Boolean).join(" · ")} actions={tenant?<><button className="button ghost" onClick={exportLearner} disabled={exporting||historyState!=="ready"}>{exporting?"Preparing…":"Export learner"}</button><Link href={baseUrl} className="button ghost">Back to students</Link></>:<><a className="button secondary" href="#student-family-details" onClick={()=>{document.getElementById("student-family-edit")?.setAttribute("open","")}}>Edit profile</a><Link href="/admin/students" className="button ghost">Back to students</Link><details className="secondaryActions"><summary>More actions</summary><div><button className="button ghost" onClick={exportLearner} disabled={exporting||historyState!=="ready"}>{exporting?"Preparing…":"Export learner"}</button><Link href={`/admin/progress/${record.id}${current?`?enrollment=${current.id}`:""}`} className="button ghost">Open progress</Link>{current&&<Link href={`/admin/enrollments/${current.id}#billing-invoice`} className="button ghost">Billing / Invoice</Link>}<Link href={`/admin/enrollments?student=${record.id}`} className="button ghost">New enrollment</Link></div></details></>}/>
  {tenant?<section className="panel formPanel" aria-label="Learner and family profile">
   <StudentForm record={record} tenant={tenant}/>
   <p className="fieldHint">Finance, portal access and class management require additional integration. Learning summary and enrollment history use authorized organization records.</p>
  </section>:null}
  <>
  {!tenant&&onboardingId&&<div className="entityBoundaryNote" style={{marginBottom:16}}><b>Created through family onboarding</b><span>This is the learner's master profile. Correct family and school details here; manage course, trainer and class scheduling in the enrollment.</span><Link href={`/admin/onboarding/${encodeURIComponent(onboardingId)}`} className="textLink">View original onboarding →</Link></div>}
  {!tenant&&current&&<section className="panel" aria-label="Learner next steps" style={{marginBottom:16}}><div className="panelHeader"><div><div className="eyebrow">LEARNER JOURNEY</div><h2>{nextClass?"Next scheduled lesson":"Current course"}</h2><p>{nextClass?`${nextClassIst?.startDate||nextClass.date} · ${formatClock(nextClassIst?.startTime||nextClass.startTime)}–${formatClock(nextClassIst?.endTime||nextClass.endTime)} IST · ${nextClass.title}`:"Manage course settings and upcoming classes from the learner enrollment."}</p></div></div><div className="formActions"><Link className="button" href={`/admin/enrollments/${encodeURIComponent(current.id)}`}>Open enrollment →</Link>{nextClass&&<Link className="button secondary" href={`/admin/classes/${encodeURIComponent(nextClass.id)}`}>Open next class / Zoom</Link>}</div></section>}
  {historyState==="loading"&&<div className="panel" role="status">Loading enrollment history…</div>}
  {historyState==="error"&&<div className="errorBanner" role="alert">Enrollment history is temporarily unavailable. Export is disabled to avoid incomplete workbooks. <button className="button ghost" onClick={()=>setAttempt(v=>v+1)}>Retry</button></div>}
  {historyState==="ready"&&<>
  <section className="panel" aria-label="Current learning summary" style={{marginBottom:18}}>
   <div className="panelHeader"><div><div className="eyebrow">LEARNING OVERVIEW</div><h2>{course?.title||"Learning status"}</h2><p>Progress is based on recorded instructional hours and attended lessons.</p></div><span className={`statusBadge status-${current?.status||"planned"}`}>{learningLifecycle}</span></div>
   <div className="financeSummaryGrid"><div><span>Progress</span><b>{current?`${current.progressPercent}%`:"Not started"}</b></div><div><span>Delivered hours</span><b>{current?`${current.hoursCompleted??0} / ${current.plannedHours??0} hrs`:"—"}</b></div><div><span>Attended lessons</span><b>{current?.sessionsCompleted??0}</b></div></div>
   {current&&<p className="fieldHint" style={{marginTop:10}}>Trainer: {trainer?.fullName||"Unassigned"} · {current.enrollmentType==="one_to_one"?"1-to-1":cohort?.name||"Cohort"}</p>}
  </section>
  <section className="dataSection"><div className="panelHeader"><div><div className="eyebrow">ENROLLMENT HISTORY</div><h2>Courses & delivery assignments</h2><p>Each enrollment independently stores course, trainer, delivery type, start date and hold/completion status.</p></div><Link className="button secondary" href={tenant?"/"+tenant.slug+"/manage/enrollments":"/admin/enrollments"}>Manage enrollments</Link></div><div className="tableWrap professionalTable"><table><thead><tr><th>Course</th><th>Delivery</th><th>Trainer</th><th>Weekly schedule</th><th>Instructional hours</th><th>Start / completion</th><th>Status</th><th></th></tr></thead><tbody>{enrollments.length?enrollments.map(e=>{return <tr key={e.id}><td><b>{courseName(e.courseId)}</b><div className="cellSub">{e.progressPercent}% course progress</div></td><td>{e.enrollmentType==="one_to_one"?"1-to-1":cohorts.find(c=>c.id===e.cohortId)?.name||"Cohort"}</td><td>{trainerName(e.trainerId)}</td><td><WeeklyScheduleCell enrollment={e}/></td><td><SessionCycleProgress hoursCompleted={e.hoursCompleted} plannedHours={e.plannedHours} attendedClasses={e.sessionsCompleted} compact/></td><td>{new Date(`${e.startedAt}T12:00:00`).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}<div className="cellSub">{e.completedAt?`Completed ${new Date(`${e.completedAt}T12:00:00`).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}`:"Current / ongoing"}</div></td><td><span className={`statusBadge status-${e.status}`}>{displayLabel(e.status)}</span></td><td>{tenant?<span className="muted">View in enrollments</span>:<div className="row"><Link href={`/admin/enrollments/${e.id}`} className="tableAction">Manage →</Link><Link href={`/admin/enrollments/${e.id}#billing-invoice`} className="tableAction">Invoice →</Link></div>}</td></tr>}):<tr><td colSpan={8}><div className="emptyState compact">No enrollment history yet.</div></td></tr>}</tbody></table></div></section>
  </>}
  {!tenant&&<>{msg&&<div className="successBanner">{msg}</div>}<FamilyStudentAccess studentId={id}/><PortalAccessPanel type="student" id={id} defaultEmail={record.parentLoginEmail||""}/><div id="student-family-details"/><details id="student-family-edit" className="panel profileEditDisclosure"><summary>Edit student & family details</summary><div className="topGap formPanel"><StudentForm record={record}/></div></details></>}
  </>
 </>;
 return wrap(body);
}

function WeeklyScheduleCell({enrollment}:{enrollment:EnrollmentAdminRecord}){
 const slots=[...(enrollment.scheduleRules||[])].sort((a,b)=>a.dayOfWeek-b.dayOfWeek||a.startTime.localeCompare(b.startTime));
 if(!slots.length)return <div className="weeklyScheduleLines"><span className="muted">Not scheduled yet</span></div>;
 return <div className="weeklyScheduleLines">{slots.map((slot,i)=><div className="weeklyScheduleLine" key={`${slot.dayOfWeek}-${slot.startTime}-${i}`}><b>{dayNames[slot.dayOfWeek].slice(0,3)}</b><span>{formatClock(slot.startTime)}–{formatClock(slot.endTime)}</span></div>)}<small>{shortTimeZoneLabel(enrollment.scheduleTimezone)}</small></div>;
}
