(function(){
'use strict';
const TAU=Math.PI*2;
let cv=document.getElementById('scene');
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile=matchMedia('(pointer: coarse)').matches||Math.min(screen.width,screen.height)<700;
// 上次載入若沒撐過幾秒就當掉，這次從最低畫質開始
let lite=false;
try{if(localStorage.getItem('pondgarden.boot'))lite=true;localStorage.setItem('pondgarden.boot','1');}catch(e){}
setTimeout(()=>{try{localStorage.removeItem('pondgarden.boot');}catch(e){}},6000);

/* ---------- 世界與池塘 ---------- */
let vw=0,vh=0,dpr=1,sc=1,W=1000,H=1500,P={cx:500,cy:700,rx:430,ry:560};
// 池塘外形：半徑 = 1 + 三個正弦項；h 是每項的瓣數，b 是 [振幅,相位]×3
const SHAPES=[{n:'自然',h:[2,3,5],b:[.07,1.1,.05,2.3,.03,.4]},{n:'圓池',h:[2,3,5],b:[0,0,0,0,0,0],round:1},
  {n:'葫蘆',h:[2,3,5],b:[.2,-1.5708,.06,3.1416,0,0],ky:.86},{n:'方池',h:[4,3,5],b:[.09,-1.5708,0,0,0,0],kx:.94,ky:.94},{n:'花形',h:[5,3,2],b:[.09,.4,.02,2.3,0,0],round:1,kx:.92,ky:.92}];
const SIZES=[.74,.87,1],SIZEN=['小','中','大'];
let pond={shape:0,size:1},B=SHAPES[0].b,HB=SHAPES[0].h;const Bf=new Float32Array(SHAPES[0].b);
function blobOf(S,a){const b=S.b,h=S.h;return 1+b[0]*Math.sin(h[0]*a+b[1])+b[2]*Math.sin(h[1]*a+b[3])+b[4]*Math.sin(h[2]*a+b[5]);}
function blob(a){return 1+B[0]*Math.sin(HB[0]*a+B[1])+B[2]*Math.sin(HB[1]*a+B[3])+B[4]*Math.sin(HB[2]*a+B[5]);}
function layoutPond(){const S=SHAPES[pond.shape],z=SIZES[pond.size];let rx=Math.min(W*.43,900),ry=Math.min(H*.3,560);if(S.round)rx=ry=Math.min(rx,ry);
  P.cx=W/2;P.cy=H*.46;P.rx=rx*z*(S.kx||1);P.ry=ry*z*(S.ky||1);}
function depth(x,y){const dx=(x-P.cx)/P.rx,dy=(y-P.cy)/P.ry;const d=Math.hypot(dx,dy);return 1-d/blob(Math.atan2(dy,dx));}
function pondPath(c,k){c.beginPath();for(let i=0;i<=96;i++){const a=i/96*TAU,r=blob(a)*k;const x=P.cx+Math.cos(a)*P.rx*r,y=P.cy+Math.sin(a)*P.ry*r;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();}
const toW=(u,v)=>[P.cx+u*P.rx,P.cy+v*P.ry], toUV=(x,y)=>[(x-P.cx)/P.rx,(y-P.cy)/P.ry];

/* ---------- 物件定義 ---------- */
const KOI={
  kohaku:{name:'紅白',base:'#f5f0e8',spots:['#d8412a'],finB:'rgba(246,240,232,.88)',fin:'rgba(244,248,250,.46)',ray:'rgba(255,255,255,.3)',metal:0},
  showa:{name:'昭和',base:'#f3eee6',spots:['#d8412a','#1b1a1c'],finB:'rgba(52,50,54,.85)',fin:'rgba(110,108,112,.46)',ray:'rgba(235,235,240,.26)',metal:0},
  ogon:{name:'黃金',base:'#e0a52c',spots:[],finB:'rgba(224,166,48,.92)',fin:'rgba(250,216,124,.5)',ray:'rgba(255,244,200,.32)',metal:1},
  platina:{name:'白金',base:'#dfe7ea',spots:[],finB:'rgba(224,232,236,.92)',fin:'rgba(236,246,250,.46)',ray:'rgba(255,255,255,.3)',metal:1}
};
const ITEMS={
  pad:{name:'荷葉',zone:'water',r:64},
  lotus:{name:'蓮花',zone:'water',r:68},
  rock:{name:'石頭',zone:'any',r:56},
  step:{name:'飛石',zone:'any',r:48},
  moss:{name:'苔球',zone:'land',r:52},
  flower:{name:'花叢',zone:'land',r:46},
  lantern:{name:'石燈籠',zone:'land',r:44},
  maple:{name:'楓樹',zone:'land',r:70},
  herb:{name:'草花',zone:'land',r:44},
  tree:{name:'樹',zone:'land',r:70}
};
const ORDER={step:0,rock:1,moss:2,flower:3,herb:3,lantern:4,maple:5,tree:5};
// 每種物件只烘幾個樣式，同一種樣式共用一張圖
const VAR={pad:[3,11,24,37,58,71,86,97],rock:[4,19,33,47,62,80],step:[2,15,29,44,61],moss:[5,18,31,46,63],flower:[5,12,22,35,40,53,66,79],lantern:[1],maple:[1,2,3]};
VAR.lotus=VAR.pad;VAR.herb=[0,1,2,3];VAR.tree=[0,1,2,3];
const vi=o=>Math.abs(o.s|0)%VAR[o.k].length;
const PADR=VAR.pad.map(s=>ITEMS.pad.r*(.85+rng(s)()*.5));
const padR=o=>PADR[vi(o)];
let items=[],fish=[],ripples=[],leaves=[],flies=[];
let night=0,nightOn=false,muted=false,tool='hand',sel=null,T=0,sDirty=true,sparks=[],live=0;
/* ---------- 養成資料 ----------
   src:'grow' 是玩出來的；之後商城限定的品種用 src:'shop'，擁有紀錄放在 G.own[id]，主題世界放在 G.theme。 */
const LOTUS=[
  {id:'pink',name:'粉蓮',src:'grow',hint:'一開始就有的蓮子',line:'rgba(190,70,120,.22)',pal:[['#f07fa6','#fbd3df'],['#f596b6','#fde3ea'],['#f9b9cd','#fff3f1'],['#fcd5df','#fffaf3']]},
  {id:'white',name:'白蓮',src:'grow',hint:'收成粉蓮時偶爾會得到',line:'rgba(120,130,90,.25)',pal:[['#e2e0cf','#fbfaf0'],['#ecebdc','#fffef6'],['#f5f3e8','#ffffff'],['#fbf6e2','#fffdf2']]},
  {id:'gold',name:'金蓮',src:'grow',hint:'收成白蓮時偶爾會得到',line:'rgba(170,100,10,.25)',pal:[['#eda52a','#fbe08a'],['#f2b640','#fde9a4'],['#f7cc66','#fff3c4'],['#fbe08f','#fffbe0']]},
  {id:'violet',name:'紫睡蓮',src:'grow',hint:'收成金蓮時偶爾會得到',line:'rgba(70,40,140,.25)',pal:[['#7f5ad0','#cdb8f5'],['#9471dc','#dccdf9'],['#b294ea','#ece2fd'],['#cfbaf4','#f8f3ff']]}];
const KHINT={kohaku:'池裡有長大的荷葉就會游來',showa:'收成過兩次蓮花之後',ogon:'池裡有六片長大的荷葉',platina:'八片荷葉，其中兩朵正在開花'};
const STAGE=['芽','嫩葉','荷葉','花苞','開花'],DUR=[30,60,120,150];
const DECOR=['rock','step','moss','lantern'],COST={rock:2,step:2,moss:4,flower:4,lantern:8,maple:12};
// 岸邊草花：se 是開花的季節（0 春 1 夏 2 秋 3 冬），leaf 是葉叢樣式
const SEAS=['春','夏','秋','冬'];
const HERBS=[
  {id:'iris',name:'鳶尾',se:0,leaf:0,src:'grow'},{id:'phlox',name:'芝櫻',se:0,leaf:1,src:'grow'},
  {id:'hydrangea',name:'繡球',se:1,leaf:1,src:'grow'},{id:'bellflower',name:'桔梗',se:1,leaf:0,src:'grow'},
  {id:'lycoris',name:'彼岸花',se:2,leaf:0,src:'grow'},{id:'mum',name:'菊',se:2,leaf:1,src:'grow'},
  {id:'narcissus',name:'水仙',se:3,leaf:0,src:'grow'},{id:'camellia',name:'山茶',se:3,leaf:1,src:'grow'}];
const HSTAGE=['芽','幼苗','成葉','花苞','開花'],HDUR=[20,40,80,100],HPRICE=3;
// 樹：can 是四季用哪一張樹冠（-1 是落葉後的枯枝）
const CANP=[
  [['#5e1414','#761a17','#8a1f1a'],['#a52620','#be3220','#cf4024'],['#dd5529','#ea6f2f','#f28e3c','#f6a94e']],
  [['#1f4a22','#27592a','#2f6830'],['#3a7b33','#46893a','#519640'],['#63a848','#78b854','#8cc662','#a3d476']],
  [['#3a6a2c','#487a34','#55893a'],['#6a9f42','#7bb04c','#8cbf58'],['#a2cf66','#b6dc78','#c8e68c','#d9f0a2']],
  [['#b06a86','#c07a96','#cc88a2'],['#e3a0b8','#eeb2c6','#f4bfd0'],['#f9cedb','#fcdbe5','#fee8ee','#fff4f6']],
  [['#7a4a18','#8f5a1c','#a36a20'],['#c08428','#d0962e','#dca638'],['#e8b848','#f0c85c','#f6d674','#fae38e']]];
const TREES=[{id:'maple',name:'楓',can:[2,1,0,-1],icon:0,hint:'秋天轉紅、落葉',src:'grow'},{id:'sakura',name:'櫻',can:[3,1,4,-1],icon:3,hint:'春天滿開、花瓣飄落',src:'grow'}];
const TSTAGE=['樹苗','幼木','成木'],TDUR=[86400,172800],TPRICE=10,WATER=8*3600e3;
const STINT=[[1.03,1.04,.98,0],[.93,1,.92,0],[1.12,.98,.74,.1],[1.06,1.09,1.13,.5]];
function newG(){return{seeds:[3,0,0,0],hs:[0,0,0,0,0,0,0,0],ts:[0,0],petals:0,bank:30,harv:0,hv:[0,0,0,0],dl:[1,0,0,0],dh:[0,0,0,0,0,0,0,0],dt:[0,0],dk:{},dd:{},own:{},theme:'pond',koiT:0,t:Date.now(),t0:Date.now(),so:0,dn:0};}
let G=newG(),SE=0,nowMs=Date.now();
const season=()=>((Math.floor((Date.now()-G.t0)/604800e3)+(G.so|0))%4+4)%4;
const seasonDay=()=>Math.floor(((Date.now()-G.t0)%604800e3)/86400e3)+1;
const cycNight=()=>(Date.now()+(G.co||0))%7200e3>=5400e3;
const calcNight=()=>G.dn===1||(G.dn===0&&cycNight());
const treeK=o=>o.st===0?lerp(.3,.6,o.g):o.st===1?lerp(.6,1,o.g):1;
const nameOf=o=>o.k==='lotus'?LOTUS[o.va].name:o.k==='herb'?HERBS[o.va].name:o.k==='tree'?TREES[o.va].name:ITEMS[o.k].name;
const bankCap=()=>300+60*fish.length;
function padK(o){return o.k!=='lotus'?1:o.st===0?0:o.st===1?lerp(.38,1,o.g*(2-o.g)):1;}
const cam={x:0,y:0,z:1};
function clampCam(){cam.z=clamp(cam.z,1,2.8);cam.x=clamp(cam.x,0,W-W/cam.z);cam.y=clamp(cam.y,0,H-H/cam.z);}
function zoomAt(px,py,z){const wx=cam.x+px/(sc*cam.z),wy=cam.y+py/(sc*cam.z);cam.z=clamp(z,1,2.8);cam.x=wx-px/(sc*cam.z);cam.y=wy-py/(sc*cam.z);clampCam();syncUI();}

/* ---------- 存檔 ---------- */
const KEY='pondgarden.v2';
function save(){G.t=Date.now();try{localStorage.setItem(KEY,JSON.stringify({v:2,pond,
  items:items.map(o=>{const r={k:o.k,u:+o.u.toFixed(4),v:+o.v.toFixed(4),s:o.s,sz:o.sz};if(o.k==='lotus'||o.k==='herb'||o.k==='tree'){r.va=o.va;r.st=o.st;r.g=+o.g.toFixed(4);}if(o.k==='tree'){r.w=o.w;r.lt=o.lt;}return r;}),
  fish:fish.map(f=>({k:f.k,s:f.s})),muted,G}));}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&d.v===2&&Array.isArray(d.items)&&Array.isArray(d.fish)&&d.G)return d;}catch(e){}return null;}
function starter(){murk=0;return{pond:{shape:pond.shape,size:pond.size},items:[],fish:[],muted:false,G:newG()};}
function apply(d){
  for(const f of fish)freeSlot(f);
  const n=newG();G=Object.assign(newG(),d.G);
  for(const k of['seeds','hv','dl','hs','ts','dh','dt'])if(!Array.isArray(G[k]))G[k]=n[k];
  fitG();
  for(const k of['dk','dd','own'])if(!G[k]||typeof G[k]!=='object')G[k]={};
  G.petals=+G.petals||0;G.bank=Math.max(0,+G.bank||0);G.harv=G.harv|0;G.t=+G.t||Date.now();G.t0=+G.t0||Date.now();
  const now=Date.now();
  items=d.items.filter(o=>ITEMS[o.k]&&o.k!=='pad').map(o=>{
    let k=o.k,va=o.va|0,st=o.st|0,g=+o.g||0;
    if(k==='maple'){k='tree';va=0;st=2;g=0;}            // 舊版的楓樹擺設：直接當成木
    else if(k==='flower'){k='herb';va=Math.abs(o.s|0)%8;st=2;g=0;} // 舊版的花叢：變成一株草花
    const max=k==='lotus'?LOTUS.length:k==='herb'?HERBS.length:k==='tree'?TREES.length:1;
    return{k,u:+o.u||0,v:+o.v||0,s:o.s||1,sz:+o.sz||1,va:clamp(va,0,max-1),st:clamp(st,0,k==='tree'?2:4),g:clamp(g,0,1),w:+o.w||0,lt:+o.lt||now,b0:-99,grow:1};});
  fish=[];d.fish.slice(0,24).forEach(f=>{if(KOI[f.k])addFish(f.k,f.s,null);});
  SE=season();nightOn=calcNight();night=nightOn?1:0;muted=!!d.muted;sel=null;tool='hand';sDirty=true;sparks.length=0;treeTick();buildTray();syncUI();
}
// 換池塘形狀或大小：池裡和岸上的東西照「離岸邊多遠」搬到新位置
function setPond(shape,size){
  const So=SHAPES[pond.shape],Sn=SHAPES[shape];
  for(const o of items.concat(fish)){const a=Math.atan2(o.v,o.u),k=blobOf(Sn,a)/blobOf(So,a);o.u*=k;o.v*=k;}
  pond.shape=shape;pond.size=size;B=Sn.b;HB=Sn.h;Bf.set(Sn.b);resize();
  for(const o of items){const x=clamp(P.cx+o.u*P.rx,30,W-30),y=clamp(P.cy+o.v*P.ry,30,H-30);o.u=(x-P.cx)/P.rx;o.v=(y-P.cy)/P.ry;}
  sel=null;sDirty=true;save();
}

/* ---------- 養成：生長、收成、錦鯉來訪 ---------- */
// 只有水是活的時候才長；sec 是這段活水的秒數
function growAll(sec,quiet){
  const sp=1+Math.min(.5,fish.length*.05);
  for(const o of items){
    const lot=o.k==='lotus';if((!lot&&o.k!=='herb')||o.st>=4)continue;
    const dur=lot?DUR:HDUR;let t=sec*sp*(lot&&SE===1?1.5:1),st0=o.st;
    // 荷葉在冬天休眠；草花只在自己的季節結花苞
    while(t>0&&o.st<4){if(o.st===2&&!canBud(o))break;
      const need=(1-o.g)*dur[o.st];if(t>=need){t-=need;o.st++;o.g=0;}else{o.g+=t/dur[o.st];t=0;}}
    if(o.st!==st0){if(o.st===4){o.b0=quiet?-99:T;if(!lot)G.dh[o.va]=1;}
      if(!quiet){if(lot)ripple(P.cx+o.u*P.rx,P.cy+o.v*P.ry,.6);if(o.st===4)tone(SCALE[lot?6:5],.06,2.2);}}}
}
// 樹照真實時間長，但只有澆過水的那段時間才算
function treeTick(){
  const now=Date.now();
  for(const o of items){if(o.k!=='tree')continue;if(o.st>=2){o.lt=now;continue;}
    let t=Math.max(0,Math.min(now,o.w)-o.lt)/1000;o.lt=now;
    while(t>0&&o.st<2){const need=(1-o.g)*TDUR[o.st]*(TREES[o.va].slow||1);if(t>=need){t-=need;o.st++;o.g=0;}else{o.g+=t/TDUR[o.st]*(TREES[o.va].slow||1);t=0;}}
    if(o.st>=1)G.dt[o.va]=1;}
}
function waterTree(o){
  const x=P.cx+o.u*P.rx,y=P.cy+o.v*P.ry;treeTick();o.w=Date.now()+WATER;o.lt=Date.now();
  for(let i=0;i<8;i++){const a=Math.random()*TAU,v=30+Math.random()*50;sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:T,life:.5+Math.random()*.5});}
  plop();tone(SCALE[3],.07,1.6);toast('澆水了。接下來 8 小時，'+TREES[o.va].name+'會慢慢長',2600);save();
}
function koiTry(quiet){
  let mature=0,bloom=0;for(const o of items)if(o.k==='lotus'){if(o.st>=2)mature++;if(o.st===4)bloom++;}
  if(fish.length>=Math.min(24,mature))return;
  const el=['kohaku'];if(G.harv>=2)el.push('showa');if(mature>=6)el.push('ogon');if(mature>=8&&bloom>=2)el.push('platina');
  let k=el.find(e=>!G.dk[e]);
  if(!k){const w={kohaku:50,showa:30,ogon:12,platina:8};let t=0;for(const e of el)t+=w[e];let r=Math.random()*t;for(const e of el){if((r-=w[e])<0){k=e;break;}}k=k||'kohaku';}
  const a=Math.random()*TAU,rr=.68*blob(a),x=P.cx+Math.cos(a)*P.rx*rr,y=P.cy+Math.sin(a)*P.ry*rr;
  addFish(k,Math.random()*1e9|0,quiet?null:[x,y]);
  const first=!G.dk[k];G.dk[k]=1;
  if(!quiet){fish[fish.length-1].a=a+Math.PI;ripple(x,y,1.2);tone(SCALE[2],.07,1.8);toast((first?'新朋友：':'')+'一尾'+KOI[k].name+'游進了池塘',2800);save();syncUI();}
}
function offline(sec){return elapse(sec,true);}
function harvest(o){
  const va=o.va,x=P.cx+o.u*P.rx,y=P.cy+o.v*P.ry;o.st=2;o.g=0;G.harv++;let msg;
  if(o.k==='herb'){G.hs[va]++;G.petals+=2;msg='收成'+HERBS[va].name+'：種子 +1、花瓣 +2';if(Math.random()<(pollin()?.7:.3)){G.hs[va]++;msg='收成'+HERBS[va].name+'：種子 +2、花瓣 +2';}}
  else{G.seeds[va]+=2;G.petals+=3;G.hv[va]++;msg='收成'+LOTUS[va].name+'：蓮子 +2、花瓣 +3';const nx=LOTUS[va+1];
    if(nx&&nx.src==='grow'){const first=!G.dl[va+1];
      if(first?(G.hv[va]>=3||Math.random()<.3):Math.random()<.12){G.seeds[va+1]++;
        if(first){G.dl[va+1]=1;msg='得到新品種的蓮子：'+nx.name;}else msg+='，還多了一顆'+nx.name+'蓮子';}}
    msg=crossTry(o,va,msg);ripple(x,y,1.2);}
  for(let i=0;i<12;i++){const a=Math.random()*TAU,v=40+Math.random()*70;sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-20,t:T,life:.7+Math.random()*.6});}
  [0,2,4].forEach((n,i)=>setTimeout(()=>tone(SCALE[4+n],.08,1.6),i*90));
  toast(msg,2800);save();syncUI();
}

/* ---------- 魚：模擬 ---------- */
function addFish(k,seed,at){
  const r=rng(seed||Math.random()*1e9|0);let x,y,n=0;
  if(at){x=at[0];y=at[1];}else do{const a=r()*TAU,d=r()*.6;x=P.cx+Math.cos(a)*P.rx*d;y=P.cy+Math.sin(a)*P.ry*d;}while(depth(x,y)<.25&&++n<20);
  const [u,v]=toUV(x,y);
  const spots=[];const ns=KOI[k].spots.length?3+(r()*3|0):0;
  for(let i=0;i<ns;i++)spots.push({t:.04+r()*.8,o:(r()-.5)*1.3,r:.8+r()*1.0,c:r()*KOI[k].spots.length|0,a:r()*3,e:.5+r()*.7});
  if(k==='showa')spots.push({t:.02,o:.5,r:.7,c:1,a:1,e:.8});
  const f={k,s:seed,u,v,a:r()*TAU,sp:28+r()*18,len:150+r()*60,ph:r()*9,wn:r()*100,spots,born:at?T:-9,boost:0,tr:0,v_:30,slot:-1};
  fish.push(f);bakeFish(f);
}
function stepFish(f,dt){
  const x0=P.cx+f.u*P.rx,y0=P.cy+f.v*P.ry;let x=x0,y=y0;
  f.wn+=dt*.35;let turn=(Math.sin(f.wn*1.3+f.ph)+Math.sin(f.wn*.7+f.ph*2))*.32;
  let tx=0,ty=0,best=1e9,has=false;
  for(let i=0;i<ripples.length;i++){const r=ripples[i];if(!r.lure||T-r.t>7)continue;const d=Math.hypot(r.x-x,r.y-y);if(d<best&&d<560){best=d;tx=r.x;ty=r.y;has=true;}}
  let want=0,hw=false;
  if(has&&best>50){want=Math.atan2(ty-y,tx-x);hw=true;}
  const dp=depth(x,y);
  if(dp<.22){want=Math.atan2(P.cy-y,P.cx-x);hw=true;}
  if(hw){const d=((want-f.a+Math.PI*3)%TAU)-Math.PI;turn+=clamp(d,-1,1)*(dp<.22?2.4:1.4);}
  f.a+=turn*dt;f.tr=lerp(f.tr,clamp(turn,-1.6,1.6),Math.min(1,dt*3));
  f.boost=Math.max(0,f.boost-dt*1.2);
  const lure=has&&best>50?1.6:1;
  const v=f.sp*(lure+f.boost*3)*(has&&best<=50?.35:1);
  f.v_=v;x+=Math.cos(f.a)*v*dt;y+=Math.sin(f.a)*v*dt;
  f.ph+=dt*(2+v*.04);
  f.u=(x-P.cx)/P.rx;f.v=(y-P.cy)/P.ry;
}

