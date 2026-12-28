const test=require("node:test");
const assert=require("node:assert/strict");
const {randomBytes}=require("node:crypto");
const {EventEmitter}=require("node:events");
const match=require("../api/match");

test("Redis snapshot, read-only session isolation and streaming updates",async t=>{
  const secret=()=>randomBytes(32).toString("hex");
  const a=secret().slice(0,32), b=secret().slice(0,32);
  const admin=secret(), db=new Map(), streams=new Map();
  process.env.MATCHLAYER_ADMIN=admin;
  process.env.UPSTASH_REDIS_REST_URL="https://storage.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN=secret();
  t.mock.method(global,"fetch",async (url,options)=>{
    if(url.includes("/subscribe/")){
      const key=url.split("/").pop();
      return new Response(new ReadableStream({start(c){
        const send=line=>c.enqueue(new TextEncoder().encode("data: "+line+"\n\n"));
        streams.set(key,()=>{send("message,"+key+",updated");c.close()});
        send("subscribe,"+key+",1");
      }}));
    }
    const [op,key,value,ex,ttl]=JSON.parse(options.body);
    if(op==="SET"){assert.equal(ex,"EX");assert.equal(ttl,86400);db.set(key,value)}
    if(op==="PUBLISH")streams.get(key)?.();
    return Response.json({result:op==="GET"?db.get(key)||null:"OK"});
  });
  const call=async(id,key,body,first)=>{
    const res=Object.assign(new EventEmitter(),{
      status:200,out:"",setHeader(){},writeHead(n){this.status=n;return this},
      write(chunk){this.out+=chunk;if(chunk.startsWith("data:")&&first){let f=first;first=null;f()}},
      end(v=""){this.out+=v;this.emit("close")}
    });
    await match({method:body?"POST":"GET",body,headers:{"x-match":id,authorization:"Bearer "+key}},res);
    return res;
  };
  const load={load:true};
  assert.equal((await call(a,secret(),load)).status,403);
  const {read}=JSON.parse((await call(a,admin,load)).out);
  assert.equal((await call(b,read)).status,403);
  assert.equal((await call(a,read,load)).status,403);
  const state={teams:[{},{}],p:0,ms:2730000,added:3};
  await call(a,admin,state);
  assert.equal(JSON.parse((await call(b,admin,load)).out).state,null);
  const events=await call(a,read,null,()=>call(a,admin,{...state,added:5}));
  const values=events.out.split("\n").filter(x=>x.startsWith("data:")).map(x=>JSON.parse(x.slice(6)));
  assert.deepEqual(values.map(x=>x.added),[3,5]);
  assert.equal(values[0].ms,2730000);
});
