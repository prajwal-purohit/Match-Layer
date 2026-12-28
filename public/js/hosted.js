// The browser manages the HttpOnly writer cookie. The fragment grants read access only.
const hosted = !local && location.protocol==="https:" && !window.standalonePreview;
let sessionId, viewer, linked=false;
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
  try {localStorage.setItem(draftKey, JSON.stringify(s));}
  catch {$("#status").textContent="Browser only · storage unavailable";}
}
async function startHosted(){
  if(obs){
    [sessionId,viewer]=location.hash.slice(1).split(".");
    if(!/^[a-f0-9]{32}$/.test(sessionId||"") || !/^[a-f0-9]{64}$/.test(viewer||""))return;
    return listenHosted();
  }
  const main=$("main");
  main.inert=true;
  $("#status").textContent="Opening your match…";
  $("#note").textContent="Keep your private OBS link out of screenshots.";
  paint();
  try {
    const data=await (await hostedPost('{"open":true}')).json();
    sessionId=data.id;
    viewer=data.view;
    if(data.state)s=data.state;
    // Confirm the writer cookie was accepted before offering a viewer link.
    await hostedPost(JSON.stringify(s));
    source=location.origin+"/overlay#"+sessionId+"."+viewer;
    linked=true;
    $("#status").textContent="Hosted match · 800 × 180";
    $("#note").textContent="This browser controls the match. Keep the OBS link private. Sessions expire after 24 hours of inactivity.";
  }catch(error){
    try {
      const draft=JSON.parse(localStorage.getItem(draftKey));
      if(!sessionId && draft?.teams?.length===2)s=draft;
    }catch{}
    $("#status").textContent="Browser only · OBS sync unavailable";
    $("#note").textContent=error.message==="503"
      ?"Hosted OBS sync needs Upstash Redis. You can still score in this browser."
      :"Could not connect. Allow cookies and reload to retry. Changes here stay in this browser.";
    $("#copy").disabled=true;
    $("#copy").textContent="OBS unavailable";
  }finally{
    main.inert=false;
    paint();
  }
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