/* ---------- 魚：畫成一張筆直的圖（只在放魚時畫一次） ---------- */
const WD=[.52,.82,.95,1,1,.98,.94,.87,.78,.67,.55,.43,.33,.25,.2],FN=14,HW=.124;
function bodyPath(c,pts,hw){
  c.beginPath();c.moveTo(pts[0][0],-WD[0]*hw);
  for(let i=1;i<=FN;i++)c.lineTo(pts[i][0],-WD[i]*hw);
  for(let i=FN;i>=0;i--)c.lineTo(pts[i][0],WD[i]*hw);
  c.bezierCurveTo(pts[0][0]+hw*.75,WD[0]*hw*.8,pts[0][0]+hw*.75,-WD[0]*hw*.8,pts[0][0],-WD[0]*hw);
  c.closePath();
}
function tailPath(c,bx,w,len){
  c.beginPath();c.moveTo(bx+len*.03,-w);
  c.quadraticCurveTo(bx-len*.12,-len*.1,bx-len*.37,-len*.15);
  c.quadraticCurveTo(bx-len*.21,-len*.075,bx-len*.23,0);
  c.quadraticCurveTo(bx-len*.21,len*.075,bx-len*.37,len*.15);
  c.quadraticCurveTo(bx-len*.12,len*.1,bx+len*.03,w);c.closePath();
}
function finPath(c,L){c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-L*.3,-L*.5,-L,-L*.2);c.quadraticCurveTo(-L*1.02,L*.12,-L*.72,L*.3);c.quadraticCurveTo(-L*.3,L*.22,0,0);c.closePath();}
function fins(c,pts,len,cb){
  for(const d of[[3,.22,1.0],[8,.125,.75]])for(const sgn of[-1,1]){
    const p=pts[d[0]],hw=WD[d[0]]*len*HW;c.save();c.translate(p[0],sgn*hw*.85);c.scale(1,sgn);c.rotate(d[2]);cb(len*d[1]);c.restore();}
}
let scalePat=null,scaleCtx=null;
function scales(c){
  if(scalePat&&scaleCtx===c)return scalePat;const s=document.createElement('canvas');s.width=12;s.height=10;const x=s.getContext('2d');
  for(const o of[[0,0],[12,0],[6,5],[0,10],[12,10],[-6,5],[18,5]]){
    x.strokeStyle='rgba(0,28,40,.5)';x.lineWidth=1;x.beginPath();x.arc(o[0]+3,o[1],5.2,2.2,4.08);x.stroke();
    x.strokeStyle='rgba(255,255,255,.55)';x.beginPath();x.arc(o[0]+4.2,o[1],5.2,2.4,3.9);x.stroke();}
  scaleCtx=c;return scalePat=c.createPattern(s,'repeat');
}
function drawFishFlat(c,f,len){
  const K=KOI[f.k],hw=len*HW,pts=[];
  for(let i=0;i<=FN;i++)pts.push([len*.42-i/FN*len*.8,0]);
  const bx=pts[FN][0],tw=WD[FN]*hw;
  c.lineWidth=Math.max(.6,len*.005);
  const tg=c.createLinearGradient(bx,0,bx-len*.36,0);tg.addColorStop(0,K.finB);tg.addColorStop(.35,K.fin);tg.addColorStop(1,K.fin);
  tailPath(c,bx,tw,len);c.fillStyle=tg;c.fill();
  c.strokeStyle=K.ray;c.beginPath();
  for(let i=0;i<=8;i++){const t=i/8,ex=t<.5?lerp(bx-len*.37,bx-len*.23,t*2):lerp(bx-len*.23,bx-len*.37,t*2-1),ey=t<.5?lerp(-len*.15,0,t*2):lerp(0,len*.15,t*2-1);
    c.moveTo(bx,(t-.5)*tw*1.6);c.lineTo(lerp(bx,ex,.94),lerp(0,ey,.94));}
  c.stroke();
  fins(c,pts,len,L=>{const fg=c.createLinearGradient(0,0,-L,0);fg.addColorStop(0,K.finB);fg.addColorStop(.45,K.fin);fg.addColorStop(1,K.fin);finPath(c,L);c.fillStyle=fg;c.fill();c.strokeStyle=K.ray;c.beginPath();
    for(let i=0;i<5;i++){const t=i/4;c.moveTo(0,0);c.lineTo(-L*(.9-.12*t),lerp(-L*.2,L*.26,t));}c.stroke();});
  bodyPath(c,pts,hw);c.save();c.clip();
  c.fillStyle=K.base;c.fillRect(-len,-len,len*2,len*2);
  for(const s of f.spots){const i=Math.min(FN,s.t*FN|0),p=pts[i];c.fillStyle=K.spots[s.c];
    c.beginPath();c.ellipse(p[0],s.o*hw*.7,s.r*len*.085,s.r*len*.085*s.e,s.a,0,TAU);c.fill();
    c.beginPath();c.ellipse(p[0]-s.r*len*.05,s.o*hw*.7+Math.sin(s.a*3)*hw*.4,s.r*len*.06,s.r*len*.05,s.a+1,0,TAU);c.fill();}
  c.save();c.scale(len/150,len/150);c.globalAlpha=K.metal?.85:.68;c.fillStyle=scales(c);c.fillRect(-150,-60,150+pts[2][0]*150/len,120);c.restore();
  c.lineJoin='round';c.strokeStyle='rgba(0,26,38,.36)';c.lineWidth=hw*1.05;bodyPath(c,pts,hw);c.stroke();
  c.strokeStyle='rgba(0,20,30,.22)';c.lineWidth=hw*.45;c.stroke();
  c.lineCap='round';c.strokeStyle=K.metal?'rgba(255,255,255,.4)':'rgba(255,255,255,.24)';c.lineWidth=hw*.7;
  c.beginPath();c.moveTo(pts[0][0],0);c.lineTo(pts[11][0],0);c.stroke();
  c.strokeStyle=K.metal?'rgba(255,255,255,.55)':'rgba(255,255,255,.22)';c.lineWidth=hw*.2;c.stroke();
  c.restore();
  c.strokeStyle=f.k==='ogon'?'rgba(150,95,10,.45)':f.k==='showa'?'rgba(20,20,24,.5)':'rgba(120,130,140,.4)';c.lineWidth=len*.02;c.lineCap='round';
  c.beginPath();c.moveTo(pts[4][0],0);c.lineTo(pts[9][0],0);c.stroke();
  for(const sgn of[-1,1]){const ex=pts[1][0]+len*.012,ey=sgn*WD[1]*hw*.74;
    c.fillStyle='#15171a';c.beginPath();c.arc(ex,ey,len*.013,0,TAU);c.fill();
    c.fillStyle='rgba(255,255,255,.8)';c.beginPath();c.arc(ex+len*.004,ey-len*.004,len*.004,0,TAU);c.fill();}
}
// 魚圖集：4x6 格，每格 512x256
const FAW=2048,FAH=2048,FSW=512,FSH=256,FLB=355,FOX=302,FOY=128;
const slotFree=[];for(let i=23;i>=0;i--)slotFree.push(i);
let fScratch=null,fAtlasC=null,fMipDirty=false;
function freeSlot(f){if(f.slot>=0){slotFree.push(f.slot);f.slot=-1;}}
function bakeFish(f){
  if(f.slot<0){if(!slotFree.length)return;f.slot=slotFree.pop();}
  if(!fScratch){fScratch=document.createElement('canvas');fScratch.width=FSW;fScratch.height=FSH;}
  const c=fScratch.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,FSW,FSH);c.translate(FOX,FOY);drawFishFlat(c,f,FLB);
  const sx=(f.slot%4)*FSW,sy=(f.slot/4|0)*FSH;
  if(gl){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texFA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,1);gl.texSubImage2D(gl.TEXTURE_2D,0,sx,sy,gl.RGBA,gl.UNSIGNED_BYTE,fScratch);fMipDirty=true;curTex=null;}
  else{if(!fAtlasC){fAtlasC=document.createElement('canvas');fAtlasC.width=FAW;fAtlasC.height=FAH;}const a=fAtlasC.getContext('2d');a.clearRect(sx,sy,FSW,FSH);a.drawImage(fScratch,sx,sy);}
}

/* ---------- 物件：各畫一次存進圖集 ---------- */
function shadow(c,r,ox,oy,a){const gr=c.createRadialGradient(ox,oy,r*.3,ox,oy,r*1.15);gr.addColorStop(0,'rgba(8,26,18,'+a+')');gr.addColorStop(1,'rgba(8,26,18,0)');c.fillStyle=gr;c.beginPath();c.arc(ox,oy,r*1.15,0,TAU);c.fill();}
function drawPadLeaf(c,seed){
  const r=rng(seed),R=ITEMS.pad.r*(.85+r()*.5),rot=r()*TAU,notch=.09+r()*.08;
  c.save();c.rotate(rot);
  const edge=()=>{c.beginPath();c.moveTo(0,0);for(let i=0;i<=56;i++){const a=notch+(TAU-notch*2)*i/56,rr=R*(1+.016*Math.sin(a*7+seed)+.011*Math.sin(a*13+1));c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}c.closePath();};
  edge();
  const gr=c.createRadialGradient(0,0,R*.05,0,0,R);gr.addColorStop(0,'#b4dd78');gr.addColorStop(.22,'#86c653');gr.addColorStop(.7,'#5aa63e');gr.addColorStop(.93,'#3f8c35');gr.addColorStop(1,'#2c7430');
  c.fillStyle=gr;c.fill();
  c.save();c.clip();
  c.strokeStyle='rgba(214,240,160,.5)';c.lineWidth=1.3;c.beginPath();
  for(let i=0;i<=18;i++){const a=notch+(TAU-notch*2)*i/18;c.moveTo(Math.cos(a)*R*.06,Math.sin(a)*R*.06);c.lineTo(Math.cos(a)*R*.95,Math.sin(a)*R*.95);}c.stroke();
  c.strokeStyle='rgba(30,95,40,.22)';c.lineWidth=1;c.beginPath();
  for(let i=0;i<18;i++){const a=notch+(TAU-notch*2)*(i+.5)/18;c.moveTo(Math.cos(a)*R*.5,Math.sin(a)*R*.5);c.lineTo(Math.cos(a)*R*.97,Math.sin(a)*R*.97);}c.stroke();
  c.rotate(-rot);const hl=c.createRadialGradient(-R*.35,-R*.4,0,-R*.35,-R*.4,R*.9);hl.addColorStop(0,'rgba(255,255,230,.26)');hl.addColorStop(1,'rgba(255,255,230,0)');c.fillStyle=hl;c.fillRect(-R,-R,R*2,R*2);
  const sd=c.createRadialGradient(R*.4,R*.45,0,R*.4,R*.45,R);sd.addColorStop(0,'rgba(10,60,40,.22)');sd.addColorStop(1,'rgba(10,60,40,0)');c.fillStyle=sd;c.fillRect(-R,-R,R*2,R*2);
  c.restore();
  edge();c.strokeStyle='rgba(22,78,36,.65)';c.lineWidth=1.8;c.stroke();
  c.fillStyle='rgba(225,245,180,.8)';c.beginPath();c.arc(0,0,R*.045,0,TAU);c.fill();
  c.restore();
  for(let i=0;i<2;i++){const a=r()*TAU,d=R*(.3+r()*.4),dx=Math.cos(a)*d,dy=Math.sin(a)*d,dr=2+r()*2.5;
    c.fillStyle='rgba(20,80,50,.25)';c.beginPath();c.arc(dx+1,dy+1.5,dr,0,TAU);c.fill();
    c.fillStyle='rgba(235,255,240,.55)';c.beginPath();c.arc(dx,dy,dr,0,TAU);c.fill();
    c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(dx-dr*.3,dy-dr*.3,dr*.35,0,TAU);c.fill();}
}
function drawLotusFlower(c,R,va){
  const pr=R*.56,L=LOTUS[va|0];shadow(c,pr*.8,5,8,.3);
  const rings=[[10,1,0],[9,.78,.31],[7,.55,.1],[5,.32,.4]].map((q,i)=>q.concat(L.pal[i]));
  for(const rg of rings){const rr=pr*rg[1];
    for(let i=0;i<rg[0];i++){c.save();c.rotate(i/rg[0]*TAU+rg[2]);
      const pg=c.createLinearGradient(rr*.15,0,rr,0);pg.addColorStop(0,rg[4]);pg.addColorStop(1,rg[3]);
      c.fillStyle=pg;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(rr*.3,-rr*.38,rr*.75,-rr*.3,rr,0);c.bezierCurveTo(rr*.75,rr*.3,rr*.3,rr*.38,0,0);c.fill();
      c.strokeStyle=L.line;c.lineWidth=.8;c.stroke();
      c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(rr*.2,0);c.lineTo(rr*.85,0);c.stroke();c.restore();}}
  const cr=pr*.13+2;c.fillStyle='#e9b93a';c.beginPath();c.arc(0,0,cr,0,TAU);c.fill();
  c.fillStyle='#fbe48a';for(let i=0;i<9;i++){const a=i/9*TAU;c.beginPath();c.arc(Math.cos(a)*cr*.95,Math.sin(a)*cr*.95,cr*.22,0,TAU);c.fill();}
}
function drawBud(c,va){
  const L=LOTUS[va],r=17;shadow(c,r*1.1,4,6,.3);
  c.fillStyle='#4f9a3c';for(let i=0;i<3;i++){c.save();c.rotate(i/3*TAU+.5);c.beginPath();c.ellipse(r*.7,0,r*.62,r*.36,0,0,TAU);c.fill();c.restore();}
  const g=c.createRadialGradient(-r*.25,-r*.3,r*.1,0,0,r);g.addColorStop(0,L.pal[3][1]);g.addColorStop(.55,L.pal[1][0]);g.addColorStop(1,L.pal[0][0]);
  c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle=L.line;c.lineWidth=1;c.stroke();
  c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1.2;for(let i=0;i<3;i++){c.save();c.rotate(i/3*TAU);c.beginPath();c.arc(r*.42,0,r*.62,2.2,4.3);c.stroke();c.restore();}
}
function drawSprout(c,land){
  if(!land){c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=1.5;c.beginPath();c.ellipse(0,1,21,18,0,0,TAU);c.stroke();}
  for(const sg of[-1,1]){c.save();c.rotate(sg*.75-.3);c.fillStyle='rgba(8,40,36,.28)';c.beginPath();c.ellipse(11,3,11,6.5,0,0,TAU);c.fill();
    const g=c.createLinearGradient(0,0,20,0);g.addColorStop(0,'#7dbb4a');g.addColorStop(1,'#c5e68a');c.fillStyle=g;c.beginPath();c.ellipse(10,0,11,6.2,0,0,TAU);c.fill();
    c.strokeStyle='rgba(40,110,40,.5)';c.lineWidth=1;c.beginPath();c.moveTo(1,0);c.lineTo(19,0);c.stroke();c.restore();}
  c.fillStyle='#d8866a';c.beginPath();c.arc(0,0,3,0,TAU);c.fill();
}
function stoneShape(c,r0,seed,flat){
  const r=rng(seed),n=9,pts=[];for(let i=0;i<n;i++){const a=i/n*TAU,d=r0*(flat?.84+r()*.2:.72+r()*.36);pts.push([Math.cos(a)*d,Math.sin(a)*d*(flat?.8:.86)]);}
  c.beginPath();for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2;i?c.quadraticCurveTo(p[0],p[1],mx,my):c.moveTo(mx,my);}
  const p=pts[0],q=pts[1];c.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);c.closePath();
}
// 立體石頭：柔影、主體漸層、暗面、斑點、高光、青苔
function stone(c,R,seed,mossy,tone){
  const r=rng(seed+77),rot=r()*TAU,t=tone||0;
  c.save();c.translate(R*.16,R*.22);c.rotate(rot);c.fillStyle='rgba(6,24,18,.22)';stoneShape(c,R*1.08,seed);c.fill();c.fillStyle='rgba(6,24,18,.2)';stoneShape(c,R*.98,seed);c.fill();c.restore();
  c.save();c.rotate(rot);stoneShape(c,R,seed);c.restore();
  const gr=c.createRadialGradient(-R*.35,-R*.4,R*.05,0,0,R*1.15);
  gr.addColorStop(0,'rgb('+(206+t)+','+(206+t)+','+(196+t)+')');gr.addColorStop(.45,'rgb('+(150+t)+','+(154+t)+','+(146+t)+')');gr.addColorStop(1,'rgb('+(84+t)+','+(92+t)+','+(88+t)+')');
  c.fillStyle=gr;c.fill();
  c.save();c.clip();
  c.save();c.translate(R*.3,R*.34);c.rotate(rot+.4);c.fillStyle='rgba(30,40,40,.2)';stoneShape(c,R*.95,seed+3);c.fill();c.restore();
  for(let i=0;i<R*.5;i++){c.fillStyle=r()<.5?'rgba(40,48,46,.16)':'rgba(255,255,250,.16)';c.beginPath();c.arc((r()-.5)*R*1.8,(r()-.5)*R*1.6,.8+r()*R*.045,0,TAU);c.fill();}
  if(mossy){const mg=c.createRadialGradient(R*.4,R*.3,0,R*.4,R*.3,R*.85);mg.addColorStop(0,'rgba(96,150,62,.9)');mg.addColorStop(.6,'rgba(84,136,56,.75)');mg.addColorStop(1,'rgba(84,136,56,0)');c.fillStyle=mg;c.fillRect(-R,-R,R*2,R*2);
    for(let i=0;i<R*.7;i++){const a=r()*TAU,d=r()*R*.6;c.fillStyle=r()<.5?'rgba(150,200,90,.5)':'rgba(50,100,45,.4)';c.beginPath();c.arc(R*.4+Math.cos(a)*d,R*.3+Math.sin(a)*d,1+r()*2,0,TAU);c.fill();}}
  const hl=c.createRadialGradient(-R*.35,-R*.42,0,-R*.35,-R*.42,R*.6);hl.addColorStop(0,'rgba(255,255,248,.4)');hl.addColorStop(1,'rgba(255,255,248,0)');c.fillStyle=hl;c.fillRect(-R,-R,R*2,R*2);
  c.restore();
}

