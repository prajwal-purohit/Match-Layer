const test=require("node:test");
const assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const match=require("../api/match");

function fakeRedis(){
  const db=new Map(), listeners=new Map();
  return async (url,options)=>{
    if(url.includes("/subscribe/")){
      const key=url.split("/").pop();
      return new Response(new ReadableStream({start(c){
        const send=line=>c.enqueue(new TextEncoder().encode("data: "+line+"\n\n"));
        listeners.set(key,()=>send("message,"+key+",updated"));
        send("subscribe,"+key+",1");
        options.signal.addEventListener("abort",()=>{listeners.delete(key);c.close()});
      }}));
    }
    const [op,key,value,ex,ttl]=JSON.parse(options.body);
    if(op==="INCR")db.set(key,(db.get(key)||0)+1);
    if(op==="SET"){assert.equal(ex,"EX");assert.equal(ttl,86400);db.set(key,value)}
    if(op==="PUBLISH")listeners.get(key)?.();
    return Response.json({result:db.get(key)??null});
  };
}
test("anonymous controller isolation and OBS notifications",async t=>{
  const origin="https://match.invalid";
  t.mock.method(global,"fetch",fakeRedis());
  async function call(body,cookie="",id="",view="",onData){
    const res=Object.assign(new EventEmitter(),{
      status:200,headers:{},setHeader(k,v){this.headers[k]=v},
      writeHead(n){this.status=n;return this},
      write(chunk){if(chunk.startsWith("data:"))onData(JSON.parse(chunk.slice(6)),this)},
      end(value){if(value)this.value=JSON.parse(value);this.emit("close")}
    });
    await match({method:body?"POST":"GET",body,headers:{host:"match.invalid",origin,cookie,
      "content-type":"application/json","x-match":id,authorization:"Bearer "+view}},res);
    return res;
  }
  const open={open:true};
  delete process.env.UPSTASH_REDIS_REST_URL;
  assert.equal((await call(open)).status,503);
  process.env.UPSTASH_REDIS_REST_URL="https://storage.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN="test-only";
  const a=await call(open), b=await call(open);
  const cookie=a.headers["Set-Cookie"].split(";")[0];
  assert.match(a.headers["Set-Cookie"],/Secure; HttpOnly; SameSite=Strict/);
  const {id,view}=a.value;
  assert.notEqual(id,b.value.id);
  assert.notEqual(view,b.value.view);
  assert.ok(!JSON.stringify(a.value).includes(cookie.split(".")[1]));
  const team={name:"Demo",code:"DEM",score:0,pen:0,kits:["#112233","#ffffff"],color:"#112233",logo:"",group:""};
  const state={teams:[team,team],p:0,ms:2730000,anchor:0,added:3};
  assert.equal((await call(state,cookie,id)).status,204);
  assert.equal((await call(state,b.headers["Set-Cookie"],id)).status,403);
  assert.equal((await call(state,"",id,view)).status,403);
  assert.equal((await call(state,"__Host-matchlayer="+id+"."+view,id)).status,403);
  assert.equal((await call(null,"",id,b.value.view)).status,403);
  assert.equal((await call({...state,added:101},cookie,id)).status,400);
  assert.equal((await call(open,b.headers["Set-Cookie"])).value.state,null);
  assert.deepEqual((await call(open,cookie)).value.state,state);
  const values=[];
  await call(null,"",id,view,(s,res)=>{
    values.push(s.added);
    if(values.length===1)call({...state,added:6},cookie,id);
    else res.emit("close");
  });
  assert.deepEqual(values,[3,6]);
  for(let i=0;i<13;i++)assert.equal((await call(open)).status,200);
  assert.equal((await call(open)).status,429);
});
