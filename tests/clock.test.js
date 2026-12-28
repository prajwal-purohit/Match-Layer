const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const src=fs.readFileSync(__dirname+"/../public/js/app.js","utf8");
test("elapsed clock never fabricates announced minutes",()=>{
  const el={};
  const context={s:{p:0}, phases:[["Half",0,45]], $:k=>el[k]??={},elapsed:()=>context.time};
  vm.runInNewContext(src.slice(src.indexOf("const pad ="),src.indexOf("function crest")),context);
  for(const t of ["45:30","46:05","90:30","91:05","105:30","120:30"]){
    const [m,s]=t.split(":").map(Number);
    context.time=(m*60+s)*1000;
    context.tick();
    assert.equal(el["#timer"].textContent,t);
  }
});
