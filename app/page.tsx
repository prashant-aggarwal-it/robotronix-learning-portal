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
 .rxMainHero{position:relative;background:radial-gradient(ellipse 63% 60% at 15% 6%,#e5d2ff9e,transparent 85%),radial-gradient(ellipse 55% 52% at 92% 55%,#f4d5f277,transparent 88%),linear-gradient(135deg,#faf2ff 0%,#f9f6ff 48%,#fff8fd 100%);border-top:1px solid #f0e9f8}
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
 .rxWorkspacePreview{position:relative;width:min(100%,1090px);margin:38px auto 0;padding:0;filter:drop-shadow(0 14px 26px #28395b12)}
 .rxPreviewShell{overflow:hidden;border:1px solid #dfe5ee;background:#fff;border-radius:18px;box-shadow:0 16px 42px #25375212}
 .rxPreviewTop{min-height:54px;display:flex;align-items:center;justify-content:space-between;gap:12px;background:linear-gradient(100deg,#f0e7ff,#fff 53%,#fceaf5);border-bottom:1px solid #e4d9ef;padding:12px 18px}
 .rxPreviewProduct{display:flex;align-items:center;gap:10px;font-size:13px;color:#24334c;font-weight:800}
 .rxPreviewMark{height:27px;width:27px;border-radius:9px;display:grid;place-items:center;background:linear-gradient(140deg,#6738c7,#b935a2);color:#fff;font-weight:900;font-size:13px}
 .rxPreviewLabel{font-size:10px;font-weight:800;color:#718098;border:1px solid #e4eaf2;background:#f8fafc;border-radius:30px;padding:6px 10px;white-space:nowrap;letter-spacing:.04em}
 .rxPreviewContent{display:grid;grid-template-columns:180px minmax(0,1fr);min-height:300px}
 .rxPreviewSide{background:radial-gradient(circle at 10% 92%,#2c9fc047,transparent 42%),radial-gradient(circle at 96% 4%,#de4cb266,transparent 45%),linear-gradient(155deg,#352060 0%,#703dc4 62%,#a43b9c 100%);color:#fff;border-right:1px solid #7448aa;padding:20px 13px;display:flex;flex-direction:column;gap:6px}
 .rxPreviewSideTitle{font-size:9px;letter-spacing:.16em;color:#d8c5e9;font-weight:850;margin:3px 9px 13px}
 .rxPreviewNav{display:flex;gap:10px;align-items:center;padding:11px 12px;border-radius:10px;font-size:12px;font-weight:650;color:#eee5f6}
 .rxPreviewNav.active{background:linear-gradient(100deg,#ffffff35,#ffffff18);color:#fff;box-shadow:inset 3px 0 0 #f2ace3}
 .rxPreviewNav svg{width:17px;height:17px;flex-shrink:0}
 .rxPreviewMain{padding:22px 24px 25px;min-width:0;background:linear-gradient(155deg,#f9f7ff 0%,#fff 49%,#fff9fd 100%)}
 .rxPreviewHeading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:17px}
 .rxPreviewHeading h3{font-size:21px;letter-spacing:-.035em;color:#22314a;margin:0 0 4px}
 .rxPreviewHeading p{font-size:12px;color:#7b879d;margin:0}
 .rxPreviewDate{display:flex;align-items:center;gap:6px;border:1px solid #e2e8f0;border-radius:9px;background:#fff;padding:8px 11px;color:#61718a;font-size:11px;font-weight:750;white-space:nowrap}
 .rxPreviewStats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
 .rxStat{position:relative;overflow:hidden;padding:14px 14px;background:linear-gradient(145deg,#fff 58%,#f9f5ff);border:1px solid #e3dcec;border-radius:12px;min-width:0;box-shadow:0 4px 12px #26395508}.rxStat:before{content:"";position:absolute;top:0;left:0;right:0;height:3px;background:#7c50ca}.rxStat:nth-child(2):before{background:#248d9a}.rxStat:nth-child(3):before{background:#dd8c33}.rxStat:nth-child(4):before{background:#dc6595}
 .rxStatLabel{font-size:11px;font-weight:650;color:#727d93;display:block;margin-bottom:7px}
 .rxStatValue{font-size:25px;line-height:1.1;letter-spacing:-.04em;color:#213047;font-weight:820}
 .rxStatFoot{display:block;font-size:10px;margin-top:7px;color:#7f8a9c;white-space:normal}
 .rxStatFoot.positive{color:#128a72}
 .rxPreviewPanels{display:grid;grid-template-columns:minmax(0,1.14fr) minmax(0,.86fr);gap:12px}
 .rxPreviewPanel{background:linear-gradient(155deg,#fff 75%,#fbf6ff);border:1px solid #e3dcec;border-radius:13px;padding:16px;min-width:0;box-shadow:0 4px 12px #25385608}
 .rxPanelHead{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:13px}
 .rxPanelHead h4{margin:0;color:#273650;font-size:13px;letter-spacing:-.01em}
 .rxPanelHead span{font-size:10px;color:#64748b;font-weight:750}
 .rxScheduleRow{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #f0eef5}
 .rxScheduleTime{font-size:11px;font-weight:800;color:#475872}
 .rxScheduleDetail{display:grid;gap:4px;min-width:0}
 .rxScheduleDetail strong{font-size:11px;color:#273650;font-weight:750;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .rxScheduleDetail small{font-size:10px;color:#858ca1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .rxStatus{font-size:10px;font-weight:750;white-space:nowrap;padding:5px 8px;border-radius:20px;background:#eaf8f4;color:#168672}
 .rxStatus.upcoming{background:#edf3fa;color:#4f6c93}
 .rxActionPanel{display:grid;gap:11px}
 .rxAttentionRow{display:flex;align-items:flex-start;gap:9px;padding:0 0 11px;border-bottom:1px solid #f0eef5}
 .rxAttentionRow:last-child{padding-bottom:0;border-bottom:0}
 .rxAttentionIcon{display:grid;place-items:center;flex-shrink:0;width:26px;height:26px;border-radius:8px;background:#eef3f9;color:#425a7c;font-size:13px;font-weight:800}
 .rxAttentionBody{display:grid;gap:4px;min-width:0}
 .rxAttentionBody strong{font-size:11px;font-weight:800;color:#273650}
 .rxAttentionBody span{font-size:10px;line-height:1.5;color:#7a8399}
 .rxActivityBar{display:flex;justify-content:space-between;gap:10px;margin-top:13px;padding:11px 13px;border-radius:11px;background:linear-gradient(100deg,#eee5ff,#f9eaf5 62%,#eefbfb);border:1px solid #e0e4f4;color:#5e6783;font-size:11px}
 .rxActivityBar strong{color:#523c93}
 .rxInsightsGrid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
 .rxInsightPanel{background:linear-gradient(155deg,#fff 75%,#faf6ff);border:1px solid #e3dcec;border-radius:13px;padding:15px 16px;min-width:0;box-shadow:0 4px 12px #25385608}
 .rxInsightHead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}
 .rxInsightHead strong{font-size:13px;color:#283650}
 .rxInsightHead span{font-size:10px;color:#73839a}
 .rxFunnelRows{display:grid;gap:10px}
 .rxFunnelRow{display:grid;grid-template-columns:70px minmax(0,1fr) 28px;align-items:center;gap:10px;color:#63718a;font-size:11px}
 .rxFunnelRow strong{color:#283650;text-align:right;font-size:11px}
 .rxFunnelTrack{height:9px;border-radius:6px;background:#edf0f7;overflow:hidden}
 .rxFunnelFill{height:100%;border-radius:6px;background:linear-gradient(90deg,#7751d3,#b46bce)}
 .rxFunnelRow:nth-child(2) .rxFunnelFill{background:linear-gradient(90deg,#317fba,#52b7c4)}
 .rxFunnelRow:nth-child(3) .rxFunnelFill{background:linear-gradient(90deg,#15977f,#4fc0a7)}
 .rxChart{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));align-items:end;gap:9px;height:112px;border-bottom:1px solid #e7eaf1;padding:5px 5px 0}
 .rxChartDay{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%;font-size:9px;color:#7e8ba0}
 .rxChartBar{width:min(100%,24px);min-height:5px;border-radius:5px 5px 0 0;background:linear-gradient(180deg,#8b68d6,#c1b0ed)}
 .rxChartDay:nth-child(5) .rxChartBar{background:linear-gradient(180deg,#2d9d9b,#6accc2)}
 .rxInsightNote{font-size:10px;color:#78869d;margin-top:11px;line-height:1.45}
 .rxPreviewFoot{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;font-size:11px;color:#8290a4;line-height:1.4;text-align:center}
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
 @media(max-width:980px){.rxCard:not(:last-child):after{display:none}.rxWrap{width:min(100% - 48px,800px)}.rxHero{padding-top:46px}.rxPreviewContent{grid-template-columns:126px minmax(0,1fr)}.rxPreviewSide{padding:16px 7px}.rxPreviewNav{padding:10px 7px;gap:6px;font-size:11px}.rxPreviewMain{padding:18px 14px}.rxPreviewStats{gap:7px}.rxStat{padding:11px 9px}.rxStatValue{font-size:22px}.rxPreviewPanels{gap:8px}.rxPreviewPanel{padding:12px}.rxInsightsGrid{gap:8px}.rxInsightPanel{padding:12px}.rxCards{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:640px){.rxWrap{width:calc(100% - 32px)}.rxHead{height:auto;padding-top:18px;padding-bottom:18px;align-items:center;flex-direction:row;gap:12px}.rxBrand{gap:8px}.rxBrand img{width:170px}.rxBrand small{display:none}.rxNav{gap:10px}.rxNav a{font-size:13px}.rxNav a[href="#products"]{display:none}.rxNav .rxNavLogin{padding:10px 15px}.rxHero{padding-top:39px;padding-bottom:12px}.rxEyebrow{font-size:10px;letter-spacing:.08em;text-align:center;justify-content:center}.rxEyebrow:before{display:none}.rxHero h1{margin:17px 0 15px}.rxHero h1 .rxHeroLead{font-size:clamp(29px,8vw,38px)}.rxHero h1 em{font-size:clamp(32px,8.6vw,42px)}.rxHeroCopy p{font-size:14px;line-height:1.6;margin-bottom:20px}.rxHero .rxPrimary{padding:13px 22px}.rxWorkspacePreview{margin-top:29px}.rxPreviewTop{padding:11px 12px}.rxPreviewContent{grid-template-columns:1fr}.rxPreviewSide{display:none}.rxPreviewMain{padding:16px 12px}.rxPreviewHeading h3{font-size:18px}.rxPreviewDate{font-size:9px;padding:6px}.rxPreviewStats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rxStat{padding:11px}.rxPreviewPanels{grid-template-columns:1fr;gap:10px}.rxInsightsGrid{grid-template-columns:1fr;gap:10px}.rxActivityBar{flex-wrap:wrap;font-size:10px}.rxScheduleRow{grid-template-columns:46px minmax(0,1fr) auto;gap:6px}.rxPreviewFoot{font-size:10px}.rxSection{padding:35px 0 58px}.rxSectionHeading h2{font-size:30px}.rxSectionHeading p{font-size:14px}.rxCards{grid-template-columns:1fr}.rxCard{min-height:260px}.rxFooter{flex-wrap:wrap}}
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
       <div className="rxPreviewHeading"><div><h3>Overview</h3><p>Everything that needs your attention, in one place</p></div><span className="rxPreviewDate">Today · Sample workspace</span></div>
       <div className="rxPreviewStats">
        <div className="rxStat"><span className="rxStatLabel">Active learners</span><strong className="rxStatValue">128</strong><span className="rxStatFoot positive">↑ 12 this month</span></div>
        <div className="rxStat"><span className="rxStatLabel">Classes today</span><strong className="rxStatValue">06</strong><span className="rxStatFoot">2 scheduled next</span></div>
        <div className="rxStat"><span className="rxStatLabel">Open enquiries</span><strong className="rxStatValue">24</strong><span className="rxStatFoot">5 need follow-up</span></div>
        <div className="rxStat"><span className="rxStatLabel">Tasks pending</span><strong className="rxStatValue">08</strong><span className="rxStatFoot">3 due today</span></div>
       </div>
       <div className="rxPreviewPanels">
        <div className="rxPreviewPanel">
         <div className="rxPanelHead"><h4>Upcoming classes</h4><span>Academy</span></div>
         <div className="rxScheduleRow"><span className="rxScheduleTime">10:30</span><div className="rxScheduleDetail"><strong>Robotics Foundations</strong><small>Group A · Trainer assigned</small></div><span className="rxStatus">Ready</span></div>
         <div className="rxScheduleRow"><span className="rxScheduleTime">12:00</span><div className="rxScheduleDetail"><strong>Python Beginners</strong><small>Group B · Online session</small></div><span className="rxStatus upcoming">Upcoming</span></div>
         <div className="rxScheduleRow"><span className="rxScheduleTime">16:00</span><div className="rxScheduleDetail"><strong>Creative Learning Club</strong><small>Group C · Classroom session</small></div><span className="rxStatus upcoming">Upcoming</span></div>
        </div>
        <div className="rxPreviewPanel">
         <div className="rxPanelHead"><h4>Needs attention</h4><span>CRM &amp; Tasks</span></div>
         <div className="rxActionPanel">
          <div className="rxAttentionRow"><span className="rxAttentionIcon">5</span><div className="rxAttentionBody"><strong>Enquiries awaiting follow-up</strong><span>Contact interested learners and parents · Connect CRM</span></div></div>
          <div className="rxAttentionRow"><span className="rxAttentionIcon">3</span><div className="rxAttentionBody"><strong>Tasks due today</strong><span>Review priorities and assigned work · My Tasks</span></div></div>
          <div className="rxAttentionRow"><span className="rxAttentionIcon">2</span><div className="rxAttentionBody"><strong>Class updates to review</strong><span>Check sessions and learner progress · Academy</span></div></div>
         </div>
        </div>
       </div>
       <div className="rxInsightsGrid">
        <div className="rxInsightPanel">
         <div className="rxInsightHead"><strong>Enrollment pipeline</strong><span>Connect CRM · This month</span></div>
         <div className="rxFunnelRows">
          <div className="rxFunnelRow"><span>Enquiries</span><div className="rxFunnelTrack"><div className="rxFunnelFill" style={{width:"100%"}}/></div><strong>24</strong></div>
          <div className="rxFunnelRow"><span>Demos</span><div className="rxFunnelTrack"><div className="rxFunnelFill" style={{width:"50%"}}/></div><strong>12</strong></div>
          <div className="rxFunnelRow"><span>Enrolled</span><div className="rxFunnelTrack"><div className="rxFunnelFill" style={{width:"33.33%"}}/></div><strong>8</strong></div>
         </div>
         <div className="rxInsightNote">See where interested learners progress or need attention.</div>
        </div>
        <div className="rxInsightPanel">
         <div className="rxInsightHead"><strong>Weekly class activity</strong><span>Academy · Example week</span></div>
         <div className="rxChart" role="img" aria-label="Example classes delivered: Monday 4, Tuesday 6, Wednesday 5, Thursday 7, Friday 6, Saturday 3, Sunday 2">
          {([{day:"Mon",count:4},{day:"Tue",count:6},{day:"Wed",count:5},{day:"Thu",count:7},{day:"Fri",count:6},{day:"Sat",count:3},{day:"Sun",count:2}]).map(x=><div className="rxChartDay" key={x.day}><div className="rxChartBar" style={{height:(x.count/7*83)+"px"}}/><span>{x.day}</span></div>)}
         </div>
         <div className="rxInsightNote">Spot busy teaching days and plan schedules effectively.</div>
        </div>
       </div>
       <div className="rxActivityBar"><span>Connected workflow: <strong>Enquiry → Enrollment → Classes → Follow-ups</strong></span><span>Illustrative data</span></div>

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