function drawStep(c,seed){
  const R=ITEMS.step.r,r=rng(seed+9);c.save();c.rotate(r()*TAU);
  c.save();c.translate(5,8);c.fillStyle='rgba(8,26,20,.22)';stoneShape(c,R*1.05,seed,true);c.fill();c.fillStyle='rgba(8,26,20,.22)';stoneShape(c,R*.98,seed,true);c.fill();c.restore();
  const gr=c.createLinearGradient(-R,-R,R,R);gr.addColorStop(0,'#d2d0c4');gr.addColorStop(.5,'#b3b2a6');gr.addColorStop(1,'#8d8f85');
  c.fillStyle=gr;stoneShape(c,R,seed,true);c.fill();c.save();c.clip();
  for(let i=0;i<34;i++){c.fillStyle=r()<.6?'rgba(60,70,62,.14)':'rgba(255,255,248,.2)';c.beginPath();c.arc((r()-.5)*R*1.8,(r()-.5)*R*1.5,.8+r()*2.6,0,TAU);c.fill();}
  c.strokeStyle='rgba(255,255,250,.3)';c.lineWidth=3;c.translate(-1.5,-2);stoneShape(c,R,seed,true);c.stroke();
  c.restore();c.restore();
}
function drawMoss(c,seed){
  const R=ITEMS.moss.r,r=rng(seed+3);shadow(c,R,9,14,.42);
  const cols=['#2f6a2e','#3b7b33','#4a8d39','#5c9e41','#72b04b','#8bc257'];
  for(let i=0;i<26;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.62,rr=R*(.2+r()*.2),li=Math.min(5,i/4.4|0),x=Math.cos(a)*d-i*.35,y=Math.sin(a)*d-i*.45;
    const gr=c.createRadialGradient(x-rr*.3,y-rr*.35,rr*.1,x,y,rr);gr.addColorStop(0,cols[Math.min(5,li+1)]);gr.addColorStop(1,cols[Math.max(0,li-1)]);
    c.fillStyle=gr;c.beginPath();c.arc(x,y,rr,0,TAU);c.fill();}
  for(let i=0;i<70;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.72;c.fillStyle=r()<.6?'rgba(205,235,140,.4)':'rgba(30,80,35,.35)';c.beginPath();c.arc(Math.cos(a)*d-R*.1,Math.sin(a)*d-R*.14,.8+r()*1.8,0,TAU);c.fill();}
}
function drawFlower(c,seed){
  const R=ITEMS.flower.r,r=rng(seed+7);
  const pal=[['#c3a8f5','#8565d6','#5a3fb0'],['#ffd0de','#f089ac','#d45c86'],['#fffdf5','#f3e4c0','#dcc48f'],['#ffe78f','#f4b63a','#d68f1a']][seed%4];
  shadow(c,R*.85,7,11,.34);c.lineCap='round';
  for(let i=0;i<22;i++){const a=r()*TAU,l=R*(.5+r()*.55),ex=Math.cos(a)*l,ey=Math.sin(a)*l,mx=Math.cos(a+.45)*l*.5,my=Math.sin(a+.45)*l*.5;
    c.strokeStyle=['#2f6d33','#3f8339','#55993f','#6aac48'][i%4];c.lineWidth=5.5-r()*2;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();
    c.strokeStyle='rgba(190,230,130,.3)';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();}
  for(let i=0;i<7;i++){const a=r()*TAU,d=R*(.12+r()*.62),x=Math.cos(a)*d,y=Math.sin(a)*d,pr=6+r()*3.5;
    c.fillStyle='rgba(10,40,20,.22)';c.beginPath();c.arc(x+2.5,y+4,pr*1.1,0,TAU);c.fill();
    c.save();c.translate(x,y);c.rotate(r()*TAU);
    for(let p=0;p<5;p++){c.rotate(TAU/5);const pg=c.createLinearGradient(0,0,pr*1.5,0);pg.addColorStop(0,pal[2]);pg.addColorStop(.45,pal[1]);pg.addColorStop(1,pal[0]);
      c.fillStyle=pg;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(pr*.5,-pr*.75,pr*1.4,-pr*.55,pr*1.5,0);c.bezierCurveTo(pr*1.4,pr*.55,pr*.5,pr*.75,0,0);c.fill();}
    c.fillStyle='#f6d66a';c.beginPath();c.arc(0,0,pr*.3,0,TAU);c.fill();c.fillStyle='#fff3c0';c.beginPath();c.arc(-pr*.08,-pr*.08,pr*.13,0,TAU);c.fill();c.restore();}
}
function drawLantern(c,seed){
  const R=ITEMS.lantern.r;shadow(c,R*1.15,11,17,.5);
  c.fillStyle='#6f746e';c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU;c.lineTo(Math.cos(a)*R*.78,Math.sin(a)*R*.78);}c.closePath();c.fill();
  c.fillStyle='rgba(255,200,100,.5)';c.beginPath();c.arc(0,0,R*.6,0,TAU);c.fill();
  for(let i=0;i<6;i++){const a=i/6*TAU+.52,b=a+TAU/6,m=a+TAU/12,sh=.5+.5*Math.cos(m+2.5);
    const gr=c.createLinearGradient(0,0,Math.cos(m)*R,Math.sin(m)*R);const v=110+sh*84|0;
    gr.addColorStop(0,'rgb('+(v+22)+','+(v+24)+','+(v+16)+')');gr.addColorStop(1,'rgb('+(v-18)+','+(v-12)+','+(v-16)+')');
    c.fillStyle=gr;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R,Math.sin(a)*R);c.quadraticCurveTo(Math.cos(m)*R*.9,Math.sin(m)*R*.9,Math.cos(b)*R,Math.sin(b)*R);c.closePath();c.fill();
    c.strokeStyle='rgba(40,46,42,.45)';c.lineWidth=1.1;c.stroke();}
  const r=rng(seed+1);for(let i=0;i<40;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.9;c.fillStyle=r()<.5?'rgba(40,48,44,.14)':'rgba(255,255,248,.14)';c.beginPath();c.arc(Math.cos(a)*d,Math.sin(a)*d,.8+r()*1.8,0,TAU);c.fill();}
  const mg=c.createRadialGradient(R*.4,R*.42,0,R*.4,R*.42,R*.5);mg.addColorStop(0,'rgba(96,150,62,.8)');mg.addColorStop(1,'rgba(96,150,62,0)');c.fillStyle=mg;c.beginPath();c.arc(R*.4,R*.42,R*.5,0,TAU);c.fill();
  c.fillStyle='rgba(20,30,26,.3)';c.beginPath();c.arc(2,3,R*.22,0,TAU);c.fill();
  const fg=c.createRadialGradient(-R*.06,-R*.07,1,0,0,R*.2);fg.addColorStop(0,'#e6e7df');fg.addColorStop(1,'#8f948c');c.fillStyle=fg;c.beginPath();c.arc(0,0,R*.2,0,TAU);c.fill();
}
function leaf(c,sz){c.beginPath();for(let k=0;k<7;k++){const b=k/7*TAU,l=sz*(k===0?1.15:k===3||k===4?.7:1);c.lineTo(Math.cos(b)*l,Math.sin(b)*l);c.lineTo(Math.cos(b+TAU/14)*sz*.36,Math.sin(b+TAU/14)*sz*.36);}c.closePath();}
function drawLeafClump(c,kind){
  const R=46,r=rng(kind*17+5);shadow(c,R*.85,7,11,.34);c.lineCap='round';
  if(kind===0){for(let i=0;i<24;i++){const a=r()*TAU,l=R*(.5+r()*.55),ex=Math.cos(a)*l,ey=Math.sin(a)*l,mx=Math.cos(a+.45)*l*.5,my=Math.sin(a+.45)*l*.5;
      c.strokeStyle=['#2f6d33','#3f8339','#55993f','#6aac48'][i%4];c.lineWidth=5.5-r()*2;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();
      c.strokeStyle='rgba(190,230,130,.3)';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();}}
  else{const cols=['#245a2a','#2f6d30','#3c8036','#4d933e','#62a548'];
    for(let i=0;i<34;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.78,x=Math.cos(a)*d-i*.12,y=Math.sin(a)*d-i*.16,l=9+r()*6;
      c.save();c.translate(x,y);c.rotate(r()*TAU);c.fillStyle=cols[Math.min(4,i/7|0)];c.beginPath();c.ellipse(0,0,l,l*.52,0,0,TAU);c.fill();
      c.strokeStyle='rgba(200,235,150,.35)';c.lineWidth=.8;c.beginPath();c.moveTo(-l*.8,0);c.lineTo(l*.8,0);c.stroke();c.restore();}}
}
function petalP(c,L,Wd,c0,c1){const g=c.createLinearGradient(0,0,L,0);g.addColorStop(0,c0);g.addColorStop(1,c1);c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(L*.3,-Wd,L*.85,-Wd*.8,L,0);c.bezierCurveTo(L*.85,Wd*.8,L*.3,Wd,0,0);c.fill();}
function dot(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
function bloomOne(c,i,z,r){
  const ring=(n,L,Wd,c0,c1,off)=>{for(let p=0;p<n;p++){c.save();c.rotate(p*TAU/n+(off||0));petalP(c,L,Wd,c0,c1);c.restore();}};
  if(i>=8){bloomMore(c,i,z,r,ring);return;}
  if(i===0){ring(3,z*1.25,z*.6,'#5b3fb5','#a48cf0');c.strokeStyle='#f6d34a';c.lineWidth=1.6;for(let p=0;p<3;p++){c.save();c.rotate(p*TAU/3);c.beginPath();c.moveTo(z*.15,0);c.lineTo(z*.6,0);c.stroke();c.restore();}ring(3,z*.7,z*.3,'#7a5fd0','#d2c4fb',TAU/6);}
  else if(i===1){ring(5,z,z*.55,'#e2609a','#ffc8de');dot(c,0,0,z*.2,'#b8336e');}
  else if(i===2){for(let q=0;q<26;q++){const a=r()*TAU,d=Math.sqrt(r())*z*.9,x=Math.cos(a)*d,y=Math.sin(a)*d,t=r(),col='rgb('+(96+t*70|0)+','+(128+t*30|0)+','+(226-t*10|0)+')';
      for(let p=0;p<4;p++){const b=p*TAU/4+a;dot(c,x+Math.cos(b)*z*.13,y+Math.sin(b)*z*.13,z*.13,col);}dot(c,x,y,z*.05,'#f4f2ff');}}
  else if(i===3){ring(5,z,z*.42,'#5546c4','#a394f4');c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1;for(let p=0;p<5;p++){c.save();c.rotate(p*TAU/5);c.beginPath();c.moveTo(z*.1,0);c.lineTo(z*.7,0);c.stroke();c.restore();}dot(c,0,0,z*.14,'#f2f0ff');}
  else if(i===4){ring(6,z,z*.16,'#c8201c','#ff6a4a');c.strokeStyle='#e8402c';c.lineWidth=1;for(let p=0;p<9;p++){const a=p*TAU/9+.2;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a+.5)*z*.9,Math.sin(a+.5)*z*.9,Math.cos(a)*z*1.5,Math.sin(a)*z*1.5);c.stroke();dot(c,Math.cos(a)*z*1.5,Math.sin(a)*z*1.5,1.3,'#ffd27a');}}
  else if(i===5){ring(14,z,z*.2,'#e8a81c','#ffe27a');ring(10,z*.62,z*.18,'#f2bc34','#fff0a4',.3);dot(c,0,0,z*.2,'#c98a10');}
  else if(i===6){ring(6,z,z*.5,'#ece8d6','#ffffff');dot(c,0,0,z*.34,'#f09a1c');dot(c,0,0,z*.2,'#ffd65a');}
  else{for(let p=0;p<6;p++){const a=p*TAU/6;dot(c,Math.cos(a)*z*.5,Math.sin(a)*z*.5,z*.5,p%2?'#c4222e':'#b81c28');}for(let p=0;p<5;p++){const a=p*TAU/5+.4;dot(c,Math.cos(a)*z*.26,Math.sin(a)*z*.26,z*.34,'#dc3640');}dot(c,0,0,z*.22,'#f6d24a');for(let p=0;p<6;p++){const a=p*TAU/6;dot(c,Math.cos(a)*z*.12,Math.sin(a)*z*.12,z*.05,'#fff3b0');}}
}
function drawBlooms(c,i){
  const h=HERBS[i],r=rng(i*31+7),N=h.n||[4,15,3,6,4,5,6,3][i],Z=h.z||[13,6.5,17,10,14,11,9.5,14][i],SP=h.sp||[30,38,24,32,28,30,32,24][i];
  for(let n=0;n<N;n++){const a=N>8?r()*TAU:n/N*TAU+r()*.8,d=N>8?Math.sqrt(r())*SP:SP*(.5+r()*.45),x=Math.cos(a)*d,y=Math.sin(a)*d;
    dot(c,x+2.5,y+4,Z*.9,'rgba(10,40,20,.22)');c.save();c.translate(x,y);c.rotate(r()*TAU);bloomOne(c,i,Z,r);c.restore();}
}
function drawCanopy(c,seed,layers,round){
  const R=150,r=rng(seed+13);layers=layers||CANP[0];
  layers.forEach((cols,li)=>{const n=li===0?150:li===1?170:120,off=(2-li)*7;
    for(let i=0;i<n;i++){const a=r()*TAU,d=Math.pow(r(),.62)*R*(.9-li*.06),x=Math.cos(a)*d+off-li*4,y=Math.sin(a)*d+off*1.3-li*5,sz=9+r()*8;
      c.save();c.translate(x,y);c.rotate(r()*TAU);c.fillStyle=cols[r()*cols.length|0];c.globalAlpha=li===0?.95:.92;if(round===2){c.strokeStyle=c.fillStyle;c.lineWidth=1.7;c.beginPath();for(let q=0;q<6;q++){const b=q/6*TAU;c.moveTo(0,0);c.lineTo(Math.cos(b)*sz*1.25,Math.sin(b)*sz*1.25);}c.stroke();c.beginPath();}else if(round){c.beginPath();c.ellipse(0,0,sz*.8,sz*.55,0,0,TAU);}else leaf(c,sz);c.fill();
      if(li===2){c.strokeStyle='rgba(255,225,170,.35)';c.lineWidth=.7;c.beginPath();c.moveTo(-sz*.5,0);c.lineTo(sz,0);c.stroke();}
      c.restore();}});
}
function drawMapleBase(c,seed){
  const R=150,r=rng(seed);shadow(c,R*.95,34,46,.34);
  c.strokeStyle='#3d2a20';c.lineCap='round';
  for(let i=0;i<6;i++){const a=r()*TAU;c.lineWidth=8-i*.6;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a+.3)*R*.3,Math.sin(a+.3)*R*.3,Math.cos(a)*R*.62,Math.sin(a)*R*.62);c.stroke();}
  c.fillStyle='#4a3326';c.beginPath();c.arc(0,0,14,0,TAU);c.fill();
}
const LEAFC=['#d8472a','#ee7b34','#b32a1f','#f7b6cc','#f2c94c'];
// 圖集：把所有物件畫進一張大圖，之後由顯示卡整批貼
let atlasM=1,atlasUsed=0,SP={},atlasC=null,AW=2048,AH=0,ak=2;
function buildAtlas(){
  ak=lite?1.2:mobile?1.5:2;const jobs=[];
  const J=(n,x0,y0,x1,y1,draw,k)=>jobs.push({n,x0,y0,x1,y1,draw,k:k||ak});
  VAR.pad.forEach((s,i)=>J('pad'+i,-92,-92,92,92,c=>drawPadLeaf(c,s)));
  LOTUS.forEach((L,i)=>{J('lotusf'+i,-48,-48,48,48,c=>drawLotusFlower(c,ITEMS.pad.r,i));J('bud'+i,-28,-28,30,32,c=>drawBud(c,i));});
  J('sprout',-28,-28,28,28,c=>drawSprout(c));
  J('spark',-14,-14,14,14,c=>{const fg=c.createRadialGradient(0,0,0,0,0,14);fg.addColorStop(0,'rgba(255,250,240,1)');fg.addColorStop(.35,'rgba(255,214,226,.5)');fg.addColorStop(1,'rgba(255,214,226,0)');c.fillStyle=fg;c.beginPath();c.arc(0,0,14,0,TAU);c.fill();},2);
  VAR.rock.forEach((s,i)=>J('rock'+i,-72,-72,88,92,c=>stone(c,ITEMS.rock.r,s,true)));
  VAR.step.forEach((s,i)=>J('step'+i,-58,-58,64,66,c=>drawStep(c,s)));
  VAR.moss.forEach((s,i)=>J('moss'+i,-62,-62,80,84,c=>drawMoss(c,s)));
  J('hl0',-58,-58,62,66,c=>drawLeafClump(c,0));J('hl1',-58,-58,62,66,c=>drawLeafClump(c,1));
  HERBS.forEach((h,i)=>J('hb'+i,-58,-58,60,62,c=>drawBlooms(c,i)));
  J('sprout2',-28,-28,28,28,c=>drawSprout(c,true));
  J('drop',-18,-22,18,20,c=>{dot(c,0,0,15,'rgba(22,38,36,.72)');c.fillStyle='#8fd3e8';c.beginPath();c.moveTo(0,-10);c.bezierCurveTo(9,0,7,9,0,9);c.bezierCurveTo(-7,9,-9,0,0,-10);c.fill();dot(c,-2.5,3,2,'rgba(255,255,255,.8)');},2);
  J('lantern0',-54,-54,80,86,c=>drawLantern(c,1));
  J('mapleb0',-134,-124,206,220,c=>drawMapleBase(c,1),ak*.5);
  CANP.forEach((L,i)=>J('cn'+i,-184,-184,184,184,c=>drawCanopy(c,i+1,L,CANR[i]),ak*.62));
  LEAFC.forEach((col,i)=>J('leaf'+i,-13,-13,15,16,c=>{c.fillStyle='rgba(10,30,20,.25)';c.translate(2,3);leaf(c,8);c.fill();c.translate(-2,-3);c.fillStyle=col;leaf(c,8);c.fill();},Math.max(ak,2)));
  J('glow',-330,-330,330,330,c=>{const lg=c.createRadialGradient(0,0,0,0,0,330);lg.addColorStop(0,'rgba(255,214,130,.85)');lg.addColorStop(.12,'rgba(255,180,84,.5)');lg.addColorStop(.45,'rgba(255,150,60,.16)');lg.addColorStop(1,'rgba(255,140,50,0)');c.fillStyle=lg;c.beginPath();c.arc(0,0,330,0,TAU);c.fill();},160/660);
  J('fly',-22,-22,22,22,c=>{const fg=c.createRadialGradient(0,0,0,0,0,22);fg.addColorStop(0,'rgba(232,255,160,1)');fg.addColorStop(.3,'rgba(190,255,110,.35)');fg.addColorStop(1,'rgba(190,255,110,0)');c.fillStyle=fg;c.beginPath();c.arc(0,0,22,0,TAU);c.fill();},2);
  atlasExtra(J);
  for(const j of jobs)j.k0=j.k;
  let x,y,rowH;
  for(let m=1;m>.5;m*=.95){
    for(const j of jobs){j.k=j.k0*m;j.w=Math.ceil((j.x1-j.x0)*j.k);j.h=Math.ceil((j.y1-j.y0)*j.k);}
    jobs.sort((a,b)=>b.h-a.h);x=4;y=4;rowH=0;
    for(const j of jobs){if(x+j.w+4>AW){x=4;y+=rowH+8;rowH=0;}j.px=x;j.py=y;x+=j.w+8;rowH=Math.max(rowH,j.h);}
    if(y+rowH+4<=2048){atlasM=m;break;}
  }
  AH=y+rowH+4;atlasUsed=AH;AH=AH<=1024?1024:AH<=2048?2048:4096;
  atlasC=document.createElement('canvas');atlasC.width=AW;atlasC.height=AH;const c=atlasC.getContext('2d');
  SP={};
  for(const j of jobs){c.save();c.beginPath();c.rect(j.px,j.py,j.w,j.h);c.clip();c.setTransform(j.k,0,0,j.k,j.px-j.x0*j.k,j.py-j.y0*j.k);j.draw(c);c.restore();
    SP[j.n]={x0:j.x0,y0:j.y0,x1:j.x1,y1:j.y1,u0:j.px/AW,v0:j.py/AH,u1:(j.px+(j.x1-j.x0)*j.k)/AW,v1:(j.py+(j.y1-j.y0)*j.k)/AH,sx:j.px,sy:j.py,sw:(j.x1-j.x0)*j.k,sh:(j.y1-j.y0)*j.k};}
}

/* ---------- 靜態底圖 ---------- */
let ground=null,gdpr=1,gKey='';
function buildGround(){
  const s=document.createElement('canvas');s.width=Math.round(vw*gdpr);s.height=Math.round(vh*gdpr);const c=s.getContext('2d');
  c.setTransform(sc*gdpr,0,0,sc*gdpr,0,0);const r=rng(7);
  // 苔地：底色、大塊明暗、細碎苔點
  const bg=c.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#3f6f3a');bg.addColorStop(.5,'#4a7d3f');bg.addColorStop(1,'#39653a');c.fillStyle=bg;c.fillRect(0,0,W,H);
  for(let i=0;i<W*H/9000;i++){const x=r()*W,y=r()*H,R=60+r()*150,lt=r()<.5;const gr=c.createRadialGradient(x,y,0,x,y,R);
    gr.addColorStop(0,lt?'rgba(140,190,84,.22)':'rgba(22,62,36,.24)');gr.addColorStop(1,lt?'rgba(140,190,84,0)':'rgba(22,62,36,0)');c.fillStyle=gr;c.beginPath();c.arc(x,y,R,0,TAU);c.fill();}
  const gc=['#2c5a31','#3a6c35','#4d833c','#5f9642','#76aa4d','#93c160'];
  const nd=Math.min(lite?18000:mobile?36000:52000,W*H/42|0);
  for(let i=0;i<nd;i++){const x=r()*W,y=r()*H,q=r(),rr=1.2+r()*2.6;c.globalAlpha=.3+r()*.4;
    c.fillStyle=gc[Math.min(5,q*q*6|0)];c.beginPath();c.arc(x+1,y+1.3,rr,0,TAU);c.fill();
    if(q>.55){c.fillStyle=gc[Math.min(5,(q*q*6|0)+2)];c.beginPath();c.arc(x,y,rr*.6,0,TAU);c.fill();}}
  c.globalAlpha=1;
  // 岸：濕土、卵石
  c.save();c.shadowColor='rgba(40,48,30,.75)';c.shadowBlur=30*sc*gdpr;c.fillStyle='#5d5a44';pondPath(c,1.07);c.fill();c.restore();
  c.fillStyle='#857d62';pondPath(c,1.055);c.fill();
  c.save();pondPath(c,1.12);c.clip();
  const pc=[[178,168,140],[214,204,176],[146,146,134],[196,186,160],[228,222,202],[120,122,112]];
  for(let i=0;i<3400;i++){const a=r()*TAU,k=.985+Math.pow(r(),1.4)*.1,bl=blob(a)*k,x=P.cx+Math.cos(a)*P.rx*bl,y=P.cy+Math.sin(a)*P.ry*bl,rr=2.5+r()*r()*8,col=pc[r()*6|0];
    c.fillStyle='rgba(30,30,20,.3)';c.beginPath();c.ellipse(x+1.4,y+2,rr,rr*.85,0,0,TAU);c.fill();
    const gr=c.createRadialGradient(x-rr*.3,y-rr*.35,0,x,y,rr);gr.addColorStop(0,'rgb('+col.map(v=>Math.min(255,v+34))+')');gr.addColorStop(1,'rgb('+col.map(v=>v-30)+')');
    c.fillStyle=gr;c.beginPath();c.ellipse(x,y,rr,rr*.85,r()*3,0,TAU);c.fill();}
  c.restore();
  // 池底：由淺到深
  const stops=[[178,186,150],[132,180,160],[92,164,158],[62,142,148],[44,120,132],[33,102,118],[26,88,106]];
  const steps=110;for(let i=0;i<steps;i++){const t=i/(steps-1),f=Math.pow(t,.8)*(stops.length-1),j=Math.min(stops.length-2,f|0),m=f-j;
    const col=stops[j].map((v,q)=>lerp(v,stops[j+1][q],m)|0);c.fillStyle='rgb('+col+')';pondPath(c,1-t*.86);c.fill();}
  c.save();pondPath(c,1);c.clip();
  // 池底卵石：受光面亮、背光面暗，帶小影子
  const nb=Math.min(1500,P.rx*P.ry/230|0);
  for(let i=0;i<nb;i++){const a=r()*TAU,k=Math.sqrt(r())*.97,bl=blob(a)*k,x=P.cx+Math.cos(a)*P.rx*bl,y=P.cy+Math.sin(a)*P.ry*bl,big=r()<.06,rr=big?12+r()*16:2.5+r()*r()*9,al=.13+r()*.15;
    c.fillStyle='rgba(8,54,66,'+(al*.4)+')';c.beginPath();c.arc(x+rr*.18,y+rr*.26,rr*.98,0,TAU);c.fill();
    c.fillStyle='rgba(22,88,102,'+al*.8+')';c.beginPath();c.ellipse(x,y,rr,rr*(.78+r()*.2),r()*3,0,TAU);c.fill();
    const gr=c.createRadialGradient(x-rr*.3,y-rr*.35,0,x-rr*.3,y-rr*.35,rr*.95);gr.addColorStop(0,'rgba(176,220,208,'+al*.7+')');gr.addColorStop(1,'rgba(176,220,208,0)');
    c.fillStyle=gr;c.beginPath();c.arc(x-rr*.12,y-rr*.14,rr*.8,0,TAU);c.fill();}
  c.restore();
  // 岸邊大石
  const n=Math.round(30*Math.sqrt(P.rx*P.ry/240000));
  for(let i=0;i<n;i++){const a=i/n*TAU+r()*.25,k=1.0+r()*.09,bl=blob(a)*k,R=16+r()*r()*46;c.save();c.translate(P.cx+Math.cos(a)*P.rx*bl,P.cy+Math.sin(a)*P.ry*bl);stone(c,R,i+50,r()<.6,(r()*30|0)-12);c.restore();}
  ground=s;
}

/* ---------- 畫質分檔 ---------- */
const TIERS=[{n:'高',dpr:2,fres:mobile?1.25:1.5,lq:0},{n:'中',dpr:1.5,fres:1,lq:0},{n:'低',dpr:1.1,fres:.75,lq:1}];
let qMode='auto',tier=0;
try{const q=JSON.parse(localStorage.getItem('pondgarden.q'));if(q&&q.m==='auto')tier=clamp((q.t|0)-1,0,2);else if(q&&q.m==='manual'){qMode='manual';tier=clamp(q.t|0,0,2);}}catch(e){}
if(lite&&qMode==='auto')tier=2;
function saveQ(){try{localStorage.setItem('pondgarden.q',JSON.stringify({m:qMode,t:tier}));}catch(e){}}

function resize(){
  vw=innerWidth;vh=innerHeight;const q=TIERS[tier];dpr=Math.min(q.dpr,devicePixelRatio||1);
  cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);
  sc=Math.min(vw/1000,vh/1500);W=vw/sc;H=vh/sc;
  layoutPond();clampCam();
  const key=vw+'x'+vh+':'+pond.shape+':'+pond.size;
  if(key!==gKey){gKey=key;const dd=Math.min(2,devicePixelRatio||1);
    gdpr=lite?Math.min(dd,1.5):Math.min(dd*(mobile?1.25:1.7),4096/Math.max(vw,vh),Math.sqrt((mobile?2.4e6:6.5e6)/(vw*vh)));
    buildGround();
    if(gl){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texG);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ground);ground.width=ground.height=0;ground=null;}}
  if(gl){uW_=Math.max(2,Math.round(vw*q.fres));uH_=Math.max(2,Math.round(vh*q.fres));sW_=Math.ceil(uW_/5);sH_=Math.ceil(uH_/5);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texU);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,uW_,uH_,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texS);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,sW_,sH_,0,gl.RGBA,gl.UNSIGNED_BYTE,null);curTex=null;}
}

