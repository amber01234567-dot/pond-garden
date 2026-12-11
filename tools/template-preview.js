// 範本示意圖（世界座標版）：node tpl2.js <layout.json> <out prefix>
const {chromium,devices}=require('playwright');const fs=require('fs');
const t=JSON.parse(fs.readFileSync(process.argv[2]));const out=process.argv[3]||'t2';
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await b.newContext({...devices['iPhone 13'],viewport:{width:390,height:780},deviceScaleFactor:2});const errs=[];
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file:///home/user/pond-garden/index.html#dev');await p.waitForTimeout(1500);
  await p.evaluate(t=>{const G=__pond.api.G();G.lvl=12;G.petals=99999;G.mat.stone=999;G.mat.wood=999;G.dn=2;G.wq=100;G.wxF=0;G.bank=900;__pond.setPond(t.shape,t.size);},t);
  await p.waitForTimeout(600);
  const res=await p.evaluate(t=>{const a=__pond.api,G=a.G(),it=a.items(),P=a.P;let sd=7,bad=[];
    for(const q of t.it){const o=Object.assign({k:q[0],u:(q[1]-P.cx)/P.rx,v:(q[2]-P.cy)/P.ry,s:(sd+=13),sz:1,va:0,st:q[0]==='tree'?2:0,g:0,w:Date.now()+9e9,lt:Date.now(),b0:-99,grow:1},q[3]||{});if(typeof o.va==='string')o.va=a.HID[o.va];it.push(o);}
    for(const l of t.ln){const n=a.paths().length;a.lineCommit(l[0],l[1].slice());if(a.paths().length===n)bad.push(l[0]+':'+l[1].slice(0,2));}
    G.dk={};a.syncUI();document.body.classList.add('photo');return bad;},t);
  await p.evaluate(ks=>{ks.forEach((k,i)=>__pond.addKoi(k,i%4===0?1.4:i%2?.9:.6));},t.koi);
  await p.evaluate(()=>{__pond.api.fish().forEach((f,i)=>{f.len*=i%4?.62:.8;});});await p.waitForTimeout(9000);await p.evaluate(()=>{const a=__pond.api,c=a.cam,P=a.P;c.z=1.3*1.22;const k=(390/1000/1.3)*c.z;c.x=P.cx-390/k/2;c.y=P.cy-780/k/2+20;});await p.waitForTimeout(1500);await p.screenshot({path:out+'_close.png'});await p.evaluate(()=>{});await p.screenshot({path:out+'_home.png'});
  await p.evaluate(()=>{document.body.classList.remove('photo');});await p.click('#bZoom');await p.evaluate(()=>document.body.classList.add('photo'));await p.waitForTimeout(1500);await p.screenshot({path:out+'_all.png'});
  console.log('bad lines',JSON.stringify(res),'errs',JSON.stringify(errs.slice(0,4)));await b.close();
})();
