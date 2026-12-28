// Hosted writer signs in on each reload. The viewer gets a read-only capability in the fragment.
const hosted = !local && location.protocol==="https:" && !window.standalonePreview;
let sessionId, access, viewer;
function sessionHeaders(secret){
  return {"X-Match":sessionId,Authorization:"Bearer "+secret};
}
async function hostedPost(body){
  const r=await fetch("/api/match",{
    method:"POST",headers:{...sessionHeaders(access),"Content-Type":"application/json"},body
  });
  if(!r.ok)throw Error(String(r.status));
  return r;
}
async function startHosted(){
  if(obs){
    [sessionId,viewer]=location.hash.slice(1).split(".");
    if(!sessionId||!viewer)return;
    return listenHosted();
  }
  const dialog=$("#login");
  dialog.showModal();
  $("#signIn").onsubmit=async e=>{
    e.preventDefault();
    const id=localStorage.getItem("matchlayer-session") || crypto.randomUUID().replaceAll("-","");
    sessionId=id;
    access=$("#admin").value;
    try {
      const r=await hostedPost('{"load":true}');
      const loaded=await r.json();
      localStorage.setItem("matchlayer-session",id);
      viewer=loaded.read;
      source=location.origin+"/overlay#"+id+"."+viewer;
      if(loaded.state)s=loaded.state;
      $("#admin").value="";
      dialog.close();
      $("#status").textContent="Hosted match · 800 × 180";
      $("#note").textContent="Keep the viewer link private. Saved for 24 hours after the last update.";
      paint();
      if(!loaded.state)save();
    } catch(err){
      $("#loginError").textContent=err.message==="403"?"Incorrect access key.":"Check hosted storage and server configuration.";
    }
  };
  dialog.oncancel=e=>e.preventDefault();
}
async function listenHosted(){
  let delay=800;
  for(;;){
    try{
      const r=await fetch("/api/match",{headers:sessionHeaders(viewer),cache:"no-store"});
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