/* ---------- 顯示卡繪圖 ---------- */
let gl=null,g2=null,PW=null,PWL=null,PS=null,qBuf=null,bBuf=null,texG=null,texA=null,texFA=null,texU=null,texS=null,fboU=null,fboS=null,curTex=null,uW_=2,uH_=2,sW_=2,sH_=2;
const VB=new Float32Array(8*6*3200);let vn=0;
const HP='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
const FSW_=HP+`
varying vec2 v;uniform sampler2D uG,uF;uniform vec2 uW,uCam,uView,uMoon,uRes,uVg;uniform vec4 uP;uniform float uT,uN,uLive,uWq;uniform vec4 uSe;uniform vec4 uR[10];uniform float uB[6];uniform vec3 uH;
#ifdef LQ
#define IT 3
#else
#define IT 4
#endif
float caus(vec2 uv,float time){
  vec2 p=mod(uv*6.28318,6.28318)-250.0;vec2 i=p;float c=1.0;
  for(int n=0;n<IT;n++){float t=time*(1.0-(3.5/float(n+1)));
    i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
    c+=1.0/length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}
  c/=float(IT);c=1.17-pow(c,1.4);return pow(abs(c),8.0);
}
float pd(vec2 wp){vec2 q=(wp-uP.xy)/uP.zw;float a=atan(q.y,q.x);return 1.0-length(q)/(1.0+uB[0]*sin(uH.x*a+uB[1])+uB[2]*sin(uH.y*a+uB[3])+uB[4]*sin(uH.z*a+uB[5]));}
void main(){
  vec2 wp=uCam+v*uView;float d=pd(wp);float inW=smoothstep(0.0,0.03,d);
  vec3 col=texture2D(uG,wp/uW).rgb;col=mix(col,vec3(dot(col,vec3(.3,.59,.11))),uSe.a)*uSe.rgb;
  if(inW>0.001){
    float t=uT;vec2 q=wp/95.0;
    vec2 off=vec2(sin(q.y*1.7+t*1.1)+sin((q.x+q.y)*1.1-t*.8)+.5*sin(q.x*3.1+t*1.7),
                  sin(q.x*1.9-t*.9)+sin((q.x-q.y)*1.3+t*.7)+.5*sin(q.y*2.7-t*1.3))*1.5;
    float hl=0.0;
    for(int k=0;k<10;k++){vec4 r=uR[k];if(r.z>=0.0){vec2 dv=wp-r.xy;float dist=length(dv)+.001;float front=r.z*95.0*r.w+6.0;
      float e=(dist-front)/(24.0+r.z*10.0);float fade=max(0.0,1.0-r.z/(2.8*r.w));float h=sin((dist-front)*0.15)*exp(-e*e)*fade;
      off+=dv/dist*h*10.0*r.w;hl+=h*fade;}}
    off*=inW;
    vec3 bed=texture2D(uG,(wp+off)/uW).rgb;vec2 fu=v+off/uView;vec4 f=texture2D(uF,vec2(fu.x,1.0-fu.y));
    vec3 w=f.rgb+bed*(1.0-f.a);
    float dep=smoothstep(0.0,.3,d);
    w=mix(w,vec3(.13,.40,.43),.16*smoothstep(0.0,.6,d));
    w*=1.0-.30*exp(-d*16.0);
    float c1=caus(wp/560.0+off*.0016,t*.32);
#ifdef LQ
    w+=vec3(.80,.98,.90)*(c1*.58)*(.25+.75*dep)*(1.0-uN*.7)*uLive;
#else
    float c2=caus(wp/900.0-off*.001+vec2(.37,.11),t*.21+4.0);
    w+=vec3(.80,.98,.90)*(c1*.42+c2*.24)*(.25+.75*dep)*(1.0-uN*.7)*uLive;
#endif
    w+=vec3(1.0,1.0,.97)*max(hl,0.0)*.28;w-=vec3(.10,.08,.07)*max(-hl,0.0);
    w+=vec3(.9,1.0,1.0)*.006*(off.x+off.y);
    w+=vec3(.95,1.0,.98)*.16*smoothstep(.022,.0,abs(d-.012));
    w=mix(w,vec3(.36,.42,.22),uWq*(.3+.3*dep));
    col=mix(col,w,inW);
  }
  col=col*(1.0-.68*uN)+vec3(.02,.05,.136)*uN;
  if(uN>0.01){vec2 mw=(wp-uMoon)/vec2(120.0,140.0);col+=vec3(.92,.96,1.0)*uN*inW*(exp(-dot(mw,mw)*3.2)*.26+exp(-dot(mw,mw)*.4)*.07);}
  float r=length(gl_FragCoord.xy-uRes*.5);col=mix(col,vec3(.0235,.0784,.0627),.34*clamp((r-uVg.x)/(uVg.y-uVg.x),0.0,1.0));
  gl_FragColor=vec4(col,1.0);
}`;
const VSS='attribute vec2 aP;attribute vec2 aU;attribute vec4 aC;uniform vec4 uX;varying vec2 vU;varying vec4 vC;void main(){vU=aU;vC=aC;gl_Position=vec4(aP*uX.xy+uX.zw,0.,1.);}';
const FSS=HP+`
varying vec2 vU;varying vec4 vC;uniform sampler2D uT;uniform float uN,uSil,uVs;uniform vec3 uSC;uniform vec2 uRes,uVg;
void main(){vec4 c=texture2D(uT,vU);
  if(uSil>.5){gl_FragColor=vec4(uSC*c.a,c.a)*vC.x;return;}
  float s=clamp(vC.z,-1.,1.)*(1.-smoothstep(1.,1.7,abs(vC.z)));
  c.rgb=max(c.rgb+vC.w*s*c.a,0.);
  float n=uN*vC.y;c.rgb=c.rgb*(1.-.68*n)+vec3(.02,.05,.136)*n*c.a;
  c*=vC.x;
  float r=length(gl_FragCoord.xy-uRes*.5);float vg=uVs*clamp((r-uVg.x)/(uVg.y-uVg.x),0.,1.);
  c.rgb=mix(c.rgb,vec3(.0235,.0784,.0627)*c.a,vg);
  gl_FragColor=c;}`;
function mkProg(vs,fs,attrs){
  const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(s));return null;}return s;};
  const a=sh(gl.VERTEX_SHADER,vs),b=sh(gl.FRAGMENT_SHADER,fs);if(!a||!b)return null;
  const p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);attrs.forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null;
  const U={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const nm=gl.getActiveUniform(p,i).name.replace('[0]','');U[nm]=gl.getUniformLocation(p,nm);}
  p.U=U;return p;
}
function mkTex(unit){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
function glSetup(){
  const VSW='attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  PW=mkProg(VSW,FSW_,['a']);PWL=mkProg(VSW,'#define LQ\n'+FSW_,['a']);PS=mkProg(VSS,FSS,['aP','aU','aC']);
  if(!PW||!PWL||!PS)return false;
  qBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  bBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bBuf);gl.bufferData(gl.ARRAY_BUFFER,VB.byteLength,gl.DYNAMIC_DRAW);
  texG=mkTex(0);texU=mkTex(1);texS=mkTex(2);texA=mkTex(2);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  texFA=mkTex(2);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,FAW,FAH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.generateMipmap(gl.TEXTURE_2D);
  buildAtlas();
  if(AH>gl.getParameter(gl.MAX_TEXTURE_SIZE))return false;
  gl.bindTexture(gl.TEXTURE_2D,texA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlasC);gl.generateMipmap(gl.TEXTURE_2D);
  atlasC.width=atlasC.height=0;atlasC=null;
  gl.bindTexture(gl.TEXTURE_2D,texU);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2,2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindTexture(gl.TEXTURE_2D,texS);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2,2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  fboU=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fboU);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texU,0);
  const ok1=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  fboS=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fboS);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texS,0);
  const ok2=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);curTex=null;gKey='';
  return ok1&&ok2;
}
function initGL(){
  if(location.hash==='#2d')return false;
  try{gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'});}catch(e){gl=null;}
  if(!gl)return false;
  let ok=false;try{ok=glSetup();}catch(e){console.warn(e);ok=false;}
  if(!ok){gl=null;const n=cv.cloneNode(false);cv.parentNode.replaceChild(n,cv);cv=n;return false;}
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();glLost=true;});
  cv.addEventListener('webglcontextrestored',()=>{try{if(glSetup()){resize();for(const f of fish)bakeFish(f);glLost=false;}}catch(e){}});
  return true;
}
let glLost=false;
function useTex(t){if(curTex!==t){flush();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,t);curTex=t;}}
function flush(){if(!vn)return;gl.bufferSubData(gl.ARRAY_BUFFER,0,VB.subarray(0,vn));gl.drawArrays(gl.TRIANGLES,0,vn/8);vn=0;}
function vx(x,y,u,v,a,n,s,l){VB[vn]=x;VB[vn+1]=y;VB[vn+2]=u;VB[vn+3]=v;VB[vn+4]=a;VB[vn+5]=n;VB[vn+6]=s;VB[vn+7]=l;vn+=8;}
// 貼一張圖：GPU 模式寫進頂點緩衝；備援模式用 2D 貼圖
function spr(name,x,y,s,rot,a,nf){
  const p=SP[name];if(!p)return;
  if(!gl){g2.save();g2.translate(x,y);if(rot)g2.rotate(rot);g2.scale(s,s);g2.globalAlpha=a;g2.drawImage(atlasC,p.sx,p.sy,p.sw,p.sh,p.x0,p.y0,p.x1-p.x0,p.y1-p.y0);g2.restore();return;}
  if(vn+48>VB.length)flush();
  const co=rot?Math.cos(rot)*s:s,si=rot?Math.sin(rot)*s:0;
  const ax=x+p.x0*co-p.y0*si,ay=y+p.x0*si+p.y0*co,bx=x+p.x1*co-p.y0*si,by=y+p.x1*si+p.y0*co,
        cx=x+p.x0*co-p.y1*si,cy=y+p.x0*si+p.y1*co,dx=x+p.x1*co-p.y1*si,dy=y+p.x1*si+p.y1*co;
  vx(ax,ay,p.u0,p.v0,a,nf,0,0);vx(bx,by,p.u1,p.v0,a,nf,0,0);vx(cx,cy,p.u0,p.v1,a,nf,0,0);
  vx(bx,by,p.u1,p.v0,a,nf,0,0);vx(dx,dy,p.u1,p.v1,a,nf,0,0);vx(cx,cy,p.u0,p.v1,a,nf,0,0);
}
// 魚：把筆直的魚圖切成 18 段，依游動波形彎曲
const SEG=18,FX0=.54,FX1=-.80,FH=FSH/2/FLB;
const mAx=new Float32Array(SEG+1),mAy=new Float32Array(SEG+1),mBx=new Float32Array(SEG+1),mBy=new Float32Array(SEG+1),mCy=new Float32Array(SEG+1);
function fishMesh(f,ox,oy){
  if(f.slot<0)return;
  const len=f.len*clamp((T-f.born)/.6,.2,1),amp=.042+Math.min(.03,f.v_*.0004),tr=f.tr,ca=Math.cos(f.a)*len,sa=Math.sin(f.a)*len;
  for(let i=0;i<=SEG;i++){const xl=FX0+(FX1-FX0)*i/SEG;let t=(.42-xl)/.8;if(t<0)t=0;
    let y=Math.sin(f.ph-t*3.6)*amp*Math.pow(t,1.3);if(t>1)y*=1+(t-1)*1.1;
    mCy[i]=y+tr*.1*(t<=1?t*t:1+(t-1)*.6);}
  const dxs=(FX1-FX0)/SEG;
  for(let i=0;i<=SEG;i++){const xl=FX0+dxs*i,i0=i?i-1:0,i1=i<SEG?i+1:SEG,dy=mCy[i1]-mCy[i0],dx=dxs*(i1-i0),il=1/Math.hypot(dx,dy);
    const nx=dy*il*FH,ny=-dx*il*FH; // 指向魚的右側（局部 +y）
    const ax=xl-nx,ay=mCy[i]-ny,bx=xl+nx,by=mCy[i]+ny;
    mAx[i]=ox+ax*ca-ay*sa;mAy[i]=oy+ax*sa+ay*ca;mBx[i]=ox+bx*ca-by*sa;mBy[i]=oy+bx*sa+by*ca;}
  const sx=(f.slot%4)*FSW,sy=(f.slot/4|0)*FSH;
  if(!gl){g2.save();g2.translate(ox,oy);g2.rotate(f.a);g2.scale(len,len);
    for(let i=0;i<SEG;i++){const xa=FX0+dxs*i,xb=xa+dxs;g2.drawImage(fAtlasC,sx+FOX+xb*FLB,sy,-dxs*FLB+.6,FSH,xb,(mCy[i]+mCy[i+1])/2-FH,-dxs+.002,FH*2);}
    g2.restore();return;}
  if(vn+SEG*48>VB.length)flush();
  const v0=(sy+1.5)/FAH,v1=(sy+FSH-1.5)/FAH,S=FH/HW,L=.11*.7071*(Math.sin(f.a)-Math.cos(f.a));
  for(let i=0;i<SEG;i++){const ua=(sx+FOX+(FX0+dxs*i)*FLB)/FAW,ub=(sx+FOX+(FX0+dxs*(i+1))*FLB)/FAW;
    vx(mAx[i],mAy[i],ua,v0,1,1,-S,L);vx(mBx[i],mBy[i],ua,v1,1,1,S,L);vx(mAx[i+1],mAy[i+1],ub,v0,1,1,-S,L);
    vx(mBx[i],mBy[i],ua,v1,1,1,S,L);vx(mBx[i+1],mBy[i+1],ub,v1,1,1,S,L);vx(mAx[i+1],mAy[i+1],ub,v0,1,1,-S,L);}
}
const ripBuf=new Float32Array(40);
function setS(n,sil,vs){const U=PS.U,zx=2*cam.z/W,zy=2*cam.z/H;gl.uniform4f(U.uX,zx,-zy,-cam.x*zx-1,cam.y*zy+1);gl.uniform1f(U.uN,n);gl.uniform1f(U.uSil,sil);gl.uniform1f(U.uVs,vs);}
function drawItems(list){
  for(let i=0;i<list.length;i++){const o=list[i],x=P.cx+o.u*P.rx,y=P.cy+o.v*P.ry,drag=ptr&&ptr.obj===o&&ptr.moved;
    let s=(o.grow<1?(1-Math.pow(1-o.grow,3)):1)*o.sz;if(drag)s*=1.08;const a=drag?.9:1,v=vi(o);
    if(o.k==='lotus'){const bx=x+Math.sin(T*.7+o.s)*2.5,by=y+Math.cos(T*.6+o.s*2)*2.5,rot=reduce?0:Math.sin(T*.5+o.s)*.03;
      if(o.st===0)spr('sprout',bx,by,s*(1.15+.45*o.g),rot*4+o.s,a,1);
      else{const ps=s*padK(o),R=PADR[v]/ITEMS.pad.r;spr('pad'+v,bx,by,ps,rot,a,1);
        if(o.st===3)spr('bud'+o.va,bx+R*5*ps,by-R*3*ps,ps*R*lerp(.7,1.25,o.g),o.s,a,1);
        else if(o.st===4){const open=lerp(.45,1,clamp((T-o.b0)/5,0,1))*(reduce?1:1+Math.sin(T*2.2+o.s)*.025);spr('lotusf'+o.va,bx+R*5*ps,by-R*3*ps,ps*open*R,0,a,1);}}}
    else if(o.k==='herb'){if(HERBS[o.va].under)continue;const sw=reduce?0:Math.sin(T*.9+o.s)*.025;
      if(o.st===0)spr('sprout2',x,y,s*(1.1+.5*o.g),o.s,a,1);
      else{const ls=s*(o.st===1?lerp(.45,1,o.g*(2-o.g)):1),rot=v*1.5708+sw;spr('hl'+HERBS[o.va].leaf,x,y,ls,rot,a,1);
        if(o.st===3)spr('hb'+o.va,x,y,ls*lerp(.35,.62,o.g),rot,a*lerp(.55,1,o.g),1);
        else if(o.st===4)spr('hb'+o.va,x,y,ls*lerp(.62,1,clamp((T-o.b0)/4,0,1)),rot,a,1);}}
    else if(o.k==='tree'){const ts=s*treeK(o),cn=TREES[o.va].can[SE],rot=(v-1.5)*.3;spr('mapleb0',x,y,ts,0,a,1);
      if(cn>=0){const sw=reduce?0:Math.sin(T*.6+o.s)*3;spr('cn'+cn,x+sw*ts,y+sw*.5*ts,ts,rot,a,1);}}
    else spr(o.k+v,x,y,s,0,a,1);}
}
function drawOverlays(){
  for(let i=0;i<items.length;i++){const o=items[i];if(o.k==='tree'&&o.st<2&&nowMs>o.w)spr('drop',P.cx+o.u*P.rx,P.cy+o.v*P.ry-70*treeK(o)*o.sz-12+Math.sin(T*3+o.s)*4,1.5,0,1,0);}
  for(let i=0;i<sparks.length;i++){const p=sparks[i],q=1-(T-p.t)/p.life;if(q>0)spr('spark',p.x,p.y,.6+q*.8,0,q,0);}
  for(let i=0;i<leaves.length;i++){const l=leaves[i],age=T-l.t,al=Math.min(1,age*2,(l.life-age));if(al>0)spr('leaf'+l.c,l.x,l.y,1,l.r,al,1);}
  if(night>.01){
    for(let i=0;i<items.length;i++){const o=items[i];if(o.k!=='lantern')continue;spr('glow',P.cx+o.u*P.rx,P.cy+o.v*P.ry,1+Math.sin(T*7+o.s)*.04+Math.sin(T*13+o.s)*.03,0,night,0);}
    for(let i=0;i<flies.length;i++){const f=flies[i];spr('fly',f.x,f.y,1,0,(.5+.5*Math.sin(T*2.2+f.p))*night,0);}
  }
}
function drawGL(list){
  gl.bindBuffer(gl.ARRAY_BUFFER,bBuf);gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,32,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,32,8);gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,16);
  gl.useProgram(PS);gl.uniform1i(PS.U.uT,2);gl.enable(gl.BLEND);
  if(fMipDirty){fMipDirty=false;gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texFA);gl.generateMipmap(gl.TEXTURE_2D);curTex=null;}
  // 1) 池底的柔影：小張離屏圖
  gl.bindFramebuffer(gl.FRAMEBUFFER,fboS);gl.viewport(0,0,sW_,sH_);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  setS(0,1,0);gl.uniform3f(PS.U.uSC,.016,.149,.173);
  useTex(texA);
  for(let i=0;i<list.length;i++){const o=list[i];if(o.k!=='lotus'||o.st===0)continue;const k=o.sz*padK(o);spr('pad'+vi(o),P.cx+o.u*P.rx+30*k,P.cy+o.v*P.ry+44*k,o.grow*.98*k,0,1,0);}
  useTex(texFA);for(let i=0;i<fish.length;i++){const f=fish[i];fishMesh(f,P.cx+f.u*P.rx+17,P.cy+f.v*P.ry+25);}
  flush();
  // 2) 水下層：柔影 + 魚
  gl.bindFramebuffer(gl.FRAMEBUFFER,fboU);gl.viewport(0,0,uW_,uH_);gl.clear(gl.COLOR_BUFFER_BIT);
  setS(0,0,0);useTex(texS);
  {const x0=cam.x,y0=cam.y,x1=cam.x+W/cam.z,y1=cam.y+H/cam.z;
   vx(x0,y0,0,1,.46,0,0,0);vx(x1,y0,1,1,.46,0,0,0);vx(x0,y1,0,0,.46,0,0,0);vx(x1,y0,1,1,.46,0,0,0);vx(x1,y1,1,0,.46,0,0,0);vx(x0,y1,0,0,.46,0,0,0);}
  useTex(texA);drawUnder();useTex(texFA);for(let i=0;i<fish.length;i++){const f=fish[i];fishMesh(f,P.cx+f.u*P.rx,P.cy+f.v*P.ry);}
  flush();
  // 3) 水面
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.disable(gl.BLEND);
  const pw=TIERS[tier].lq?PWL:PW,U=pw.U;gl.useProgram(pw);
  gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
  gl.uniform1i(U.uG,0);gl.uniform1i(U.uF,1);
  const n0=Math.max(0,ripples.length-10);for(let i=0;i<10;i++){const r=ripples[n0+i];ripBuf[i*4]=r?r.x:0;ripBuf[i*4+1]=r?r.y:0;ripBuf[i*4+2]=r?T-r.t:-1;ripBuf[i*4+3]=r?r.big:1;}
  gl.uniform4fv(U.uR,ripBuf);gl.uniform2f(U.uW,W,H);gl.uniform2f(U.uCam,cam.x,cam.y);gl.uniform2f(U.uView,W/cam.z,H/cam.z);gl.uniform4f(U.uP,P.cx,P.cy,P.rx,P.ry);
  gl.uniform1f(U.uT,reduce?0:T);gl.uniform1f(U.uN,night);gl.uniform1f(U.uLive,.6+.4*live);gl.uniform1f(U.uWq,murk);{const q=STINT[SE];gl.uniform4f(U.uSe,q[0],q[1],q[2],q[3]);}gl.uniform1fv(U.uB,Bf);gl.uniform3f(U.uH,HB[0],HB[1],HB[2]);gl.uniform2f(U.uMoon,P.cx-P.rx*.25,P.cy-P.ry*.3);
  const r0=Math.min(cv.width,cv.height)*.45,r1=Math.hypot(cv.width,cv.height)*.56;
  gl.uniform2f(U.uRes,cv.width,cv.height);gl.uniform2f(U.uVg,r0,r1);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  // 4) 水面上與岸上的物件：整批貼圖
  gl.bindBuffer(gl.ARRAY_BUFFER,bBuf);gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,32,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,32,8);gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,16);
  gl.useProgram(PS);gl.enable(gl.BLEND);setS(night,0,.34);gl.uniform2f(PS.U.uRes,cv.width,cv.height);gl.uniform2f(PS.U.uVg,r0,r1);
  useTex(texA);drawItems(list);visDraw();drawOverlays();flush();
}
// 備援：沒有 WebGL 時用 2D 貼圖，沒有水波效果
function draw2D(list){
  const m=sc*dpr*cam.z;g2.setTransform(m,0,0,m,-cam.x*m,-cam.y*m);
  g2.drawImage(ground,0,0,W,H);
  g2.save();pondPath(g2,1);g2.clip();
  g2.globalAlpha=.3;g2.fillStyle='#04262c';for(let i=0;i<list.length;i++){const o=list[i];if(o.k!=='lotus'||o.st===0)continue;const k=o.sz*padK(o);g2.beginPath();g2.arc(P.cx+o.u*P.rx+30*k,P.cy+o.v*P.ry+44*k,padR(o)*o.grow*k,0,TAU);g2.fill();}
  g2.globalAlpha=1;drawUnder();for(let i=0;i<fish.length;i++){const f=fish[i];fishMesh(f,P.cx+f.u*P.rx,P.cy+f.v*P.ry);}
  for(const r of ripples){const age=T-r.t;for(let i=0;i<3;i++){const a=age-i*.28;if(a<=0)continue;const rad=a*95*r.big+6,al=Math.max(0,1-a/(2.6*r.big))*.5;if(al<=0)continue;
    g2.lineWidth=3-i*.6;g2.strokeStyle='rgba(255,255,255,'+al+')';g2.beginPath();g2.arc(r.x,r.y,rad,0,TAU);g2.stroke();}}
  g2.restore();
  drawItems(list);visDraw();
  if(night>.01){g2.fillStyle='rgba(8,19,51,'+(.68*night)+')';g2.fillRect(cam.x,cam.y,W/cam.z,H/cam.z);}
  drawOverlays();
}

