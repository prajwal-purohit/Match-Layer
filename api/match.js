// Redis holds the match snapshot. Pub/Sub messages contain only invalidations.
const {createHmac, timingSafeEqual} = require("node:crypto");
function same(a,b) {
  const x=Buffer.from(a), y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
module.exports = async function match(req,res) {
  const {UPSTASH_REDIS_REST_URL:url,UPSTASH_REDIS_REST_TOKEN:token,MATCHLAYER_ADMIN:admin}=process.env;
  res.setHeader("Cache-Control","private, no-store");
  if (!url || !token || !admin || admin.length<32) return res.writeHead(503).end();
  const session=req.headers["x-match"];
  if(!/^[a-f0-9]{32}$/.test(session||"")) return res.writeHead(400).end();
  const read=createHmac("sha256",admin).update("viewer:"+session).digest("hex");
  const write=req.method==="POST";
  if(!write && req.method!=="GET")return res.writeHead(405).end();
  if(!same(req.headers.authorization||"", "Bearer "+(write?admin:read)))return res.writeHead(403).end();
  const key="ml_"+session;
  const headers={Authorization:"Bearer "+token};
  async function redis(...args){
    const r=await fetch(url,{method:"POST",headers:{...headers,"Content-Type":"application/json"},
      body:JSON.stringify(args),signal:AbortSignal.timeout(7000)});
    if(!r.ok)throw Error("Redis unavailable");
    const value=await r.json();
    if(value.error)throw Error("Redis command failed");
    return value.result;
  }
  const controller=new AbortController();
  const stop=()=>controller.abort();
  const timer=setTimeout(stop,47000);
  res.on("close",stop);
  try {
    if(write){
      const body=typeof req.body==="string"?JSON.parse(req.body):req.body;
      if(body?.load===true){
        const current=await redis("GET",key);
        res.setHeader("Content-Type","application/json");
        return res.end(JSON.stringify({read,state:current?JSON.parse(current):null}));
      }
      if(!Array.isArray(body?.teams)||body.teams.length!==2||!Number.isInteger(body.p)||body.p<0||body.p>8)
        return res.writeHead(400).end();
      const state=JSON.stringify(body);
      if(Buffer.byteLength(state)>1500000)return res.writeHead(413).end();
      await redis("SET",key,state,"EX",86400);
      await redis("PUBLISH",key,"updated");
      return res.writeHead(204).end();
    }
    const sub=await fetch(url+"/subscribe/"+key,{
      method:"POST",headers:{...headers,Accept:"text/event-stream"},signal:controller.signal
    });
    if(!sub.ok) throw Error("Subscribe failed");
    res.writeHead(200,{"Content-Type":"text/event-stream","X-Accel-Buffering":"no"});
    res.write(": ready\n\n");
    // Read after subscription acknowledgement so updates cannot slip between GET and SUBSCRIBE.
    let pending="";
    for await(const chunk of sub.body.pipeThrough(new TextDecoderStream())){
      const lines=(pending+chunk).split("\n");
      pending=lines.pop();
      if(lines.some(line=>/^data:\s*(subscribe|message),/.test(line))){
        const state=await redis("GET",key);
        res.write("data: "+(state||"null")+"\n\n");
      }
    }
    res.end();
  } catch {
    if(!res.headersSent)res.writeHead(502);
    res.end();
  } finally {
    clearTimeout(timer);stop();
  }
};
