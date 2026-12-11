/* Jurivo levels, quests and badges */
(function(){
"use strict";
const GK="jurivo_game_v1";
const LV=[[0,"Clerk"],[40,"Junior associate"],[120,"Associate"],[250,"Senior associate"],[450,"Counsel"],[700,"Partner"],[1000,"Senior partner"]];
const CAP={analyses:5,guard:3,regs:3,interviews:4,fav:6,conn:6,team:6,matters:4,dl:6,inv:4,posts:3,mood:1,mem:5,rchk:5};
const XPU={profiles:2,countries:3,tabs:5,analyses:12,guard:10,regs:6,interviews:6,fav:3,conn:5,team:6,matters:10,dl:8,inv:10,posts:4,mood:3,mem:5,rchk:4};
const LBL={profiles:"Opened a profile",countries:"Explored a country",tabs:"Visited a new section",analyses:"Mapped a matter",guard:"Scanned a message",regs:"Checked a register",interviews:"Practised an interview",fav:"Saved a lawyer",conn:"Made a connection",team:"Added to your team",matters:"Saved a matter",dl:"Added a deadline",inv:"Saved an invoice",posts:"Posted to the wall",mood:"Logged your mood",mem:"Added to career memory",rchk:"Ticked a register check"};
const QP=[
{id:"q-prof",t:"Open 3 lawyer profiles",k:"profiles",n:3,x:20},
{id:"q-map",t:"Map a matter",k:"analyses",n:1,x:20},
{id:"q-guard",t:"Scan a message with Trust Guard",k:"guard",n:1,x:20},
{id:"q-reg",t:"Open a bar register",k:"regs",n:1,x:15},
{id:"q-team",t:"Add someone to your team",k:"team",n:1,x:20},
{id:"q-fav",t:"Save 2 lawyers",k:"fav",n:2,x:15},
{id:"q-dl",t:"Add a deadline",k:"dl",n:1,x:15},
{id:"q-cty",t:"Explore 3 countries",k:"countries",n:3,x:15},
{id:"q-tab",t:"Visit 4 sections",k:"tabs",n:4,x:15}];
const BD=[
["first","1","First step","Earn your first XP",g=>g.xp>0],
["globe","G","Globetrotter","Explore 5 countries",g=>g.s.countries>=5],
["people","P","People person","Open 10 profiles",g=>g.s.profiles>=10],
["team","T","Team builder","Add someone to your team",g=>g.s.team>=1],
["map","M","Matter mapper","Map 3 matters",g=>g.s.analyses>=3],
["scam","S","Scam spotter","Scan 3 messages",g=>g.s.guard>=3],
["dead","D","Deadline keeper","Add 3 deadlines",g=>g.s.dl>=3],
["paper","I","Paper trail","Save an invoice",g=>g.s.inv>=1],
["check","R","Check, don't assume","Open 3 registers",g=>g.s.regs>=3],
["roll","3","On a roll","3-day streak",g=>g.best>=3],
["habit","7","Habit","7-day streak",g=>g.best>=7],
["lv3","A","Associate","Reach level 3",g=>lvl(g.xp)>=3],
["quest","Q","Quest master","Finish 10 quests",g=>g.s.quests>=10],
["sweep","W","Clean sweep","Finish all 3 daily quests",g=>g.s.sweeps>=1]];
const PALS=[["studio", "Studio Mono", "#FFFFFF", "#111113", "#E8E8EB"], ["yellow", "Yellow & White", "#FFFFFF", "#FFC800", "#1A1A1A"], ["forest", "Forest & Brass", "#E9E4D0", "#1F5B3A", "#12301F"], ["plum", "Plum & Saffron", "#F1E3D8", "#7A1F5C", "#2E1033"], ["charcoal", "Charcoal & Marigold", "#F0EBDD", "#E3A008", "#1A1A1A"], ["beige", "Beige & Brick", "#EFE4CF", "#B3201F", "#3A0D12"]];
function curPal(){try{return localStorage.getItem("jurivo_palette")||"studio"}catch(e){return"studio"}}
function setPal(id){document.documentElement.dataset.palette=id;try{localStorage.setItem("jurivo_palette",id)}catch(e){}
 const m=document.querySelector('meta[name="theme-color"]');const p=PALS.find(x=>x[0]===id);if(m&&p)m.setAttribute("content",p[3])}
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const dstr=d=>{const x=d||new Date();return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
const yday=()=>{const d=new Date();d.setDate(d.getDate()-1);return dstr(d)};
function lvl(xp){let l=1;LV.forEach((v,i)=>{if(xp>=v[0])l=i+1});return l}
function fresh(){return{xp:0,streak:0,best:0,last:"",badges:{},s:{profiles:0,countries:0,tabs:0,analyses:0,guard:0,regs:0,interviews:0,fav:0,conn:0,team:0,matters:0,dl:0,inv:0,posts:0,mood:0,mem:0,rchk:0,quests:0,sweeps:0},seen:{p:{},c:{},t:{}},cnt:{},day:null}}
let G;try{G=JSON.parse(localStorage.getItem(GK))||fresh()}catch(e){G=fresh()}
G=Object.assign(fresh(),G);G.s=Object.assign(fresh().s,G.s);
function save(){try{localStorage.setItem(GK,JSON.stringify(G))}catch(e){}if(window.JURIVO_CLOUD&&JURIVO_CLOUD.saveGame)JURIVO_CLOUD.saveGame(G)}
function pick3(seed){let h=0;for(const c of seed)h=(h*31+c.charCodeAt(0))>>>0;const a=QP.slice(),o=[];for(let i=0;i<3;i++){h=(h*1103515245+12345)>>>0;o.push(a.splice(h%a.length,1)[0].id)}return o}
function newDay(){const t=dstr();if(G.day&&G.day.d===t)return;
 if(G.last===yday())G.streak++;else G.streak=1;
 G.best=Math.max(G.best,G.streak);G.last=t;
 G.day={d:t,c:{},cap:{},t:{},q:pick3(t),done:{},sweep:0};
 gain(5,"Daily visit",true);save()}
let queue=[],busy=0;
function gain(x,why,quiet){const before=lvl(G.xp);G.xp+=x;if(!quiet||x>0)pop(x,why);const after=lvl(G.xp);if(after>before)queue.push(after);save();draw();badges();levelUps()}
function bump(k,n,why){n=n||1;
 const cap=CAP[k];G.day.cap[k]=G.day.cap[k]||0;let eff=n;
 if(cap){eff=Math.max(0,Math.min(n,cap-G.day.cap[k]))}
 G.day.c[k]=(G.day.c[k]||0)+n;G.s[k]=(G.s[k]||0)+n;
 if(eff>0){G.day.cap[k]+=eff;const x=(XPU[k]||0)*eff;if(x)gain(x,(why||LBL[k]||k),false)}
 quests();save()}
function quests(){if(!G.day)return;let all=true;G.day.q.forEach(id=>{const q=QP.find(z=>z.id===id);const have=q.k==="tabs"?Object.keys(G.day.t).length:(G.day.c[q.k]||0);
 if(have>=q.n&&!G.day.done[id]){G.day.done[id]=1;G.s.quests++;gain(q.x,"Quest done: "+q.t,false)}
 if(!G.day.done[id])all=false});
 if(all&&!G.day.sweep){G.day.sweep=1;G.s.sweeps++;gain(30,"Clean sweep bonus",false)}}
function badges(){BD.forEach(b=>{if(!G.badges[b[0]]&&b[4](G)){G.badges[b[0]]=dstr();pop(0,"Badge: "+b[2],true);save()}})}
let pt=0;function pop(x,w,b){let p=document.getElementById("jg-pop");if(!p){p=el("div");p.id="jg-pop";p.setAttribute("role","status");app().appendChild(p)}
 p.innerHTML=(x?"<b>+"+x+" XP</b> · ":"")+esc2(w);p.classList.add("show");clearTimeout(pt);pt=setTimeout(()=>p.classList.remove("show"),2200)}
const esc2=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const app=()=>document.getElementById("app");
function levelUps(){if(busy||!queue.length)return;const l=queue.shift();busy=1;
 let u=document.getElementById("jg-up");if(!u){u=el("div");u.id="jg-up";u.hidden=true;u.setAttribute("role","dialog");u.setAttribute("aria-label","Level up");app().appendChild(u)}
 const cols=["#FFC800","#1A1A1A","#FFE066","#8A6500","#FFFFFF"];let f="";for(let i=0;i<42;i++)f+='<i class="f" style="left:'+(Math.random()*100)+'%;background:'+cols[i%5]+';animation-delay:'+(Math.random()*.9)+'s;transform:rotate('+(Math.random()*90)+'deg)"></i>';
 u.innerHTML=f+'<div class="c"><small>Level up</small><h3>Level '+l+'</h3><p>'+esc2(LV[l-1][1])+'</p><p class="jg-sm" style="margin-top:12px">Tap to continue</p></div>';u.hidden=false;
 u.onclick=()=>{u.hidden=true;busy=0;setTimeout(levelUps,200)}}
function chip(){let c=document.getElementById("jg-chip");if(!c){c=el("button","");c.id="jg-chip";c.type="button";c.setAttribute("aria-label","Open your journey");c.onclick=openSheet;app().appendChild(c)}return c}
function draw(){const c=chip(),l=lvl(G.xp),a=LV[l-1][0],b=(LV[l]||[a+1])[0],p=l>=LV.length?100:Math.round((G.xp-a)/(b-a)*100);
 c.innerHTML='<span>LV '+l+'</span><span class="bar"><b style="width:'+p+'%"></b></span>';
 const back=document.querySelector("#top [data-a=back]");const sh=sheetEl();c.hidden=!!back||!sh.hidden;
 if(!sheetEl().hidden)sheet()}
let dip=null;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();dip=e;if(!sheetEl().hidden)sheet()});
window.addEventListener("appinstalled",()=>{dip=null;pop(10,"Installed Jurivo",false);G.s.inst=1;gain(10,"Installed Jurivo",true)});
function sheetEl(){let s=document.getElementById("jg-sheet");if(!s){s=el("div");s.id="jg-sheet";s.hidden=true;s.setAttribute("role","dialog");s.setAttribute("aria-label","Your journey");app().appendChild(s)}return s}
function openSheet(){const s=sheetEl();s.hidden=false;sheet();s.scrollTop=0;chip().hidden=true;const x=s.querySelector(".x");if(x)x.focus()}
function closeSheet(){const s=sheetEl();s.hidden=true;draw()}
function sheet(){const s=sheetEl(),l=lvl(G.xp),a=LV[l-1][0],nx=LV[l],p=nx?Math.round((G.xp-a)/(nx[0]-a)*100):100;
 let h='<div class="hd"><b>Your journey</b><button class="x" type="button" aria-label="Close">×</button></div>';
 h+='<div class="jg-card"><div class="jg-lv"><big>'+l+'</big><span>'+esc2(LV[l-1][1])+'</span></div><div class="jg-bar" role="progressbar" aria-valuenow="'+p+'" aria-valuemin="0" aria-valuemax="100"><b style="width:'+p+'%"></b></div><div class="jg-sm">'+G.xp+' XP'+(nx?' · '+(nx[0]-G.xp)+' to '+esc2(nx[1]):' · top level')+'</div><div class="jg-sm" style="margin-top:6px">Streak: <b style="color:var(--ink)">'+G.streak+' day'+(G.streak===1?'':'s')+'</b> · Best '+G.best+'</div></div>';
 h+='<h2>Today\'s quests</h2><div class="jg-card" style="margin-top:0">';
 (G.day?G.day.q:[]).forEach(id=>{const q=QP.find(z=>z.id===id),have=q.k==="tabs"?Object.keys(G.day.t).length:(G.day.c[q.k]||0),d=G.day.done[id];
  h+='<div class="jg-row'+(d?' done':'')+'"><div><div class="t">'+esc2(q.t)+'</div><div class="p">'+Math.min(have,q.n)+' of '+q.n+'</div></div><span class="jg-tag'+(d?' on':'')+'">'+(d?'DONE':'+'+q.x+' XP')+'</span></div>'});
 h+='<div class="jg-row"><div><div class="t">Clean sweep</div><div class="p">Finish all three</div></div><span class="jg-tag'+(G.day&&G.day.sweep?' on':'')+'">'+(G.day&&G.day.sweep?'DONE':'+30 XP')+'</span></div></div>';
 h+='<h2>Level path</h2><div class="jg-card" style="margin-top:0">';
 LV.forEach((v,i)=>{h+='<div class="jg-row'+(l>i+1?' done':'')+'"><div class="t">'+(i+1)+'. '+esc2(v[1])+'</div><span class="jg-tag'+(l===i+1?' on':'')+'">'+(l>i+1?'DONE':l===i+1?'YOU':v[0]+' XP')+'</span></div>'});
 h+='</div><h2>Badges · '+Object.keys(G.badges).length+' of '+BD.length+'</h2><div class="jg-grid">';
 BD.forEach(b=>{const on=!!G.badges[b[0]];h+='<div class="jg-b'+(on?'':' lock')+'"><i>'+(on?b[1]:'·')+'</i><b>'+esc2(b[2])+'</b><span>'+esc2(b[3])+'</span></div>'});
 h+='</div><h2>Colour theme</h2><div class="jg-pal">'+PALS.map(p=>'<button type="button" data-pal="'+p[0]+'" aria-pressed="'+(curPal()===p[0])+'"><i><b style="background:'+p[2]+'"></b><b style="background:'+p[3]+'"></b><b style="background:'+p[4]+'"></b></i>'+esc2(p[1])+'</button>').join('')+'</div><h2>Make it an app</h2><div class="jg-card" style="margin-top:0"><p class="jg-sm" style="margin:0 0 10px">Install Jurivo on your phone or computer. It opens in its own window and keeps working offline.</p>';
 const sa=window.matchMedia&&matchMedia("(display-mode: standalone)").matches;
 if(sa)h+='<span class="jg-tag on">INSTALLED</span>';
 else if(dip)h+='<button class="jg-btn" type="button" id="jg-inst">Install Jurivo</button>';
 else h+='<p class="jg-sm" style="margin:0">On iPhone: Share, then Add to Home Screen. On Android or Chrome: open the browser menu and choose Install app.</p>';
 h+='</div><div style="margin-top:22px"><button class="jg-btn ghost" type="button" id="jg-reset">Reset progress</button></div><p class="jg-sm">XP is saved on this device only. Nothing is sent anywhere.</p>';
 s.innerHTML=h;
 s.querySelector(".x").onclick=closeSheet;
 s.querySelectorAll("[data-pal]").forEach(b=>b.onclick=()=>{setPal(b.dataset.pal);sheet()});
 const bi=s.querySelector("#jg-inst");if(bi)bi.onclick=()=>{dip.prompt();dip.userChoice.finally(()=>{dip=null;sheet()})};
 s.querySelector("#jg-reset").onclick=function(){if(this.dataset.s){G=fresh();save();newDay();sheet();draw()}else{this.dataset.s=1;this.textContent="Tap again to erase your progress"}}}
document.addEventListener("keydown",e=>{if(e.key==="Escape"){const s=document.getElementById("jg-sheet");if(s&&!s.hidden)closeSheet()}});
/* ---- watch the app ---- */
const cnt=x=>Array.isArray(x)?x.length:(x&&typeof x==="object"?Object.keys(x).length:0);
const view=()=>({fav:cnt(S.fav),conn:cnt(S.conn),team:cnt(S.team),matters:cnt(S.matters),dl:cnt(S.dl),inv:cnt(S.inv),posts:cnt(S.posts),mood:cnt(S.mood),mem:cnt(S.mem),rchk:cnt(S.rchk)});
let last=view();
function check(){if(!G.day)return;newDay();const v=view();Object.keys(v).forEach(k=>{if(v[k]>last[k])bump(k,v[k]-last[k]);last[k]=v[k]});
 if(S.pn&&S.pn!=="You"&&!G.badges.__pn){G.badges.__pn=1;gain(10,"Set up your profile",false)}
 draw()}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-a]");if(!b||!G.day)return;const a=b.dataset.a,v=b.dataset.v;
 if(a==="sel"&&v&&!G.seen.p[v]){G.seen.p[v]=1;bump("profiles")}
 else if(a==="cc"&&v&&!G.seen.c[v]){G.seen.c[v]=1;bump("countries")}
 else if(a==="tab"&&v){if(!G.seen.t[v]){G.seen.t[v]=1;bump("tabs")}G.day.t[v]=1;quests()}
 else if(a==="regs"||a==="regd")bump("regs");
 else if(a==="prscore")bump("interviews");
 else if(a==="analyse"||a==="ex")setTimeout(()=>{if((S.mt||"").trim().length>3)bump("analyses")},80);
 else if(a==="gdgo")setTimeout(()=>{if(S.gx&&S.gx.gd&&S.gx.gd.r)bump("guard")},80);
 setTimeout(check,120)},true);
document.addEventListener("submit",e=>{if(e.target&&e.target.id==="askf")setTimeout(()=>{if((S.mt||"").trim().length>3)bump("analyses");check()},200)},true);
document.addEventListener("change",()=>setTimeout(check,150),true);
setInterval(check,2000);
const topEl=document.getElementById("top");if(topEl)new MutationObserver(()=>draw()).observe(topEl,{childList:true});
setPal(curPal());newDay();badges();draw();
window.JURIVO_GAME={open:openSheet,state:()=>G,load:g=>{if(!g||typeof g!=="object")return;G=Object.assign(fresh(),g);try{localStorage.setItem(GK,JSON.stringify(G))}catch(e){}newDay();badges();draw()}};
})();