/* ---------- 聲音 ---------- */
let ac=null,master=null,wet=null,cricketTimer=0;
const SCALE=[293.66,329.63,392,440,493.88,587.33,659.25,783.99,880,987.77,1174.66];
function audio(){
  if(ac)return ac;const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;
  try{ac=new A();}catch(e){return null;}
  master=ac.createGain();master.gain.value=muted?0:1;master.connect(ac.destination);
  const dl=ac.createDelay(1);dl.delayTime.value=.31;const fb=ac.createGain();fb.gain.value=.36;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2200;
  wet=ac.createGain();wet.gain.value=.5;wet.connect(dl);dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(master);
  const len=ac.sampleRate*3,buf=ac.createBuffer(1,len,ac.sampleRate),ch=buf.getChannelData(0);let b=0;
  for(let i=0;i<len;i++){b=b*.97+(Math.random()*2-1)*.03;ch[i]=b*6;}
  const src=ac.createBufferSource();src.buffer=buf;src.loop=true;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=700;bp.Q.value=.5;
  const ng=ac.createGain();ng.gain.value=.045;const lfo=ac.createOscillator();lfo.frequency.value=.13;const lg=ac.createGain();lg.gain.value=.02;
  lfo.connect(lg);lg.connect(ng.gain);src.connect(bp);bp.connect(ng);ng.connect(master);src.start();lfo.start();
  return ac;
}
function tone(freq,vol,dur,type){
  if(!audio())return;if(ac.state==='suspended')ac.resume().catch(()=>{});
  const t=ac.currentTime,o=ac.createOscillator(),o2=ac.createOscillator(),gn=ac.createGain(),g2=ac.createGain();
  o.type=type||'sine';o.frequency.value=freq;o2.type='sine';o2.frequency.value=freq*2.01;g2.gain.value=.22;
  gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(vol,t+.008);gn.gain.exponentialRampToValueAtTime(.0005,t+dur);
  o.connect(gn);o2.connect(g2);g2.connect(gn);gn.connect(master);gn.connect(wet);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05);
}
function plop(){
  if(!audio())return;const t=ac.currentTime,o=ac.createOscillator(),gn=ac.createGain();
  o.frequency.setValueAtTime(820,t);o.frequency.exponentialRampToValueAtTime(260,t+.09);
  gn.gain.setValueAtTime(.09,t);gn.gain.exponentialRampToValueAtTime(.0005,t+.14);o.connect(gn);gn.connect(master);o.start(t);o.stop(t+.16);
}
function tok(){tone(196,.1,.25,'triangle');}
function cricket(){
  if(!ac||muted||night<.6)return;const t=ac.currentTime,o=ac.createOscillator(),gn=ac.createGain();o.frequency.value=4100+Math.random()*500;
  gn.gain.value=0;for(let i=0;i<4;i++){gn.gain.setValueAtTime(.012,t+i*.07);gn.gain.setValueAtTime(0,t+i*.07+.035);}
  o.connect(gn);gn.connect(master);o.start(t);o.stop(t+.3);
}


/* ---------- 互動 ---------- */
function ripple(x,y,big,lure){ripples.push({x,y,t:T,big:big||1,lure:!!lure});if(ripples.length>40)ripples.shift();}
let toastTimer=0;
function toast(msg,ms){const el=$('toast');el.textContent=msg;el.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('on'),ms||2200);}
function zoneOK(k,x,y,o){if(k==='herb'&&o)return !herbZone(o.va,x,y);const z=ITEMS[k].zone,d=depth(x,y);if(z==='water')return d>.09;if(z==='land')return d<-.05;return true;}
function hitItem(x,y){
  const list=sorted();
  for(let i=list.length-1;i>=0;i--){const o=list[i],[ox,oy]=toW(o.u,o.v),R=o.k==='tree'?Math.max(30,60*treeK(o)):o.k==='herb'?(o.st===0?30:44):o.k==='lotus'?(o.st===0?30:padR(o)*padK(o)):ITEMS[o.k].r;if(Math.hypot(x-ox,y-oy)<R*o.sz+8)return o;}
  return null;
}
function hitFish(x,y){for(const f of fish){const[fx,fy]=toW(f.u,f.v);if(Math.hypot(x-fx,y-fy)<f.len*.36)return f;}return null;}
function place(k,x,y){
  if(items.length>=160){toast('庭園已經擺滿了，先收回一些吧');return;}
  const[u,v]=toUV(x,y),pre=k.slice(0,4),va=+k.slice(4),base=()=>({u,v,s:Math.random()*1e6|0,sz:1,va,st:0,g:0,w:0,lt:Date.now(),b0:-99,grow:0});
  if(pre==='seed'){
    if(G.seeds[va]<1){toast('這種蓮子用完了，等花開收成就有');tool='hand';syncUI();return;}
    if(depth(x,y)<=.09){toast('蓮子要種在水裡');return;}
    for(const o of items)if(o.k==='lotus'){const[ox,oy]=toW(o.u,o.v);if(Math.hypot(ox-x,oy-y)<70){toast('這裡太擠了，換個位置');return;}}
    G.seeds[va]--;items.push(Object.assign(base(),{k:'lotus'}));
    ripple(x,y,1);plop();if(G.seeds[va]<1)tool='hand';save();syncUI();return;}
  if(pre==='herb'||pre==='tree'){const inv=pre==='herb'?G.hs:G.ts,nm=(pre==='herb'?HERBS:TREES)[va].name;
    if(inv[va]<1){toast(nm+'用完了，種子店可以用花瓣換');tool='hand';syncUI();return;}
    {const zm=pre==='herb'?herbZone(va,x,y):(depth(x,y)>=-.05?'要種在岸上':'');if(zm){toast(nm+zm);return;}}
    for(const o of items)if(o.k===pre){const[ox,oy]=toW(o.u,o.v);if(Math.hypot(ox-x,oy-y)<(pre==='herb'?55:120)){toast('這裡太擠了，換個位置');return;}}
    inv[va]--;items.push(Object.assign(base(),{k:pre}));tok();
    if(pre==='tree'){G.dt[va]=1;toast('種下'+nm+'苗了。點它澆水，樹才會長',3000);}
    else if(HERBS[va].se>=0&&HERBS[va].se!==SE)toast(nm+'會先長葉子，等到'+SEAS[HERBS[va].se]+'天才開花',3000);
    if(inv[va]<1)tool='hand';save();syncUI();return;}
  if(!zoneOK(k,x,y)){toast(ITEMS[k].name+(ITEMS[k].zone==='water'?'要放在水面上':'要放在岸上'));return;}
  if(G.petals<COST[k]){toast(ITEMS[k].name+'要 '+COST[k]+' 片花瓣，收成就有');return;}
  G.petals-=COST[k];G.dd[k]=1;items.push(Object.assign(base(),{k,b0:T}));
  if(depth(x,y)>0){ripple(x,y,1);plop();}else tok();
  if(G.petals<COST[k])tool='hand';save();syncUI();
}
let ptr=null,pinch=null,hold=false;const pts=new Map();
function pos(e){const r=cv.getBoundingClientRect();return[cam.x+(e.clientX-r.left)/(sc*cam.z),cam.y+(e.clientY-r.top)/(sc*cam.z)];}
function cancelPtr(){if(ptr&&ptr.obj&&ptr.moved){ptr.obj.u=ptr.ou;ptr.obj.v=ptr.ov;}ptr=null;}
function bindInput(){
cv.addEventListener('pointerdown',e=>{
  audio();if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});
  pts.set(e.pointerId,[e.clientX,e.clientY]);try{cv.setPointerCapture(e.pointerId);}catch(_){}
  if(pts.size===2){cancelPtr();hold=true;const a=[...pts.values()];pinch={d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])||1,z:cam.z,mx:(a[0][0]+a[1][0])/2,my:(a[0][1]+a[1][1])/2,cx:cam.x,cy:cam.y};return;}
  if(pts.size>2||hold)return;
  const[x,y]=pos(e);ptr={id:e.pointerId,x0:x,y0:y,x,y,sx:e.clientX,sy:e.clientY,cx:cam.x,cy:cam.y,moved:false,obj:tool==='hand'?hitItem(x,y):null};
  if(ptr.obj){ptr.ou=ptr.obj.u;ptr.ov=ptr.obj.v;const[ox,oy]=toW(ptr.obj.u,ptr.obj.v);ptr.dx=ox-x;ptr.dy=oy-y;}
});
cv.addEventListener('pointermove',e=>{
  if(pts.has(e.pointerId))pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pinch&&pts.size>=2){const a=[...pts.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])||1,mx=(a[0][0]+a[1][0])/2,my=(a[0][1]+a[1][1])/2;
    const wx=pinch.cx+pinch.mx/(sc*pinch.z),wy=pinch.cy+pinch.my/(sc*pinch.z);
    cam.z=clamp(pinch.z*d/pinch.d,1,2.8);cam.x=wx-mx/(sc*cam.z);cam.y=wy-my/(sc*cam.z);clampCam();syncUI();return;}
  if(!ptr||e.pointerId!==ptr.id)return;
  if(!ptr.moved&&Math.hypot(e.clientX-ptr.sx,e.clientY-ptr.sy)>8){ptr.moved=true;if(ptr.obj)sel=null;ptr.pan=!ptr.obj&&cam.z>1.01;}
  if(ptr.pan){cam.x=ptr.cx-(e.clientX-ptr.sx)/(sc*cam.z);cam.y=ptr.cy-(e.clientY-ptr.sy)/(sc*cam.z);clampCam();return;}
  const[x,y]=pos(e);ptr.x=x;ptr.y=y;
  if(ptr.moved&&ptr.obj){[ptr.obj.u,ptr.obj.v]=toUV(x+ptr.dx,y+ptr.dy);}
  else if(ptr.moved&&tool==='hand'&&depth(x,y)>.03&&(!ptr.lastR||Math.hypot(x-ptr.lastR[0],y-ptr.lastR[1])>60)){ripple(x,y,.6);ptr.lastR=[x,y];}
});
function up(e){
  pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(pts.size===0&&hold){hold=false;ptr=null;return;}
  if(!ptr||e.pointerId!==ptr.id)return;const p=ptr;ptr=null;const x=p.x,y=p.y;
  if(p.pan)return;
  if(p.obj&&p.moved){const[ox,oy]=toW(p.obj.u,p.obj.v);
    if(!zoneOK(p.obj.k,ox,oy,p.obj)){const q=p.obj,m=q.k==='herb'?HERBS[q.va].name+herbZone(q.va,ox,oy):ITEMS[q.k].name+(ITEMS[q.k].zone==='water'?'要放在水面上':'要放在岸上');q.u=p.ou;q.v=p.ov;toast(m);}
    else{if(depth(ox,oy)>0){ripple(ox,oy,1);plop();}else tok();save();}
    return;}
  if(p.moved)return;
  if(tool!=='hand'){place(tool,x,y);return;}
  if(p.obj){const o=p.obj;if((o.k==='lotus'||o.k==='herb')&&o.st===4){sel=null;harvest(o);return;}
    if(o.k==='tree'&&o.st<2&&Date.now()>o.w){sel=null;waterTree(o);return;}sel=sel===o?null:o;return;}
  if(visTap(x,y))return;
  const f=hitFish(x,y);
  if(f&&depth(x,y)>0){sel=sel===f?null:f;ripple(x,y,.7);return;}
  sel=null;
  if(depth(x,y)>.02){
    ripple(x,y,1.5,true);plop();const[u,v]=toUV(x,y);G.bank=Math.min(bankCap(),G.bank+20);
    const idx=clamp(Math.round((u*.5+.5)*6+(.5-v*.5)*4),0,SCALE.length-1);tone(SCALE[idx],.13,2.6);
    for(const q of fish){const[fx,fy]=toW(q.u,q.v);if(Math.hypot(fx-x,fy-y)<80){q.boost=1;q.a=Math.atan2(fy-y,fx-x);}}
  }
}
cv.addEventListener('pointerup',up);
cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(pts.size===0)hold=false;cancelPtr();});
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,cam.z*Math.exp(-e.deltaY*.0016));},{passive:false});
}
$('bZoom').addEventListener('click',()=>{if(cam.z>1.05)zoomAt(vw/2,vh/2,1);else{cam.z=1.9;cam.x=P.cx-W/3.8;cam.y=P.cy-H/3.8;clampCam();syncUI();}});
const SZ=[.8,1,1.25];
$('aVar').addEventListener('click',()=>{if(!sel||sel.len)return;sel.s=(vi(sel)+1)%VAR[sel.k].length;save();});
$('aSize').addEventListener('click',()=>{if(!sel||sel.len)return;sel.sz=SZ[(SZ.indexOf(sel.sz)+1)%3];save();});
$('aDel').addEventListener('click',()=>{
  if(!sel)return;
  if(sel.len){freeSlot(sel);fish=fish.filter(f=>f!==sel);toast('放生了。池塘夠好，還會有魚游來');}
  else{items=items.filter(o=>o!==sel);if(sel.k==='lotus'){G.seeds[sel.va]++;toast('收回一顆'+LOTUS[sel.va].name+'蓮子');}else if(sel.k==='herb'){G.hs[sel.va]++;toast('收回一顆'+HERBS[sel.va].name+'種子');}else if(sel.k==='tree'){G.ts[sel.va]++;toast('收回'+TREES[sel.va].name+'，會變回樹苗');}else{G.petals+=COST[sel.k];toast('收回'+ITEMS[sel.k].name+'，花瓣 +'+COST[sel.k]);}}
  sel=null;save();syncUI();
});


let sCache=[],sLen=-1,sDrag=false;
function sorted(){
  const d=!!(ptr&&ptr.obj&&ptr.moved);
  if(items.length!==sLen||d||sDrag||sDirty){
    sCache=items.filter(o=>ORDER[o.k]===undefined).concat(items.filter(o=>ORDER[o.k]!==undefined).sort((a,b)=>ORDER[a.k]-ORDER[b.k]||a.v-b.v));
    sLen=items.length;sDirty=false;}
  sDrag=d;return sCache;
}

