// The browser manages the HttpOnly writer cookie. The fragment grants read access only.
const hosted = !local && location.protocol==="https:" && !window.standalonePreview;
let sessionId, viewer, linked=false, cacheMode=false, lastAction=Date.now(), lastWrite=0;
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
function connection(ok){
  linked=ok;
  $("#copy").disabled=!ok;
  $("#copy").textContent=ok?"Copy OBS URL":"OBS disconnected";
  $("#retry").hidden=ok;
  $("#status").textContent=ok?(cacheMode?"Temporary sync · 800 × 180":"Hosted match · 800 × 180"):"Disconnected · browser only";
  $("#note").textContent=!ok?"Updates are local. Retry with cookies enabled. If OBS stopped, refresh its browser source.":
    cacheMode?"Temporary sync · Keep this tab open. Refresh OBS after 30 minutes paused. Keep the link private.":
    "This browser controls the match. Keep the OBS link private. Sessions expire after 24 hours of inactivity.";
}
function viewerRequest(revision="",timeout=8000){
  return fetch("/api/match",{credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(timeout),
    headers:{"X-Match":sessionId,Authorization:"Bearer "+viewer,"X-Revision":revision}});
}
function draftName(){return sessionId?"ml-draft-"+sessionId:draftKey}
async function refreshCache(){
  if(!linked||!cacheMode||document.hidden||Date.now()-lastWrite<60000)return;
  if(Date.now()-lastAction>(s.anchor?14400000:1800000))return;
  try {
    const r=await viewerRequest();
    if(r.status===404){
      await hostedPost(JSON.stringify(s));
      if(!(await viewerRequest()).ok)throw Error();
    }else if(!r.ok)throw Error();
  }catch{connection(false)}
}
const draftKey="matchlayer-browser-draft-v1";
async function hostedPost(body){
  const r=await fetch("/api/match",{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"Content-Type":"application/json",...(sessionId?{"X-Match":sessionId}:{})},
    body,signal:AbortSignal.timeout(12000)
  });
  if(!r.ok)throw Error(String(r.status));
  return r;
}
function saveDraft(){
  try {localStorage.setItem(draftName(), JSON.stringify(s));}
  catch {$("#status").textContent="Browser only · storage unavailable";}
}
async function startHosted(retry=false){
  if(obs){
    [sessionId,viewer]=location.hash.slice(1).split(".");
    if(!/^[a-f0-9]{32}$/.test(sessionId||"") || !/^[a-f0-9]{64}$/.test(viewer||""))return;
    return location.hash.endsWith(".cache") ? watchCache() : listenHosted();
  }
  const main=$("main");
  if(!$("#retry")){
    const button=document.createElement("button");
    button.id="retry";button.textContent="Retry sync";button.hidden=true;
    button.onclick=()=>startHosted(true);
    $("#copy").before(button);
    setInterval(refreshCache,60000);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshCache()});
  }
  const previous=sessionId;
  main.inert=true;
  $("#copy").disabled=true;
  $("#status").textContent="Opening your match…";
  paint();
  try {
    const data=await (await hostedPost('{"open":true}')).json();
    sessionId=data.id;viewer=data.view;cacheMode=data.mode==="cache";
    if(!retry || (previous && previous!==sessionId)){
      let draft;
      try{draft=JSON.parse(localStorage.getItem(draftName()))}catch{}
      s=data.state||draft||fresh();
    }
    await hostedPost(JSON.stringify(s));
    if(cacheMode){
      const probe=await viewerRequest();
      if(probe.status!==200||!(await probe.json()).state)throw Error();
    }
    source=location.origin+"/overlay#"+sessionId+"."+viewer+(cacheMode?".cache":"");
    lastWrite=lastAction=Date.now();
    saveDraft();connection(true);
  }catch(error){
    if(!retry&&!sessionId){
      try{const draft=JSON.parse(localStorage.getItem(draftKey));if(draft?.teams?.length===2)s=draft}catch{}
    }
    connection(false);
  }finally{
    main.inert=false;paint();
  }
}
async function watchCache(){
  let revision="",changed=Date.now(),failures=0;
  while(Date.now()-changed<(s.anchor?14400000:1800000)){
    if(document.hidden){
      await new Promise(done=>document.addEventListener("visibilitychange",done,{once:true}));
      continue;
    }
    try{
      const response=await viewerRequest(revision);
      if(response.status===200){
        const next=await response.json();
        revision=next.rev;s=next.state;changed=Date.now();paint();
      }else if(response.status!==204)throw Error();
      failures=0;
      $(".bug").style.visibility="visible";
    }catch{
      if(++failures>=4)$(".bug").style.visibility="hidden";
      if(failures>=12)return;
    }
    const age=Date.now()-changed;
    await sleep(failures?Math.min(30000,1000*2**failures):
      s.anchor||age<90000?1250:age<300000?2300:3200);
  }
  $(".bug").style.visibility="hidden";
}
async function listenHosted(){
  let delay=800;
  for(;;){
    try{
      const r=await fetch("/api/match",{credentials:"omit",headers:{"X-Match":sessionId,Authorization:"Bearer "+viewer},cache:"no-store"});
      if([400,403].includes(r.status))return;
      if(!r.ok)throw Error();
      let pending="";
      for await(const chunk of r.body.pipeThrough(new TextDecoderStream())){
        const lines=(pending+chunk).split("\n");
        pending=lines.pop();
        for(const line of lines){
          if(!line.startsWith("data: "))continue;
          const next=JSON.parse(line.slice(6));
          if(next){s=next;paint()}
          delay=800;
        }
      }
    }catch{delay=Math.min(15000,delay*2)}
    await new Promise(resolve=>setTimeout(resolve,delay));
  }
}
