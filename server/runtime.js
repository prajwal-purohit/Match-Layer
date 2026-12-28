// Ephemeral public scoreboard transport. Authority comes from the private cookie,
// never from a cache hit. No secrets or cookies are stored in Runtime Cache.
const { randomBytes, createHash, createHmac } = require("node:crypto");
const sha = text => createHash("sha256").update(text).digest("hex");
const namespace = "matchlayer-prj_YV1XeBh5gmQCmCwpD5AyCFtr70Fn-" +
  (process.env.VERCEL_ENV === "production" ? "production" : "preview") + "-v1";
const ttl = 14400;
const limits = new Map();
function allowed(key,max) {
  const minute = Math.floor(Date.now()/60000);
  let counter=limits.get(key);
  if(!counter || counter.minute !== minute) {
    if(limits.size>=4096)limits.delete(limits.keys().next().value);
    counter={minute,count:0};
    limits.set(key,counter);
  }
  return ++counter.count<=max;
}
function provider(){
  // The pinned SDK otherwise falls back to per-instance RAM, unsuitable for OBS.
  const runtime=globalThis[Symbol.for("@vercel/request-context")]?.get?.()?.cache;
  if(!runtime && !(process.env.RUNTIME_CACHE_ENDPOINT && process.env.RUNTIME_CACHE_HEADERS))throw Error();
  return require("@vercel/functions").getCache({namespace});
}
async function runtimeMatch(req,res,valid,createCache=provider){
  const h=req.headers, write=req.method==="POST";
  const fail=status=>res.writeHead(status).end();
  const reply=data=>{
    res.setHeader("Content-Type","application/json");
    res.end(JSON.stringify(data));
  };
  const ip=sha(h["x-vercel-forwarded-for"]||req.socket?.remoteAddress||"unknown");
  if(!allowed("ip"+ip,300))return fail(429);
  let id,view;
  try{
    const open=write && req.body?.open===true;
    if(write){
      let secret=(h.cookie||"").match(/(?:^|;\s*)__Host-mlcache=([a-f0-9]{64})(?:;|$)/)?.[1];
      if(!secret && !open)return fail(403);
      if(!secret){
        if(!allowed("create"+ip,12))return fail(429);
        secret=randomBytes(32).toString("hex");
      }
      id=sha("match-id:"+secret).slice(0,32);
      view=createHmac("sha256",secret).update("watch:"+id).digest("hex");
      if(!open && h["x-match"]!==id)return fail(403);
      if(!allowed("writer"+id,90))return fail(429);
      if(!open && (!valid(req.body)||Buffer.byteLength(JSON.stringify(req.body))>850000))return fail(400);
      res.setHeader("Set-Cookie","__Host-mlcache="+secret+"; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400");
    }else{
      id=h["x-match"];
      view=h.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if(!/^[a-f0-9]{32}$/.test(id||"")||!view)return fail(403);
    }
    const cache=createCache();
    const key=sha("public-match:"+id+":"+view);
    const get=async k=>{
      const raw=await cache.get(k);
      return raw?JSON.parse(raw):null;
    };
    const put=async(k,val,name)=>{
      const raw=JSON.stringify(val);
      await cache.set(k,raw,{ttl,name});
      if(await cache.get(k)!==raw)throw Error("Unconfirmed write");
    };
    if(write&&!open){
      const state=req.body;
      const rev=randomBytes(12).toString("hex");
      // A small revision entry keeps unchanged reads below one 8 KiB unit,
      // including when a user supplies a large custom crest.
      if(Buffer.byteLength(JSON.stringify(state))>6800){
        await put(key+"-large",state,"MatchLayer graphic");
        await put(key,{rev,at:Date.now(),large:true},"MatchLayer revision");
      }else{
        await put(key,{rev,at:Date.now(),state},"MatchLayer scoreboard");
      }
      return fail(204);
    }
    const row=await get(key);
    if(!open && (!row || Date.now()-row.at>ttl*1000))return fail(404);
    if(!open && row.rev===h["x-revision"])return fail(204);
    const state=row?.large?await get(key+"-large"):row?.state;
    if(open)return reply({mode:"cache",id,view,state:state||null});
    if(!state)return fail(404);
    return reply({rev:row.rev,state});
  }catch{return fail(503)}
}
module.exports=runtimeMatch;