/* ---------- 介面 ---------- */
const mk=(t,cls,txt)=>{const e=document.createElement(t);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
function thumb(k,known){const c=document.createElement('canvas');c.width=c.height=132;const x=c.getContext('2d');x.scale(1.5,1.5);icon(x,k);
  if(!known){x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-in';x.fillStyle='rgba(243,239,228,.2)';x.fillRect(0,0,132,132);}return c;}
let traySig='';
function trayDefs(){
  const d=[['hand','觸碰'],['shop','種子店']];
  LOTUS.forEach((L,i)=>{if(L.src==='shop'?G.own[L.id]:G.dl[i])d.push(['seed'+i,L.name]);});
  HERBS.forEach((h,i)=>{if(G.hs[i]>0||tool==='herb'+i)d.push(['herb'+i,h.name]);});
  TREES.forEach((t,i)=>{if(G.ts[i]>0||tool==='tree'+i)d.push(['tree'+i,t.name+'苗']);});
  d.push([null]);DECOR.forEach(k=>d.push([k,ITEMS[k].name]));return d;
}
function buildTray(){
  const tray=$('tray'),defs=trayDefs();tray.textContent='';traySig=defs.map(d=>d[0]).join();
  defs.forEach((d,i)=>{
    if(!d[0]||i===2)tray.appendChild(mk('div','sep'));
    if(!d[0])return;
    const b=mk('button','chip');b.dataset.k=d[0];b.setAttribute('aria-pressed',d[0]===tool);
    const sub=mk('span','sub',d[0]==='hand'||d[0]==='shop'?'\u00a0':'');sub.id='sub_'+d[0];b.append(thumb(d[0],true),mk('span',null,d[1]),sub);
    b.addEventListener('click',()=>{audio();
      if(d[0]==='shop'){shopSheet();return;}
      tool=tool===d[0]?'hand':d[0];sel=null;syncUI();
      if(tool==='hand')return;
      if(COST[tool])toast(G.petals<COST[tool]?d[1]+'要 '+COST[tool]+' 片花瓣，收成就有':'點畫面擺放'+d[1]+'，再點一次圖示回到觸碰',2200);
      else toast(tool.slice(0,4)==='seed'?'點水面種下'+d[1]:'點岸上種下'+d[1],2200);});
    tray.appendChild(b);
  });
}
function trayLabels(){
  if(trayDefs().map(d=>d[0]).join()!==traySig)buildTray();
  const cnt=(id,n)=>{const e=$('sub_'+id);if(e){e.textContent='×'+n;e.parentNode.classList.toggle('dim',n<1);}};
  LOTUS.forEach((L,i)=>cnt('seed'+i,G.seeds[i]));HERBS.forEach((h,i)=>cnt('herb'+i,G.hs[i]));TREES.forEach((t,i)=>cnt('tree'+i,G.ts[i]));
  DECOR.forEach(k=>{const e=$('sub_'+k);if(e){e.textContent=COST[k]+' 瓣';e.parentNode.classList.toggle('dim',G.petals<COST[k]);}});
}
function hud(){
  const cap=bankCap(),s=Math.ceil(G.bank);$('hbar').style.width=Math.round(clamp(G.bank/cap,0,1)*100)+'%';
  $('hse').textContent=SEAS[SE]+' '+seasonDay()+'/7';
  $('hwt').textContent=G.bank>0?(s/60|0)+':'+('0'+s%60).slice(-2):'靜止';$('hpt').textContent='花瓣 '+G.petals;$('hfi').textContent='錦鯉 '+fish.length+'　水'+wqName();
  let tip='',n=0,bloom=0,grow=0,dry=0;
  for(const o of items){if(o.k==='lotus'||o.k==='herb'){n++;if(o.st===4)bloom++;else if(!(o.st===2&&!canBud(o)))grow++;}else if(o.k==='tree'&&o.st<2&&nowMs>o.w)dry++;}
  if(!n)tip=G.seeds.some(q=>q>0)?'選下面的蓮子，種進水裡':'';
  else if(bloom)tip='花開了，點它收成';
  else if(G.bank<=0&&grow)tip='水靜下來了。點點水面，花才會繼續長';
  else if(dry)tip='樹苗乾了，點它澆水';
  const el=$('tip');if(el.textContent!==tip){el.textContent=tip;el.style.display=tip?'block':'none';}
}
function infoOf(o){
  if(o.len)return KOI[o.k].name;
  if(o.k==='lotus')return LOTUS[o.va].name+'・'+STAGE[o.st]+(o.st===2&&SE===3?'（冬天休眠）':'');
  if(o.k==='herb'){const h=HERBS[o.va];return h.name+'・'+HSTAGE[o.st]+(o.st===2&&h.se>=0&&h.se!==SE?'（'+SEAS[h.se]+'天開花）':'');}
  if(o.k==='tree'){const left=o.w-Date.now();return TREES[o.va].name+'・'+TSTAGE[o.st]+(o.st<2?(left>0?'（已澆水，還有 '+Math.max(1,Math.round(left/3600e3))+' 小時）':'（乾了）'):'');}
  return ITEMS[o.k].name;
}
// 每半秒左右跑一次：季節、日夜、樹、介面文字
function tick(){
  nowMs=Date.now();const se=season();if(se!==SE){SE=se;toast(SEAS[SE]+'天到了',3200);}
  const n=calcNight();if(n!==nightOn){nightOn=n;syncUI();}
  treeTick();hud();if(sel)$('aInfo').textContent=infoOf(sel);
}
function openSheet(title,build){$('shT').textContent=title;const b=$('shB');b.textContent='';build(b);$('sheet').classList.add('on');}
function closeSheet(){$('sheet').classList.remove('on');}
function shopSheet(){openSheet('種子店　花瓣 '+G.petals,b=>{
  const sec=(t,rows)=>{b.appendChild(mk('h3',null,t));const g=mk('div','grid');rows.forEach(r=>{const c=mk('div','cell'),bt=mk('button','buy',r[3]+' 瓣');bt.disabled=G.petals<r[3];
    bt.addEventListener('click',()=>{if(G.petals<r[3])return;G.petals-=r[3];r[4][r[5]]++;tone(SCALE[5],.06,1.2);save();syncUI();shopSheet();});
    c.append(thumb(r[0],true),mk('b',null,r[1]),mk('small',null,r[2]),bt);g.appendChild(c);});b.appendChild(g);};
  b.appendChild(mk('p','note','用收成得到的花瓣換種子。草花只在自己的季節開花，其他季節會先長葉子等著。現在是'+SEAS[SE]+'天。'));
  sec('草花與水生植物',HERBS.map((h,i)=>['herb'+i,h.name,hSe(h)+'　有 '+G.hs[i],HPRICE,G.hs,i,h]).filter(r=>!r[6].gift||G.dh[r[5]]||G.hs[r[5]]>0));
  sec('樹苗',TREES.map((t,i)=>['tree'+i,t.name,t.hint+'　有 '+G.ts[i],TPRICE,G.ts,i]));});}
function bookSheet(){openSheet('圖鑑',b=>{
  let got=0,all=0;
  const sec=(t,rows)=>{b.appendChild(mk('h3',null,t));const g=mk('div','grid');rows.forEach(r=>{all++;if(r[2])got++;const c=mk('div','cell');c.append(thumb(r[0],r[2]),mk('b',null,r[2]?r[1]:'？？？'),mk('small',null,r[3]));g.appendChild(c);});b.appendChild(g);};
  sec('蓮花',LOTUS.map((L,i)=>['seed'+i,L.name,!!G.dl[i],L.hint,L]).filter(r=>r[4].src!=='shop'));
  sec('草花',HERBS.map((h,i)=>['herb'+i,h.name,!!G.dh[i],hSe(h)+(h.gift?'，'+h.gift:'')]));
  sec('樹',TREES.map((t,i)=>['tree'+i,t.name,!!G.dt[i],t.hint]));
  sec('錦鯉',Object.keys(KOI).map(k=>[k,KOI[k].name,!!G.dk[k],KHINT[k]]));
  sec('庭園擺設',DECOR.map(k=>[k,ITEMS[k].name,!!G.dd[k],COST[k]+' 片花瓣']));
  bookExtra(sec,b);
  $('shT').textContent='圖鑑　'+got+' / '+all;});}
function pondSheet(){openSheet('池塘',b=>{
  b.appendChild(mk('h3',null,'形狀'));let o=mk('div','opts');
  SHAPES.forEach((S,i)=>{const bt=mk('button','opt');bt.setAttribute('aria-pressed',i===pond.shape);const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');
    x.translate(48,48);const rx=30*(S.round?1:.82)*(S.kx||1),ry=30*(S.round?1:1.12)*(S.ky||1);x.beginPath();for(let q=0;q<=64;q++){const a=q/64*TAU,r=blobOf(S,a);x.lineTo(Math.cos(a)*rx*r,Math.sin(a)*ry*r);}x.closePath();
    x.fillStyle='#4f9aa0';x.fill();x.strokeStyle='rgba(214,204,176,.9)';x.lineWidth=4;x.stroke();
    bt.append(c,mk('span',null,S.n));bt.addEventListener('click',()=>{if(i!==pond.shape){setPond(i,pond.size);pondSheet();}});o.appendChild(bt);});
  b.appendChild(o);b.appendChild(mk('h3',null,'大小'));o=mk('div','opts');
  SIZEN.forEach((n,i)=>{const bt=mk('button','opt',n);bt.setAttribute('aria-pressed',i===pond.size);bt.addEventListener('click',()=>{if(i!==pond.size){setPond(pond.shape,i);pondSheet();}});o.appendChild(bt);});
  b.appendChild(o);b.appendChild(mk('p','note','換形狀或大小時，池裡和岸上的東西會跟著搬到對應的位置，不會不見。'));
  // 試玩用：正式版會拿掉
  b.appendChild(mk('h3',null,'試玩用（正式版會拿掉）'));o=mk('div','opts');
  SEAS.forEach((n,i)=>{const bt=mk('button','opt',n);bt.setAttribute('aria-pressed',i===SE);bt.addEventListener('click',()=>{G.so=(G.so|0)+i-SE;SE=season();save();syncUI();pondSheet();toast('切到'+SEAS[SE]+'天（試玩用）');});o.appendChild(bt);});
  const ff=mk('button','opt','樹快轉一天');ff.addEventListener('click',()=>{const now=Date.now();for(const q of items)if(q.k==='tree'&&q.st<2){q.w=Math.max(q.w,now);q.lt-=86400e3;}treeTick();save();syncUI();toast('樹長了一天（試玩用）');});o.appendChild(ff);
  b.appendChild(o);
  const rs=mk('button','wide','重新開始（清空池塘與圖鑑）');rs.addEventListener('click',()=>{closeSheet();$('dialog').classList.add('on');});b.appendChild(rs);});}
function icon(c,k){
  c.translate(44,44);
  if(iconExtra(c,k))return;
  if(k==='hand'){for(let i=0;i<3;i++){c.strokeStyle='rgba(243,239,228,'+(.9-i*.28)+')';c.lineWidth=3;c.beginPath();c.ellipse(0,2,9+i*11,7+i*8,0,0,TAU);c.stroke();}return;}
  if(k.slice(0,4)==='seed'){c.scale(.95,.95);drawLotusFlower(c,ITEMS.pad.r,+k.slice(4));return;}
  if(k.slice(0,4)==='herb'){const i=+k.slice(4);c.scale(.66,.66);drawLeafClump(c,HERBS[i].leaf);drawBlooms(c,i);return;}
  if(k.slice(0,4)==='tree'){const t=TREES[+k.slice(4)];c.scale(.24,.24);drawMapleBase(c,1);drawCanopy(c,t.icon+1,CANP[t.icon],CANR[t.icon]);return;}
  if(k==='shop'){c.fillStyle='#cdb78a';c.beginPath();c.moveTo(-17,-8);c.quadraticCurveTo(-26,24,0,26);c.quadraticCurveTo(26,24,17,-8);c.closePath();c.fill();
    c.fillStyle='#b39b6c';c.beginPath();c.moveTo(-13,-22);c.lineTo(13,-22);c.lineTo(17,-8);c.lineTo(-17,-8);c.closePath();c.fill();c.strokeStyle='#7a4a2a';c.lineWidth=3;c.beginPath();c.moveTo(-18,-8);c.lineTo(18,-8);c.stroke();
    c.fillStyle='#5b8f3a';c.beginPath();c.ellipse(-4,8,7,4,-.6,0,TAU);c.fill();c.beginPath();c.ellipse(5,7,7,4,.6,0,TAU);c.fill();return;}
  if(KOI[k]){const f={k,spots:KOI[k].spots.length?[{t:.1,o:.3,r:1.3,c:0,a:1,e:.8},{t:.42,o:-.4,r:1.4,c:KOI[k].spots.length-1,a:2,e:.7},{t:.7,o:.2,r:1,c:0,a:.4,e:.9}]:[]};c.rotate(-.6);c.translate(8,0);drawFishFlat(c,f,66);return;}
  const s={pad:.52,lotus:.5,rock:.62,step:.74,moss:.66,flower:.74,lantern:.74,maple:.24}[k];c.scale(s,s);
  if(k==='pad')drawPadLeaf(c,3);
  else if(k==='lotus'){drawPadLeaf(c,3);c.translate(PADR[0]*.08,-PADR[0]*.04);c.scale(PADR[0]/ITEMS.pad.r,PADR[0]/ITEMS.pad.r);drawLotusFlower(c,ITEMS.pad.r);}
  else if(k==='rock')stone(c,ITEMS.rock.r,4,true);else if(k==='step')drawStep(c,2);else if(k==='moss')drawMoss(c,5);
  else if(k==='flower')drawFlower(c,5);else if(k==='lantern')drawLantern(c,1);else{drawMapleBase(c,1);drawCanopy(c,1);}
}
function syncUI(){
  document.querySelectorAll('.chip').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===tool));
  $('bNight').setAttribute('aria-pressed',nightOn);$('bSound').setAttribute('aria-pressed',!muted);$('wav').style.display=muted?'none':'';
  trayLabels();hud();$('bZoom').setAttribute('aria-pressed',cam.z>1.05);
}
$('bNight').addEventListener('click',()=>{audio();if(G.dn===0){const n=cycNight();G.dn=n?2:1;toast(n?'先看一下白天。再點一次回到自動日夜':'先看一下夜景。再點一次回到自動日夜',2800);}else{G.dn=0;toast('日夜回到自動輪替（白天 90 分鐘、夜晚 30 分鐘）',2800);}nightOn=calcNight();save();syncUI();});
$('bSound').addEventListener('click',()=>{muted=!muted;audio();if(master)master.gain.value=muted?0:1;save();syncUI();});
$('bBook').addEventListener('click',bookSheet);$('bPond').addEventListener('click',pondSheet);$('shX').addEventListener('click',closeSheet);
$('sheet').addEventListener('click',e=>{if(e.target===$('sheet'))closeSheet();});
$('dNo').addEventListener('click',()=>$('dialog').classList.remove('on'));
$('dYes').addEventListener('click',()=>{$('dialog').classList.remove('on');apply(starter());if(master)master.gain.value=1;save();toast('回到空池塘了。選下面的蓮子，種進水裡',3200);});

/* ---------- 幀率與自動畫質 ---------- */
const NS=120,sDt=new Float32Array(NS),sCpu=new Float32Array(NS),sTmp=new Float32Array(NS);let si=0,sFill=0,fpsOn=location.hash==='#fps',aAcc=0,aCnt=0,strikes=0,tReal=0;
function stats(){
  const n=sFill||1;let a=0,c=0,mx=0;for(let i=0;i<n;i++){a+=sDt[i];c+=sCpu[i];if(sDt[i]>mx)mx=sDt[i];sTmp[i]=sDt[i];}
  const srt=sTmp.subarray(0,n);srt.sort();
  return{fps:1000/(a/n),avg:a/n,p99:srt[Math.min(n-1,Math.floor(n*.99))],max:mx,cpu:c/n,tier,mode:qMode,gl:!!gl};
}
function showFps(){const el=$('fps');el.style.display=fpsOn?'block':'none';}
function fpsText(){const s=stats();$('fps').textContent=Math.round(s.fps)+' fps　最慢 '+s.max.toFixed(0)+'ms　運算 '+s.cpu.toFixed(1)+'ms　畫質 '+(gl?TIERS[tier].n:'備援')+(qMode==='auto'?'（自動）':'（手動）');}
$('brand').addEventListener('click',()=>{fpsOn=!fpsOn;showFps();fpsText();});
$('fps').addEventListener('click',()=>{
  if(qMode==='auto'){qMode='manual';tier=0;}else if(tier<2)tier++;else{qMode='auto';tier=0;strikes=0;}
  saveQ();resize();fpsText();toast('畫質：'+(qMode==='auto'?'自動':TIERS[tier].n));});
window.__pond={stats,setTier:(t)=>{qMode='manual';tier=t;resize();}};
if(location.hash==='#dev')Object.assign(window.__pond,{ff:s=>{G.bank+=s;const d=offline(s);syncUI();return d;},state:()=>({G,items,fish,pond,AH,tool}),setPond,give:n=>{G.petals+=n;syncUI();},koi:()=>koiTry(false),w:(u,v)=>{const k=sc*cam.z;return[(P.cx+u*P.rx-cam.x)*k,(P.cy+v*P.ry-cam.y)*k];}});

/* ---------- 每一幀 ---------- */
let last=0,saveT=0,selShown=null,hudN=0;
function frame(ms){
  requestAnimationFrame(frame);
  // 幀率上限：高更新率的螢幕（120Hz）隔一幀畫一次，省電也不發燙
  if(last&&ms/1000-last<.010)return;
  const now=ms/1000,raw=last?now-last:.016;last=now;const dt=Math.min(.05,raw);T+=dt;tReal+=raw;
  const c0=performance.now();
  night+=clamp((nightOn?1:0)-night,-dt*.9,dt*.9);
  for(let i=0;i<fish.length;i++)stepFish(fish[i],dt);
  elapse(dt,false);visAnim(dt);
  live+=((G.bank>0?1:0)-live)*Math.min(1,dt*1.5);
  for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];if(T-p.t>=p.life){sparks.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-dt*2;p.vy*=1-dt*2;}
  if((saveT+=raw)>6){saveT=0;save();}
  if(++hudN>=30){hudN=0;tick();}
  for(let i=0;i<items.length;i++){const o=items[i];if(o.grow<1)o.grow=Math.min(1,o.grow+dt*2.2);}
  while(ripples.length&&T-ripples[0].t>=8)ripples.shift();
  if(fish.length&&Math.random()<dt*.22){const f=fish[Math.random()*fish.length|0];ripple(P.cx+f.u*P.rx,P.cy+f.v*P.ry,.5);}
  if(!reduce&&leaves.length<26)for(let i=0;i<items.length;i++){const o=items[i];if(o.k!=='tree'||o.st<1||leaves.length>=26)continue;const lc=leafOf(o);if(lc<0||Math.random()>=dt*.5)continue;const a=Math.random()*TAU,d=Math.random()*120*treeK(o);
    leaves.push({x:P.cx+o.u*P.rx+Math.cos(a)*d,y:P.cy+o.v*P.ry+Math.sin(a)*d,vx:22+Math.random()*26,vy:14+Math.random()*20,r:Math.random()*TAU,t:T,life:9+Math.random()*10,c:lc,land:2+Math.random()*3,wet:0});}
  for(let i=leaves.length-1;i>=0;i--){const l=leaves[i],age=T-l.t;if(age>=l.life){leaves.splice(i,1);continue;}
    if(age<l.land){l.x+=(l.vx+Math.sin(T*2+l.r)*18)*dt;l.y+=l.vy*dt;l.r+=dt*1.5;}
    else if(depth(l.x,l.y)>0){l.x+=Math.sin(T*.4+l.r)*4*dt;l.y+=Math.cos(T*.3+l.r)*3*dt;l.r+=dt*.1;if(!l.wet){l.wet=1;ripple(l.x,l.y,.35);}}}
  if(night>.3&&flies.length<16&&hasVis('firefly'))flies.push({x:Math.random()*W,y:Math.random()*H,p:Math.random()*9,a:Math.random()*TAU});
  if(night<.05||(flies.length&&!hasVis('firefly')))flies.length=0;
  for(let i=0;i<flies.length;i++){const f=flies[i];f.a+=(Math.random()-.5)*dt*4;f.x+=Math.cos(f.a)*26*dt;f.y+=Math.sin(f.a)*26*dt;
    if(f.x<0||f.x>W||f.y<0||f.y>H)f.a=Math.atan2(P.cy-f.y,P.cx-f.x);}
  if(night>.6&&(cricketTimer-=dt)<0){cricketTimer=1.2+Math.random()*3;cricket();}

  const list=sorted();
  if(gl){if(!glLost)drawGL(list);}else draw2D(list);

  // 選取圈與操作列（用網頁元素，不佔繪圖）
  const rm=$('act'),ring=$('ring');
  if(sel&&(items.includes(sel)||fish.includes(sel))){
    if(selShown!==sel){selShown=sel;const it=!sel.len;$('aInfo').textContent=infoOf(sel);$('aVar').style.display=it&&VAR[sel.k].length>1?'':'none';$('aSize').style.display=it?'':'none';$('aDel').textContent=it?'收回':'放生';}
    const x=P.cx+sel.u*P.rx,y=P.cy+sel.v*P.ry,R=sel.len?sel.len*.55:(sel.k==='tree'?Math.max(40,150*treeK(sel)):sel.k==='lotus'?Math.max(30,padR(sel)*padK(sel)):ITEMS[sel.k].r)*sel.sz+12,k=sc*cam.z,d=R*2*k;
    ring.style.display='block';ring.style.width=ring.style.height=d+'px';ring.style.transform='translate('+((x-cam.x)*k-d/2)+'px,'+((y-cam.y)*k-d/2)+'px)';
    rm.style.display='flex';rm.style.left=clamp((x-cam.x)*k,96,vw-96)+'px';rm.style.top=clamp((y-cam.y-Math.min(R,80))*k-8,140,vh-170)+'px';
  }else if(sel!==null||rm.style.display!=='none'){rm.style.display='none';ring.style.display='none';sel=null;selShown=null;}

  // 量測：每幀間隔與本幀運算時間
  sCpu[si]=performance.now()-c0;sDt[si]=raw*1000;si=(si+1)%NS;if(sFill<NS)sFill++;
  if(fpsOn&&si%30===0)fpsText();
  // 自動畫質：連續兩段平均低於約 48fps 就降一檔
  if(qMode==='auto'&&gl&&tReal>3&&raw<.25){aAcc+=raw;aCnt++;
    if(aCnt>=120){const avg=aAcc/aCnt;aAcc=aCnt=0;
      if(avg>.021){if(++strikes>=2&&tier<2){tier++;strikes=0;saveQ();resize();}}else{strikes=0;if(tReal>12)saveQ();}}}
}

/* ---------- 生態：更多植物、水質、池中住客 ---------- */
const ATLAS_X=[],PAINT={};
function atlasExtra(J){for(const f of ATLAS_X)f(J);for(const k in PAINT){const p=PAINT[k],b=p.box;J(k,b[0],b[1],b[2],b[3],p.draw,Math.min(5,ak*(p.sz||1)*1.15));}}
function iconExtra(c,k){if(k==='herb'+HID.weed){c.scale(.7,.7);drawWeed(c);return true;}const p=PAINT[k];if(!p)return false;const b=p.box,m=Math.max(b[2]-b[0],b[3]-b[1]),s=Math.min(3,62/m);c.scale(s,s);c.translate(-(b[0]+b[2])/2,-(b[1]+b[3])/2);p.draw(c);return true;}
const E=(c,x,y,rx,ry,rot,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,TAU);c.fill();};

// 更多草花（8 到 15 種在岸上，16 到 19 是水邊和水裡的）
const CANR=[0,0,0,1,0];
HERBS.push(
  {id:'violet',name:'紫花地丁',se:0,leaf:1,n:12,z:5.5,sp:36,gift:'麻雀會帶來種子',src:'grow'},
  {id:'kerria',name:'山吹',se:0,leaf:1,n:8,z:8,sp:32,src:'grow'},
  {id:'lily',name:'百合',se:1,leaf:0,n:3,z:16,sp:24,gift:'鳳蝶會帶來種子',src:'grow'},
  {id:'glory',name:'牽牛',se:1,leaf:1,n:6,z:10,sp:32,src:'grow'},
  {id:'pampas',name:'芒草',se:2,leaf:0,n:7,z:14,sp:26,src:'grow'},
  {id:'gentian',name:'龍膽',se:2,leaf:0,n:6,z:8.5,sp:30,gift:'鹿會帶來種子',src:'grow'},
  {id:'adonis',name:'福壽草',se:3,leaf:1,n:6,z:8,sp:30,src:'grow'},
  {id:'nandina',name:'南天',se:3,leaf:1,n:4,z:12,sp:26,gift:'松鼠會帶來種子',src:'grow'},
  {id:'calamus',name:'菖蒲',se:0,leaf:0,n:4,z:12,sp:28,zone:'shallow',src:'grow'},
  {id:'reed',name:'蘆葦',se:2,leaf:0,n:6,z:13,sp:26,zone:'shallow',src:'grow'},
  {id:'skunk',name:'水芭蕉',se:0,leaf:1,n:3,z:14,sp:24,zone:'shallow',gift:'蠑螈會帶來種子',src:'grow'},
  {id:'weed',name:'水草',se:-1,leaf:0,n:1,z:1,sp:1,zone:'water',under:1,note:'讓水變清，養小魚',src:'grow'});
const HID={};HERBS.forEach((h,i)=>HID[h.id]=i);
function bloomMore(c,i,z,r,ring){
  const id=HERBS[i].id;
  if(id==='violet'){ring(5,z,z*.5,'#6a3fc0','#b79af0');dot(c,0,0,z*.2,'#f6e27a');}
  else if(id==='kerria'){ring(5,z,z*.6,'#f0a818','#ffe070');dot(c,0,0,z*.22,'#d88a10');}
  else if(id==='lily'){ring(6,z,z*.38,'#efe9d8','#ffffff');for(let p=0;p<6;p++){const a=p*TAU/6+.26;dot(c,Math.cos(a)*z*.42,Math.sin(a)*z*.42,z*.08,'#e0791c');}dot(c,0,0,z*.1,'#9ac45a');}
  else if(id==='glory'){dot(c,0,0,z,'#3f6fe0');dot(c,0,0,z*.8,'#5b8cf2');ring(5,z*.85,z*.11,'#ffffff','rgba(255,255,255,.15)');dot(c,0,0,z*.2,'#fffbe6');}
  else if(id==='pampas'||id==='reed'){c.lineCap='round';for(let q=0;q<7;q++){const a=(q-3)*.17;c.strokeStyle=id==='reed'?(q%2?'#b08a58':'#c9a674'):(q%2?'#e9e2cc':'#f7f2e2');c.lineWidth=2.6;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a)*z*.7,Math.sin(a)*z*.7-2,Math.cos(a*1.6)*z*1.35,Math.sin(a*1.6)*z*1.35);c.stroke();}}
  else if(id==='gentian'){ring(5,z,z*.45,'#1f3fb8','#4f7df0');dot(c,0,0,z*.16,'#dfe8ff');}
  else if(id==='adonis'){ring(12,z,z*.22,'#f0c010','#fff08a');dot(c,0,0,z*.26,'#e0a000');}
  else if(id==='nandina'){for(let q=0;q<9;q++){const a=r()*TAU,d=Math.sqrt(r())*z*.8,x=Math.cos(a)*d,y=Math.sin(a)*d;dot(c,x,y,z*.22,'#c81e28');dot(c,x-z*.07,y-z*.07,z*.07,'rgba(255,220,220,.8)');}}
  else if(id==='calamus'){ring(3,z*1.2,z*.5,'#3b4fc8','#8ea0f6');for(let p=0;p<3;p++){const a=p*TAU/3;dot(c,Math.cos(a)*z*.4,Math.sin(a)*z*.4,z*.1,'#f6d34a');}ring(3,z*.6,z*.25,'#6a7ce0','#c0caff',TAU/6);}
  else if(id==='skunk'){petalP(c,z*1.3,z*.7,'#eef2e6','#ffffff');E(c,z*.55,0,z*.32,z*.13,0,'#c9c24a');}
}
function drawWeed(c){const r=rng(91);c.lineCap='round';
  for(let i=0;i<16;i++){const a=i/16*TAU+r()*.3,l=28+r()*20;c.strokeStyle=['#1f5a3c','#2a6e44','#377f4c'][i%3];c.lineWidth=5-r()*2;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(Math.cos(a+.5)*l*.4,Math.sin(a+.5)*l*.4,Math.cos(a-.4)*l*.75,Math.sin(a-.4)*l*.75,Math.cos(a)*l,Math.sin(a)*l);c.stroke();}}
ATLAS_X.push(J=>J('hlw',-52,-52,52,52,drawWeed));
// 更多蓮：授粉雜交和訪客的禮物
LOTUS.push(
  {id:'red',name:'紅蓮',src:'cross',hint:'粉蓮和金蓮種在附近，有蜜蜂或蝴蝶時收成',line:'rgba(150,20,30,.25)',pal:[['#d02a3c','#f58a8a'],['#dc4250','#f9a6a2'],['#ea6a70','#fcc8c0'],['#f39a98','#ffe6dc']]},
  {id:'double',name:'重瓣蓮',src:'cross',hint:'兩種不同的蓮種在附近，偶爾授粉出現',line:'rgba(200,110,60,.25)',pal:[['#f39a6a','#fde0c8'],['#f6ae84','#feead8'],['#f9c6a4','#fff2e6'],['#fcdcc4','#fffaf2']]},
  {id:'night',name:'夜睡蓮',src:'gift',night:1,hint:'螢火蟲的禮物，只在夜裡結花苞',line:'rgba(30,50,120,.3)',pal:[['#3558c8','#a8c0ff'],['#4a70dc','#bcd0ff'],['#7a9cf0','#dce6ff'],['#b0c8ff','#f4f8ff']]});
// 更多樹
CANP.push([['#16381f','#1c4426','#22502c'],['#2a6034','#326c3a','#3a7840'],['#4a8a48','#589a52','#68aa5c','#7aba68']],
          [['#8a6a10','#a07c14','#b48c1a'],['#d0a820','#deb82c','#eac83c'],['#f2d450','#f6de6a','#faea86','#fdf2a8']]);
CANR.push(2,0);
TREES.push({id:'pine',name:'松',can:[5,5,5,5],icon:5,slow:1.6,hint:'四季常綠，長得慢',src:'grow'},
  {id:'ume',name:'梅',can:[1,1,4,3],icon:3,hint:'冬天開花',src:'grow'},
  {id:'willow',name:'柳',can:[2,1,4,-1],icon:2,hint:'種在水邊，翠鳥喜歡',src:'grow'},
  {id:'ginkgo',name:'銀杏',can:[2,1,6,-1],icon:6,slow:1.6,hint:'秋天一片金黃',src:'grow'});
function leafOf(o){const id=TREES[o.va].id;
  if(id==='maple')return SE===2?Math.random()*3|0:-1;if(id==='sakura')return SE===0?3:-1;if(id==='ume')return SE===3?3:-1;if(id==='ginkgo')return SE===2?4:-1;return -1;}

const hSe=h=>h.se<0?(h.note||'全年'):SEAS[h.se]+'天開花';
function canBud(o){if(o.k==='lotus')return SE!==3&&(!LOTUS[o.va].night||nightOn);return HERBS[o.va].se===SE;}
function herbZone(va,x,y){const z=HERBS[va].zone||'land',d=depth(x,y);
  if(z==='land')return d<-.05?'':'要種在岸上';if(z==='shallow')return d>.03&&d<.32?'':'要種在岸邊的淺水裡';return d>.09?'':'要種在水裡';}
const dUV=o=>1-Math.hypot(o.u,o.v)/blob(Math.atan2(o.v,o.u));

