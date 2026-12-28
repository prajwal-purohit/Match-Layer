// One anonymous writer per browser. Redis stores only capability digests.
const { randomBytes, createHash, createHmac, timingSafeEqual } = require("node:crypto");
const ttl = 86400;
const digest = value => createHash("sha256").update(value).digest("hex");
const reader = (secret,id) => createHmac("sha256",secret).update("view:"+id).digest("hex");
const same = (a,b) => typeof b==="string" && /^[a-f0-9]{64}$/.test(b) &&
  timingSafeEqual(Buffer.from(a),Buffer.from(b));
const integer=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const colour=x=>typeof x==="string"&&/^#[a-f0-9]{6}$/i.test(x);
function valid(s) {
  if(!s || !integer(s.p,8) || !integer(s.added,99) || !integer(s.ms,1e9) ||
     !integer(s.anchor,Date.now()+86400000) || !Array.isArray(s.teams) || s.teams.length!==2)
    return false;
  if(s.goal && (!integer(s.goal.i,1)||!integer(s.goal.at,Date.now()+86400000)))return false;
  if(![undefined,"none","codes","full"].includes(s.names))return false;
  return s.teams.every(t=>t && typeof t.name==="string" && t.name.length<=160 &&
    typeof t.code==="string" && t.code.length<=9 && integer(t.score,99) && integer(t.pen,99) &&
    colour(t.color) && Array.isArray(t.kits) && t.kits.length===2 && t.kits.every(colour) &&
    typeof t.group==="string" && t.group.length<=32 && typeof t.logo==="string" &&
    (!t.logo || (t.logo.length<=500000 && /^data:image\/png;base64,[a-z0-9+/]+=*$/i.test(t.logo)) ||
      (t.logo.length<=1024 && /^https:\/\/raw\.githubusercontent\.com\/JoseArroyave\/football-logos\/main\/logos\/[^?#]+\.svg$/.test(t.logo))));
}

module.exports=async function match(req,res){
  const url=process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/,"");
  const token=process.env.UPSTASH_REDIS_REST_TOKEN;
  const fail=code=>res.writeHead(code).end();
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");

  const post=req.method==="POST";
  if(!post && req.method!=="GET")return fail(405);
  const h=req.headers;
  if(post && (h.origin!=="https://"+h.host || h["content-type"]?.split(";")[0]!=="application/json" ||
     (h["sec-fetch-site"] && h["sec-fetch-site"]!=="same-origin")))return fail(403);
  if(Number(h["content-length"])>1100000)return fail(413);
  if(!url && !token) return require("../server/runtime")(req,res,valid);
  if(!url || !token)return fail(503);
  const headers={Authorization:"Bearer "+token};
  const controller=new AbortController();
  const stop=()=>controller.abort();
  const timer=setTimeout(stop,47000);
  res.on("close",stop);
  async function redis(...args){
    const response=await fetch(url,{method:"POST",headers:{...headers,"Content-Type":"application/json"},
      body:JSON.stringify(args),signal:AbortSignal.timeout(6000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(data.error)throw Error();
    return data.result;
  }
  async function allowed(bucket,limit){
    const key="ml2:limit:"+bucket+":"+Math.floor(Date.now()/60000);
    const count=Number(await redis("INCR",key));
    if(count===1)await redis("EXPIRE",key,120);
    return count<=limit;
  }
  try{
    const ip=(h["x-vercel-forwarded-for"]||req.socket?.remoteAddress||"unknown").split(",")[0].trim();
    const bucket=digest(ip);
    if(!await allowed("ip:"+bucket,240))return fail(429);
    if(post){
      const body=req.body;
      if(!body || typeof body!=="object")return fail(400);
      const open=body.open===true;
      const cookie=(h.cookie||"").match(/(?:^|;\s*)__Host-matchlayer=([a-f0-9]{32})\.([a-f0-9]{64})(?:;|$)/);
      let id=cookie?.[1], secret=cookie?.[2];
      const authenticated=id && same(digest(secret),await redis("GET","ml2:owner:"+id));
      if(!authenticated){
        if(!open)return fail(403);
        if(!await allowed("new:"+bucket,15))return fail(429);
        id=randomBytes(16).toString("hex");
        secret=randomBytes(32).toString("hex");
      }
      const view=reader(secret,id);
      const channel="ml2_"+id;
      if(!open){
        if(h["x-match"]!==id)return fail(403);
        if(!valid(body))return fail(400);
        if(!await allowed("write:"+id,120))return fail(429);
        const snapshot=JSON.stringify(body);
        if(Buffer.byteLength(snapshot)>1100000)return fail(413);
        await redis("SET",channel,snapshot,"EX",ttl);
      }
      await redis("SET","ml2:owner:"+id,digest(secret),"EX",ttl);
      await redis("SET","ml2:view:"+id,digest(view),"EX",ttl);
      res.setHeader("Set-Cookie","__Host-matchlayer="+id+"."+secret+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+ttl);
      if(open){
        const saved=await redis("GET",channel);
        res.setHeader("Content-Type","application/json");
        return res.end(JSON.stringify({id,view,state:saved?JSON.parse(saved):null}));
      }
      await redis("PUBLISH",channel,"updated");
      return fail(204);
    }
    const id=h["x-match"], capability=h.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if(!/^[a-f0-9]{32}$/.test(id||"") || !capability ||
      !same(digest(capability),await redis("GET","ml2:view:"+id)))return fail(403);
    if(!await allowed("view:"+id,40))return fail(429);
    const channel="ml2_"+id;
    const sub=await fetch(url+"/subscribe/"+channel,{
      method:"POST",headers:{...headers,Accept:"text/event-stream"},signal:controller.signal
    });
    if(!sub.ok)throw Error();
    res.writeHead(200,{"Content-Type":"text/event-stream","X-Accel-Buffering":"no"});
    res.write(": ready\n\n");
    let pending="";
    for await(const chunk of sub.body.pipeThrough(new TextDecoderStream())){
      const lines=(pending+chunk).split("\n");
      pending=lines.pop();
      if(lines.some(line=>/^data:\s*(subscribe|message),/.test(line))){
        const state=await redis("GET",channel);
        res.write("data: "+(state||"null")+"\n\n");
      }
    }
    res.end();
  }catch{
    if(!res.headersSent)res.writeHead(502);
    res.end();
  }finally{
    clearTimeout(timer);stop();
  }
};
