"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {loadAuthDeployment} from "@/lib/platform/auth-client";
import type {DeploymentConfig} from "@/lib/platform/deployment";

/**
 * The legacy/default and standalone Academy installations retain the family-first
 * homepage. Explicit multi-product deployments present the SaaS suite homepage.
 * Product capabilities do not grant access; each destination verifies its own roles.
 */
export default function HomePage(){
  const [deployment,setDeployment]=useState<DeploymentConfig|null>(null);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    let active=true;
    void loadAuthDeployment().then(value=>{if(active)setDeployment(value);})
      .catch(()=>{if(active)setUnavailable(true);});
    return ()=>{active=false;};
  },[]);
  if(!deployment){
    return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24}}>
      <div role={unavailable?"alert":"status"} style={{textAlign:"center"}}>
        <img src="/brand/robotronix-horizontal.png" alt="Robotronix" style={{width:190,maxWidth:"100%"}}/>
        <p>{unavailable?"Unable to load application configuration. Please refresh.":"Loading Robotronix…"}</p>
      </div>
    </main>;
  }
  if(deployment.mode!=="combined" || deployment.legacyDefault || deployment.products.length===1){
    return <AcademyHomePage/>;
  }
  return <SuiteHomePage products={deployment.products}/>;
}

function ProductIcon({kind}:{kind:string}){
 const pathProps={stroke:"currentColor",strokeWidth:1.9,fill:"none",strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
 return <svg aria-hidden="true" viewBox="0 0 24 24" width="29" height="29" {...pathProps}>
  {kind==="crm"?<><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.1-.64L4 20l1.64-5.4A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8.5 10h8M8.5 13.5h5"/></>:kind==="academy"?<><path d="m2 9.2 10-5 10 5-10 5-10-5Z"/><path d="M6.5 12v4.1c3.2 2.9 7.8 2.9 11 0V12M22 9.2v6"/></>:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8.1 10 1.5 1.5 2.5-3M13.5 10H16M8 16h8"/></>}
 </svg>;
}

function SuiteHomePage({products}:{products:readonly string[]}){
 const options=[
  {id:"crm",number:"01",name:"Connect CRM",category:"ATTRACT & CONVERT",description:"Capture enquiries, manage conversations and demos, and guide prospective learners from first interest to enrollment.",symbol:"crm",accent:"#14b8a6",features:"Enquiries · Demos · Enrollment"},
  {id:"portal",number:"02",name:"Academy",category:"TEACH & ENGAGE",description:"Deliver courses across subjects and skill levels, manage classes and trainers, and keep learners informed about their progress.",symbol:"academy",accent:"#6d3cc9",features:"Courses · Classes · Progress"},
  {id:"tasks",number:"03",name:"My Tasks",category:"PLAN & DELIVER",description:"Plan daily priorities, assign responsibilities and track the work that keeps your learning organization moving.",symbol:"tasks",accent:"#e83d8c",features:"Planning · Delegation · Follow-ups"}
 ].filter(x=>products.includes(x.id));
 return <main className="rxLanding">
 <style>{`
 .rxLanding{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#17183f;min-height:100vh;background:radial-gradient(ellipse 80% 22% at 50% 0%,#efe1ff90,transparent),#fcfaff;overflow:hidden}
 .rxLanding *{box-sizing:border-box}
 .rxWrap{width:min(1320px,calc(100% - 80px));margin:0 auto}
 .rxHead{min-height:92px;padding-top:14px;padding-bottom:14px;position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:24px}
 .rxBrand{display:flex;align-items:center;gap:22px;text-decoration:none}
 .rxBrand img{display:block;width:260px;height:auto;filter:drop-shadow(0 3px 8px #7043a017)}
 .rxBrand small{border-left:1px solid #d2d9eb;padding-left:18px;font-size:12px;letter-spacing:.15em;font-weight:800;color:#58647d}
 .rxNav{display:flex;align-items:center;gap:33px}
 .rxNav a{text-decoration:none;color:#2c3a54;font-size:15px;font-weight:700}.rxNav .rxNavLogin{background:#fff9;border:1px solid #d7c6f0;padding:12px 22px;border-radius:12px;color:#542fa9}
 .rxPrimary{background:linear-gradient(105deg,#6d3cc9,#cb319e)!important;color:white!important;display:inline-flex;align-items:center;gap:13px;border-radius:16px;padding:17px 26px;text-decoration:none;font-weight:750;font-size:15px;box-shadow:0 12px 28px #9b33c345,0 3px 0 #ffffff40 inset;transition:background .2s,transform .2s}
 .rxPrimary:hover{background:#4f27a8!important;transform:translateY(-2px)}
 .rxMainHero{position:relative;background:radial-gradient(ellipse 60% 60% at 50% 3%,#e8dbff9c,transparent 85%),linear-gradient(180deg,#fbf7ff 0%,#fdfbff 72%,#fff 100%);border-top:1px solid #f0e9f8}
 .rxHero{padding-top:54px;padding-bottom:14px;display:flex;flex-direction:column;align-items:center;gap:0}
 .rxHeroCopy{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:850px;width:100%}
 .rxEyebrow{font-size:12px;letter-spacing:.14em;color:#6d3cc9;font-weight:800;display:inline-flex;gap:10px;align-items:center}
 .rxEyebrow:before{content:"";width:20px;height:2px;background:#e83d8c}
 .rxHero h1{font-weight:820;margin:22px 0 18px;max-width:850px;letter-spacing:-.045em;text-wrap:balance}
 .rxHero h1 .rxHeroLead{display:block;font-size:clamp(34px,4vw,56px);line-height:1.1}
 .rxHero h1 em{display:block;margin-top:5px;font-style:normal;font-size:clamp(37px,4.25vw,60px);line-height:1.13;background:linear-gradient(100deg,#673ad0 24%,#cf369d 82%);-webkit-background-clip:text;background-clip:text;color:transparent}
 .rxHeroCopy p{max-width:670px;font-size:17px;line-height:1.6;color:#63708a;margin:0 0 23px}
 .rxHeroActions{display:flex;justify-content:center;gap:14px;flex-wrap:wrap;align-items:center}
 .rxHero .rxPrimary{padding:15px 27px;border-radius:13px}
 .rxWorkspacePreview{position:relative;width:min(100%,1090px);margin:38px auto 0;padding:0 0 0;filter:drop-shadow(0 22px 35px #49318417)}
 .rxPreviewShell{overflow:hidden;border:1px solid #ddd4ee;background:#fff;border-radius:20px;box-shadow:0 3px 0 #fff inset,0 20px 50px #442d791c}
 .rxPreviewTop{min-height:52px;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#fbfaff;border-bottom:1px solid #ece7f3;padding:12px 18px}
 .rxPreviewProduct{display:flex;align-items:center;gap:10px;font-size:13px;color:#332857;font-weight:800}
 .rxPreviewMark{height:27px;width:27px;border-radius:9px;display:grid;place-items:center;background:linear-gradient(140deg,#6738c7,#ce37a1);color:#fff;font-weight:900;font-size:13px}
 .rxPreviewLabel{font-size:10px;font-weight:800;color:#7d7197;border:1px solid #e9e2f5;background:#fff;border-radius:30px;padding:6px 10px;white-space:nowrap;letter-spacing:.04em}
 .rxPreviewContent{display:grid;grid-template-columns:180px minmax(0,1fr);min-height:300px}
 .rxPreviewSide{background:#312052;color:#eee7fc;padding:20px 13px;display:flex;flex-direction:column;gap:6px}
 .rxPreviewSideTitle{font-size:9px;letter-spacing:.16em;color:#c3afed;font-weight:850;margin:3px 9px 13px}
 .rxPreviewNav{display:flex;gap:10px;align-items:center;padding:11px 12px;border-radius:10px;font-size:12px;font-weight:650;color:#e7dcf9}
 .rxPreviewNav.active{background:#ffffff23;color:#fff}
 .rxPreviewNav svg{width:17px;height:17px;flex-shrink:0}
 .rxPreviewMain{padding:22px 24px 25px;min-width:0;background:linear-gradient(155deg,#fff 50%,#fcfaff)}
 .rxPreviewHeading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}
 .rxPreviewHeading h3{font-size:20px;letter-spacing:-.035em;color:#242342;margin:0 0 3px}
 .rxPreviewHeading p{font-size:12px;color:#8490a2;margin:0}
 .rxPreviewAccent{font-size:11px;color:#663cbb;background:#f3edff;padding:7px 11px;border-radius:9px;font-weight:750}
 .rxPreviewModules{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
 .rxPreviewModule{min-width:0;border:1px solid #e9e5f2;background:white;border-radius:15px;padding:16px 15px;display:flex;flex-direction:column;gap:11px;box-shadow:0 6px 16px #28204606}
 .rxModuleHead{display:flex;align-items:center;gap:9px}
 .rxModuleIcon{height:32px;width:32px;flex-shrink:0;display:grid;place-items:center;border-radius:10px;background:#f0ebfb;color:#663cc0}
 .rxModuleIcon svg{height:22px;width:22px}
 .rxModuleName{font-size:13px;font-weight:800;color:#292541}
 .rxModuleSubtitle{font-size:11px;color:#7e88a0;line-height:1.4;margin:0}
 .rxModuleSample{border-top:1px solid #f0edf6;padding-top:10px;display:grid;gap:8px;min-height:77px}
 .rxSampleRow{display:flex;gap:7px;align-items:center;justify-content:space-between;font-size:11px;color:#606b84}
 .rxSampleRow strong{font-size:11px;font-weight:800;color:#393052}
 .rxSampleDot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#31b69d;margin-right:5px}
 .rxModuleFooter{margin-top:auto;color:#6b40c4;font-size:10px;font-weight:800}
 .rxPreviewFoot{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;font-size:11px;color:#7f7696;line-height:1.4;text-align:center}
 .rxSection{position:relative;padding-top:56px;padding-bottom:74px;border-top:0}.rxSection:before{content:"";position:absolute;pointer-events:none;z-index:0;left:-12%;top:0;width:38%;height:90%;background:radial-gradient(ellipse,#4cddd217,transparent 70%)}.rxSection>*{position:relative;z-index:1}
 .rxSectionHeading{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:800px;margin:0 auto 35px;text-align:center}
 .rxSectionHeading h2{font-size:clamp(29px,3vw,42px);letter-spacing:-.04em;line-height:1.16;max-width:720px;margin:14px auto 0}
 .rxSectionHeading p{max-width:620px;color:#687791;line-height:1.6;font-size:16px;margin:0 auto}
 .rxCards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}.rxCard:not(:last-child):after{content:"›";position:absolute;right:-14px;top:45%;width:27px;height:27px;display:grid;place-items:center;border-radius:50%;background:#fff;color:#6d3cc9;box-shadow:0 4px 13px #5026a12a;font-size:25px;z-index:4}.rxCards{isolation:isolate}.rxCard{overflow:visible!important}
 .rxCard{border:1px solid #e5d8f3;background:linear-gradient(155deg,#fff 70%,#fcf9ff);border-radius:26px;padding:33px 32px;min-height:316px;box-shadow:0 15px 35px #4f27a814,0 3px 1px #ffffffa0 inset;display:flex;flex-direction:column;transition:transform .2s,box-shadow .2s}
 .rxCard:hover{transform:translateY(-4px);box-shadow:0 25px 54px #6d3cc927}
 .rxCard:before{content:"";position:absolute;top:0;left:30px;right:30px;height:3px;border-radius:0 0 5px 5px;background:linear-gradient(90deg,#6d3cc9,#e83d8c,#14b8a6);opacity:.75}.rxCard{position:relative;overflow:hidden}.rxCard:nth-child(1){background:radial-gradient(circle at 95% 6%,#b9f8f063,transparent 44%),linear-gradient(145deg,#fff 54%,#effbf9)}.rxCard:nth-child(2){background:radial-gradient(circle at 95% 6%,#e2c7ff90,transparent 44%),linear-gradient(145deg,#fff 54%,#f7f0ff)}.rxCard:nth-child(3){background:radial-gradient(circle at 95% 6%,#ffc5e68a,transparent 44%),linear-gradient(145deg,#fff 54%,#fff2f8)}.rxCardTop{display:flex;align-items:center;justify-content:space-between;margin-bottom:25px}
 .rxCardIcon{width:60px;height:60px;border-radius:19px;box-shadow:0 7px 20px #643b9d18,0 2px 0 #fff9 inset;display:grid;place-items:center;font-weight:800;font-size:21px}
 .rxCardNum{color:#a2abc0;font-size:12px;font-weight:800;letter-spacing:.1em}
 .rxCard h3{font-size:27px;letter-spacing:-.03em;margin:0 0 7px}
 .rxCardCategory{font-size:12px;color:#6d3cc9;font-weight:800;letter-spacing:.04em;margin:0 0 14px}
 .rxCardDesc{color:#697892;line-height:1.6;font-size:14px;margin:0 0 22px}
 .rxCardBottom{margin-top:auto;border-top:1px solid #eef0f5;padding-top:17px;color:#4d5b78;font-size:12px;font-weight:750}
 .rxAfterProducts{display:flex;justify-content:center;align-items:center;flex-direction:column;gap:20px;margin-top:28px}.rxCapabilities{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:11px 23px;color:#586681;font-size:13px;font-weight:650;text-align:center}.rxCapabilities span:before{content:"✓";color:#12a397;margin-right:8px;font-weight:900}.rxAfterProducts .rxPrimary{padding:14px 23px}.rxCardIcon svg{display:block}.rxFooter{padding:25px 0;border-top:1px solid #e6eaf3;display:flex;justify-content:space-between;gap:18px;color:#7b879b;font-size:13px}
 .rxFooter a{color:inherit;text-decoration:none}
 @media(max-width:980px){.rxCard:not(:last-child):after{display:none}.rxWrap{width:min(100% - 48px,800px)}.rxHero{padding-top:46px}.rxPreviewContent{grid-template-columns:132px minmax(0,1fr)}.rxPreviewSide{padding:16px 8px}.rxPreviewNav{padding:10px 7px;gap:6px;font-size:11px}.rxPreviewMain{padding:18px 16px}.rxPreviewModules{gap:8px}.rxPreviewModule{padding:12px 10px}.rxModuleHead{gap:5px}.rxModuleName{font-size:12px}.rxCards{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:640px){.rxWrap{width:calc(100% - 32px)}.rxHead{height:auto;padding-top:18px;padding-bottom:18px;align-items:center;flex-direction:row;gap:12px}.rxBrand{gap:8px}.rxBrand img{width:170px}.rxBrand small{display:none}.rxNav{gap:10px}.rxNav a{font-size:13px}.rxNav a[href="#products"]{display:none}.rxNav .rxNavLogin{padding:10px 15px}.rxHero{padding-top:39px;padding-bottom:12px}.rxEyebrow{font-size:10px;letter-spacing:.08em;text-align:center;justify-content:center}.rxEyebrow:before{display:none}.rxHero h1{margin:17px 0 15px}.rxHero h1 .rxHeroLead{font-size:clamp(29px,8vw,38px)}.rxHero h1 em{font-size:clamp(32px,8.6vw,42px)}.rxHeroCopy p{font-size:14px;line-height:1.6;margin-bottom:20px}.rxHero .rxPrimary{padding:13px 22px}.rxWorkspacePreview{margin-top:29px}.rxPreviewTop{padding:11px 12px}.rxPreviewContent{grid-template-columns:1fr}.rxPreviewSide{display:none}.rxPreviewMain{padding:17px 12px}.rxPreviewHeading h3{font-size:18px}.rxPreviewModules{grid-template-columns:1fr;gap:9px}.rxPreviewModule{padding:13px 14px}.rxModuleSample{min-height:0}.rxPreviewFoot{font-size:10px}.rxSection{padding:35px 0 58px}.rxSectionHeading h2{font-size:30px}.rxSectionHeading p{font-size:14px}.rxCards{grid-template-columns:1fr}.rxCard{min-height:260px}.rxFooter{flex-wrap:wrap}}
 @media(prefers-reduced-motion:reduce){.rxHeroIllustration,.rxHeroIllustration:hover{transform:none;transition:none}.rxCard,.rxPrimary{transition:none}.rxCard:hover,.rxPrimary:hover{transform:none}}
 `}</style>
 <header className="rxWrap rxHead"><Link href="/" className="rxBrand" aria-label="Robotronix Education Suite home"><img src="/brand/robotronix-horizontal.png" alt="Robotronix"/><small>EDUCATION SUITE</small></Link><nav className="rxNav" aria-label="Main navigation"><a href="#products">Explore the platform</a><Link href="/login" className="rxNavLogin">Sign in</Link></nav></header>
 <div className="rxMainHero">
  <section className="rxWrap rxHero" aria-labelledby="rxHeroTitle">
   <div className="rxHeroCopy">
    <span className="rxEyebrow">ROBOTRONIX EDUCATION SUITE</span>
    <h1 id="rxHeroTitle"><span className="rxHeroLead">Teach more. Manage less.</span><em>Empower every learner.</em></h1>
    <p>One connected platform to manage learners, classes, enquiries and daily operations—built for educators, learning centres and training providers.</p>
    <div className="rxHeroActions"><Link href="/signup" className="rxPrimary">Create Your Account <span aria-hidden="true">↗</span></Link></div>
   </div>
   <div className="rxWorkspacePreview" aria-label="Illustrative Robotronix workspace preview with example data">
    <div className="rxPreviewShell">
     <div className="rxPreviewTop"><span className="rxPreviewProduct"><span className="rxPreviewMark">R</span> Robotronix Workspace</span><span className="rxPreviewLabel">ILLUSTRATIVE PREVIEW</span></div>
     <div className="rxPreviewContent">
      <aside className="rxPreviewSide" aria-hidden="true">
       <div className="rxPreviewSideTitle">YOUR WORKSPACE</div>
       <div className="rxPreviewNav active"><ProductIcon kind="academy"/> Overview</div>
       {options.map(x=><div className="rxPreviewNav" key={x.id}><ProductIcon kind={x.symbol}/>{x.name}</div>)}
      </aside>
      <div className="rxPreviewMain">
       <div className="rxPreviewHeading"><div><h3>Your work, all in one place</h3><p>Stay connected across your learning programs</p></div><span className="rxPreviewAccent">Workspace</span></div>
       <div className="rxPreviewModules">
        {options.map(x=><div className="rxPreviewModule" key={x.id}>
         <div className="rxModuleHead"><span className="rxModuleIcon" style={{color:x.accent,background:x.accent+"16"}}><ProductIcon kind={x.symbol}/></span><span className="rxModuleName">{x.name}</span></div>
         <p className="rxModuleSubtitle">{x.id==="crm"?"From enquiry to enrollment":x.id==="portal"?"Learning and class delivery":"Plan and follow through"}</p>
         <div className="rxModuleSample">
          {x.id==="crm"?<><div className="rxSampleRow"><span><span className="rxSampleDot"/>New enquiry</span><strong>Follow up</strong></div><div className="rxSampleRow"><span>Demo booking</span><strong>Scheduled</strong></div></>:x.id==="portal"?<><div className="rxSampleRow"><span><span className="rxSampleDot"/>Today's class</span><strong>Ready</strong></div><div className="rxSampleRow"><span>Learner progress</span><strong>On track</strong></div></>:<><div className="rxSampleRow"><span><span className="rxSampleDot"/>Today's priorities</span><strong>In progress</strong></div><div className="rxSampleRow"><span>Team follow-ups</span><strong>Planned</strong></div></>}
         </div>
         <div className="rxModuleFooter">{x.features}</div>
        </div>)}
       </div>
      </div>
     </div>
    </div>
    <div className="rxPreviewFoot">A unified view of Connect CRM, Academy and My Tasks · Example content shown</div>
   </div>
  </section>
 </div>
 <section className="rxWrap rxSection" id="products" aria-labelledby="rxProductsTitle"><div className="rxSectionHeading"><div><span className="rxEyebrow">FROM ENQUIRIES TO EVERYDAY OPERATIONS</span><h2 id="rxProductsTitle">One connected workspace for every part of learning.</h2></div><p>From first enquiry to every class and daily task, keep your work organized with three connected tools.</p></div><div className="rxCards">{options.map(x=><article className="rxCard" key={x.id}><div className="rxCardTop"><span className="rxCardIcon" style={{color:x.accent,background:x.accent+"13"}}><ProductIcon kind={x.symbol}/></span><span className="rxCardNum">{x.number}</span></div><h3>{x.name}</h3><div className="rxCardCategory">{x.category}</div><p className="rxCardDesc">{x.description}</p><div className="rxCardBottom">{x.features}</div></article>)}</div><div className="rxAfterProducts"><div className="rxCapabilities"><span>One shared sign-in</span><span>Organization-based access</span><span>Modular applications</span><span>Learning progress tracking</span></div></div></section>
 <footer className="rxWrap rxFooter"><span>© Robotronix Education Suite</span><span><Link href="/privacy">Privacy</Link> &nbsp;·&nbsp; <Link href="/terms">Terms</Link> &nbsp;·&nbsp; <Link href="/support">Support</Link></span></footer>
 </main>;
}

function AcademyHomePage(){
  return (
    <main className="portalLanding portalLandingV14 portalLandingFinal simplifiedLanding parentFirstLanding finalHomeV3">
      <header className="landingNav">
        <img src="/brand/robotronix-horizontal.png" alt="Robotronix"/>
        <span className="landingProduct">Learning Portal</span>
      </header>

      <section className="landingHero globalLandingHero finalLandingHero parentHero finalHeroV3">
        <div className="landingCopy finalHeroCopyV3">
          <h1 className="finalHeroTitleV3">
            <span>See the learning.</span>
            <em>Feel the progress.</em>
          </h1>

          <p className="finalHeroLeadV3">
            Stay on top of classes, projects, mentor feedback and learning progress —
            all in one clear place.
          </p>

          <div className="landingHeroActions finalHeroActionsV3">
            <Link className="button heroPrimary" href="/onboarding">Start family onboarding</Link>
            <Link className="button heroSecondary" href="/login">Existing user? Sign in</Link>
          </div>
        </div>

        <div className="landingStemVisual premiumStemStage finalHeroVisualV3">
          <div className="stemGlow glowOne"/>
          <div className="stemGlow glowTwo"/>
          <div className="stemPhotoFrame">
            <img
              src="/experience/online-robotics-ai-hero.png"
              alt="Young learners building a robotics project with an online mentor"
            />
          </div>
        </div>
      </section>

      <section className="learningMomentStrip simpleBenefitStrip finalBenefitGridV2" aria-label="What families can follow">
        <article>
          <div className="momentIcon">⚙</div>
          <div>
            <span>PROJECTS & PROGRESS</span>
            <b>See what is being built and learned.</b>
            <p>Follow completed projects, milestones and how learning is moving forward.</p>
          </div>
        </article>

        <article>
          <div className="momentIcon">◷</div>
          <div>
            <span>CLASSES & SCHEDULE</span>
            <b>Know what is coming next.</b>
            <p>Keep upcoming sessions, timings and learning continuity in one place.</p>
          </div>
        </article>

        <article>
          <div className="momentIcon">↗</div>
          <div>
            <span>MENTOR FEEDBACK</span>
            <b>Understand progress and next steps.</b>
            <p>See observations, strengths and recommended next steps from the mentor.</p>
          </div>
        </article>
      </section>

      <footer className="landingFooter">
        Robotronix™ Learning Portal · <Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms of Use</Link> · <Link href="/support">Support</Link> · <Link href="/zoom-guide">Zoom Guide</Link>
      </footer>
    </main>
  );
}