/* ---------- 存檔欄位補齊、時間位移 ---------- */
function fitG(){
  const pad=(k,n)=>{if(!Array.isArray(G[k]))G[k]=[];while(G[k].length<n)G[k].push(0);};
  pad('seeds',LOTUS.length);pad('hv',LOTUS.length);pad('dl',LOTUS.length);pad('hs',HERBS.length);pad('dh',HERBS.length);pad('ts',TREES.length);pad('dt',TREES.length);
  for(const k of['res','mat','tre','dv','vc','dr'])if(!G[k]||typeof G[k]!=='object'||Array.isArray(G[k]))G[k]={};
  if(!Array.isArray(G.vis))G.vis=[];if(!Array.isArray(G.note))G.note=[];
  G.vis=G.vis.filter(v=>VIS[v.i]);
  G.wq=G.wq==null?58:clamp(+G.wq||0,0,100);G.mat.stone=G.mat.stone|0;G.mat.wood=G.mat.wood|0;G.co=+G.co||0;G.et=+G.et||0;G.vt=+G.vt||0;
  murk=clamp((60-G.wq)/60,0,1);
}
// 把所有時間戳往前推，等於時間過了 sec 秒（試玩快轉和模擬用）
function shift(sec){const ms=sec*1000;G.t0-=ms;G.co=(G.co||0)+ms;for(const o of items)if(o.k==='tree'){o.w-=ms;o.lt-=ms;}}
function adv(sec,quiet){shift(sec);const se=season();if(se!==SE)SE=se;nightOn=calcNight();const d=elapse(sec,quiet);hud();return d;}
// 遊戲邏輯往前走 sec 秒：每一幀、離線回來、模擬都走這裡
function elapse(sec,quiet){
  const d=Math.min(sec,G.bank);
  if(d>0){G.bank-=d;growAll(d,quiet);G.koiT+=d;let n=0;while(G.koiT>=25&&n<3){G.koiT-=25;n++;koiTry(quiet);}if(G.koiT>=25)G.koiT=0;}
  if(quiet||sec>1)treeTick();
  ecoStep(sec,quiet);visStep(sec,quiet);return d;
}

/* ---------- 環境快照：生態條件都看這個 ---------- */
function env(){
  const e={se:SE,night:nightOn,live:G.bank>0,wq:G.wq,size:pond.size,fish:fish.length,pads:0,bloomL:0,bloomH:0,emerg:0,weed:0,stepW:0,stepL:0,rockW:0,rockL:0,lantern:0,moss:0,treesM:0,herbs:0,
    tree:{},hb:{},hk:{},lb:{},lk:{},medaka:G.res.medaka|0,shrimp:G.res.shrimp|0,fence:0,feeder:0,pavilion:0,bench:0,torii:0,oldTree:0,pond2:0,lvl:G.lvl|0,rain:!!G.rain,snow:!!G.snow};
  for(const o of items){
    if(o.k==='lotus'){if(o.st>=2){e.pads++;e.lk[o.va]=(e.lk[o.va]|0)+1;}if(o.st===4){e.bloomL++;e.lb[o.va]=(e.lb[o.va]|0)+1;}}
    else if(o.k==='herb'){const h=HERBS[o.va];if(o.st>=2){e.hk[h.id]=(e.hk[h.id]|0)+1;if(h.under)e.weed++;else{e.herbs++;if(h.zone==='shallow')e.emerg++;}}if(o.st===4){e.bloomH++;e.hb[h.id]=(e.hb[h.id]|0)+1;}}
    else if(o.k==='tree'){if(o.st>=2){e.treesM++;const id=TREES[o.va].id;e.tree[id]=(e.tree[id]|0)+1;}}
    else if(o.k==='step'){if(dUV(o)>0)e.stepW++;else e.stepL++;}
    else if(o.k==='rock'){if(dUV(o)>0)e.rockW++;else e.rockL++;}
    else if(o.k==='lantern')e.lantern++;else if(o.k==='moss')e.moss++;
    else if(e[o.k]!==undefined)e[o.k]++;
  }
  e.reed=e.hk.reed|0;return e;
}

/* ---------- 水質與池中住客 ---------- */
let murk=0;
const RES=[
  {id:'medaka',name:'鱂魚',hint:'池裡有水草就會出現',cap:e=>Math.min(12,e.weed*3),p:.2},
  {id:'snail',name:'田螺',hint:'三株水草以上；會慢慢讓水變清',cap:e=>e.weed>=3?Math.min(6,e.weed):0,p:.08},
  {id:'tadpole',name:'蝌蚪',hint:'青蛙來過之後的春天',cap:e=>e.se===0&&G.dv.frog?6:0,p:.2},
  {id:'shrimp',name:'沼蝦',hint:'水質清澈，水裡有石頭',cap:e=>e.wq>=70&&e.rockW+e.stepW>=1?5:0,p:.1},
  {id:'loach',name:'泥鰍',hint:'岸邊淺水種了兩株以上的植物',cap:e=>e.emerg>=2?3:0,p:.08}];
const wqName=()=>G.wq>=70?'清澈':G.wq>=35?'普通':'混濁';
const fishCap=e=>3+e.size*3+e.weed;
function ecoMinute(e){
  const over=Math.max(0,e.fish-fishCap(e));
  const target=clamp(52+Math.min(30,e.weed*6)+(G.res.snail|0)*2+(e.live?8:0)+(G.auto?6:0)-over*8,5,100);
  G.wq+=(target-G.wq)*.05;
  for(const r of RES){const cap=r.cap(e),n=G.res[r.id]|0;
    if(n>cap)G.res[r.id]=n-1;else if(n<cap&&Math.random()<r.p){G.res[r.id]=n+1;if(!G.dr[r.id]){G.dr[r.id]=1;G.note.push(r.name+'住進了池塘');}}}
  const wi=HID.weed;if(!G.dh[wi]&&e.weed>0)G.dh[wi]=1;
}
function ecoStep(sec){
  G.et+=sec;let n=Math.min(1500,Math.floor(G.et/60));if(n<=0)return;G.et=n>=1500?0:G.et-n*60;
  let e=null;for(let i=0;i<n;i++){if(i%30===0)e=env();ecoMinute(e);}
  murk=clamp((60-G.wq)/60,0,1);
}
PAINT.r_medaka={box:[-11,-5,11,5],sz:1.4,draw:c=>{E(c,-7,0,4,2.4,0,'rgba(210,200,160,.75)');E(c,1,0,7,2.6,0,'#d8c88a');E(c,2,-.5,5,1.2,0,'rgba(255,250,220,.7)');dot(c,6,-1,.8,'#222');}};
PAINT.r_snail={box:[-9,-9,9,9],sz:1.2,draw:c=>{E(c,3,3,6,3,.4,'#8a8266');dot(c,0,0,6,'#5a4a34');c.strokeStyle='#8a7652';c.lineWidth=1.3;c.beginPath();c.arc(0,0,3.6,0,4.6);c.stroke();dot(c,-1.5,-1.5,1.4,'rgba(255,240,210,.5)');}};
PAINT.r_tadpole={box:[-10,-4,7,4],sz:1.2,draw:c=>{c.strokeStyle='#1c1c1c';c.lineWidth=1.6;c.lineCap='round';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-5,2,-9,0);c.stroke();E(c,2,0,4,3,0,'#1c1c1c');}};
PAINT.r_shrimp={box:[-10,-6,10,6],sz:1.3,draw:c=>{c.strokeStyle='rgba(240,170,150,.85)';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(-7,2);c.quadraticCurveTo(0,-5,6,0);c.stroke();c.lineWidth=.8;c.beginPath();c.moveTo(6,0);c.lineTo(10,-3);c.moveTo(6,0);c.lineTo(10,2);c.stroke();dot(c,5,-1,.8,'#222');}};
PAINT.r_loach={box:[-16,-5,14,5],sz:1.4,draw:c=>{c.strokeStyle='#7a6a48';c.lineWidth=4.5;c.lineCap='round';c.beginPath();c.moveTo(-13,1);c.bezierCurveTo(-6,-4,0,4,10,0);c.stroke();c.strokeStyle='rgba(60,50,30,.5)';c.lineWidth=1.2;c.beginPath();c.moveTo(-10,0);c.bezierCurveTo(-5,-3,0,3,8,0);c.stroke();dot(c,10,-1,.8,'#111');}};
const uTmp=[0,0];
function swimPos(i,sp,rad,ph){ // 繞著池心的緩慢路徑，保證留在水裡
  const t=T*sp+ph,a=t*.6+i*1.7+Math.sin(t*.37+i)*1.2,r=rad*(.55+.4*Math.sin(t*.23+i*2.1))*blob(a);
  uTmp[0]=P.cx+Math.cos(a)*P.rx*r;uTmp[1]=P.cy+Math.sin(a)*P.ry*r;return uTmp;}
function drawUnder(){
  let weeds=0,wx=0,wy=0,sx=0,sy=0,sh=0,rx=0,ry=0,rk=0;
  for(let i=0;i<items.length;i++){const o=items[i];
    if(o.k==='herb'){const h=HERBS[o.va];if(h.under){const x=P.cx+o.u*P.rx,y=P.cy+o.v*P.ry,s=o.sz*(o.st===0?.3+.2*o.g:o.st===1?lerp(.5,1,o.g):1)*(o.grow<1?o.grow:1);
        spr('hlw',x,y,s,o.s+(reduce?0:Math.sin(T*.5+o.s)*.08),.9,0);if(!weeds||(o.s&3)===0){wx=x;wy=y;}weeds++;}
      else if(h.zone==='shallow'&&o.st>=2){sx=P.cx+o.u*P.rx;sy=P.cy+o.v*P.ry;sh++;}}
    else if((o.k==='rock'||o.k==='step')&&dUV(o)>0){rx=P.cx+o.u*P.rx;ry=P.cy+o.v*P.ry;rk++;}}
  const R=G.res;let n=R.medaka|0;
  for(let i=0;i<n;i++){const p=swimPos(i*.13,.09,.62,3),x=p[0]+Math.cos(i*2.4+T*.7)*26,y=p[1]+Math.sin(i*1.9+T*.6)*26,q=swimPos(i*.13+.02,.09,.62,3+.3);
    spr('r_medaka',x,y,1.4,Math.atan2(q[1]-p[1],q[0]-p[0])+Math.sin(T*5+i)*.15,.95,0);}
  n=R.tadpole|0;for(let i=0;i<n;i++){const p=swimPos(i*1.3+7,.05,.82,11),x=p[0],y=p[1];spr('r_tadpole',x,y,1.2,T*.3+i*2+Math.sin(T*6+i)*.4,.9,0);}
  n=weeds?R.snail|0:0;for(let i=0;i<n;i++)spr('r_snail',wx+Math.cos(i*2.3)*(34+i*7),wy+Math.sin(i*2.3)*(30+i*6),1.2,i,.95,0);
  n=rk?R.shrimp|0:0;for(let i=0;i<n;i++)spr('r_shrimp',rx+Math.cos(i*1.9+1)*(46+i*8)+Math.sin(T*.8+i)*3,ry+Math.sin(i*1.9+1)*(40+i*7),1.3,i*1.3+Math.sin(T*.5+i)*.3,.9,0);
  n=sh?R.loach|0:0;for(let i=0;i<n;i++)spr('r_loach',sx+Math.cos(i*2.1+2)*(40+i*10)+Math.sin(T*.4+i)*6,sy+Math.sin(i*2.1+2)*(36+i*8),1.4,i*2+Math.sin(T*.6+i)*.5,.9,0);
}

/* ---------- 授粉雜交 ---------- */
const pollin=()=>G.vis.some(v=>VIS[v.i].pol);
function crossTry(o,va,msg){
  if(va>3)return msg;let other=-1;const x=o.u*P.rx,y=o.v*P.ry;
  for(const q of items)if(q!==o&&q.k==='lotus'&&q.st>=2&&q.va<=3&&q.va!==va&&Math.hypot(q.u*P.rx-x,q.v*P.ry-y)<300){other=q.va;if((va===0&&other===2)||(va===2&&other===0))break;}
  if(other<0)return msg;const pol=pollin();
  const give=i=>{G.seeds[i]++;const first=!G.dl[i];G.dl[i]=1;return first?(pol?'授粉成功，':'')+'得到新品種的蓮子：'+LOTUS[i].name:msg+'，還有一顆'+LOTUS[i].name+'蓮子';};
  if(((va===0&&other===2)||(va===2&&other===0))&&Math.random()<(pol?.35:.08))return give(4);
  if(Math.random()<(pol?.1:.02))return give(5);
  return msg;
}
/* ---------- 訪客：外觀 ---------- */
function vButterfly(c,w1,w2,edge){
  if(edge){E(c,3,-9,10.5,8.5,-.5,edge);E(c,3,9,10.5,8.5,.5,edge);E(c,-5,-6,7.5,6.5,.4,edge);E(c,-5,6,7.5,6.5,-.4,edge);}
  E(c,3,-9,9,7,-.5,w1);E(c,3,9,9,7,.5,w1);E(c,-5,-6,6,5,.4,w2);E(c,-5,6,6,5,-.4,w2);E(c,0,0,8,1.6,0,'#2a2a2a');}
function vDragon(c,col){const w='rgba(230,245,255,.6)';E(c,2,-11,3,10,.25,w);E(c,2,11,3,10,-.25,w);E(c,-3,-10,2.6,9,-.2,w);E(c,-3,10,2.6,9,.2,w);E(c,-9,0,11,1.4,0,col);E(c,3,0,5,2.5,0,col);E(c,9,0,2.8,3,0,'#2a3a2a');}
function vBird(c,o){
  const s=o.s,tl=o.tl||1;E(c,2,4,s*1.2,s*.75,0,'rgba(8,26,18,.22)');
  c.fillStyle=o.tail||o.wing;c.beginPath();c.moveTo(-s*.7,0);c.lineTo(-s*(1.1+.8*tl),-s*.32);if(o.fork)c.lineTo(-s*(1.1+.4*tl),0);c.lineTo(-s*(1.1+.8*tl),s*.32);c.closePath();c.fill();
  E(c,0,0,s,s*.62,0,o.body);
  if(o.spread){c.fillStyle=o.wing;for(const g of[-1,1]){c.beginPath();c.moveTo(s*.4,g*s*.3);c.quadraticCurveTo(s*.2,g*s*1.6,-s*1.1,g*s*2);c.quadraticCurveTo(-s*.2,g*s*.9,-s*.5,g*s*.3);c.closePath();c.fill();}}
  else{E(c,-s*.15,-s*.36,s*.75,s*.3,.18,o.wing);E(c,-s*.15,s*.36,s*.75,s*.3,-.18,o.wing);}
  if(o.neck){c.strokeStyle=o.neckc||o.head;c.lineWidth=s*.3;c.lineCap='round';c.beginPath();c.moveTo(s*.6,0);c.lineTo(s*o.neck,0);c.stroke();}
  const hx=o.neck?s*o.neck:s*.85,hr=s*(o.hr||.42);
  c.fillStyle=o.beak||'#3a2a1a';c.beginPath();c.moveTo(hx+hr*.6,-hr*.3);c.lineTo(hx+hr*(1.3+(o.bl||.6)),0);c.lineTo(hx+hr*.6,hr*.3);c.closePath();c.fill();
  E(c,hx,0,hr,hr*.92,0,o.head);if(o.cap)E(c,hx-hr*.1,0,hr*.6,hr*.6,0,o.cap);
  dot(c,hx+hr*.35,-hr*.5,hr*.16,'#111');dot(c,hx+hr*.35,hr*.5,hr*.16,'#111');
}
function vQuad(c,o){
  const L=o.L,W=o.W,hr=o.hr||W*.75,d=o.dark||'rgba(0,0,0,.25)';E(c,3,5,L*1.25,W*1.1,0,'rgba(8,26,18,.24)');
  for(const sx of[-.6,.55])for(const g of[-1,1])E(c,L*sx,g*W*.85,L*.2,W*.28,0,o.leg||o.col);
  if(o.tail==='thin'){c.strokeStyle=o.col;c.lineWidth=W*.35;c.lineCap='round';c.beginPath();c.moveTo(-L*.9,0);c.quadraticCurveTo(-L*1.6,-W*.2,-L*1.7,W*1.1);c.stroke();}
  else if(o.tail==='bushy'){E(c,-L*1.45,W*.15,L*.62,W*.55,.25,o.tc||o.col);if(o.tip)E(c,-L*1.85,W*.3,L*.24,W*.36,.25,o.tip);}
  else E(c,-L*1.02,0,L*.16,W*.3,0,o.tip||'#fff');
  E(c,0,0,L,W,0,o.col);
  if(o.stripes){c.strokeStyle=d;c.lineWidth=1.6;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*L*.28,-W*.8);c.quadraticCurveTo(i*L*.28-2,0,i*L*.28,W*.8);c.stroke();}}
  if(o.spots)for(let i=0;i<8;i++)dot(c,-L*.7+i*L*.2,(i%2?-1:1)*W*.35,W*.11,'rgba(255,255,255,.8)');
  const hx=L*.95+hr*.3;
  if(o.ear==='long'){E(c,hx-hr*1.3,-hr*.45,hr*1.1,hr*.3,.15,o.col);E(c,hx-hr*1.3,hr*.45,hr*1.1,hr*.3,-.15,o.col);}
  else{c.fillStyle=o.earc||o.col;for(const g of[-1,1]){c.beginPath();c.moveTo(hx-hr*.5,g*hr*.4);c.lineTo(hx-hr*.3,g*hr*1.35);c.lineTo(hx+hr*.35,g*hr*.7);c.closePath();c.fill();}}
  E(c,hx,0,hr,hr*.92,0,o.col);if(o.mask)E(c,hx+hr*.1,0,hr*.45,hr*.85,0,o.mask);
  E(c,hx+hr*.75,0,hr*.42,hr*.36,0,o.col2||o.col);dot(c,hx+hr*1.1,0,hr*.13,'#222');
  dot(c,hx+hr*.2,-hr*.48,hr*.13,'#111');dot(c,hx+hr*.2,hr*.48,hr*.13,'#111');
}
const VP=(id,box,sz,draw)=>{PAINT['v_'+id]={box,sz,draw};};
VP('strider',[-12,-12,12,12],1.3,c=>{c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=1;for(const p of[[-9,-9],[9,-9],[-9,9],[9,9]]){c.beginPath();c.arc(p[0],p[1],2.4,0,TAU);c.stroke();}
  c.strokeStyle='#3a3a30';c.lineWidth=.9;c.beginPath();c.moveTo(-9,-9);c.lineTo(9,9);c.moveTo(9,-9);c.lineTo(-9,9);c.stroke();E(c,0,0,5,1.3,0,'#3a3a30');});
VP('white',[-14,-18,15,18],1.5,c=>{vButterfly(c,'#fbfbf2','#f2f2e2');dot(c,5,-9,1.6,'#444');dot(c,5,9,1.6,'#444');});
VP('bee',[-9,-10,10,10],1.3,c=>{E(c,-1,-6,6,3.5,-.5,'rgba(255,255,255,.65)');E(c,-1,6,6,3.5,.5,'rgba(255,255,255,.65)');E(c,0,0,7,4,0,'#e8b020');E(c,-1,0,1.2,3.8,0,'#3a2a10');E(c,-4,0,1.1,3,0,'#3a2a10');E(c,6,0,2.5,2.5,0,'#3a2a10');});
VP('swallowtail',[-16,-21,17,21],1.7,c=>{vButterfly(c,'#f4d84a','#e8c23a','#1c1c1c');dot(c,-8,-7,1.6,'#3a6ad8');dot(c,-8,7,1.6,'#3a6ad8');});
VP('dragonfly',[-22,-22,14,22],1.5,c=>vDragon(c,'#2f8fd0'));
VP('damsel',[-20,-6,10,6],1.5,c=>{E(c,-6,-2.5,9,2,.15,'rgba(220,240,255,.6)');E(c,-6,2.5,9,2,-.15,'rgba(220,240,255,.6)');E(c,-6,0,12,.9,0,'#3aa0d8');E(c,7,0,2,2.2,0,'#1c5a8a');});
VP('cicada',[-16,-10,14,10],1.3,c=>{E(c,-4,-4,10,4,.25,'rgba(240,240,220,.6)');E(c,-4,4,10,4,-.25,'rgba(240,240,220,.6)');E(c,2,0,8,4.5,0,'#5a4630');E(c,9,0,3,4,0,'#3a2c1c');});
VP('beetle',[-14,-10,23,10],1.5,c=>{E(c,-1,0,11,7.5,0,'#3a2410');c.strokeStyle='rgba(0,0,0,.5)';c.lineWidth=1;c.beginPath();c.moveTo(-11,0);c.lineTo(8,0);c.stroke();E(c,-3,-3,5,2,0,'rgba(255,220,180,.18)');E(c,9,0,4,4.5,0,'#2a1a0a');
  c.strokeStyle='#2a1a0a';c.lineWidth=2.4;c.lineCap='round';c.beginPath();c.moveTo(11,0);c.lineTo(19,0);c.moveTo(19,0);c.lineTo(21,-3);c.moveTo(19,0);c.lineTo(21,3);c.stroke();});
VP('firefly',[-22,-22,22,22],1,c=>{const fg=c.createRadialGradient(0,0,0,0,0,22);fg.addColorStop(0,'rgba(232,255,160,1)');fg.addColorStop(.3,'rgba(190,255,110,.35)');fg.addColorStop(1,'rgba(190,255,110,0)');c.fillStyle=fg;c.beginPath();c.arc(0,0,22,0,TAU);c.fill();});
VP('reddragon',[-22,-22,14,22],1.4,c=>vDragon(c,'#d83a2a'));
VP('cricket',[-10,-6,14,6],1.2,c=>{E(c,0,0,6,2.8,0,'#2a2018');c.strokeStyle='#2a2018';c.lineWidth=.8;c.beginPath();c.moveTo(5,-1);c.lineTo(12,-5);c.moveTo(5,1);c.lineTo(12,5);c.stroke();});
VP('frog',[-17,-14,14,14],1.5,c=>{const g='#4f9a2c';E(c,-8,-8,6,3.5,.6,g);E(c,-8,8,6,3.5,-.6,g);E(c,6,-7,4,2.4,-.5,g);E(c,6,7,4,2.4,.5,g);E(c,0,0,10,8,0,'#6cb83a');E(c,-2,0,6,2.5,0,'rgba(190,230,120,.5)');
  for(const s of[-1,1]){dot(c,7,s*4.5,2.8,'#d8e87a');dot(c,7.6,s*4.5,1.3,'#111');}});
VP('turtle',[-18,-16,21,16],1.7,c=>{const f='#6a7a48';E(c,3,5,16,12,0,'rgba(8,26,18,.22)');E(c,9,-10,5,3,-.7,f);E(c,9,10,5,3,.7,f);E(c,-9,-9,4.5,3,.6,f);E(c,-9,9,4.5,3,-.6,f);E(c,14,0,4.5,3.6,0,'#7a8a50');E(c,-14,0,3,1.2,0,f);
  E(c,0,0,13,10.5,0,'#4e4e2c');E(c,0,0,10.5,8.2,0,'#75703e');c.strokeStyle='rgba(40,40,20,.5)';c.lineWidth=1;c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU;c.moveTo(Math.cos(a)*4.5,Math.sin(a)*3.6);c.lineTo(Math.cos(a)*10.5,Math.sin(a)*8.2);}c.ellipse(0,0,4.5,3.6,0,0,TAU);c.stroke();
  E(c,-3,-3,5,2.5,0,'rgba(255,255,220,.16)');dot(c,16,-1.6,.7,'#111');dot(c,16,1.6,.7,'#111');});
const vLiz=(c,col,spot)=>{c.lineCap='round';c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();c.moveTo(5,0);c.lineTo(9,-6);c.moveTo(5,0);c.lineTo(9,6);c.moveTo(-4,0);c.lineTo(-8,-6);c.moveTo(-4,0);c.lineTo(-8,6);c.stroke();
  c.lineWidth=4.2;c.beginPath();c.moveTo(-22,3);c.bezierCurveTo(-12,-5,-4,4,10,0);c.stroke();c.lineWidth=1.6;c.beginPath();c.moveTo(-22,3);c.lineTo(-27,1);c.stroke();E(c,12,0,3.6,2.8,0,col);if(spot)for(let i=0;i<5;i++)dot(c,-14+i*5,(i%2?-1:1)*1,1,spot);dot(c,13,-1.4,.6,'#111');dot(c,13,1.4,.6,'#111');};
