const test=require("node:test");
const assert=require("node:assert/strict");
const runtime=require("../server/runtime");
test("ephemeral two-browser isolation, cookie recovery and unavailable cache",async()=>{
  const db=new Map();
  const cache={get:async key=>db.get(key),set:async(key,value,opts)=>{
    assert.equal(opts.ttl,14400);
    db.set(key,value);
  }};
  async function call(body,cookie="",id="",token="",revision=""){
    const res={code:200,setHeader(k,v){this[k]=v},writeHead(n){this.code=n;return this},
      end(raw){if(raw)this.data=JSON.parse(raw)}};
    const req={method:body?"POST":"GET",body,headers:{cookie,"x-match":id,authorization:"Bearer "+token,"x-revision":revision}};
    await runtime(req,res,()=>true,()=>cache);
    return res;
  }
  const a=await call({open:true}),b=await call({open:true});
  const {id,view}=a.data, cookie=a["Set-Cookie"];
  assert.notEqual(id,b.data.id);
  assert.ok(!cookie.includes(view));
  assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/);
  const state={score:1};
  assert.equal((await call(state,cookie,id)).code,204);
  const read=await call(null,"",id,view);
  assert.deepEqual(read.data.state,state);
  assert.equal((await call(null,"",id,view,read.data.rev)).code,204);
  assert.equal((await call(null,"",id,b.data.view)).code,404);
  assert.equal((await call(state,b["Set-Cookie"],id)).code,403);
  assert.equal((await call(state,"__Host-mlcache="+view,id)).code,403);
  assert.equal((await call(state,"",id,view)).code,403);
  db.clear();
  assert.equal((await call(null,"",id,view)).code,404);
  assert.deepEqual((await call({open:true},cookie)).data,a.data);
  assert.equal((await call(state,cookie,id)).code,204);
  assert.deepEqual((await call(null,"",id,view)).data.state,state);
  const graphic={logo:"x".repeat(15000)};
  assert.equal((await call(graphic,cookie,id)).code,204);
  assert.deepEqual((await call(null,"",id,view)).data.state,graphic);
  cache.set=async()=>{};
  assert.equal((await call(state,cookie,id)).code,503);
});
