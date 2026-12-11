// 三座範本庭園的完成示意圖：只擺東西拍照，不含任何玩法
const {chromium,devices}=require('playwright');
const T={
 koi:{shape:0,size:2,koi:['kohaku','showa','ogon','sanke','asagi','platina','kohaku','tancho','shiro','kujaku','yamabuki','shusui','bekko','sanke'],
  it:[['lotus',-.62,.42,{va:0,st:4}],['lotus',-.48,.62,{va:1,st:2}],['lotus',-.7,.2,{va:0,st:2}],['lotus',.6,-.55,{va:1,st:4}],
   ['rock',.7,.5],['step',-.5,-.45],['herb',.8,.2,{va:'calamus',st:4}],['herb',.72,.38,{va:'reed',st:2}],['herb',-.82,-.2,{va:'reed',st:2}],
   ['fall',.2,-1.12,{s:4}],['stones',1.0,-1.2],['tree',-1.3,-1.9,{va:0}],['tree',1.5,-2.3,{va:2}],['tree',-1.9,.4,{va:2}],['tree',1.8,1.6,{va:0}],['tree',-.3,-2.8,{va:0}],
   ['bench',1.32,.15,{s:2}],['bench',1.32,.6,{s:2}],['lantern2',1.25,-.45],['feeder',1.75,.9],['urn',1.2,1.05],
   ['lantern',-1.25,-.7],['moss',-1.3,-.2],['moss',-1.5,.0],['rock',-1.45,-.45],['frogst',-1.15,.95],['takeakari',-.55,1.45],['takeakari',.55,1.45],
   ['torii',0,2.7,{s:0}],['lantern3',-.5,2.3],['lantern3',.5,2.3],['stones',-1.5,2.3],['bonsai',1.4,2.5],['herb',-1.0,1.7,{va:'hydrangea',st:4}],['herb',1.0,1.8,{va:'iris',st:4}],['herb',-1.7,1.3,{va:'phlox',st:4}],['herb',.9,-2.0,{va:'camellia',st:4}]],
  ln:[[8,[-.98,-.42,-.3,-1.02]],[0,[0,2.45,.06,2.0,-.04,1.6,.05,1.22]],[1,[1.05,.4,1.2,1.3,.6,1.9,.15,2.2]],[9,[-2.1,3.15,-.6,3.15]],[9,[.6,3.15,2.1,3.15]]]},
 lotus:{shape:2,size:2,koi:['kohaku','ogon','shiro'],
  it:[['lotus',-.35,-.6,{va:0,st:4}],['lotus',-.1,-.75,{va:1,st:4}],['lotus',.25,-.62,{va:0,st:4}],['lotus',.45,-.4,{va:3,st:4}],['lotus',-.5,-.35,{va:2,st:4}],['lotus',0,-.45,{va:0,st:2}],['lotus',.15,-.25,{va:1,st:4}],['lotus',-.25,-.2,{va:3,st:4}],
   ['lotus',-.45,.4,{va:1,st:4}],['lotus',-.2,.6,{va:0,st:4}],['lotus',.15,.72,{va:2,st:4}],['lotus',.45,.5,{va:0,st:4}],['lotus',.5,.25,{va:1,st:2}],['lotus',-.05,.38,{va:3,st:4}],['lotus',-.6,.62,{va:0,st:2}],['lotus',.3,.4,{va:0,st:3}],
   ['herb',-.72,-.1,{va:'calamus',st:4}],['herb',.72,.0,{va:'reed',st:2}],['herb',.68,.75,{va:'calamus',st:4}],['rock',-.7,.85],
   ['trellis',1.5,-1.3,{s:2}],['bench',1.5,-.6,{s:2}],['bowl',1.15,.2],['bowl',1.4,.55],['urn',1.75,.2],
   ['tree',-1.6,-2.3,{va:1}],['tree',1.7,-2.6,{va:1}],['tree',-1.9,1.3,{va:1}],['tree',1.8,1.9,{va:0}],
   ['herb',-1.05,-.5,{va:'iris',st:4}],['herb',-1.2,-.2,{va:'iris',st:4}],['herb',-1.1,.3,{va:'hydrangea',st:4}],['herb',-1.3,.7,{va:'hydrangea',st:4}],['herb',1.05,1.0,{va:'iris',st:4}],['herb',.6,1.4,{va:'phlox',st:4}],['herb',-.5,1.5,{va:'phlox',st:4}],['herb',-1.0,-1.3,{va:'bellflower',st:4}],['herb',.9,-1.6,{va:'phlox',st:4}],
   ['lantern2',-1.35,-1.1],['stones',-1.55,.0],['tsukimi',-.05,1.6,{s:0}],['lantern',1.05,-.9],['moss',-.9,1.15],['moss',-.65,1.3],['stool',.5,1.75],['birdhouse',-1.8,-.9],
   ['gate',0,2.75,{s:0}],['takeakari',-.45,2.45],['takeakari',.45,2.45]],
  ln:[[7,[-.78,.05,.78,-.02]],[0,[0,2.5,.05,2.15,-.03,1.85]],[4,[-.9,-1.0,-.4,-1.35,.3,-1.4,1.0,-1.25]],[10,[-2.1,3.15,-.6,3.15]],[10,[.6,3.15,2.1,3.15]]]},
 tea:{shape:1,size:0,koi:['kohaku','shiro','asagi'],
  it:[['lotus',-.35,.3,{va:1,st:4}],['lotus',.3,-.3,{va:0,st:2}],['rock',.55,.5],['herb',-.7,-.3,{va:'reed',st:2}],
   ['pavilion',-1.6,-2.2,{s:0}],['tsukubai',-.55,-1.75,{s:0}],['lantern2',-1.0,-1.25],['kakei',1.25,.55,{s:4}],['stones',1.35,-.75],
   ['tree',-2.4,-3.6,{va:2}],['tree',.3,-3.7,{va:0}],['tree',2.3,-3.0,{va:2}],['tree',-2.3,.5,{va:0}],['tree',2.4,3.6,{va:2}],
   ['moss',-1.6,-.6],['moss',-1.85,-.3],['moss',-1.4,-.2],['moss',.9,-1.5],['moss',.6,-1.7],['rock',-1.9,-.75],['lantern',-1.55,.55],
   ['rock',1.5,2.3],['rock',2.05,2.75,{sz:.8}],['stones',1.2,3.0],['tower',2.2,1.3],['shishi',-1.7,1.6,{s:0}],['jizo',-2.2,2.3],['bonsai',-.9,-3.1],
   ['gate',0,4.1,{s:0}],['lantern3',-.6,3.6],['lantern3',.6,3.6],['takeakari',-1.0,1.3],['stool',1.9,.3],['herb',-1.2,2.7,{va:'camellia',st:4}],['herb',-.6,2.3,{va:'bellflower',st:4}],['herb',2.1,-1.6,{va:'mum',st:4}],['frogst',.95,1.35]],
  ln:[[0,[0,3.85,.08,3.3,-.06,2.7,.05,2.1,-.03,1.55]],[0,[-.15,-1.2,-.3,-1.45]],[2,[-.75,-2.0,-1.0,-2.1]],
   [11,[.9,2.2,2.4,2.2]],[11,[.9,2.5,2.4,2.5]],[11,[.9,2.8,2.4,2.8]],[11,[.9,3.1,2.4,3.1]],[12,[.95,2.2,2.35,2.2]],[12,[.95,2.65,1.3,2.65]],[12,[1.75,2.65,2.35,2.65]],[12,[.95,3.1,2.35,3.1]],
   [9,[-2.7,4.6,-.7,4.6]],[9,[.7,4.6,2.7,4.6]],[1,[.8,-.9,1.3,-1.6,1.0,-2.4,.2,-2.8]]]}};
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  for(const name of Object.keys(T)){const t=T[name];
    const ctx=await b.newContext({...devices['iPhone 13'],viewport:{width:390,height:780},deviceScaleFactor:2});const errs=[];
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
    await p.goto('file:///home/user/pond-garden/index.html#dev');await p.waitForTimeout(1500);
    await p.evaluate(t=>{const a=__pond.api,G=a.G(),it=a.items(),P=a.P;G.lvl=12;G.petals=99999;G.mat.stone=999;G.mat.wood=999;G.dn=2;G.wxF=0;G.bank=900;__pond.setPond(t.shape,t.size);},t);
    await p.waitForTimeout(600);
    await p.evaluate(t=>{const a=__pond.api,G=a.G(),it=a.items(),P=a.P;let sd=7;
      for(const q of t.it){const o=Object.assign({k:q[0],u:q[1],v:q[2],s:(sd+=13),sz:1,va:0,st:q[0]==='tree'?2:0,g:0,w:Date.now()+9e9,lt:Date.now(),b0:-99,grow:1},q[3]||{});if(typeof o.va==='string')o.va=a.HID[o.va];it.push(o);}
      for(const l of t.ln){const pts=[];for(let i=0;i<l[1].length;i+=2)pts.push(P.cx+l[1][i]*P.rx,P.cy+l[1][i+1]*P.ry);a.lineCommit(l[0],pts);}
      G.dk={};a.syncUI();document.body.classList.add('photo');},t);
    await p.evaluate(ks=>{ks.forEach((k,i)=>__pond.addKoi(k,i%3===0?2:1));},t.koi);
    await p.waitForTimeout(14000);await p.screenshot({path:'tpl_'+name+'_home.png'});
    await p.evaluate(()=>{document.body.classList.remove('photo');});await p.click('#bZoom');await p.evaluate(()=>document.body.classList.add('photo'));await p.waitForTimeout(1500);await p.screenshot({path:'tpl_'+name+'_all.png'});
    console.log(name,JSON.stringify(errs.slice(0,4)));await ctx.close();}
  await b.close();
})();