VP('lizard',[-29,-9,17,9],1.4,c=>{E(c,-3,4,18,5,0,'rgba(8,26,18,.2)');vLiz(c,'#8a8a5a');});
VP('newt',[-29,-9,17,9],1.3,c=>vLiz(c,'#2c2a2a','#d8402c'));
VP('sparrow',[-22,-11,20,12],2,c=>vBird(c,{s:9,body:'#b08a5a',wing:'#7a5a38',head:'#8a5a34',cap:'#6a4226'}));
VP('wagtail',[-28,-11,20,12],2,c=>vBird(c,{s:9,tl:1.7,body:'#ececec',wing:'#3a3a3a',head:'#f6f6f6',cap:'#222'}));
VP('whiteeye',[-18,-9,16,10],2,c=>vBird(c,{s:7,body:'#9ab83a',wing:'#7a982c',head:'#a8c440',cap:'#b8d250'}));
VP('swallow',[-26,-20,20,20],2,c=>vBird(c,{s:9,tl:1.5,fork:1,spread:1,body:'#1c2a4a',wing:'#16223c',head:'#1c2a4a',cap:'#8a2a1c'}));
VP('duck',[-40,-10,24,11],2.2,c=>{vBird(c,{s:11,tl:.5,body:'#9a7a52',wing:'#7c6040',head:'#6a5236',beak:'#e8b020',bl:.5});for(let i=0;i<3;i++){E(c,-20-i*7.500,(i%2?-3:3),3.6,2.8,0,'#f0d060');dot(c,-17.500-i*7.500,(i%2?-3:3),1.6,'#e8c040');}});
VP('kingfisher',[-18,-10,22,11],2,c=>vBird(c,{s:8,tl:.5,body:'#e8862a',wing:'#1c8ad8',head:'#1a7ac8',beak:'#222',bl:1.5}));
VP('egret',[-30,-14,44,15],2.4,c=>vBird(c,{s:15,tl:.6,body:'#f8f8f4',wing:'#ecece6',head:'#ffffff',neck:1.9,hr:.26,beak:'#e8b020',bl:2.2}));
VP('mandarin',[-24,-12,22,13],2.2,c=>{vBird(c,{s:12,tl:.4,body:'#c86a2a',wing:'#e8a23a',head:'#3a6a4a',cap:'#f4f0e0',beak:'#d8402c',bl:.5});});
VP('owl',[-26,-14,24,15],2.2,c=>{vBird(c,{s:14,tl:.5,body:'#8a6a44',wing:'#6a4e30',head:'#9a7a52',hr:.62,beak:'#d8b040',bl:.1});for(const g of[-1,1]){dot(c,16,g*4,3.6,'#e8dcc0');dot(c,16.5,g*4,1.8,'#111');}});
VP('crane',[-44,-18,58,19],2.6,c=>vBird(c,{s:20,tl:.7,tail:'#1c1c1c',body:'#fafafa',wing:'#f0f0ee',head:'#fafafa',neck:1.9,neckc:'#2a2a2a',hr:.2,cap:'#d82a2a',beak:'#c8b060',bl:2}));
VP('cat',[-30,-14,28,18],2.4,c=>vQuad(c,{L:15,W:8,col:'#e09a4a',col2:'#f6e6cc',tail:'thin',stripes:1,dark:'rgba(150,80,20,.5)'}));
VP('squirrel',[-22,-9,18,11],2,c=>vQuad(c,{L:9,W:5.5,col:'#a8683a',col2:'#e8d0b0',tail:'bushy',tc:'#b87a48'}));
VP('tanuki',[-32,-15,28,18],2.4,c=>vQuad(c,{L:15,W:10,col:'#8a7a62',col2:'#e8e0d0',leg:'#3a3228',tail:'bushy',tc:'#7a6a52',tip:'#3a3228',mask:'#3a3228',earc:'#3a3228'}));
VP('deer',[-28,-16,38,19],2.8,c=>vQuad(c,{L:22,W:10,hr:6,col:'#b8844a',col2:'#e8d4b0',spots:1,tail:'stub',ear:'long'}));
VP('rabbit',[-18,-11,20,13],2,c=>vQuad(c,{L:10,W:7.5,hr:5,col:'#f4f0e8',col2:'#fff',tail:'stub',ear:'long'}));
VP('fox',[-38,-12,30,15],2.5,c=>vQuad(c,{L:17,W:8,col:'#e07a2a',col2:'#fff6e8',leg:'#3a2a20',tail:'bushy',tc:'#e07a2a',tip:'#fff6e8',earc:'#3a2a20'}));

/* ---------- 訪客：資料表 ---------- */
// se 出現的季節；t 'd' 白天、'n' 夜晚；mode 待在哪；gift 離開時留下什麼
const TRE={wing:'薄翅',shell:'蟬蛻',horn:'獨角',shellfish:'貝殼',kfeather:'翠羽',wfeather:'白羽',cfeather:'彩羽',nfeather:'夜羽',snowball:'雪球',mask:'狐面',acorn:'橡實'};
const VIS=[
  {id:'strider',name:'水黽',g:'蟲',se:[0,1,2],mode:'skate',max:3,p:.2,hint:'春到秋，水是活的時候',cond:e=>e.live},
  {id:'white',name:'紋白蝶',g:'蟲',se:[0],t:'d',mode:'flower',fly:1,pol:1,max:2,p:.14,hint:'春天，岸上同時開三朵草花',cond:e=>e.bloomH>=3,gift:['pet',2]},
  {id:'bee',name:'蜜蜂',g:'蟲',se:[0,1],t:'d',mode:'flower',fly:1,pol:1,max:3,p:.12,hint:'春夏，池裡岸上合計開五朵花',cond:e=>e.bloomH+e.bloomL>=5},
  {id:'swallowtail',name:'鳳蝶',g:'蟲',se:[1],t:'d',mode:'flower',fly:1,pol:1,max:1,p:.08,hint:'夏天，百合或紅蓮開花，或岸上開四朵花',cond:e=>e.hb.lily||e.lb[4]||e.bloomH>=4,gift:['herb','lily']},
  {id:'dragonfly',name:'蜻蜓',g:'蟲',se:[1],t:'d',mode:'emerg',fly:1,max:2,p:.12,hint:'夏天，岸邊淺水有兩株菖蒲或蘆葦',cond:e=>e.emerg>=2},
  {id:'damsel',name:'豆娘',g:'蟲',se:[1],t:'d',mode:'pad',max:2,p:.08,hint:'夏天，有紫睡蓮和水草',cond:e=>e.lk[3]&&e.weed>=1,gift:['tre','wing']},
  {id:'cicada',name:'蟬',g:'蟲',se:[1],t:'d',mode:'tree',max:2,p:.1,hint:'夏天，有一棵成木',cond:e=>e.treesM>=1,gift:['tre','shell']},
  {id:'beetle',name:'獨角仙',g:'蟲',se:[1],t:'n',mode:'tree',max:1,p:.06,hint:'夏夜，有三棵成木',cond:e=>e.treesM>=3||e.oldTree,gift:['tre','horn']},
  {id:'firefly',name:'螢火蟲',g:'蟲',se:[1],t:'n',mode:'none',max:1,p:.15,hint:'夏夜，水質清澈，有三處苔',cond:e=>e.wq>=70&&e.moss>=3,gift:['lotus',6]},
  {id:'reddragon',name:'紅蜻蜓',g:'蟲',se:[2],t:'d',mode:'air',fly:1,max:4,p:.15,hint:'秋天，菊或芒草開花',cond:e=>e.hb.mum||e.hb.pampas},
  {id:'cricket',name:'鈴蟲',g:'蟲',se:[2],t:'n',mode:'herb',at:'pampas',max:2,p:.12,hint:'秋夜，有三叢芒草',cond:e=>(e.hk.pampas|0)>=3},
  {id:'frog',name:'雨蛙',g:'蛙龜',se:[1],t:'n',mode:'pad',max:3,p:.12,hint:'夏夜，有三片荷葉',cond:e=>e.pads>=3},
  {id:'turtle',name:'烏龜',g:'蛙龜',se:[0,1,2],t:'d',mode:'stepW',max:1,p:.08,hint:'春到秋的白天，水裡放一塊飛石',cond:e=>e.stepW>=1,gift:['tre','shellfish']},
  {id:'lizard',name:'蜥蜴',g:'蛙龜',se:[1],t:'d',mode:'rockL',max:1,p:.08,hint:'夏天白天，岸上有石頭',cond:e=>e.rockL>=1,gift:['stone',1]},
  {id:'newt',name:'蠑螈',g:'蛙龜',se:[0],mode:'skate',max:1,p:.07,hint:'春天，有水芭蕉或水草',cond:e=>e.hk.skunk||e.weed>=1,gift:['herb','skunk']},
  {id:'sparrow',name:'麻雀',g:'鳥',t:'d',mode:'land',max:3,p:.1,hint:'岸上種了四株以上的草花',cond:e=>e.herbs>=4||e.fence||e.feeder,gift:['herb','violet']},
  {id:'wagtail',name:'白鶺鴒',g:'鳥',t:'d',mode:'stepL',max:1,p:.07,hint:'岸上鋪了三塊飛石',cond:e=>e.stepL>=3,gift:['stone',1]},
  {id:'whiteeye',name:'綠繡眼',g:'鳥',se:[0,3],t:'d',mode:'tree',max:2,p:.1,hint:'櫻、梅或山茶開花的時候',cond:e=>(e.se===0&&e.tree.sakura)||(e.se===3&&(e.tree.ume||e.hb.camellia)),pol:1},
  {id:'swallow',name:'燕子',g:'鳥',se:[0,1],t:'d',mode:'air',fly:1,max:2,p:.08,hint:'春夏，庭園裡有涼亭',cond:e=>e.pavilion>=1},
  {id:'duck',name:'鴨母子',g:'鳥',se:[0],t:'d',mode:'swim',max:1,p:.06,hint:'春天，池塘是中型以上',cond:e=>e.size>=1,gift:['pet',3]},
  {id:'kingfisher',name:'翠鳥',g:'鳥',se:[0,1,2],t:'d',mode:'perch',max:1,p:.06,hint:'五尾鱂魚，水裡有石頭可以站',cond:e=>e.medaka>=5&&e.rockW+e.stepW>=1,gift:['tre','kfeather']},
  {id:'egret',name:'白鷺',g:'鳥',se:[1],t:'d',mode:'shore',max:1,p:.05,hint:'夏天，大池塘，有蘆葦和鱂魚',cond:e=>e.size>=2&&e.reed>=1&&e.medaka>=3,gift:['tre','wfeather']},
  {id:'mandarin',name:'鴛鴦',g:'鳥',se:[2,3],mode:'swim',max:2,p:.05,hint:'秋冬，大池塘，有三株蘆葦',cond:e=>e.size>=2&&e.reed>=3,gift:['tre','cfeather']},
  {id:'owl',name:'貓頭鷹',g:'鳥',se:[2,3],t:'n',mode:'tree',at:'pine',max:1,p:.05,hint:'秋冬的夜晚，有長大的松',cond:e=>e.tree.pine>=1||e.oldTree,gift:['tre','nfeather']},
  {id:'crane',name:'丹頂鶴',g:'鳥',se:[3],t:'d',mode:'shore',max:1,p:.03,hint:'冬天，庭園十級，有第二座池塘',cond:e=>e.lvl>=10&&e.pond2},
  {id:'cat',name:'貓',g:'獸',t:'d',mode:'stepL',max:1,p:.07,hint:'白天，岸上有飛石可以打盹',cond:e=>e.stepL>=1||e.bench,gift:['tre','acorn',.25]},
  {id:'squirrel',name:'松鼠',g:'獸',se:[2],t:'d',mode:'tree',max:1,p:.08,hint:'秋天，有長大的松或銀杏',cond:e=>e.tree.pine||e.tree.ginkgo,gift:['herb','nandina']},
  {id:'tanuki',name:'狸',g:'獸',se:[2],t:'n',mode:'land',max:1,p:.06,hint:'秋夜，有石燈籠和會落葉的樹',cond:e=>e.lantern>=1&&(e.tree.maple||e.tree.ginkgo),gift:['wood',2]},
  {id:'deer',name:'鹿',g:'獸',se:[2],t:'d',mode:'land',max:1,p:.05,hint:'秋天，有長大的楓和三處苔',cond:e=>e.tree.maple>=1&&e.moss>=3,gift:['herb','gentian']},
  {id:'rabbit',name:'兔',g:'獸',se:[2,3],mode:'land',max:2,p:.06,hint:'秋夜有芒草，或是冬天',cond:e=>e.se===3||(e.night&&e.hk.pampas>=1),gift:['tre','snowball',.5]},
  {id:'fox',name:'狐',g:'獸',se:[3],t:'n',mode:'land',max:1,p:.03,hint:'冬夜，有三座石燈籠',cond:e=>e.lantern>=3,gift:['tre','mask']}];
VIS.forEach((V,i)=>{V.i=i;V.sz=PAINT['v_'+V.id].sz;});
const hasVis=id=>G.vis.some(v=>VIS[v.i].id===id);

/* ---------- 訪客：來去 ---------- */
function visOK(V,e){return(!V.se||V.se.indexOf(e.se)>=0)&&(!V.t||(V.t==='n')===e.night)&&V.cond(e);}
function pickItem(f){let n=0,r=null;for(const o of items)if(f(o)&&Math.random()*++n<1)r=o;return r;}
function visAnchor(V){
  let o=null;const m=V.mode;
  if(m==='flower')o=pickItem(q=>(q.k==='herb'||q.k==='lotus')&&q.st===4);
  else if(m==='pad')o=pickItem(q=>q.k==='lotus'&&q.st>=2);
  else if(m==='emerg')o=pickItem(q=>q.k==='herb'&&HERBS[q.va].zone==='shallow'&&q.st>=2);
  else if(m==='herb')o=pickItem(q=>q.k==='herb'&&HERBS[q.va].id===V.at&&q.st>=2);
  else if(m==='tree')o=pickItem(q=>q.k==='tree'&&q.st>=2&&(!V.at||TREES[q.va].id===V.at))||pickItem(q=>q.k==='tree'&&q.st>=2);
  else if(m==='stepW')o=pickItem(q=>q.k==='step'&&dUV(q)>0);
  else if(m==='perch')o=pickItem(q=>(q.k==='step'||q.k==='rock')&&dUV(q)>0);
  else if(m==='stepL')o=pickItem(q=>q.k==='step'&&dUV(q)<=0);
  else if(m==='rockL')o=pickItem(q=>q.k==='rock'&&dUV(q)<=0);
  if(o)return[o.u,o.v];
  if(m==='shore'){const a=Math.random()*TAU,r=.95*blob(a);return[Math.cos(a)*r,Math.sin(a)*r];}
  if(m==='land'){for(let i=0;i<30;i++){const x=60+Math.random()*(W-120),y=H*.12+Math.random()*H*.66;if(depth(x,y)<-.22)return toUV(x,y);}return null;}
  if(m==='skate'){const a=Math.random()*TAU,r=(.3+Math.random()*.45)*blob(a);return[Math.cos(a)*r,Math.sin(a)*r];}
  if(m==='swim'||m==='air'||m==='none')return[0,0];
  return null;
}
const GIFT_DAY=6;
function giftText(V){const g=V.gift;if(!g)return'';
  if(g[2]&&Math.random()>g[2])return'';
  const day=Math.floor((Date.now()-G.t0)/864e5);if(G.gd!==day){G.gd=day;G.gn=0;}if(G.gn>=GIFT_DAY)return'';G.gn++;
  if(g[0]==='pet'){G.petals+=g[1];return'花瓣 '+g[1]+' 片';}
  if(g[0]==='stone'){G.mat.stone+=g[1];return'石材';}
  if(g[0]==='wood'){G.mat.wood+=g[1];return'竹木';}
  if(g[0]==='tre'){G.tre[g[1]]=(G.tre[g[1]]|0)+1;return TRE[g[1]];}
  if(g[0]==='herb'){const i=HID[g[1]];G.hs[i]++;return HERBS[i].name+'種子';}
  if(g[0]==='lotus'){if(G.dl[g[1]]&&Math.random()<.6){G.petals+=2;return'花瓣 2 片';}G.seeds[g[1]]++;G.dl[g[1]]=1;return LOTUS[g[1]].name+'的蓮子';}
  return'';
}
function visStep(sec,quiet){
  G.vt+=sec;let n=Math.min(1500,Math.floor(G.vt/45));if(n<=0)return;G.vt=n>=1500?0:G.vt-n*45;
  let e=null,dirty=false;
  for(let it=0;it<n;it++){
    if(it%20===0)e=env();
    for(let i=G.vis.length-1;i>=0;i--){const v=G.vis[i],V=VIS[v.i];v.left-=45;
      if(v.left<=0||!visOK(V,e)){G.vis.splice(i,1);dirty=true;const g=v.left<=0?giftText(V):'';
        if(g){if(quiet){if(G.note.length<6)G.note.push(V.name+'留下了'+g);}else toast(V.name+'離開了，留下'+g,3000);}}}
    if(G.vis.length>=10)continue;
    for(const V of VIS){if(Math.random()>=V.p||!visOK(V,e))continue;let c=0;for(const v of G.vis)if(v.i===V.i)c++;if(c>=V.max)continue;
      const a=visAnchor(V);if(!a)continue;
      G.vis.push({i:V.i,u:a[0],v:a[1],left:180+Math.random()*420,seed:Math.random()*100,age:quiet?9:0});dirty=true;
      G.vc[V.id]=(G.vc[V.id]|0)+1;const first=!G.dv[V.id];G.dv[V.id]=1;
      if(quiet){if(first&&G.note.length<6)G.note.push(V.name+'來過');}
      else{toast((first?'新訪客：':'')+V.name+'來了',2800);tone(SCALE[first?7:3],.05,1.6);}
      if(G.vis.length>=10)break;}
  }
  if(dirty&&!quiet){save();syncUI();}
}
function visAnim(dt){for(const v of G.vis)v.age=(v.age||0)+dt;}
const vTmp=[0,0,0];
function visPath(v,V,t,out){
  let x=P.cx+v.u*P.rx,y=P.cy+v.v*P.ry;const m=V.mode,s=v.seed;
  if(V.fly&&m!=='air'){const r=m==='emerg'?34:60;x+=Math.cos(t*1.3+s)*r*(.6+.4*Math.sin(t*.37+s));y+=Math.sin(t*1.7+s*2)*r*(.6+.4*Math.cos(t*.29+s));}
  else if(m==='air'){x=W/2+Math.cos(t*.25+s)*W*.55;y=H*.45+Math.sin(t*.33+s*1.7)*H*.36;}
  else if(m==='skate'){x+=Math.sin(t*.21+s)*70+Math.sin(t*.9+s)*14;y+=Math.cos(t*.17+s*2)*60+Math.cos(t*.8+s)*12;}
  else if(m==='swim'){const a=t*.07+s,r=(.42+.2*Math.sin(t*.05+s))*blob(a);x=P.cx+Math.cos(a)*P.rx*r;y=P.cy+Math.sin(a)*P.ry*r;}
  else if(m==='land'){x+=Math.sin(t*.09+s)*46;y+=Math.cos(t*.07+s*2)*34;}
  else if(m==='tree'){x+=Math.cos(s*7)*40;y+=Math.sin(s*7)*40;}
  out[0]=x;out[1]=y;
}
function visPos(v,V){
  const t=reduce?v.seed:T;visPath(v,V,t,vTmp);const x=vTmp[0],y=vTmp[1];let h=v.seed;
  const m=V.mode;
  if(V.fly||m==='air'||m==='skate'||m==='swim'||m==='land'){visPath(v,V,t+.08,vTmp);h=Math.atan2(vTmp[1]-y,vTmp[0]-x);}
  else if(m==='shore'||m==='perch')h=Math.atan2(-v.v,-v.u);
  vTmp[0]=x;vTmp[1]=y;vTmp[2]=h;return vTmp;
}
function visDraw(){
  for(let i=0;i<G.vis.length;i++){const v=G.vis[i],V=VIS[v.i];if(V.mode==='none')continue;
    const p=visPos(v,V),a=Math.min(1,(v.age==null?9:v.age)/1.5),s=V.sz*(V.fly?1+Math.sin(T*22+v.seed)*.09:1+Math.sin(T*2+v.seed)*.015);
    spr('v_'+V.id,p[0],p[1],s,p[2],a,1);}
}
function visTap(x,y){
  for(const v of G.vis){const V=VIS[v.i];if(V.mode==='none')continue;const p=visPos(v,V);
    if(Math.hypot(x-p[0],y-p[1])<18*V.sz+10){toast(V.name+(G.vc[V.id]>1?'（第 '+G.vc[V.id]+' 次來）':''),2000);tone(SCALE[6],.04,1);return true;}}
  return false;
}
function awayMsg(away){
  const n=G.note.splice(0);
  if(n.length)return'你不在的時候：'+n.slice(0,4).join('、');
  return away>45?'你不在的時候，水又流動了 '+Math.max(1,Math.round(away/60))+' 分鐘':'點水面，水就會活起來；水活著，花才會長';
}
/* ---------- 圖鑑的新分類 ---------- */
function bookExtra(sec,b){
  sec('池中住客',RES.map(r=>['r_'+r.id,r.name,!!G.dr[r.id],r.hint]));
  for(const g of['蟲','蛙龜','鳥','獸'])sec('訪客・'+g,VIS.filter(V=>V.g===g).map(V=>['v_'+V.id,V.name,!!G.dv[V.id],V.hint]));
  const t=Object.keys(G.tre).filter(k=>G.tre[k]>0&&TRE[k]).map(k=>TRE[k]+' ×'+G.tre[k]).join('、');
  b.appendChild(mk('h3',null,'倉庫'));b.appendChild(mk('p','note','石材 '+G.mat.stone+'　竹木 '+G.mat.wood+(t?'　珍品：'+t:'　還沒有珍品')));
}
/* ---------- 啟動 ---------- */
if(!initGL()){g2=cv.getContext('2d');buildAtlas();}
bindInput();
const d0=load()||starter();
if(d0.pond&&SHAPES[d0.pond.shape|0]){pond.shape=d0.pond.shape|0;pond.size=clamp(d0.pond.size|0,0,2);B=SHAPES[pond.shape].b;HB=SHAPES[pond.shape].h;Bf.set(B);}
resize();
apply(d0);
const away=offline((Date.now()-G.t)/1000);syncUI();
addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();else{offline((Date.now()-G.t)/1000);G.t=Date.now();last=0;syncUI();if(G.note.length)toast(awayMsg(0),4200);}});
showFps();
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(resize,120);});
setTimeout(()=>toast(awayMsg(away),4600),700);
if(location.hash==='#dev')Object.assign(window.__pond,{adv,env,api:{G:()=>G,items:()=>items,fish:()=>fish,place,harvest,waterTree,toW,depth,blob,P,VIS,HERBS,TREES,LOTUS,RES,COST,DECOR,HID,save,syncUI,setTool:t=>{tool=t;},used:()=>atlasUsed}});
requestAnimationFrame(frame);
})();
