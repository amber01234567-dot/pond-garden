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
function layoutPond(){const S=SHAPES[pond.shape],z=SIZES[pond.size];let rx=Math.min(W*.43/GS,900),ry=Math.min(H*.3/GS,560);if(S.round)rx=ry=Math.min(rx,ry);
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
const DECOR=['rock','step','moss','lantern'],COST={rock:3,step:3,moss:10,flower:4,lantern:80,maple:12};
// 岸邊草花：se 是開花的季節（0 春 1 夏 2 秋 3 冬），leaf 是葉叢樣式
const SEAS=['春','夏','秋','冬'];
const HERBS=[
  {id:'iris',name:'鳶尾',se:0,leaf:0,src:'grow'},{id:'phlox',name:'芝櫻',se:0,leaf:1,src:'grow'},
  {id:'hydrangea',name:'繡球',se:1,leaf:1,src:'grow'},{id:'bellflower',name:'桔梗',se:1,leaf:0,src:'grow'},
  {id:'lycoris',name:'彼岸花',se:2,leaf:0,src:'grow'},{id:'mum',name:'菊',se:2,leaf:1,src:'grow'},
  {id:'narcissus',name:'水仙',se:3,leaf:0,src:'grow'},{id:'camellia',name:'山茶',se:3,leaf:1,src:'grow'}];
const HSTAGE=['芽','幼苗','成葉','花苞','開花'],HDUR=[20,40,80,100],HPRICE=5;
// 樹：can 是四季用哪一張樹冠（-1 是落葉後的枯枝）
const CANP=[
  [['#5e1414','#761a17','#8a1f1a'],['#a52620','#be3220','#cf4024'],['#dd5529','#ea6f2f','#f28e3c','#f6a94e']],
  [['#1f4a22','#27592a','#2f6830'],['#3a7b33','#46893a','#519640'],['#63a848','#78b854','#8cc662','#a3d476']],
  [['#3a6a2c','#487a34','#55893a'],['#6a9f42','#7bb04c','#8cbf58'],['#a2cf66','#b6dc78','#c8e68c','#d9f0a2']],
  [['#b06a86','#c07a96','#cc88a2'],['#e3a0b8','#eeb2c6','#f4bfd0'],['#f9cedb','#fcdbe5','#fee8ee','#fff4f6']],
  [['#7a4a18','#8f5a1c','#a36a20'],['#c08428','#d0962e','#dca638'],['#e8b848','#f0c85c','#f6d674','#fae38e']]];
const TREES=[{id:'maple',name:'楓',can:[2,1,0,-1],icon:0,hint:'秋天轉紅、落葉',src:'grow'},{id:'sakura',name:'櫻',can:[3,1,4,-1],icon:3,hint:'春天滿開、花瓣飄落',src:'grow'}];
const TSTAGE=['樹苗','幼木','成木'],TDUR=[86400,172800],TPRICE=200,WATER=8*3600e3;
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
const GS=1.3,ZMAX=2.8*GS,MATP=40;let simOn=false;
const cam={x:0,y:0,z:1};
function clampCam(){cam.z=clamp(cam.z,1,ZMAX);cam.x=clamp(cam.x,0,W-W/cam.z);cam.y=clamp(cam.y,0,H-H/cam.z);}
function zoomAt(px,py,z){const wx=cam.x+px/(sc*cam.z),wy=cam.y+py/(sc*cam.z);cam.z=clamp(z,1,ZMAX);cam.x=wx-px/(sc*cam.z);cam.y=wy-py/(sc*cam.z);clampCam();syncUI();}

/* ---------- 存檔 ---------- */
const KEY='pondgarden.v2';
function save(){if(simOn)return;G.t=Date.now();try{localStorage.setItem(KEY,JSON.stringify({v:2,pond,
  items:items.map(o=>{const r={k:o.k,u:+o.u.toFixed(4),v:+o.v.toFixed(4),s:o.s,sz:o.sz};if(o.k==='lotus'||o.k==='herb'||o.k==='tree'){r.va=o.va;r.st=o.st;r.g=+o.g.toFixed(4);}if(o.k==='tree'){r.w=o.w;r.lt=o.lt;}return r;}),
  fish:fish.map(f=>({k:f.k,s:f.s,gr:+(f.gr==null?1:f.gr).toFixed(3)})),muted,G,paths:pathSave()}));}catch(e){}}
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
  fish=[];d.fish.slice(0,24).forEach(f=>{if(KOI[f.k]){addFish(f.k,f.s,null);const q=fish[fish.length-1];q.gr=f.gr==null?1:+f.gr||0;fishSize(q);}});pathLoad(d.paths);
  SE=season();nightOn=calcNight();night=nightOn?1:0;muted=!!d.muted;sel=null;tool='hand';sDirty=true;sparks.length=0;treeTick();buildTray();syncUI();
}
// 換池塘形狀或大小：池裡和岸上的東西照「離岸邊多遠」搬到新位置
function setPond(shape,size){
  const So=SHAPES[pond.shape],Sn=SHAPES[shape];
  for(const o of items.concat(fish,pathNodes())){const a=Math.atan2(o.v,o.u),k=blobOf(Sn,a)/blobOf(So,a);o.u*=k;o.v*=k;}pathsDirty=true;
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
    const dur=lot?DUR:HDUR;let t=sec*sp*(lot?(SE===1?1.5:SE===3?.35:1):1),st0=o.st;
    // 蓮花在冬天長得很慢；草花只在自己的季節結花苞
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
  G.wt=(G.wt|0)+1;plop();tone(SCALE[3],.07,1.6);toast('澆水了。接下來 8 小時，'+TREES[o.va].name+'會慢慢長',2600);save();
}
function offline(sec){return elapse(sec,true);}
function harvest(o){
  const va=o.va,x=P.cx+o.u*P.rx,y=P.cy+o.v*P.ry;o.st=2;o.g=0;G.harv++;let msg;
  if(o.k==='herb'){G.hs[va]++;G.petals+=1;msg='收成'+HERBS[va].name+'：種子 +1、花瓣 +1';if(Math.random()<(pollin()?.7:.3)){G.hs[va]++;msg='收成'+HERBS[va].name+'：種子 +2、花瓣 +1';}}
  else{G.seeds[va]+=2;G.petals+=2;G.hv[va]++;msg='收成'+LOTUS[va].name+'：蓮子 +2、花瓣 +2';const nx=LOTUS[va+1];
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
  if(k==='showa')spots.push({t:.02,o:.5,r:.7,c:1,a:1,e:.8});if(KOI[k].fix)KOI[k].fix(spots,r);
  const f={k,s:seed,u,v,a:r()*TAU,sp:28+r()*18,len:104+r()*42,ph:r()*9,wn:r()*100,spots,born:at?T:-9,boost:0,tr:0,v_:30,slot:-1};
  f.gr=1;f.L0=f.len;fish.push(f);bakeFish(f);
}
function stepFish(f,dt){
  const x0=P.cx+f.u*P.rx,y0=P.cy+f.v*P.ry;let x=x0,y=y0;
  f.wn+=dt*.35;let turn=(Math.sin(f.wn*1.3+f.ph)+Math.sin(f.wn*.7+f.ph*2))*.32;
  let tx=0,ty=0,best=1e9,has=false,eat=false,fi=-1;
  for(let i=0;i<food.length;i++){const p=food[i];if(T<p.t)continue;const d=Math.hypot(p.x-x,p.y-y);if(d<best&&d<480){best=d;tx=p.x;ty=p.y;has=true;eat=true;fi=i;}}
  if(!has)for(let i=0;i<ripples.length;i++){const r=ripples[i];if(!r.lure||T-r.t>7)continue;const d=Math.hypot(r.x-x,r.y-y);if(d<best&&d<560){best=d;tx=r.x;ty=r.y;has=true;}}
  if(!has&&ptr&&ptr.moved&&!ptr.pan&&!ptr.obj&&!ptr.line&&tool==='hand'&&depth(ptr.x,ptr.y)>.03){const d=Math.hypot(ptr.x-x,ptr.y-y);if(d<320){best=d;tx=ptr.x;ty=ptr.y;has=true;}}
  let want=0,hw=false,gain=1.4;
  if(has&&(eat||best>50)){want=Math.atan2(ty-y,tx-x);hw=true;if(eat)gain=3;}
  else if(!has){ // 每尾魚有自己想去的地方，隔一陣子換一個，魚才會散開
    if(!(f.ht>T)){f.ht=T+7+Math.random()*9;const a=Math.random()*TAU,d=Math.sqrt(Math.random())*.66;f.hx=Math.cos(a)*d;f.hy=Math.sin(a)*d;}
    want=Math.atan2(P.cy+f.hy*P.ry-y,P.cx+f.hx*P.rx-x);hw=true;gain=.55;}
  const dp=depth(x,y);
  if(dp<.16){want=Math.atan2(P.cy+(f.hy||0)*P.ry*.5-y,P.cx+(f.hx||0)*P.rx*.5-x);hw=true;gain=2.4;}
  if(hw){const d=((want-f.a+Math.PI*3)%TAU)-Math.PI;turn+=clamp(d,-1,1)*gain;}
  if(!eat)for(let i=0;i<fish.length;i++){const o=fish[i];if(o===f)continue;const ox=P.cx+o.u*P.rx-x,oy=P.cy+o.v*P.ry-y,d=Math.hypot(ox,oy),R=(f.len+o.len)*.3;
    if(d<R&&d>1)turn+=((Math.cos(f.a)*oy-Math.sin(f.a)*ox)>0?-1:1)*(1-d/R)*1.7;}
  f.a+=turn*dt;f.tr=lerp(f.tr,clamp(turn,-1.6,1.6),Math.min(1,dt*3));
  f.boost=Math.max(0,f.boost-dt*1.2);
  const lure=has&&best>50?1.6:1;
  const v=eat?f.sp*2.3:f.sp*(lure+f.boost*3)*(has&&best<=50?.35:1);
  f.v_=v;x+=Math.cos(f.a)*v*dt;y+=Math.sin(f.a)*v*dt;
  if(whirl){const dx=x-whirl.x,dy=y-whirl.y,d=Math.hypot(dx,dy),k=1-(T-whirl.t)/whirl.life;
    if(k>0&&d<whirl.R&&d>4){const q=k*(1-d/whirl.R),m=q*170*dt*whirl.dir,nx=x-dy/d*m-dx/d*Math.abs(m)*.22,ny=y+dx/d*m-dy/d*Math.abs(m)*.22;
      if(depth(nx,ny)>.06){x=nx;y=ny;}f.a+=whirl.dir*q*2.4*dt;}}
  if(eat&&best<f.len*.32+10&&fi<food.length){food.splice(fi,1);f.boost=.5;ripple(tx,ty,.35);fedFish(f);}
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
  let x,y,rowH;const wide=!lite&&(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096);
  const tries=wide?[[2048,1],[4096,1]]:[[2048,1]];for(let m=.95;m>.5;m*=.95)tries.push([wide?4096:2048,m]);
  for(const[aw,m]of tries){AW=aw;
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
  groundMoss(c,r);
  // 岸：濕土、卵石
  c.save();c.shadowColor='rgba(60,60,30,.5)';c.shadowBlur=34*sc*gdpr;c.fillStyle='#a8996c';pondPath(c,1.1);c.fill();c.restore();
  c.fillStyle='#d9c796';pondPath(c,1.08);c.fill();c.fillStyle='#e8d9ac';pondPath(c,1.05);c.fill();
  c.save();pondPath(c,1.14);c.clip();
  const pc=[[178,168,140],[214,204,176],[146,146,134],[196,186,160],[228,222,202],[120,122,112]];
  for(let i=0;i<3400;i++){const a=r()*TAU,k=.985+Math.pow(r(),1.4)*.1,bl=blob(a)*k,x=P.cx+Math.cos(a)*P.rx*bl,y=P.cy+Math.sin(a)*P.ry*bl,rr=2.5+r()*r()*8,col=pc[r()*6|0];
    c.fillStyle='rgba(30,30,20,.3)';c.beginPath();c.ellipse(x+1.4,y+2,rr,rr*.85,0,0,TAU);c.fill();
    const gr=c.createRadialGradient(x-rr*.3,y-rr*.35,0,x,y,rr);gr.addColorStop(0,'rgb('+col.map(v=>Math.min(255,v+34))+')');gr.addColorStop(1,'rgb('+col.map(v=>v-30)+')');
    c.fillStyle=gr;c.beginPath();c.ellipse(x,y,rr,rr*.85,r()*3,0,TAU);c.fill();}
  c.restore();
  // 池底：由淺到深
  const stops=[[236,222,180],[214,226,190],[150,218,202],[92,202,198],[58,178,188],[40,150,170],[30,124,152]];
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
  sc=Math.min(vw/1000,vh/1500)/GS;W=vw/sc;H=vh/sc;
  layoutPond();clampCam();
  const key=vw+'x'+vh+':'+pond.shape+':'+pond.size;
  if(key!==gKey){gKey=key;const dd=Math.min(2,devicePixelRatio||1);
    gdpr=lite?Math.min(dd,1.5):Math.min(dd*(mobile?1.6:2),4096/Math.max(vw,vh),Math.sqrt((mobile?3.4e6:7e6)/(vw*vh)));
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
    w=mix(w,vec3(.10,.50,.55),.14*smoothstep(0.0,.6,d));
    w*=1.0-.14*exp(-d*16.0);
    float c1=caus(wp/560.0+off*.0016,t*.32);
    w*=.9+.22*c1;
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
// 任意仿射的貼圖：圖內座標 (px,py) 落在 o + px*u + py*v，用來把立面剪影倒成地上的影子
function sprA(name,ox,oy,ux,uy,wx,wy,a,nf){
  const p=SP[name];if(!p)return;
  if(!gl){g2.save();g2.transform(ux,uy,wx,wy,ox,oy);g2.globalAlpha=a;g2.drawImage(atlasC,p.sx,p.sy,p.sw,p.sh,p.x0,p.y0,p.x1-p.x0,p.y1-p.y0);g2.restore();return;}
  if(vn+48>VB.length)flush();
  const ax=ox+p.x0*ux+p.y0*wx,ay=oy+p.x0*uy+p.y0*wy,bx=ox+p.x1*ux+p.y0*wx,by=oy+p.x1*uy+p.y0*wy,
        cx=ox+p.x0*ux+p.y1*wx,cy=oy+p.x0*uy+p.y1*wy,dx=ox+p.x1*ux+p.y1*wx,dy=oy+p.x1*uy+p.y1*wy;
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
    else if(DEC[o.k]&&DEC[o.k].name)drawDec(o,x,y,s,v,a);else spr(o.k+v,x,y,s,0,a,1);}
}
function drawOverlays(){
  for(let i=0;i<items.length;i++){const o=items[i];if(o.k==='tree'&&o.st<2&&nowMs>o.w)spr('drop',P.cx+o.u*P.rx,P.cy+o.v*P.ry-70*treeK(o)*o.sz-12+Math.sin(T*3+o.s)*4,1.5,0,1,0);}
  for(let i=0;i<sparks.length;i++){const p=sparks[i],q=1-(T-p.t)/p.life;if(q>0)spr('spark',p.x,p.y,.6+q*.8,0,q,0);}
  for(let i=0;i<leaves.length;i++){const l=leaves[i],age=T-l.t,al=Math.min(1,age*2,(l.life-age));if(al>0)spr('leaf'+l.c,l.x,l.y,1,l.r,al,1);}
  if(night>.01){
    for(let i=0;i<items.length;i++){const o=items[i];const gw=GLOW[o.k];if(!gw)continue;spr('glow',P.cx+o.u*P.rx,P.cy+o.v*P.ry,(1+Math.sin(T*7+o.s)*.04+Math.sin(T*13+o.s)*.03)*gw,0,night,0);}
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
  useTex(texA);drawPaths();drawItems(list);visDraw();drawOverlays();playDraw();wxDraw();flush();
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
  drawPaths();drawItems(list);visDraw();
  if(night>.01){g2.fillStyle='rgba(8,19,51,'+(.68*night)+')';g2.fillRect(cam.x,cam.y,W/cam.z,H/cam.z);}
  drawOverlays();playDraw();wxDraw();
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
function tone(freq,vol,dur,type){if(simOn)return;
  if(!audio())return;if(ac.state==='suspended')ac.resume().catch(()=>{});
  const t=ac.currentTime,o=ac.createOscillator(),o2=ac.createOscillator(),gn=ac.createGain(),g2=ac.createGain();
  o.type=type||'sine';o.frequency.value=freq;o2.type='sine';o2.frequency.value=freq*2.01;g2.gain.value=.22;
  gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(vol,t+.008);gn.gain.exponentialRampToValueAtTime(.0005,t+dur);
  o.connect(gn);o2.connect(g2);g2.connect(gn);gn.connect(master);gn.connect(wet);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05);
}
function plop(){if(simOn)return;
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
function ripple(x,y,big,lure){if(simOn)return;ripples.push({x,y,t:T,big:big||1,lure:!!lure});if(ripples.length>40)ripples.shift();}
let toastTimer=0;
function toast(msg,ms){if(simOn)return;const el=$('toast');el.textContent=msg;el.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('on'),ms||2200);}
function zoneOK(k,x,y,o){if(k==='herb'&&o)return !herbZone(o.va,x,y);const z=ITEMS[k].zone,d=depth(x,y);if(z==='water')return d>.09;if(z==='land')return d<-.05;return true;}
function hitItem(x,y){
  const list=sorted();
  for(let i=list.length-1;i>=0;i--){const o=list[i],[ox,oy]=toW(o.u,o.v),R=o.k==='tree'?Math.max(30,60*treeK(o)):o.k==='herb'?(o.st===0?30:44):o.k==='lotus'?(o.st===0?30:padR(o)*padK(o)):ITEMS[o.k].r;if(Math.hypot(x-ox,y-oy)<R*o.sz+8)return o;}
  return null;
}
function hitFish(x,y){for(const f of fish){const[fx,fy]=toW(f.u,f.v);if(Math.hypot(x-fx,y-fy)<f.len*.36)return f;}return null;}
function place(k,x,y){
  if(pathTap(k,x,y))return;
  if(items.length>=160){toast('庭園已經擺滿了，先收回一些吧');return;}
  const[u,v]=toUV(x,y),pre=k.slice(0,4),va=+k.slice(4),base=()=>({u,v,s:Math.random()*1e6|0,sz:1,va,st:0,g:0,w:0,lt:Date.now(),b0:-99,grow:0});
  if(pre==='seed'){
    if(G.seeds[va]<1){toast('這種蓮子用完了，等花開收成就有');tool='hand';syncUI();return;}
    if(depth(x,y)<=.09){toast('蓮子要種在水裡');return;}
    if(cntItems('lotus')>=lotusCap()){toast('現在的池塘最多養 '+lotusCap()+' 株蓮花。庭園升級後可以養更多');tool='hand';syncUI();return;}
    for(const o of items)if(o.k==='lotus'){const[ox,oy]=toW(o.u,o.v);if(Math.hypot(ox-x,oy-y)<70){toast('這裡太擠了，換個位置');return;}}
    G.seeds[va]--;G.pl=(G.pl|0)+1;items.push(Object.assign(base(),{k:'lotus'}));
    ripple(x,y,1);plop();if(G.seeds[va]<1)tool='hand';save();syncUI();return;}
  if(pre==='herb'||pre==='tree'){const inv=pre==='herb'?G.hs:G.ts,nm=(pre==='herb'?HERBS:TREES)[va].name;
    if(inv[va]<1){toast(nm+'用完了，種子店可以用花瓣換');tool='hand';syncUI();return;}
    {const zm=pre==='herb'?herbZone(va,x,y):(depth(x,y)>=-.05?'要種在岸上':'');if(zm){toast(nm+zm);return;}}
    if(pre==='herb'&&cntItems('herb')>=herbCap()){toast('現在的庭園最多種 '+herbCap()+' 株草花。庭園升級後可以種更多');tool='hand';syncUI();return;}
    for(const o of items)if(o.k===pre){const[ox,oy]=toW(o.u,o.v);if(Math.hypot(ox-x,oy-y)<(pre==='herb'?55:120)){toast('這裡太擠了，換個位置');return;}}
    inv[va]--;G.pl=(G.pl|0)+1;items.push(Object.assign(base(),{k:pre}));tok();
    if(pre==='tree'){toast('種下'+nm+'苗了。點它澆水，樹才會長',3000);}
    else if(HERBS[va].se>=0&&HERBS[va].se!==SE)toast(nm+'會先長葉子，等到'+SEAS[HERBS[va].se]+'天才開花',3000);
    if(inv[va]<1)tool='hand';save();syncUI();return;}
  if(!zoneOK(k,x,y)){toast(ITEMS[k].name+(ITEMS[k].zone==='water'?'要放在水面上':'要放在岸上'));return;}
  if(!payOK(k))return;
  if(G.petals<COST[k]){toast(ITEMS[k].name+'要 '+COST[k]+' 片花瓣，收成就有');return;}
  G.petals-=COST[k];payMat(k,-1);G.dd[k]=1;items.push(Object.assign(base(),{k,b0:T}));
  if(depth(x,y)>0){ripple(x,y,1);plop();}else tok();
  if(G.petals<COST[k])tool='hand';save();syncUI();
}
let ptr=null,pinch=null,hold=false;const pts=new Map();
function pos(e){const r=cv.getBoundingClientRect();return[cam.x+(e.clientX-r.left)/(sc*cam.z),cam.y+(e.clientY-r.top)/(sc*cam.z)];}
function cancelPtr(){if(ptr&&ptr.obj&&ptr.moved){ptr.obj.u=ptr.ou;ptr.obj.v=ptr.ov;}ptr=null;}
function bindInput(){
cv.addEventListener('pointerdown',e=>{
  audio();if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});document.body.classList.remove('photo');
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
    cam.z=clamp(pinch.z*d/pinch.d,1,ZMAX);cam.x=wx-mx/(sc*cam.z);cam.y=wy-my/(sc*cam.z);clampCam();syncUI();return;}
  if(!ptr||e.pointerId!==ptr.id)return;
  if(!ptr.moved&&Math.hypot(e.clientX-ptr.sx,e.clientY-ptr.sy)>8){ptr.moved=true;if(ptr.obj)sel=null;ptr.pan=!ptr.obj&&cam.z>1.01&&lnOf(tool)<0&&(tool!=='hand'||depth(ptr.x0,ptr.y0)<=.03);}
  if(ptr.pan){cam.x=ptr.cx-(e.clientX-ptr.sx)/(sc*cam.z);cam.y=ptr.cy-(e.clientY-ptr.sy)/(sc*cam.z);clampCam();return;}
  const[x,y]=pos(e);ptr.x=x;ptr.y=y;
  if(ptr.moved&&lineMove(ptr,x,y))return;
  if(ptr.moved&&ptr.obj){[ptr.obj.u,ptr.obj.v]=toUV(x+ptr.dx,y+ptr.dy);}
  if(ptr.moved&&!ptr.obj&&tool==='hand'&&depth(x,y)>.03)swirlMove(ptr,x,y);
  if(ptr.moved&&!ptr.obj&&tool==='hand'&&depth(x,y)>.03&&(!ptr.lastR||Math.hypot(x-ptr.lastR[0],y-ptr.lastR[1])>60)){ripple(x,y,.6);ptr.lastR=[x,y];}
});
function up(e){
  pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(pts.size===0&&hold){hold=false;ptr=null;return;}
  if(!ptr||e.pointerId!==ptr.id)return;const p=ptr;ptr=null;const x=p.x,y=p.y;
  if(p.pan)return;
  if(p.obj&&p.moved){const[ox,oy]=toW(p.obj.u,p.obj.v);
    if(!zoneOK(p.obj.k,ox,oy,p.obj)){const q=p.obj,m=q.k==='herb'?HERBS[q.va].name+herbZone(q.va,ox,oy):ITEMS[q.k].name+(ITEMS[q.k].zone==='water'?'要放在水面上':'要放在岸上');q.u=p.ou;q.v=p.ov;toast(m);}
    else{if(depth(ox,oy)>0){ripple(ox,oy,1);plop();}else tok();save();}
    return;}
  if(p.moved){lineUp(p);return;}
  if(tool==='feed'){feedAt(x,y);return;}
  if(tool!=='hand'){place(tool,x,y);return;}
  if(p.obj){const o=p.obj;if((o.k==='lotus'||o.k==='herb')&&o.st===4){sel=null;harvest(o);return;}
    if(o.k==='tree'&&o.st<2&&Date.now()>o.w){sel=null;waterTree(o);return;}sel=sel===o?null:o;return;}
  if(visTap(x,y))return;
  if(driftTap(x,y))return;
  const f=hitFish(x,y);
  if(f&&depth(x,y)>0){sel=sel===f?null:f;ripple(x,y,.7);return;}
  sel=null;
  if(depth(x,y)>.02){
    ripple(x,y,1.5,true);plop();const[u,v]=toUV(x,y);G.bank=Math.min(bankCap(),G.bank+20);G.tp=(G.tp|0)+1;
    const idx=clamp(Math.round((u*.5+.5)*6+(.5-v*.5)*4),0,SCALE.length-1);tone(SCALE[idx],.13,2.6);
    for(const q of fish){const[fx,fy]=toW(q.u,q.v);if(Math.hypot(fx-x,fy-y)<80){q.boost=1;q.a=Math.atan2(fy-y,fx-x);}}
  }
}
cv.addEventListener('pointerup',up);
cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(pts.size===0)hold=false;cancelPtr();});
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,cam.z*Math.exp(-e.deltaY*.0016));},{passive:false});
}
$('bZoom').addEventListener('click',()=>{if(cam.z>1.05){cam.z=1;clampCam();syncUI();toast('整座庭園。再點一次回到池塘',2200);}else{homeCam();syncUI();}});
const SZ=[.8,1,1.25];
$('aVar').addEventListener('click',()=>{if(!sel||sel.len)return;sel.s=(vi(sel)+1)%VAR[sel.k].length;save();});
$('aSize').addEventListener('click',()=>{if(!sel||sel.len)return;sel.sz=SZ[(SZ.indexOf(sel.sz)+1)%3];save();});
$('aDel').addEventListener('click',()=>{
  if(!sel)return;
  if(sel.len){freeSlot(sel);fish=fish.filter(f=>f!==sel);toast('放生了。池塘夠好，還會有魚游來');}
  else{items=items.filter(o=>o!==sel);if(sel.k==='lotus'){G.seeds[sel.va]++;toast('收回一顆'+LOTUS[sel.va].name+'蓮子');}else if(sel.k==='herb'){G.hs[sel.va]++;toast('收回一顆'+HERBS[sel.va].name+'種子');}else if(sel.k==='tree'){G.ts[sel.va]++;toast('收回'+TREES[sel.va].name+'，會變回樹苗');}else{G.petals+=COST[sel.k];payMat(sel.k,1);toast('收回'+ITEMS[sel.k].name+'，花瓣 +'+COST[sel.k]);}}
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
  d.push([null]);trayExtra(d);return d;
}
function buildTray(){
  const tray=$('tray'),defs=trayDefs();tray.textContent='';traySig=defs.map(d=>d[0]).join();
  defs.forEach((d,i)=>{
    if(!d[0]||i===2)tray.appendChild(mk('div','sep'));
    if(!d[0])return;
    const b=mk('button','chip');b.dataset.k=d[0];b.setAttribute('aria-pressed',d[0]===tool);
    const sub=mk('span','sub',d[0]==='hand'||d[0]==='shop'||d[0]==='deco'?'\u00a0':'');sub.id='sub_'+d[0];b.append(thumb(d[0],true),mk('span',null,d[1]),sub);
    b.addEventListener('click',()=>{audio();
      if(d[0]==='shop'){shopSheet();return;}if(d[0]==='deco'){decoSheet();return;}
      tool=tool===d[0]?'hand':d[0];sel=null;syncUI();
      if(tool==='hand'||toolHint(tool))return;
      if(COST[tool])toast(G.petals<COST[tool]?d[1]+'要 '+COST[tool]+' 片花瓣，收成就有':'點畫面擺放'+d[1]+'，再點一次圖示回到觸碰',2200);
      else toast(tool.slice(0,4)==='seed'?'點水面種下'+d[1]:'點岸上種下'+d[1],2200);});
    tray.appendChild(b);
  });
}
function trayLabels(){
  if(trayDefs().map(d=>d[0]).join()!==traySig)buildTray();
  const cnt=(id,n)=>{const e=$('sub_'+id);if(e){e.textContent='×'+n;e.parentNode.classList.toggle('dim',n<1);}};
  LOTUS.forEach((L,i)=>cnt('seed'+i,G.seeds[i]));HERBS.forEach((h,i)=>cnt('herb'+i,G.hs[i]));TREES.forEach((t,i)=>cnt('tree'+i,G.ts[i]));
  DECOR.forEach(k=>{const e=$('sub_'+k);if(e){e.textContent=DEC[k]?costShort(DEC[k].cost):COST[k]+' 瓣';e.parentNode.classList.toggle('dim',DEC[k]?!afford(DEC[k].cost):G.petals<COST[k]);}});
}
function hud(){
  const cap=bankCap(),s=Math.ceil(G.bank);$('hbar').style.width=Math.round(clamp(G.bank/cap,0,1)*100)+'%';
  $('hse').textContent='Lv'+lvl()+'　'+SEAS[SE]+' '+seasonDay()+'/7'+(G.wx?'・'+WXN[G.wx]:'');
  $('hwt').textContent=G.bank>0?(s/60|0)+':'+('0'+s%60).slice(-2):'靜止';$('hpt').textContent='花瓣 '+G.petals;$('hfi').textContent='魚 '+fish.length+'　水'+wqName();
  let tip='',n=0,bloom=0,grow=0,dry=0;
  for(const o of items){if(o.k==='lotus'||o.k==='herb'){n++;if(o.st===4)bloom++;else if(!(o.st===2&&!canBud(o)))grow++;}else if(o.k==='tree'&&o.st<2&&nowMs>o.w)dry++;}
  if(!n)tip=G.seeds.some(q=>q>0)?'選下面的蓮子，種進水裡':'';
  else if(bloom)tip='花開了，點它收成';
  else if(G.bank<=0&&grow)tip='水靜下來了。點點水面，花才會繼續長';
  else if(dry)tip='樹苗乾了，點它澆水';
  const el=$('tip');if(el.textContent!==tip){el.textContent=tip;el.style.display=tip?'block':'none';}
}
function infoOf(o){
  if(o.len)return koiInfo(o);
  if(o.k==='lotus')return LOTUS[o.va].name+'・'+STAGE[o.st]+(SE===3&&o.st<4?'（冬天長得慢）':'');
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
  if(lvl()>=2)sec('草花與水生植物',HERBS.map((h,i)=>['herb'+i,h.name,hSe(h)+'　有 '+G.hs[i],HPRICE,G.hs,i,h]).filter(r=>(!r[6].gift||G.dh[r[5]]||G.hs[r[5]]>0)&&(!r[6].zone||lvl()>=5)));else b.appendChild(mk('p','note','庭園 2 級開放岸邊草花。'));
  if(lvl()>=4)sec('樹苗',TREES.map((t,i)=>['tree'+i,t.name,t.hint+'　有 '+G.ts[i],TPRICE,G.ts,i]));else b.appendChild(mk('p','note','庭園 4 級開放樹苗。'));
  sec('建材',[['mat_stone','石材','鋪路、石類擺設　有 '+(G.mat.stone|0),MATP,G.mat,'stone'],['mat_wood','竹木','橋、竹籬、建築　有 '+(G.mat.wood|0),MATP,G.mat,'wood']]);});}
function bookSheet(){openSheet('圖鑑',b=>{
  bookTabs(b,0);
  let got=0,all=0;
  const sec=(t,rows)=>{b.appendChild(mk('h3',null,t));const g=mk('div','grid');rows.forEach(r=>{all++;if(r[2])got++;const c=mk('div','cell');c.append(thumb(r[0],r[2]),mk('b',null,r[2]?r[1]:'？？？'),mk('small',null,r[3]));g.appendChild(c);});b.appendChild(g);};
  sec('蓮花',LOTUS.map((L,i)=>['seed'+i,L.name,!!G.dl[i],L.hint,L]).filter(r=>r[4].src!=='shop'));
  sec('草花',HERBS.map((h,i)=>['herb'+i,h.name,!!G.dh[i],hSe(h)+(h.gift?'，'+h.gift:'')]));
  sec('樹',TREES.map((t,i)=>['tree'+i,t.name,!!G.dt[i],t.hint]));
  sec('錦鯉',Object.keys(KOI).map(k=>[k,KOI[k].name,!!G.dk[k],KHINT[k]]));
  sec('庭園擺設',decoRows());
  bookExtra(sec,b);
  $('shT').textContent='圖鑑　'+got+' / '+all;});}
function pondSheet(){openSheet('池塘',b=>{
  b.appendChild(mk('h3',null,'形狀'));let o=mk('div','opts');
  SHAPES.forEach((S,i)=>{const bt=mk('button','opt');bt.setAttribute('aria-pressed',i===pond.shape);const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');
    x.translate(48,48);const rx=30*(S.round?1:.82)*(S.kx||1),ry=30*(S.round?1:1.12)*(S.ky||1);x.beginPath();for(let q=0;q<=64;q++){const a=q/64*TAU,r=blobOf(S,a);x.lineTo(Math.cos(a)*rx*r,Math.sin(a)*ry*r);}x.closePath();
    x.fillStyle='#4f9aa0';x.fill();x.strokeStyle='rgba(214,204,176,.9)';x.lineWidth=4;x.stroke();
    bt.append(c,mk('span',null,S.n));bt.addEventListener('click',()=>{if(S.custom&&lvl()<7){toast('自訂邊緣要庭園 7 級才開放');return;}if(i!==pond.shape){if(S.custom)custApply();setPond(i,pond.size);pondSheet();}});o.appendChild(bt);});
  b.appendChild(o);b.appendChild(mk('h3',null,'大小'));o=mk('div','opts');
  SIZEN.forEach((n,i)=>{const bt=mk('button','opt',n);bt.setAttribute('aria-pressed',i===pond.size);bt.addEventListener('click',()=>{if(i!==pond.size){setPond(pond.shape,i);pondSheet();}});o.appendChild(bt);});
  b.appendChild(o);b.appendChild(mk('p','note','換形狀或大小時，池裡和岸上的東西會跟著搬到對應的位置，不會不見。'));
  pondExtra(b);photoPanel(b);devPanel(b);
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
  elapse(dt,false);visAnim(dt);wxAnim(dt);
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
  if(shotReq)shotNow();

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
function iconExtra(c,k){if(k==='herb'+HID.weed){c.scale(.7,.7);drawWeed(c);return true;}if(k==='ln0'){c.scale(.74,.74);drawStep(c,2);return true;}const p=PAINT[k]||PAINT[k+'0']||PAINT[ICONK[k]]||ICONP[k];if(!p)return false;const b=p.box,m=Math.max(b[2]-b[0],b[3]-b[1]),s=Math.min(3,62/m);c.scale(s,s);if(p.icon){const q=p.ib||b,m2=Math.max(q[2]-q[0],q[3]-q[1]);c.scale(m/m2,m/m2);c.translate(-(q[0]+q[2])/2,-(q[1]+q[3])/2);p.icon(c);return true;}c.translate(-(b[0]+b[2])/2,-(b[1]+b[3])/2);p.draw(c);return true;}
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
function canBud(o){if(o.k==='lotus')return !LOTUS[o.va].night||nightOn;return HERBS[o.va].se===SE;}
function herbZone(va,x,y){const z=HERBS[va].zone||'land',d=depth(x,y);
  if(z==='land')return d<-.05?'':'要種在岸上';if(z==='shallow')return d>.03&&d<.32?'':'要種在岸邊的淺水裡';return d>.09?'':'要種在水裡';}
const dUV=o=>1-Math.hypot(o.u,o.v)/blob(Math.atan2(o.v,o.u));

/* ---------- 存檔欄位補齊、時間位移 ---------- */
function fitG(){
  const pad=(k,n)=>{if(!Array.isArray(G[k]))G[k]=[];while(G[k].length<n)G[k].push(0);};
  pad('seeds',LOTUS.length);pad('hv',LOTUS.length);pad('dl',LOTUS.length);pad('hs',HERBS.length);pad('dh',HERBS.length);pad('ts',TREES.length);pad('dt',TREES.length);
  for(const k of['res','mat','tre','dv','vc','dr'])if(!G[k]||typeof G[k]!=='object'||Array.isArray(G[k]))G[k]={};
  G.mat.stone=G.mat.stone|0;G.mat.wood=G.mat.wood|0;
  if(!Array.isArray(G.vis))G.vis=[];if(!Array.isArray(G.note))G.note=[];
  G.vis=G.vis.filter(v=>VIS[v.i]);
  G.wq=G.wq==null?58:clamp(+G.wq||0,0,100);G.mat.stone=G.mat.stone|0;G.mat.wood=G.mat.wood|0;G.co=+G.co||0;G.et=+G.et||0;G.vt=+G.vt||0;
  murk=clamp((42-G.wq)/42,0,1);
}
// 把所有時間戳往前推，等於時間過了 sec 秒（試玩快轉和模擬用）
function shift(sec){const ms=sec*1000;G.t0-=ms;G.co=(G.co||0)+ms;for(const o of items)if(o.k==='tree'){o.w-=ms;o.lt-=ms;}}
function adv(sec,quiet){shift(sec);const se=season();if(se!==SE)SE=se;nightOn=calcNight();const d=elapse(sec,quiet);if(!simOn)hud();return d;}
// 遊戲邏輯往前走 sec 秒：每一幀、離線回來、模擬都走這裡
function elapse(sec,quiet){
  const ar=autoRate(),d=Math.min(sec,G.bank+ar*sec);G.bank=Math.min(bankCap(),Math.max(0,G.bank+ar*sec-d));
  if(d>0){growAll(d,quiet);G.koiT+=d;let n=0;while(G.koiT>=25&&n<3){G.koiT-=25;n++;koiTry(quiet);}if(G.koiT>=25)G.koiT=0;}
  if(quiet||sec>1)treeTick();
  ecoStep(sec,quiet);visStep(sec,quiet);worldStep(sec,quiet);progStep(d,sec,quiet);return d;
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
  e.reed=e.hk.reed|0;envX(e);return e;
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
  const target=clamp(62+Math.min(30,e.weed*6)+(G.res.snail|0)*2+(e.live?6:0)+(G.auto?6:0)-over*4,20,100);
  G.wq+=(target-G.wq)*.05;
  for(const r of RES){const cap=r.cap(e),n=G.res[r.id]|0;
    if(n>cap)G.res[r.id]=n-1;else if(n<cap&&Math.random()<r.p){G.res[r.id]=n+1;if(!G.dr[r.id]){G.dr[r.id]=1;G.note.push(r.name+'住進了池塘');}}}
  const wi=HID.weed;if(!G.dh[wi]&&e.weed>0)G.dh[wi]=1;
}
function ecoStep(sec){
  G.et+=sec;let n=Math.min(1500,Math.floor(G.et/60));if(n<=0)return;G.et=n>=1500?0:G.et-n*60;
  let e=null;for(let i=0;i<n;i++){if(i%30===0)e=env();ecoMinute(e);}
  murk=clamp((42-G.wq)/42,0,1);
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
  n=R.goldfish|0;for(let i=0;i<n;i++){const p=swimPos(i*2.1+4,.06,.5,23),x=p[0],y=p[1],q=swimPos(i*2.1+4+.02,.06,.5,23.3);spr('r_goldfish',x,y,1.5,Math.atan2(q[1]-p[1],q[0]-p[0])+Math.sin(T*4+i)*.2,.95,0);}
  n=sh?R.loach|0:0;for(let i=0;i<n;i++)spr('r_loach',sx+Math.cos(i*2.1+2)*(40+i*10)+Math.sin(T*.4+i)*6,sy+Math.sin(i*2.1+2)*(36+i*8),1.4,i*2+Math.sin(T*.6+i)*.5,.9,0);
}

/* ---------- 授粉雜交 ---------- */
const pollin=()=>G.vis.some(v=>VIS[v.i].pol);
function crossTry(o,va,msg){
  if(va>3||lvl()<3)return msg;let other=-1;const x=o.u*P.rx,y=o.v*P.ry;
  for(const q of items)if(q!==o&&q.k==='lotus'&&q.st>=2&&q.va<=3&&q.va!==va&&Math.hypot(q.u*P.rx-x,q.v*P.ry-y)<300){other=q.va;if((va===0&&other===2)||(va===2&&other===0))break;}
  if(other<0)return msg;const pol=pollin();
  const give=i=>{G.seeds[i]++;const first=!G.dl[i];G.dl[i]=1;return first?(pol?'授粉成功，':'')+'得到新品種的蓮子：'+LOTUS[i].name:msg+'，還有一顆'+LOTUS[i].name+'蓮子';};
  if(((va===0&&other===2)||(va===2&&other===0))&&Math.random()<(pol?.35:.08))return give(4);
  if(lvl()>=5&&Math.random()<(pol?.1:.02))return give(5);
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
  {id:'crane',name:'丹頂鶴',g:'鳥',se:[3],t:'d',mode:'shore',max:1,p:.03,hint:'冬天，庭園十級，水質清澈',cond:e=>e.lvl>=10&&e.wq>=70},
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
  const day=Math.floor((Date.now()-G.t0)/864e5);if(G.gd!==day){G.gd=day;G.gn=0;}
  const fresh=g[0]==='herb'&&!G.dh[HID[g[1]]]&&G.hs[HID[g[1]]]<1; // 第一次送的種子不受每日上限限制
  if(G.gn>=GIFT_DAY&&!fresh)return'';G.gn++;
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
      if(v.left<=0||!visOK(V,e)){G.vis.splice(i,1);dirty=true;const gf=V.gift,g=(v.left<=0||(gf&&gf[0]==='herb'&&!G.dh[HID[gf[1]]]&&G.hs[HID[gf[1]]]<1))?giftText(V):'';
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
  const n=[...new Set(G.note.splice(0))];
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
/* ---------- 階段 D：錦鯉成長與育種、庭園等級、手帖 ---------- */
const RED='#d8412a',BLK='#1b1a1c',DFB='rgba(52,50,54,.85)',DF='rgba(110,108,112,.46)';
const KO=(id,name,base,spots,finB,fin,metal,hint,o)=>{KOI[id]=Object.assign({name,base,spots,finB:finB||'rgba(246,240,232,.88)',fin:fin||'rgba(244,248,250,.46)',ray:'rgba(255,255,255,.3)',metal:metal||0},o||{});KHINT[id]=hint;};
const sideFix=sp=>{sp.length=0;for(let i=0;i<7;i++)for(const s of[-1,1])sp.push({t:.08+i*.11,o:s*1.25,r:.75,c:0,a:0,e:.8});};
// 自己游來的
KO('sanke','大正三色','#f5f0e8',[RED,RED,BLK],null,null,0,'池裡有三尾紅白',{fix:sp=>sp.forEach(s=>{if(s.c===2)s.r*=.6;})});
KO('shiro','白寫','#1d1c20',['#f1ede4'],DFB,DF,0,'水裡有飛石，也種了水草');
KO('asagi','淺黃','#6f8fa8',['#d9763a'],'rgba(217,118,58,.8)','rgba(240,200,170,.46)',0,'水質清澈維持一整天',{fix:sideFix});
KO('bekko','別光','#f5f0e8',[BLK],null,null,0,'岸邊種了五種以上的草花',{fix:sp=>sp.forEach(s=>{s.r*=.6;})});
KO('tancho','丹頂','#f7f3ec',[RED],null,null,0,'冬天、水質清澈、池邊有長大的松',{fix:sp=>{sp.length=0;sp.push({t:.03,o:0,r:1.15,c:0,a:0,e:1});}});
KO('chagoi','茶鯉','#a0734a',[],'rgba(150,105,66,.9)','rgba(200,160,120,.46)',0,'秋天，池邊有長大的樹');
// 育種才有的
KO('hiutsuri','緋寫','#1d1c20',[RED],DFB,DF,0,'昭和 × 紅白');
KO('yamabuki','山吹黃金','#f2d340',[],'rgba(240,206,70,.92)','rgba(252,236,150,.5)',1,'黃金 × 黃金');
KO('shusui','秋翠','#8fb3cc',['#e07a3a'],'rgba(224,122,58,.8)','rgba(240,200,170,.46)',0,'淺黃 × 紅白',{fix:sideFix});
KO('matsuba','松葉','#c8873a',['rgba(50,36,22,.6)'],'rgba(200,135,58,.9)','rgba(240,200,130,.5)',1,'黃金 × 淺黃',{fix:sp=>{sp.length=0;for(let i=0;i<16;i++)sp.push({t:.1+i*.05,o:(i%3-1)*.6,r:.32,c:0,a:i,e:.8});}});
KO('kujaku','孔雀','#e9e5db',['#dd7a36','rgba(50,50,60,.55)'],null,null,1,'秋翠 × 白金');
KO('goshiki','五色','#7f8298',['#c9362a'],DFB,DF,0,'淺黃 × 大正三色');
KO('koromo','藍衣','#f5f0e8',['#a13c40','#3c4c7c'],null,null,0,'紅白 × 淺黃，其中一尾要是巨鯉');
KO('ochiba','落葉時雨','#93a6b0',['#b5824a'],'rgba(147,166,176,.9)','rgba(200,214,220,.46)',0,'茶鯉 × 白金');
KO('ginrin','銀鱗紅白','#fdfaf2',['#e2472e'],null,null,1,'紅白 × 白金，其中一尾要是巨鯉');
KO('karasu','烏鯉','#141316',[],DFB,DF,0,'昭和 × 茶鯉，只在夜晚');
const ARR=[
  {k:'kohaku',w:50,ok:()=>true},{k:'showa',w:30,ok:()=>G.harv>=2},{k:'ogon',w:12,ok:e=>e.pads>=6},{k:'platina',w:8,ok:e=>e.pads>=8&&e.bloomL>=2},
  {k:'sanke',w:10,ok:(e,c)=>c.kohaku>=3},{k:'shiro',w:8,ok:e=>e.stepW>=1&&e.weed>=1},{k:'asagi',w:8,ok:()=>(G.clr|0)>=1440},
  {k:'bekko',w:8,ok:e=>Object.keys(e.hk).filter(k=>!HERBS[HID[k]].zone).length>=5},{k:'tancho',w:5,ok:e=>e.se===3&&e.wq>=70&&e.tree.pine>=1},{k:'chagoi',w:8,ok:e=>e.se===2&&e.treesM>=1}];
// [孩子, 父, 母, 每次機率, 額外條件]
const BREED=[['hiutsuri','showa','kohaku',.01],['yamabuki','ogon','ogon',.01],['shusui','asagi','kohaku',.01],['matsuba','ogon','asagi',.01],
  ['kujaku','shusui','platina',.005],['goshiki','asagi','sanke',.005],['koromo','kohaku','asagi',.005,'giant'],['ochiba','chagoi','platina',.005],
  ['ginrin','kohaku','platina',.0025,'giant'],['karasu','showa','chagoi',.0025,'night']];
const LV_BREED=7,GROW_A=10*3600,GROW_G=30*3600;
const sizeK=g=>g<1?lerp(.42,1,g):lerp(1,1.4,clamp(g-1,0,1));
const koiStage=g=>g<.33?'魚苗':g<1?'幼魚':g<2?'成魚':'巨鯉';
function fishSize(f){if(!f.L0)f.L0=f.len;f.len=f.L0*sizeK(f.gr==null?1:f.gr);}
const koiInfo=f=>{const g=f.gr==null?1:f.gr;return KOI[f.k].name+'・'+koiStage(g)+(g<1?'（長大 '+Math.round(g*100)+'%）':g<2?'（離巨鯉 '+Math.round((g-1)*100)+'%）':'');};
function newKoi(k,gr,quiet,msg){
  const a=Math.random()*TAU,rr=(gr<.3?.4:.68)*blob(a),x=P.cx+Math.cos(a)*P.rx*rr,y=P.cy+Math.sin(a)*P.ry*rr;
  addFish(k,Math.random()*1e9|0,quiet?null:[x,y]);const f=fish[fish.length-1];f.gr=gr;fishSize(f);
  const first=!G.dk[k];G.dk[k]=1;
  if(quiet){if(first&&G.note.length<8)G.note.push('新的錦鯉：'+KOI[k].name);}
  else{f.a=a+Math.PI;ripple(x,y,1.2);tone(SCALE[2],.07,1.8);toast((first?'新朋友：':'')+msg.replace('%',KOI[k].name),3000);save();syncUI();}
}
function koiTry(quiet){
  const e=env(),cnt={},ad={},gi={};
  for(const f of fish){cnt[f.k]=(cnt[f.k]|0)+1;if(f.gr>=1)ad[f.k]=(ad[f.k]|0)+1;if(f.gr>=2)gi[f.k]=1;}
  if((G.lvl|0)>=LV_BREED&&e.wq>=70&&fish.length<Math.min(24,fishCap(e)+2)){
    for(const b of BREED){const p1=b[1],p2=b[2];
      if(!(p1===p2?ad[p1]>=2:ad[p1]&&ad[p2]))continue;if(b[4]==='giant'&&!(gi[p1]||gi[p2]))continue;if(b[4]==='night'&&!e.night)continue;
      if(Math.random()<b[3]*(G.dk[b[0]]?.4:1.6)){G.bred=(G.bred|0)+1;newKoi(b[0],0,quiet,'池裡多了一尾%的魚苗');return;}}
  }
  if(Math.random()>.3)return; // 不是每次都有魚來
  const el=ARR.filter(a=>a.ok(e,cnt));if(!el.length)return;
  let k=(el.find(a=>!G.dk[a.k])||{}).k;
  if(fish.length>=Math.min(24,e.pads,fishCap(e)+1)){ // 住滿了：有新品種想來時提醒一次
    if(k&&!quiet&&fish.length>=fishCap(e)+1&&G.fullD!==gameDay()){G.fullD=gameDay();toast('池塘住滿了。多種幾株水草，或放生幾尾，新的錦鯉才游得進來',4200);}return;}
  if(!k){let t=0;for(const a of el)t+=a.w;let r=Math.random()*t;for(const a of el){if((r-=a.w)<0){k=a.k;break;}}k=k||'kohaku';}
  newKoi(k,.5+Math.random()*.4,quiet,'一尾%游進了池塘');
}

/* ---------- 庭園等級 ---------- */
const LV=[0,8,16,28,40,52,66,80,94,106,116,128];
const LVU=['池塘、蓮花、石頭、飛石','岸邊草花、種子店','畫線小徑、苔球','樹苗、石燈籠','橋、水草與水邊植物、筧','竹籬、鹿威、更多小徑','錦鯉育種、自訂池塘邊緣、噴泉石','涼亭、茶席、枯山水砂庭','小瀑布、石塔','鳥居、太鼓橋','古木與稀客的線索','庭園主人：紀念擺設'];
const UNL={moss:3,lantern:4};
const lvl=()=>G.lvl|0||1;
const lotusCap=()=>Math.min(24,4+2*lvl()),herbCap=()=>Math.min(40,6+3*lvl());
const cntItems=k=>{let n=0;for(const o of items)if(o.k===k)n++;return n;};
const can=k=>lvl()>=(UNL[k]||1);
const cntK=o=>{let n=0;for(const k in o)if(o[k])n++;return n;};
const sumA=a=>{let n=0;for(const v of a)if(v)n++;return n;};
function discN(){return sumA(G.dl)+sumA(G.dh)+sumA(G.dt)+cntK(G.dk)+cntK(G.dd)+cntK(G.dr)+cntK(G.dv);}
// 照顧分：收成、餵魚、撿漂流物都算，讓等級不會只卡在圖鑑
const careN=()=>Math.min(30,Math.floor(Math.sqrt(G.harv|0))+Math.floor(Math.sqrt((G.fe|0)*2))+Math.floor((G.dc|0)/4));
const lvScore=()=>discN()+careN();
function say(msg,quiet,ms){if(quiet){if(G.note.length<8)G.note.push(msg);}else toast(msg,ms||3600);}
function lvlCheck(quiet){
  const n=lvScore();let l=1;while(l<12&&n>=LV[l])l++;
  if(G.lvl==null){G.lvl=l;return;}           // 舊存檔第一次進來：直接給等級，不補發
  while(G.lvl<l){G.lvl++;const L=G.lvl;G.petals+=4+L*2;G.mat.stone=(G.mat.stone|0)+1;G.mat.wood=(G.mat.wood|0)+1;
    say('庭園升到 '+L+' 級：開放'+LVU[L-1],quiet,5200);if(!quiet){[0,2,4,7].forEach((q,i)=>setTimeout(()=>tone(SCALE[3+q],.08,2),i*110));buildTray();syncUI();}}
}

/* ---------- 手帖 ---------- */
const hbN=e=>Object.keys(e.hb).length,visN=id=>{let n=0;for(const v of G.vis)if(VIS[v.i].id===id)n++;return n;};
const hasItem=k=>items.some(o=>o.k===k);
// [類別, 文字, 條件, 獎勵]　獎勵：['pet',n] ['stone',n] ['wood',n] ['seed',草花id,n] ['own',擺設]
const WISH=[
 ['入門','種下第一顆蓮子',()=>hasItem('lotus'),['pet',2]],
 ['入門','收成 5 次',()=>G.harv>=5,['pet',5]],
 ['入門','擺第一顆石頭',()=>G.dd.rock,['pet',3]],
 ['入門','迎來第一尾錦鯉',()=>fish.length>=1,['pet',4]],
 ['入門','點水 30 次',()=>(G.tp|0)>=30,['pet',4]],
 ['入門','種下第一株草花',e=>e.herbs>=1||items.some(o=>o.k==='herb'),['seed','phlox',1]],
 ['入門','種下第一棵樹',()=>hasItem('tree'),['wood',2]],
 ['入門','幫樹澆水 3 次',()=>(G.wt|0)>=3,['pet',5]],
 ['入門','畫出第一條小徑',()=>paths.length>=1,['stone',3]],
 ['入門','放一盞石燈籠',e=>e.lantern>=1,['pet',6]],
 ['入門','圖鑑發現 10 種',()=>discN()>=10,['pet',8]],
 ['入門','庭園升到 3 級',()=>lvl()>=3,['stone',2]],
 ['生態','想看到蝴蝶',()=>G.dv.white||G.dv.swallowtail,['seed','violet',1]],
 ['生態','想看到蜻蜓',()=>G.dv.dragonfly||G.dv.reddragon,['pet',6]],
 ['生態','讓青蛙來池邊',()=>G.dv.frog,['seed','calamus',1]],
 ['生態','烏龜爬上石頭曬太陽',()=>G.dv.turtle,['stone',2]],
 ['生態','翠鳥來抓魚',()=>G.dv.kingfisher,['pet',8]],
 ['生態','讓鱂魚住進池塘',()=>G.dr.medaka,['seed','weed',1]],
 ['生態','田螺幫忙清水',()=>G.dr.snail,['pet',6]],
 ['生態','沼蝦躲在石縫裡',()=>G.dr.shrimp,['stone',2]],
 ['生態','水質清澈一整天',()=>(G.clr|0)>=1440,['pet',10]],
 ['生態','池裡同時開 5 朵蓮花',e=>e.bloomL>=5,['pet',8]],
 ['生態','岸上同時開 5 株草花',e=>e.bloomH>=5,['pet',8]],
 ['生態','同時有 4 位訪客',()=>G.vis.length>=4,['pet',6]],
 ['生態','蜜蜂幫花授粉',()=>G.dv.bee,['seed','kerria',1]],
 ['生態','雜交出紅蓮',()=>G.dl[4],['pet',10]],
 ['生態','雜交出重瓣蓮',()=>G.dl[5],['pet',12]],
 ['生態','收到夜睡蓮的蓮子',()=>G.dl[6],['pet',12]],
 ['生態','池裡有 8 尾錦鯉',()=>fish.length>=8,['pet',8]],
 ['生態','有一座跨過水面的橋',()=>paths.some(p=>p.br),['wood',3]],
 ['生態','苔自己蔓延出去',()=>G.mossS,['pet',8]],
 ['生態','收到 5 種珍品',()=>cntK(G.tre)>=5,['stone',3]],
 ['四季','春天同時開 3 種草花',e=>e.se===0&&hbN(e)>=3,['own','koinobori']],
 ['四季','櫻樹長成',e=>e.tree.sakura>=1,['own','hanami']],
 ['四季','鴨母子來池塘',()=>G.dv.duck,['pet',8]],
 ['四季','春天蝌蚪住進池塘',()=>G.dr.tadpole,['pet',8]],
 ['四季','夏天同時開 5 朵蓮花',e=>e.se===1&&e.bloomL>=5,['own','furin']],
 ['四季','夏夜同時有 2 隻螢火蟲',()=>visN('firefly')>=2,['own','tanabata']],
 ['四季','獨角仙來過',()=>G.dv.beetle,['wood',2]],
 ['四季','牽牛花開了',e=>e.hb.glory>=1,['pet',6]],
 ['四季','紅蜻蜓飛來',()=>G.dv.reddragon,['own','tsukimi']],
 ['四季','秋天有長大的楓樹',e=>e.se===2&&e.tree.maple>=1,['own','chochin']],
 ['四季','菊和彼岸花一起開',e=>e.hb.mum>=1&&e.hb.lycoris>=1,['pet',8]],
 ['四季','芒草抽穗',e=>e.hb.pampas>=1,['wood',2]],
 ['四季','冬天有花開著',e=>e.se===3&&e.bloomH>=1,['own','yukiusagi']],
 ['四季','福壽草開了',e=>e.hb.adonis>=1,['pet',8]],
 ['四季','梅樹長成',e=>e.tree.ume>=1,['own','yukitsuri']],
 ['四季','下雪的日子來過庭園',()=>G.snowSeen,['pet',8]],
 ['收藏','養出一尾巨鯉',()=>fish.some(f=>f.gr>=2),['pet',15]],
 ['收藏','育出第一尾魚苗',()=>(G.bred|0)>=1,['pet',12]],
 ['收藏','錦鯉圖鑑 10 種',()=>cntK(G.dk)>=10,['pet',15]],
 ['收藏','錦鯉圖鑑 20 種',()=>cntK(G.dk)>=20,['own','koihi']],
 ['收藏','蓮花 7 種全部發現',()=>sumA(G.dl)>=7,['pet',15]],
 ['收藏','草花發現 15 種',()=>sumA(G.dh)>=15,['pet',15]],
 ['收藏','六種樹都長大',e=>Object.keys(e.tree).length>=6,['wood',5]],
 ['收藏','訪客 15 種',()=>cntK(G.dv)>=15,['pet',15]],
 ['收藏','訪客 25 種',()=>cntK(G.dv)>=25,['stone',5]],
 ['收藏','池中住客 5 種',()=>cntK(G.dr)>=5,['pet',12]],
 ['收藏','擺設用過 20 種',()=>cntK(G.dd)>=20,['stone',5]],
 ['收藏','庭園升到 10 級',()=>lvl()>=10,['own','kinen']]];
const DQ=[['tp',10,'點水 10 次'],['harv',3,'收成 3 次'],['wt',1,'幫樹澆一次水'],['pl',2,'種下 2 株植物'],['vc',2,'迎接 2 位訪客'],['harv',6,'收成 6 次'],['tp',25,'點水 25 次']];
const dqVal=k=>k==='vc'?Object.keys(G.vc).reduce((n,i)=>n+G.vc[i],0):(G[k]|0);
function rewardText(r){
  if(r[0]==='pet'){G.petals+=r[1];return'花瓣 '+r[1]+' 片';}
  if(r[0]==='stone'||r[0]==='wood'){G.mat[r[0]]=(G.mat[r[0]]|0)+r[1];return(r[0]==='stone'?'石材 ':'竹木 ')+r[1];}
  if(r[0]==='seed'){const i=HID[r[1]];G.hs[i]+=r[2];return HERBS[i].name+'種子';}
  if(r[0]==='own'){G.own[r[1]]=1;return ITEMS[r[1]]?'擺設「'+ITEMS[r[1]].name+'」':'紀念擺設';}
  return'';
}
const rewardName=r=>r[0]==='pet'?'花瓣 '+r[1]:r[0]==='stone'?'石材 '+r[1]:r[0]==='wood'?'竹木 '+r[1]:r[0]==='seed'?HERBS[HID[r[1]]].name+'種子':ITEMS[r[1]]?ITEMS[r[1]].name:'紀念擺設';
const gameDay=()=>Math.floor((Date.now()-G.t0)/864e5);
function dayCheck(quiet){
  const d=gameDay();if(G.dq&&G.dq.d===d)return;
  const first=!G.dq,pool=DQ.map((q,i)=>i),q=[];while(q.length<3){const i=pool.splice(Math.random()*pool.length|0,1)[0];if(!q.some(j=>DQ[j][0]===DQ[i][0]))q.push(i);}
  G.dq={d,q,done:[0,0,0],b:{tp:dqVal('tp'),harv:dqVal('harv'),wt:dqVal('wt'),pl:dqVal('pl'),vc:dqVal('vc')}};
  if(first)return;
  let tm=0;for(const o of items)if(o.k==='tree'&&o.st>=2)tm++;
  const st=1+(lvl()>=6?1:0),wd=Math.min(2,tm);G.mat.stone=(G.mat.stone|0)+st;G.mat.wood=(G.mat.wood|0)+wd;
  say('新的一天。在庭園裡撿到石材 '+st+(wd?'、竹木 '+wd:''),quiet,3600);
}
function wishCheck(quiet){
  if(!G.wd)G.wd={};const e=env();
  for(let i=0;i<WISH.length;i++){if(G.wd[i])continue;let ok=false;try{ok=!!WISH[i][2](e);}catch(_){}
    if(ok){G.wd[i]=1;const t=rewardText(WISH[i][3]);say('手帖完成：「'+WISH[i][1]+'」，得到'+t,quiet,4200);if(!quiet){tone(SCALE[6],.07,1.8);buildTray();syncUI();}}}
  if(G.dq)G.dq.q.forEach((qi,j)=>{if(G.dq.done[j])return;const q=DQ[qi];if(dqVal(q[0])-G.dq.b[q[0]]>=q[1]){G.dq.done[j]=1;G.petals+=3;const m=j%2?'wood':'stone';G.mat[m]=(G.mat[m]|0)+1;
    say('今日小願完成：'+q[2]+'，花瓣 +3、'+(m==='wood'?'竹木':'石材')+' +1',quiet,3200);}});
}
// 每次邏輯前進都會呼叫：d 是這段活水秒數，sec 是經過的秒數
let progT=0;
function progStep(d,sec,quiet){
  // 魚照真實時間長大：水不混濁才長，要長成巨鯉得水質清澈
  if(sec>0&&G.wq>=35)for(const f of fish){const g0=f.gr==null?1:f.gr;if(g0>=2)continue;let g=g0;
    if(g<1)g=Math.min(1,g+sec/GROW_A);else if(G.wq>=55)g=Math.min(2,g+sec/GROW_G);
    if(g!==g0){f.gr=g;fishSize(f);if(g0<1&&g>=1)say('一尾'+KOI[f.k].name+'長成成魚了',quiet,2800);else if(g0<2&&g>=2)say('一尾'+KOI[f.k].name+'長成巨鯉了',quiet,3600);}}
  if(G.wq>=70)G.clr=(G.clr|0)+sec/60;else G.clr=0;
  progT+=sec;if(progT<5&&!quiet)return;progT=0;
  if(G.snow)G.snowSeen=1;
  dayCheck(quiet);lvlCheck(quiet);wishCheck(quiet);
}

/* ---------- 圖鑑上方的分頁：圖鑑／手帖／庭園 ---------- */
function bookTabs(b,cur){const o=mk('div','opts');[['圖鑑',bookSheet],['手帖',wishSheet],['庭園',lvlSheet]].forEach((t,i)=>{const bt=mk('button','opt',t[0]);bt.setAttribute('aria-pressed',i===cur);bt.addEventListener('click',()=>{if(i!==cur)t[1]();});o.appendChild(bt);});b.appendChild(o);}
function wishSheet(){wishCheck(false);openSheet('手帖',b=>{
  bookTabs(b,1);let done=0;
  const row=(ok,t,r)=>{const p=mk('p','wish'+(ok?' ok':''));p.append(mk('span',null,(ok?'✓ ':'・')+t),mk('small',null,r));return p;};
  if(G.dq){b.appendChild(mk('h3',null,'今日小願'));G.dq.q.forEach((qi,j)=>{const q=DQ[qi],n=Math.min(q[1],dqVal(q[0])-G.dq.b[q[0]]);b.appendChild(row(G.dq.done[j],q[2]+'（'+n+'/'+q[1]+'）','花瓣 3、'+(j%2?'竹木':'石材')+' 1'));});}
  let cat='';WISH.forEach((w,i)=>{if(w[0]!==cat){cat=w[0];b.appendChild(mk('h3',null,cat));}if(G.wd&&G.wd[i])done++;b.appendChild(row(G.wd&&G.wd[i],w[1],rewardName(w[3])));});
  b.appendChild(mk('p','note','手帖沒有期限，做不做都不會少掉什麼。'));
  $('shT').textContent='手帖　'+done+' / '+WISH.length;});}
function lvlSheet(){lvlCheck(false);openSheet('庭園　'+lvl()+' 級',b=>{
  bookTabs(b,2);const n=lvScore(),L=lvl();
  b.appendChild(mk('p','note','庭園等級看圖鑑發現的種數，加上照顧分（收成、餵魚、撿漂流物）。現在圖鑑 '+discN()+' 種、照顧 '+careN()+' 分，合計 '+n+(L<12?'，再 '+(LV[L]-n)+' 就升到 '+(L+1)+' 級。':'。')));
  b.appendChild(mk('p','note','倉庫：花瓣 '+G.petals+'　石材 '+(G.mat.stone|0)+'　竹木 '+(G.mat.wood|0)));
  LVU.forEach((t,i)=>{const p=mk('p','wish'+(i<L?' ok':''));p.append(mk('span',null,(i<L?'✓ ':'・')+(i+1)+' 級　'+t),mk('small',null,'合計 '+LV[i]));b.appendChild(p);});});}
/* ---------- 階段 C：大庭園、擺設目錄、畫線小徑與橋、自訂池塘 ---------- */
const sh=(c,on)=>{c.shadowColor=on?'rgba(6,24,18,.4)':'rgba(0,0,0,0)';c.shadowBlur=on?12:0;c.shadowOffsetX=on?7:0;c.shadowOffsetY=on?11:0;};
const RR=(c,x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fill();};
const LG=(c,x0,y0,x1,y1,a,b)=>{const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
const RG=(c,x,y,r,a,b)=>{const g=c.createRadialGradient(x-r*.3,y-r*.35,r*.05,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
function pole(c,x0,y0,x1,y1,w,col,hi){c.lineCap='round';c.strokeStyle='rgba(20,30,18,.55)';c.lineWidth=w+2;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
  c.strokeStyle=col;c.lineWidth=w;c.stroke();c.strokeStyle=hi||'rgba(255,255,230,.45)';c.lineWidth=w*.28;c.beginPath();c.moveTo(x0-w*.15,y0-w*.2);c.lineTo(x1-w*.15,y1-w*.2);c.stroke();}
const BAM='#b9c46a',WOOD='#8a6038',WOODL='#b08a56',VERM='#c8402c';
function grain(c,R,n,seed){const r=rng(seed);for(let i=0;i<n;i++){c.fillStyle=r()<.5?'rgba(40,48,44,.16)':'rgba(255,255,248,.16)';c.beginPath();c.arc((r()-.5)*R*2,(r()-.5)*R*2,.8+r()*1.8,0,TAU);c.fill();}}

/* 擺設目錄：k 名稱 區域 半徑 [花瓣,石材,竹木] 等級 分類 繪圖 */
const DEC={},DGRP=['石','水景','竹木與建築','小物','季節與紀念'],GLOW={lantern:1,lantern2:1.1,lantern3:.8,takeakari:.55,chochin:1};
const AUTO={tsukubai:.03,kakei:.05,shishi:.07,fount:.1,fall:.25};
// 花瓣價格另外列表，方便照模擬結果調整；PK 是整體倍率
const PK=1,PRICE={stones:150,lantern2:300,bonsai:220,urn:180,stool:100,tsukubai:200,frogst:240,kakei:200,bowl:320,lantern3:320,shishi:300,birdhouse:200,feeder:200,gate:300,takeakari:200,fount:600,jizo:420,bench:380,pavilion:1400,parasol:700,trellis:700,tower:1000,fall:1800,torii:1800};
function D(k,name,zone,r,cost,lv,grp,draw,o){cost=[Math.round((PRICE[k]||0)*PK),cost[1],cost[2]];
  DEC[k]=Object.assign({k,name,cost,lv,grp},o||{});ITEMS[k]={name,zone,r};VAR[k]=o&&o.rot?[0,1,2,3,4,5,6,7]:[0];COST[k]=cost[0];ORDER[k]=o&&o.flat?1:4;DECOR.push(k);
  const b=Math.ceil(r*1.25)+14;PAINT[k+'0']={box:[-b,-b,b+8,b+12],sz:r>90?.62:r>60?.75:.87,draw};
}
DEC.rock={k:'rock',cost:[3,0,0],lv:1,grp:0};DEC.step={k:'step',cost:[3,0,0],lv:1,grp:0};DEC.moss={k:'moss',cost:[10,0,0],lv:3,grp:3};DEC.lantern={k:'lantern',cost:[80,0,0],lv:4,grp:0};
D('stones','景石組','land',60,[4,2,0],3,0,c=>{c.save();c.translate(-20,8);stone(c,34,11,true);c.restore();c.save();c.translate(24,-16);stone(c,24,23,false);c.restore();c.save();c.translate(26,26);stone(c,15,5,true);c.restore();});
D('tsukubai','蹲踞','land',46,[2,3,0],5,1,c=>{stone(c,44,31,true);dot(c,0,0,23,'#2f666e');dot(c,-3,-3,19,'#4f97a0');c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1.5;c.beginPath();c.arc(-2,-2,12,3.4,4.6);c.stroke();pole(c,-40,-30,2,-6,3.2,'#d9c88a');dot(c,5,-4,6,'#c9b87a');dot(c,5,-4,3.6,'#6a8f8a');});
D('lantern2','雪見燈籠','land',54,[10,2,0],4,0,c=>{for(let i=0;i<3;i++){const a=i/3*TAU+.5;dot(c,Math.cos(a)*40+3,Math.sin(a)*40+5,9,'rgba(6,24,18,.3)');dot(c,Math.cos(a)*40,Math.sin(a)*40,8,'#7d827a');}
  sh(c,1);c.fillStyle=RG(c,0,0,50,'#d5d6cc','#7f857d');c.beginPath();c.arc(0,0,50,0,TAU);c.fill();sh(c,0);c.strokeStyle='rgba(40,46,42,.4)';c.lineWidth=1.2;for(let i=0;i<6;i++){const a=i/6*TAU;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*50,Math.sin(a)*50);c.stroke();}
  grain(c,44,40,3);c.strokeStyle='rgba(255,210,130,.5)';c.lineWidth=3;c.beginPath();c.arc(0,0,22,0,TAU);c.stroke();dot(c,0,0,12,'#8f948c');dot(c,-2,-2,7,'#e0e1d8');});
D('lantern3','春日燈籠','land',34,[6,3,0],6,0,c=>{RR(c,-22,-22,48,50,6,'rgba(6,24,18,.25)');RR(c,-24,-24,48,48,6,'#7a7f77');c.scale(.66,.66);drawLantern(c,2);});
D('tower','石塔','land',50,[4,12,0],9,0,c=>{sh(c,1);[84,66,50,36,24].forEach((w,i)=>{RR(c,-w/2-i*1.5,-w/2-i*2.5,w,w,5,LG(c,-w/2,-w/2,w/2,w/2,'rgb('+(196+i*8)+','+(198+i*8)+','+(188+i*8)+')','rgb('+(120+i*8)+','+(126+i*8)+','+(120+i*8)+')'));if(!i)sh(c,0);c.strokeStyle='rgba(40,46,42,.35)';c.lineWidth=1;c.strokeRect(-w/2-i*1.5,-w/2-i*2.5,w,w);});dot(c,-7,-11,6,'#e6e7df');grain(c,36,30,8);});
D('frogst','蛙石像','land',30,[4,2,0],5,0,c=>{shadow(c,26,6,9,.4);E(c,0,4,24,20,0,RG(c,0,4,24,'#b9c0a8','#6f7a66'));E(c,-17,12,8,5,.5,'#8a927c');E(c,17,12,8,5,-.5,'#8a927c');E(c,0,-12,17,13,0,RG(c,0,-12,17,'#c6ccb6','#7d8872'));dot(c,-9,-19,5.5,'#aab19a');dot(c,9,-19,5.5,'#aab19a');dot(c,-9,-19,2.4,'#2a2e28');dot(c,9,-19,2.4,'#2a2e28');grain(c,22,20,5);});
D('jizo','地藏','land',30,[4,4,0],8,0,c=>{shadow(c,26,6,9,.4);E(c,0,8,22,24,0,RG(c,0,8,24,'#cfd0c6','#80867e'));c.fillStyle='#c8402c';c.beginPath();c.moveTo(-17,-2);c.quadraticCurveTo(0,26,17,-2);c.quadraticCurveTo(0,6,-17,-2);c.fill();dot(c,0,-13,15,RG(c,0,-13,15,'#e2e3da','#979c93'));c.strokeStyle='rgba(50,54,50,.6)';c.lineWidth=1.3;c.beginPath();c.arc(-5,-12,3,.3,2.8);c.stroke();c.beginPath();c.arc(5,-12,3,.3,2.8);c.stroke();});
D('kakei','筧','land',50,[2,0,3],5,1,c=>{c.save();c.translate(20,12);stone(c,28,9,true);dot(c,0,0,14,'#2f666e');dot(c,-2,-2,11,'#4f97a0');c.restore();dot(c,-36,-26,6,'#6a5a34');dot(c,-14,-12,5,'#6a5a34');pole(c,-48,-34,12,4,7,BAM);c.strokeStyle='rgba(60,80,30,.6)';c.lineWidth=1.2;for(const t of[.3,.62]){const x=lerp(-48,12,t),y=lerp(-34,4,t);c.beginPath();c.moveTo(x-3,y+4);c.lineTo(x+3,y-4);c.stroke();}dot(c,14,6,3,'rgba(255,255,255,.7)');},{rot:1});
D('shishi','鹿威','land',50,[2,1,4],6,1,c=>{c.save();c.translate(22,16);stone(c,26,14,true);dot(c,0,0,12,'#3f7f86');c.restore();c.save();c.translate(-30,-20);stone(c,16,40,false);c.restore();dot(c,-6,-16,5,'#6a5a34');dot(c,6,4,5,'#6a5a34');pole(c,-6,-16,6,4,3,'#7a6a3a');pole(c,-34,10,26,-24,10,BAM);dot(c,26,-24,4,'#3a4a20');pole(c,-40,-30,-8,-8,4,'#c9d47a');},{rot:1});
D('fount','噴泉石','water',44,[2,5,0],7,1,c=>{stone(c,40,7,false);dot(c,0,0,17,'#2f666e');dot(c,-1,-1,14,'#5aa3ac');for(let i=0;i<10;i++){const a=i/10*TAU;dot(c,Math.cos(a)*9,Math.sin(a)*9,2.6,'rgba(255,255,255,.75)');}dot(c,0,0,5,'rgba(255,255,255,.9)');});
D('fall','小瀑布','any',80,[4,16,0],9,1,c=>{[[-50,-20,30,3],[-20,-46,34,17],[24,-44,30,29],[54,-14,26,41]].forEach(q=>{c.save();c.translate(q[0],q[1]);stone(c,q[2],q[3],true);c.restore();});
  const g=c.createLinearGradient(0,-30,0,60);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.5,'rgba(200,236,240,.8)');g.addColorStop(1,'rgba(160,220,228,0)');c.fillStyle=g;c.beginPath();c.moveTo(-20,-26);c.quadraticCurveTo(0,-34,22,-26);c.quadraticCurveTo(34,30,40,62);c.quadraticCurveTo(0,74,-40,62);c.quadraticCurveTo(-32,30,-20,-26);c.fill();
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=2;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*8,-24);c.quadraticCurveTo(i*11,14,i*14,48);c.stroke();}for(let i=0;i<12;i++)dot(c,-34+i*6.2,56+Math.sin(i*2.1)*6,4+i%3,'rgba(255,255,255,.6)');},{rot:1});
D('bench','緣側長椅','land',50,[2,0,4],8,2,c=>{sh(c,1);RR(c,-46,-18,92,36,3,WOOD);sh(c,0);for(let i=0;i<4;i++)RR(c,-46,-18+i*9,92,8,2,LG(c,0,-18+i*9,0,-10+i*9,'#c29a62','#8f6a3e'));RR(c,-40,-18,5,36,1,'rgba(60,40,20,.5)');RR(c,35,-18,5,36,1,'rgba(60,40,20,.5)');},{rot:1});
D('pavilion','涼亭','land',110,[6,4,20],8,2,c=>{const R=98;sh(c,1);RR(c,-R,-R,R*2,R*2,6,'#5a4630');sh(c,0);const tri=(a,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a-.7854)*R*1.414,Math.sin(a-.7854)*R*1.414);c.lineTo(Math.cos(a+.7854)*R*1.414,Math.sin(a+.7854)*R*1.414);c.closePath();c.fill();};
  tri(-1.5708,'#9a8460');tri(3.1416,'#a8926c');tri(0,'#6f5c40');tri(1.5708,'#5f4e36');c.strokeStyle='rgba(40,30,18,.28)';c.lineWidth=1.4;for(let i=1;i<9;i++){const d=i*R/9;c.strokeRect(-d,-d,d*2,d*2);}
  c.strokeStyle='#4a3a26';c.lineWidth=5;c.beginPath();c.moveTo(-R,-R);c.lineTo(R,R);c.moveTo(R,-R);c.lineTo(-R,R);c.stroke();dot(c,0,0,11,'#4a3a26');dot(c,-2,-3,6,'#c9b48a');},{rot:1});
D('parasol','野點傘茶席','land',70,[10,0,3],8,2,c=>{sh(c,1);RR(c,-60,-30,120,72,3,'#b0312a');sh(c,0);RR(c,-56,-26,112,64,2,'#c8402c');dot(c,34,22,8,'#2a2a2a');dot(c,34,22,5.5,'#6f8f4a');dot(c,14,26,5,'#e8e0cc');
  sh(c,1);dot(c,-14,-12,46,'#b8342a');sh(c,0);for(let i=0;i<16;i++){const a=i/16*TAU;c.fillStyle=i%2?'#d4483a':'#c23a2e';c.beginPath();c.moveTo(-14,-12);c.arc(-14,-12,46,a,a+TAU/16);c.closePath();c.fill();}
  c.strokeStyle='rgba(60,10,8,.4)';c.lineWidth=1;for(let i=0;i<16;i++){const a=i/16*TAU;c.beginPath();c.moveTo(-14,-12);c.lineTo(-14+Math.cos(a)*46,-12+Math.sin(a)*46);c.stroke();}dot(c,-14,-12,5,'#3a2a1a');dot(c,-24,-24,14,'rgba(255,255,255,.12)');},{rot:1});
D('torii','小鳥居','land',70,[6,0,12],10,2,c=>{dot(c,-46,10,10,'rgba(6,24,18,.3)');dot(c,46,10,10,'rgba(6,24,18,.3)');sh(c,1);RR(c,-70,-12,140,18,3,'#2a2422');sh(c,0);RR(c,-66,-9,132,14,2,LG(c,0,-9,0,5,'#e05a40','#b0342a'));RR(c,-54,12,108,8,2,'#c8402c');dot(c,-46,2,9,'#d44a36');dot(c,46,2,9,'#d44a36');dot(c,-48,0,4,'rgba(255,220,200,.5)');dot(c,44,0,4,'rgba(255,220,200,.5)');RR(c,-7,-4,14,20,2,'#b0342a');},{rot:1});
D('birdhouse','鳥巢箱','land',26,[2,0,2],6,2,c=>{shadow(c,20,6,10,.4);RR(c,-18,-16,36,32,3,'#6a4a2a');c.fillStyle='#a07a4a';c.beginPath();c.moveTo(-20,-18);c.lineTo(0,-2);c.lineTo(-20,18);c.closePath();c.fill();c.fillStyle='#8a6438';c.beginPath();c.moveTo(20,-18);c.lineTo(0,-2);c.lineTo(20,18);c.closePath();c.fill();c.strokeStyle='#4a3420';c.lineWidth=2;c.beginPath();c.moveTo(0,-18);c.lineTo(0,18);c.stroke();dot(c,0,12,4,'#2a1c10');});
D('feeder','餵鳥台','land',30,[2,0,2],6,2,c=>{shadow(c,26,6,10,.4);dot(c,0,0,27,'#7a5a34');dot(c,0,0,23,RG(c,0,0,23,'#c9a56c','#9a7444'));const r=rng(4);for(let i=0;i<26;i++){const a=r()*TAU,d=Math.sqrt(r())*18;dot(c,Math.cos(a)*d,Math.sin(a)*d,1.6,r()<.5?'#e8d48a':'#6a4a20');}dot(c,0,0,4,'#5a4226');});
D('gate','竹門','land',60,[2,0,4],6,2,c=>{dot(c,-44,8,9,'rgba(6,24,18,.3)');dot(c,44,8,9,'rgba(6,24,18,.3)');sh(c,1);RR(c,-58,-16,116,30,4,'#6a5636');sh(c,0);for(let i=0;i<14;i++)RR(c,-56+i*8,-14,7,26,2,i%2?'#a89462':'#97845a');c.strokeStyle='#4a3a22';c.lineWidth=3;c.beginPath();c.moveTo(-58,-1);c.lineTo(58,-1);c.stroke();pole(c,-40,16,-8,40,4,BAM);pole(c,40,16,8,40,4,BAM);},{rot:1});
D('trellis','藤架','land',80,[4,0,10],8,2,c=>{sh(c,1);for(let i=0;i<5;i++)RR(c,-70+i*34,-56,6,112,2,WOOD);sh(c,0);for(let i=0;i<4;i++)RR(c,-74,-48+i*32,148,5,2,WOODL);const r=rng(12);for(let i=0;i<46;i++){const x=(r()-.5)*140,y=(r()-.5)*104;E(c,x,y,9+r()*6,6+r()*4,r()*3,r()<.5?'rgba(70,120,56,.85)':'rgba(96,150,70,.8)');}
  for(let i=0;i<34;i++){const x=(r()-.5)*132,y=(r()-.5)*96;for(let j=0;j<5;j++)dot(c,x+(r()-.5)*7,y+j*3.2,3.2-j*.4,['#b79be8','#9a7ad6','#c9b4f2'][j%3]);}},{rot:1});
D('bonsai','盆栽','land',30,[8,0,0],4,3,c=>{shadow(c,24,6,9,.4);RR(c,-20,-4,40,26,5,'#5a4a6a');RR(c,-17,-1,34,20,4,'#3a2e22');pole(c,-2,10,4,-6,4,'#6a4a2a');const r=rng(6);for(let i=0;i<9;i++)dot(c,(r()-.5)*34,-12+(r()-.5)*24,8+r()*5,['#2f6a2e','#3b7b33','#4f8f3c','#68a646'][i%4]);for(let i=0;i<12;i++)dot(c,(r()-.5)*34,-12+(r()-.5)*24,1.6,'rgba(200,235,140,.5)');});
D('urn','陶甕','land',28,[6,0,0],4,3,c=>{shadow(c,24,6,9,.42);dot(c,0,0,25,RG(c,0,0,25,'#a8744a','#5a3a22'));dot(c,0,0,15,'#3a2618');dot(c,0,0,12,'#1c2c2e');c.strokeStyle='rgba(255,230,200,.35)';c.lineWidth=2;c.beginPath();c.arc(0,0,20,3.5,4.9);c.stroke();dot(c,-3,-3,3,'rgba(140,200,210,.5)');});
D('bowl','睡蓮缽','land',34,[10,0,0],5,3,c=>{shadow(c,30,7,10,.42);dot(c,0,0,31,RG(c,0,0,31,'#8c98a8','#3e4856'));dot(c,0,0,25,'#24525a');dot(c,-2,-2,22,'#3f8088');[[-8,-6,9],[9,4,8],[-3,11,6]].forEach(q=>{c.fillStyle='#4f9a44';c.beginPath();c.moveTo(q[0],q[1]);c.arc(q[0],q[1],q[2],.4,TAU-.2);c.closePath();c.fill();});dot(c,9,3,3.6,'#f4a8c0');dot(c,9,3,1.6,'#f6d66a');});
D('takeakari','竹燈','land',20,[2,0,2],6,3,c=>{[[-8,5,9],[8,3,8],[0,-9,7]].forEach(q=>{dot(c,q[0]+3,q[1]+4,q[2],'rgba(6,24,18,.3)');dot(c,q[0],q[1],q[2],'#a9b45e');dot(c,q[0],q[1],q[2]-2.5,'#f4d488');dot(c,q[0],q[1],q[2]-5,'#fff4c8');});});
D('stool','石凳','land',24,[2,1,0],4,3,c=>{shadow(c,20,5,8,.42);dot(c,0,0,21,RG(c,0,0,21,'#d5d6cc','#858b83'));c.strokeStyle='rgba(50,56,52,.35)';c.lineWidth=1.5;c.beginPath();c.arc(0,0,15,0,TAU);c.stroke();grain(c,17,22,9);});
D('koinobori','鯉魚旗','land',60,[0,0,0],1,4,c=>{dot(c,-44,-30,6,'rgba(6,24,18,.3)');[['#2a2a30',-22],['#d8412a',0],['#3a6ab0',22]].forEach((q,i)=>{c.save();c.translate(-40,-34);c.rotate(.5+i*.16);c.fillStyle='rgba(6,24,18,.2)';c.beginPath();c.moveTo(4,7+i*14);c.quadraticCurveTo(50,-4+i*14,84-i*8,10+i*14);c.quadraticCurveTo(50,22+i*14,4,19+i*14);c.fill();
  c.fillStyle=q[0];c.beginPath();c.moveTo(0,i*14);c.quadraticCurveTo(46,-10+i*14,80-i*8,2+i*14);c.lineTo(72-i*8,8+i*14);c.lineTo(80-i*8,14+i*14);c.quadraticCurveTo(46,18+i*14,0,14+i*14);c.closePath();c.fill();dot(c,8,7+i*14,4,'#f5f0e8');dot(c,8,7+i*14,1.8,'#111');c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=1;for(let j=2;j<6;j++){c.beginPath();c.arc(j*11,7+i*14,5,-.9,.9);c.stroke();}c.restore();});dot(c,-42,-34,5,'#c9b87a');},{own:1,rot:1,hint:'手帖：春天同時開 3 種草花'});
D('hanami','花見席','land',60,[0,0,0],1,4,c=>{sh(c,1);RR(c,-54,-40,108,80,3,'#d8647a');sh(c,0);for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2)RR(c,-54+i*18,-40+j*20,18,20,0,'#f0a8b8');RR(c,-20,-14,36,28,3,'#2a2422');RR(c,-17,-11,30,22,2,'#b0312a');[['#f6d66a',-10,-4],['#7ab04a',0,-4],['#f5f0e8',8,4],['#e8a0b0',-8,5]].forEach(q=>dot(c,q[1],q[2],4,q[0]));for(let i=0;i<3;i++)dot(c,30+i*7,-22+i*5,4.5,['#f4a8c0','#f5f0e8','#9ac46a'][i]);const r=rng(3);for(let i=0;i<16;i++)dot(c,(r()-.5)*100,(r()-.5)*72,2,'rgba(255,225,235,.9)');},{own:1,rot:1,hint:'手帖：櫻樹長成'});
D('furin','風鈴','land',24,[0,0,0],1,4,c=>{dot(c,-12,-12,4.5,'#6a5a34');pole(c,-12,-12,6,4,2,'#8a7a4a');shadow(c,13,4,7,.3);dot(c,6,4,13,'rgba(170,220,235,.75)');dot(c,6,4,9,'rgba(230,250,255,.6)');c.strokeStyle='#d8412a';c.lineWidth=1.6;c.beginPath();c.arc(6,4,10,.3,1.9);c.stroke();RR(c,9,10,7,20,1,'#f5f0e8');RR(c,10,13,5,3,0,'#3a6ab0');},{own:1,hint:'手帖：夏天同時開 5 朵蓮花'});
D('tanabata','七夕竹','land',60,[0,0,0],1,4,c=>{dot(c,-36,30,6,'#6a7a34');const r=rng(21);for(let i=0;i<7;i++){const a=-1.1+i*.3,L=62+r()*18;pole(c,-36,30,-36+Math.cos(a)*L,30+Math.sin(a)*L,2.6,'#7e9a3e');for(let j=1;j<5;j++){const x=-36+Math.cos(a)*L*j/4.4,y=30+Math.sin(a)*L*j/4.4;E(c,x+5,y-4,9,3,a+.8,'#6fa040');E(c,x-3,y+5,9,3,a-.8,'#5c8c38');}
  RR(c,-36+Math.cos(a)*L*.8,30+Math.sin(a)*L*.8,6,16,1,['#f6d66a','#f4a8c0','#8fc8e8','#f5f0e8','#c8a8f0'][i%5]);}},{own:1,rot:1,hint:'手帖：夏夜同時有 2 隻螢火蟲'});
D('tsukimi','月見台','land',50,[0,0,0],1,4,c=>{sh(c,1);RR(c,-36,-26,72,56,3,'#8a6a40');sh(c,0);for(let i=0;i<5;i++)RR(c,-36,-26+i*11.2,72,10,1,i%2?'#b08a56':'#a27e4c');RR(c,-16,-12,30,30,2,'#e8e0cc');[[-8,-2],[4,-2],[-8,10],[4,10],[-2,4]].forEach((q,i)=>dot(c,q[0],q[1],i===4?6.5:6,i===4?'#ffffff':'#f5f2ea'));pole(c,24,22,44,-22,1.6,'#b8a878');pole(c,24,22,36,-28,1.6,'#b8a878');E(c,45,-27,4,9,.4,'#e8dcb8');E(c,36,-33,4,9,.2,'#e8dcb8');},{own:1,rot:1,hint:'手帖：紅蜻蜓飛來'});
D('chochin','紙燈籠串','land',70,[0,0,0],1,4,c=>{dot(c,-62,6,6,'#5a4a2a');dot(c,62,6,6,'#5a4a2a');c.strokeStyle='#3a3020';c.lineWidth=1.6;c.beginPath();c.moveTo(-62,6);c.quadraticCurveTo(0,-22,62,6);c.stroke();for(let i=0;i<5;i++){const t=(i+.5)/5,x=lerp(-62,62,t),y=6-28*t*(1-t)*2+6;dot(c,x+3,y+5,10,'rgba(6,24,18,.25)');E(c,x,y,9,11,0,i%2?'#f5eed8':'#d8412a');E(c,x-2,y-3,4,5,0,'rgba(255,240,200,.6)');RR(c,x-5,y-12,10,3,1,'#2a2422');}},{own:1,rot:1,hint:'手帖：秋天有長大的楓樹'});
D('yukitsuri','松的雪吊','land',60,[0,0,0],1,4,c=>{shadow(c,50,8,12,.4);const r=rng(2);for(let i=0;i<40;i++){const a=r()*TAU,d=Math.sqrt(r())*44;dot(c,Math.cos(a)*d,Math.sin(a)*d,9+r()*6,['#2a5a34','#356a3a','#3f7a40'][i%3]);}for(let i=0;i<14;i++){const a=r()*TAU,d=Math.sqrt(r())*40;dot(c,Math.cos(a)*d-3,Math.sin(a)*d-4,7,'rgba(250,252,255,.8)');}
  c.strokeStyle='rgba(214,196,140,.9)';c.lineWidth=1.4;for(let i=0;i<16;i++){const a=i/16*TAU;c.beginPath();c.moveTo(-4,-6);c.lineTo(Math.cos(a)*54,Math.sin(a)*54);c.stroke();}c.beginPath();c.arc(0,0,54,0,TAU);c.stroke();dot(c,-4,-6,4.5,'#c9b87a');},{own:1,hint:'手帖：梅樹長成'});
D('yukiusagi','雪兔','land',22,[0,0,0],1,4,c=>{shadow(c,18,4,7,.3);E(c,0,0,20,15,0,RG(c,0,0,20,'#ffffff','#cfdcea'));E(c,-6,-8,9,3.4,.5,'#4f8f3c');E(c,4,-9,9,3.4,-.2,'#5c9e41');dot(c,12,-4,2.2,'#c8402c');dot(c,13,4,2.2,'#c8402c');},{own:1,rot:1,hint:'手帖：冬天有花開著'});
D('koihi','錦鯉碑','land',34,[0,0,0],1,4,c=>{shadow(c,30,7,10,.42);RR(c,-24,-30,48,60,8,LG(c,-24,-30,24,30,'#c9cac0','#7a807a'));grain(c,26,30,7);c.fillStyle='#d8582a';c.beginPath();c.moveTo(0,-18);c.bezierCurveTo(12,-8,10,8,0,16);c.bezierCurveTo(-10,8,-12,-8,0,-18);c.fill();c.beginPath();c.moveTo(0,14);c.lineTo(-9,25);c.lineTo(9,25);c.closePath();c.fill();dot(c,-3,-8,3.4,'#f5f0e8');},{own:1,hint:'手帖：錦鯉圖鑑 20 種'});
D('kinen','庭園主人之碑','land',40,[0,0,0],1,4,c=>{stone(c,38,52,true);RR(c,-15,-19,30,38,3,'#3a3020');RR(c,-12,-16,24,32,2,LG(c,-12,-16,12,16,'#f2d98a','#b08a2a'));c.strokeStyle='rgba(90,60,10,.6)';c.lineWidth=1.5;for(let i=0;i<4;i++){c.beginPath();c.moveTo(-7,-10+i*7);c.lineTo(7,-10+i*7);c.stroke();}},{own:1,hint:'手帖：庭園升到 10 級'});
RES.push({id:'goldfish',name:'金魚',hint:'岸上擺一個睡蓮缽',cap:e=>e.bowl?2:0,p:.3});
PAINT.r_goldfish={box:[-13,-7,12,7],sz:1.4,draw:c=>{c.fillStyle='rgba(255,170,110,.8)';c.beginPath();c.moveTo(-4,0);c.lineTo(-13,-6);c.lineTo(-10,0);c.lineTo(-13,6);c.closePath();c.fill();E(c,2,0,8,4.6,0,'#f0702a');E(c,3,-1,5,2,0,'rgba(255,220,180,.6)');dot(c,7,-1.4,.9,'#222');}};

/* 花費：花瓣、石材、竹木 */
const costText=q=>[q[0]?'花瓣 '+q[0]:'',q[1]?'石材 '+q[1]:'',q[2]?'竹木 '+q[2]:''].filter(Boolean).join('、')||'免費';
const costShort=q=>(q[0]?q[0]+'瓣':'')+(q[1]?q[1]+'石':'')+(q[2]?q[2]+'木':'')||'免費';
const ICONP={mat_stone:{box:[-30,-30,30,30],draw:c=>{c.save();c.translate(-8,4);stone(c,20,3,false);c.restore();c.save();c.translate(12,-6);stone(c,15,19,false);c.restore();c.save();c.translate(8,14);stone(c,11,8,false);c.restore();}},
  mat_wood:{box:[-30,-30,30,30],draw:c=>{for(let i=0;i<4;i++)pole(c,-24,-14+i*9,24,-10+i*9,7,i%2?'#b9c46a':'#a8b45e');c.strokeStyle='#5a4226';c.lineWidth=3;c.beginPath();c.moveTo(-10,-20);c.lineTo(-8,22);c.moveTo(12,-20);c.lineTo(14,22);c.stroke();}}};
const afford=q=>G.petals>=q[0]&&(G.mat.stone|0)>=q[1]&&(G.mat.wood|0)>=q[2];
function pay(q,sgn){G.petals+=sgn*q[0];G.mat.stone=(G.mat.stone|0)+sgn*q[1];G.mat.wood=(G.mat.wood|0)+sgn*q[2];}
function payOK(k){const d=DEC[k];if(!d)return true;
  if(lvl()<d.lv){toast(ITEMS[k].name+'要庭園 '+d.lv+' 級才開放');return false;}
  if(d.own&&!G.own[k]){toast(ITEMS[k].name+'要從手帖取得');return false;}
  if(k==='fall'&&items.some(o=>o.k==='fall')){toast('一座池塘只能有一座小瀑布');return false;}
  if(!afford(d.cost)){toast(ITEMS[k].name+'需要'+costText(d.cost));return false;}
  return true;}
function payMat(k,sgn){const d=DEC[k];if(d){G.mat.stone=(G.mat.stone|0)+sgn*d.cost[1];G.mat.wood=(G.mat.wood|0)+sgn*d.cost[2];}}

/* ---------- 畫線：小徑、橋、竹籬、砂庭 ---------- */
// sp 每幾單位蓋一個圖；cost 每 200 單位長度的花費
const LN=[
  {n:'飛石徑',lv:3,cost:[0,1,0],sp:58,zone:'any',hint:'沿著線鋪一排飛石，水裡也能鋪'},
  {n:'碎石徑',lv:3,cost:[0,1,0],sp:22,s:'p_gravel',hint:'細碎的礫石小路'},
  {n:'石板路',lv:6,cost:[0,2,0],sp:50,s:'p_slate',al:1,hint:'一塊塊石板'},
  {n:'木棧道',lv:6,cost:[0,0,2],sp:15,s:'p_plank',al:2,hint:'木板鋪成的步道'},
  {n:'苔徑',lv:6,cost:[8,0,0],sp:26,s:'p_mossp',hint:'柔軟的苔蘚小路'},
  {n:'木板橋',lv:5,cost:[0,0,3],sp:13,s:'p_plank',al:2,br:1,rail:'p_rail',hint:'從岸邊拖到對岸'},
  {n:'石板橋',lv:6,cost:[0,3,0],sp:46,s:'p_slate',al:1,br:1,k:1.4,hint:'從岸邊拖到對岸'},
  {n:'八橋',lv:8,cost:[0,0,3],sp:13,s:'p_plank',al:2,br:1,zig:1,hint:'之字形的木板橋'},
  {n:'太鼓橋',lv:10,cost:[16,0,4],sp:12,s:'p_plankR',al:2,br:1,rail:'p_railR',arch:1,hint:'紅色的拱橋'},
  {n:'四目垣',lv:6,cost:[0,0,1],sp:40,s:'p_fence',al:1,top:1,hint:'竹子編的矮籬'},
  {n:'建仁寺垣',lv:6,cost:[0,0,2],sp:40,s:'p_fence2',al:1,top:1,hint:'密實的竹牆'},
  {n:'砂地',lv:8,cost:[0,1,0],sp:34,s:'p_sand',low:2,hint:'枯山水的白砂'},
  {n:'耙紋',lv:8,cost:[4,0,0],sp:30,s:'p_rake',al:1,low:1,hint:'在砂上耙出紋路'}];
const lnOf=k=>k&&k.slice(0,2)==='ln'?+k.slice(2):-1;
let paths=[],pStamps=[],pSig='',pathsDirty=true;
PAINT.p_gravel={box:[-30,-30,30,30],sz:.9,draw:c=>{dot(c,0,0,25,'rgba(150,140,112,.55)');const r=rng(31);for(let i=0;i<70;i++){const a=r()*TAU,d=Math.pow(r(),.7)*26,rr=1.6+r()*3;dot(c,Math.cos(a)*d+.8,Math.sin(a)*d+1.2,rr,'rgba(30,30,20,.3)');dot(c,Math.cos(a)*d,Math.sin(a)*d,rr,['#c8bea0','#aaa38c','#dcd4b8','#8f8c7c'][i%4]);}}};
PAINT.p_slate={box:[-30,-22,32,26],sz:.9,draw:c=>{c.fillStyle='rgba(8,26,20,.3)';c.beginPath();c.moveTo(-22,-13);c.lineTo(27,-15);c.lineTo(29,19);c.lineTo(-24,21);c.closePath();c.fill();c.fillStyle=LG(c,-26,-18,26,18,'#cfcdc0','#8c8e84');c.beginPath();c.moveTo(-25,-17);c.lineTo(24,-19);c.lineTo(26,15);c.lineTo(-27,17);c.closePath();c.fill();c.save();c.clip();grain(c,26,26,13);c.restore();c.strokeStyle='rgba(255,255,250,.3)';c.lineWidth=1.5;c.beginPath();c.moveTo(-25,-17);c.lineTo(24,-19);c.stroke();}};
const plank=(a,b)=>c=>{RR(c,-36,-6,74,15,2,'rgba(8,26,20,.32)');RR(c,-38,-8,76,14,2,LG(c,0,-8,0,6,a,b));c.strokeStyle='rgba(50,30,14,.3)';c.lineWidth=.8;c.beginPath();c.moveTo(-34,-3);c.lineTo(32,-2);c.moveTo(-30,2);c.lineTo(34,1);c.stroke();dot(c,-33,-1,1.4,'rgba(40,24,10,.6)');dot(c,33,-1,1.4,'rgba(40,24,10,.6)');};
PAINT.p_plank={box:[-40,-10,40,11],sz:.9,draw:plank('#c09a64','#8a6238')};
PAINT.p_plankR={box:[-40,-10,40,11],sz:.9,draw:plank('#e0563e','#a8301f')};
PAINT.p_rail={box:[-20,-5,20,6],sz:.9,draw:c=>{RR(c,-18,-2,38,7,3,'rgba(8,26,20,.35)');RR(c,-19,-4,38,7,3,'#5a3e22');RR(c,-17,-3.4,34,2,1,'rgba(255,230,190,.35)');}};
PAINT.p_railR={box:[-20,-5,20,6],sz:.9,draw:c=>{RR(c,-18,-2,38,7,3,'rgba(8,26,20,.35)');RR(c,-19,-4,38,7,3,'#b0342a');RR(c,-17,-3.4,34,2,1,'rgba(255,220,200,.45)');dot(c,0,-.5,4.4,'#2a2422');dot(c,-.8,-1.3,2,'#d8b048');}};
PAINT.p_mossp={box:[-28,-28,28,28],sz:.9,draw:c=>{const r=rng(17);for(let i=0;i<16;i++){const a=r()*TAU,d=Math.sqrt(r())*15,rr=7+r()*6,x=Math.cos(a)*d,y=Math.sin(a)*d;c.fillStyle=RG(c,x,y,rr,['#5c9e41','#72b04b','#4a8d39'][i%3],'#2f6a2e');c.beginPath();c.arc(x,y,rr,0,TAU);c.fill();}for(let i=0;i<30;i++){const a=r()*TAU,d=Math.sqrt(r())*20;dot(c,Math.cos(a)*d,Math.sin(a)*d,1.2,'rgba(205,235,140,.45)');}}};
PAINT.p_fence={box:[-24,-9,24,11],sz:.9,draw:c=>{RR(c,-20,1,44,6,2,'rgba(8,26,20,.3)');pole(c,-21,0,21,0,4.6,'#c2b06a');for(const x of[-14,0,14]){pole(c,x,-7,x,7,3.4,'#b0a05c');c.strokeStyle='#3a3020';c.lineWidth=1.2;c.beginPath();c.moveTo(x-3,-3);c.lineTo(x+3,3);c.moveTo(x+3,-3);c.lineTo(x-3,3);c.stroke();}}};
PAINT.p_fence2={box:[-24,-9,24,11],sz:.9,draw:c=>{RR(c,-20,-3,44,12,2,'rgba(8,26,20,.3)');RR(c,-21,-6,42,11,2,'#8a7646');for(let i=0;i<10;i++)RR(c,-20+i*4.1,-5.4,3.4,9.8,1,i%2?'#c9b878':'#b8a668');c.strokeStyle='#3a3020';c.lineWidth=1.3;c.beginPath();c.moveTo(-21,-.5);c.lineTo(21,-.5);c.stroke();}};
PAINT.p_sand={box:[-48,-48,48,48],sz:.7,draw:c=>{const g=c.createRadialGradient(0,0,10,0,0,46);g.addColorStop(0,'rgba(232,226,206,1)');g.addColorStop(.7,'rgba(226,218,196,.96)');g.addColorStop(1,'rgba(220,212,188,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,46,0,TAU);c.fill();const r=rng(5);for(let i=0;i<90;i++){const a=r()*TAU,d=Math.sqrt(r())*36;dot(c,Math.cos(a)*d,Math.sin(a)*d,.9,r()<.5?'rgba(150,140,112,.35)':'rgba(255,255,250,.6)');}}};
PAINT.p_rake={box:[-18,-13,18,13],sz:.9,draw:c=>{for(let i=-2;i<=2;i++){c.strokeStyle='rgba(120,110,84,.5)';c.lineWidth=1.6;c.beginPath();c.moveTo(-17,i*5+.8);c.lineTo(17,i*5+.8);c.stroke();c.strokeStyle='rgba(255,255,248,.7)';c.lineWidth=1;c.beginPath();c.moveTo(-17,i*5-.6);c.lineTo(17,i*5-.6);c.stroke();}}};
const ICONK={deco:'lantern20'};LN.forEach((L,i)=>{ICONK['ln'+i]=L.s;ITEMS['ln'+i]={name:L.n,zone:'any',r:30};});
function resample(a,sp){const o=[a[0],a[1]];let px=a[0],py=a[1],acc=0;
  for(let i=2;i<a.length;i+=2){let dx=a[i]-px,dy=a[i+1]-py,d=Math.hypot(dx,dy);while(acc+d>=sp){const t=(sp-acc)/d;px+=dx*t;py+=dy*t;o.push(px,py);dx=a[i]-px;dy=a[i+1]-py;d=Math.hypot(dx,dy);acc=0;}acc+=d;px=a[i];py=a[i+1];}
  if(o.length<4||Math.hypot(a[a.length-2]-o[o.length-2],a[a.length-1]-o[o.length-1])>sp*.4)o.push(a[a.length-2],a[a.length-1]);return o;}
const plen=a=>{let d=0;for(let i=2;i<a.length;i+=2)d+=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);return d;};
// 沿著折線蓋圖：out 收 [圖名,x,y,角度,縮放]
function stampsFor(t,pts,out){
  const L=LN[t],total=plen(pts);if(total<1)return;const n=Math.max(1,Math.round(total/L.sp)),r=rng(t*97+(pts[0]|0));
  let seg=0,segStart=0,segLen=Math.hypot(pts[2]-pts[0],pts[3]-pts[1])||1;
  for(let i=0;i<=n;i++){const d=total*i/n;while(seg<pts.length/2-2&&d>segStart+segLen){segStart+=segLen;seg++;segLen=Math.hypot(pts[seg*2+2]-pts[seg*2],pts[seg*2+3]-pts[seg*2+1])||1;}
    const q=clamp((d-segStart)/segLen,0,1),x0=pts[seg*2],y0=pts[seg*2+1],x1=pts[seg*2+2],y1=pts[seg*2+3],an=Math.atan2(y1-y0,x1-x0);let x=lerp(x0,x1,q),y=lerp(y0,y1,q),k=L.k||1;const nx=-Math.sin(an),ny=Math.cos(an),tt=i/n;
    if(t===0){out.push(['step'+(i+pts.length)%5,x+(r()-.5)*10,y+(r()-.5)*10,r()*TAU,.5+r()*.08]);continue;}
    if(L.zig){const z=(Math.floor(d/84)%2?1:-1)*20;x+=nx*z;y+=ny*z;}
    if(L.arch)k=1+.24*Math.sin(Math.PI*tt);
    if(L.br){const hh=L.arch?10+16*Math.sin(Math.PI*tt):10;out.push(['p_bsh',x+hh*LX,y+hh*LY,an+1.5708,k,-1]);}
    if(L.top)for(const hh of[7,14])out.push(['p_fsh',x+hh*LX,y+hh*LY,an,1,-1]);
    out.push([L.s==='p_plank'&&i%3===1?'p_plank2':L.s,x,y,L.al===2?an+1.5708:L.al===1?an+(L.br||L.top?0:(r()-.5)*.24):r()*TAU,k]);
    if(L.rail&&i%3===0)for(const s of[-1,1])out.push([L.rail,x+nx*s*27*k,y+ny*s*27*k,an,1,1]);}
}
function buildStamps(){
  const sig=P.cx+','+P.cy+','+P.rx+','+P.ry+','+pond.shape+','+paths.length;if(!pathsDirty&&sig===pSig)return;pSig=sig;pathsDirty=false;pStamps=[];
  const ord=paths.slice().sort((a,b)=>((LN[b.t].low|0)-(LN[a.t].low|0))||((LN[a.t].br|0)-(LN[b.t].br|0))||((LN[a.t].top|0)-(LN[b.t].top|0)));
  for(const p of ord){const w=[];for(const q of p.p)w.push(P.cx+q.u*P.rx,P.cy+q.v*P.ry);const o=[];stampsFor(p.t,w,o);o.sort((a,b)=>(a[5]|0)-(b[5]|0));for(const s of o)pStamps.push(s);}
}
const lTmp=[];
function drawPaths(){
  buildStamps();for(let i=0;i<pStamps.length;i++){const s=pStamps[i];spr(s[0],s[1],s[2],s[4],s[3],1,1);}
  if(ptr&&ptr.line&&ptr.line.length>=4){lTmp.length=0;const t=lnOf(tool);if(t<0)return;const L=LN[t];stampsFor(t,L.br?[ptr.line[0],ptr.line[1],ptr.x,ptr.y]:ptr.line,lTmp);for(const s of lTmp)spr(s[0],s[1],s[2],s[4],s[3],.65,1);}
}
function lineMove(p,x,y){if(lnOf(tool)<0)return false;if(!p.line)p.line=[p.x0,p.y0];const n=p.line.length;if(Math.hypot(x-p.line[n-2],y-p.line[n-1])>=18&&n<400)p.line.push(x,y);return true;}
function lineUp(p){if(!p.line)return false;lineCommit(lnOf(tool),p.line);return true;}
function lineCommit(t,raw){
  const L=LN[t];if(lvl()<L.lv){toast(L.n+'要庭園 '+L.lv+' 級才開放');return false;}
  if(paths.length>=60){toast('線條已經很多了，先收回幾條吧');return false;}
  let pts=resample(raw,22);
  if(L.br){const ax=pts[0],ay=pts[1],bx=pts[pts.length-2],by=pts[pts.length-1];
    if(depth(ax,ay)>-.02||depth(bx,by)>-.02){toast('橋的兩頭都要在岸上：從岸邊拖到對岸');return false;}
    let i0=-1,i1=-1;for(let i=0;i<=60;i++){if(depth(lerp(ax,bx,i/60),lerp(ay,by,i/60))>0){if(i0<0)i0=i;i1=i;}}
    if(i0<0){toast('橋要跨過水面');return false;}
    const len=Math.hypot(bx-ax,by-ay),pad=Math.min(.5,46/len),t0=Math.max(0,i0/60-pad),t1=Math.min(1,i1/60+pad);
    pts=[lerp(ax,bx,t0),lerp(ay,by,t0),lerp(ax,bx,t1),lerp(ay,by,t1)];}
  else if(L.zone!=='any'){let best=null,cur=[];for(let i=0;i<pts.length;i+=2){if(depth(pts[i],pts[i+1])<-.03)cur.push(pts[i],pts[i+1]);else{if(!best||cur.length>best.length)best=cur;cur=[];}}if(!best||cur.length>best.length)best=cur;pts=best;
    if(pts.length<4||plen(pts)<50){toast(L.n+'要畫在岸上，線再長一點');return false;}}
  const len=plen(pts);if(len<40){toast('線再拉長一點');return false;}
  const u=Math.max(1,Math.round(len/200)),c=L.cost.map(v=>v*u);
  if(!afford(c)){toast('這段'+L.n+'需要'+costText(c)+'。種子店可以用花瓣換建材');return false;}
  pay(c,-1);const p=[];for(let i=0;i<pts.length;i+=2)p.push({u:(pts[i]-P.cx)/P.rx,v:(pts[i+1]-P.cy)/P.ry});
  paths.push({t,br:L.br?1:0,c,p});G.dd['ln'+t]=1;pathsDirty=true;tok();save();syncUI();return true;
}
function pathAt(x,y){for(let j=paths.length-1;j>=0;j--){const p=paths[j].p,R=LN[paths[j].t].br?40:30;for(let i=1;i<p.length;i++){const ax=P.cx+p[i-1].u*P.rx,ay=P.cy+p[i-1].v*P.ry,bx=P.cx+p[i].u*P.rx,by=P.cy+p[i].v*P.ry,dx=bx-ax,dy=by-ay,q=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);if(Math.hypot(x-ax-dx*q,y-ay-dy*q)<R)return j;}}return -1;}
function pathTap(k,x,y){if(lnOf(k)<0)return false;const j=pathAt(x,y);
  if(j<0){toast('在畫面上拖一條線來鋪'+LN[lnOf(k)].n+'；點已經鋪好的可以收回');return true;}
  const p=paths[j];pay(p.c,1);paths.splice(j,1);pathsDirty=true;toast('收回'+LN[p.t].n+'，退還'+costText(p.c));save();syncUI();return true;}
function pathNodes(){const a=[];for(const p of paths)for(const q of p.p)a.push(q);return a;}
const pathSave=()=>paths.map(p=>({t:p.t,br:p.br,c:p.c,p:p.p.map(q=>[+q.u.toFixed(3),+q.v.toFixed(3)])}));
function pathLoad(a){paths=[];pathsDirty=true;if(Array.isArray(a))for(const p of a)if(LN[p.t]&&Array.isArray(p.p)&&p.p.length>=2)paths.push({t:p.t,br:p.br?1:0,c:Array.isArray(p.c)?p.c:[0,0,0],p:p.p.map(q=>({u:+q[0]||0,v:+q[1]||0}))});}
function envX(e){e.path=0;e.bridge=0;e.sand=0;for(const p of paths){const L=LN[p.t];if(L.top)e.fence++;else if(L.br)e.bridge++;else if(L.low)e.sand++;else e.path++;}
  e.bowl=0;for(const o of items){if(o.k==='lantern2'||o.k==='lantern3'||o.k==='takeakari')e.lantern++;else if(o.k==='bowl')e.bowl++;}}

/* ---------- 佈置目錄 ---------- */
function toolHint(t){if(t==='feed'){toast('點水面撒飼料，魚會游過來吃',2600);return true;}const i=lnOf(t);if(i>=0){toast('在畫面上拖一條線：'+LN[i].hint+'。點已經鋪好的可以收回',3600);return true;}return false;}
function pick(k){tool=k;sel=null;closeSheet();buildTray();syncUI();if(!toolHint(k))toast('點畫面擺放'+ITEMS[k].name+'，再點一次圖示回到觸碰',2400);}
function decoSheet(){openSheet('佈置',b=>{
  b.appendChild(mk('p','note','倉庫：花瓣 '+G.petals+'　石材 '+(G.mat.stone|0)+'　竹木 '+(G.mat.wood|0)+'。收回任何東西都會全額退還。'));
  const cell=(key,name,sub,lock,ok)=>{const c=mk('div','cell'),bt=mk('button','buy',lock||'選用');bt.disabled=!!lock;if(!lock&&!ok)bt.classList.add('dimb');bt.addEventListener('click',()=>pick(key));c.append(thumb(key,!lock),mk('b',null,name),mk('small',null,sub),bt);return c;};
  b.appendChild(mk('h3',null,'畫線：小徑、橋、竹籬、砂庭'));let g=mk('div','grid');
  LN.forEach((L,i)=>g.appendChild(cell('ln'+i,L.n,costText(L.cost)+'／段',lvl()<L.lv?L.lv+' 級開放':'',true)));b.appendChild(g);
  DGRP.forEach((gn,gi)=>{b.appendChild(mk('h3',null,gn));g=mk('div','grid');
    for(const k in DEC){const d=DEC[k];if(d.grp!==gi)continue;g.appendChild(cell(k,ITEMS[k].name,d.own?(G.own[k]?'已取得':d.hint):costText(d.cost)+(AUTO[k]?'，自動補活水':''),lvl()<d.lv?d.lv+' 級開放':d.own&&!G.own[k]?'手帖取得':'',afford(d.cost)));}
    b.appendChild(g);});});}
function decoRows(){const r=[];for(const k in DEC){const d=DEC[k];r.push([k,ITEMS[k].name,!!G.dd[k],d.own?d.hint:d.lv>1?d.lv+' 級開放':costText(d.cost)]);}LN.forEach((L,i)=>r.push(['ln'+i,L.n,!!G.dd['ln'+i],L.lv+' 級開放']));return r;}
function trayExtra(d){if(fish.length)d.push(['feed','餵食']);d.push(['deco','佈置']);if(tool!=='hand'&&(DEC[tool]||lnOf(tool)>=0))d.push([tool,ITEMS[tool].name]);}

/* ---------- 視角：整座庭園比畫面大 ---------- */
function homeCam(){cam.z=clamp(W/(P.rx*2.25),1,ZMAX);cam.x=P.cx-W/cam.z/2;cam.y=P.cy-H/cam.z*.47;clampCam();}

/* ---------- 自訂池塘邊緣 ---------- */
SHAPES.push({n:'自訂',h:[2,3,5],b:[.07,1.1,.05,2.3,.03,.4],kx:1,ky:1,custom:1});
const CUST=[['腰身',0,.22,.01],['腰身方向',0,6.28,.05],['起伏',0,.12,.01],['起伏方向',0,6.28,.05],['寬',.7,1.08,.01],['長',.7,1.08,.01]];
function custApply(){if(!Array.isArray(pond.c)||pond.c.length<6)pond.c=[.07,1.1,.05,2.3,1,1];const c=pond.c,S=SHAPES[5];S.b=[+c[0]||0,+c[1]||0,+c[2]||0,+c[3]||0,.03,.4];S.kx=clamp(+c[4]||1,.6,1.1);S.ky=clamp(+c[5]||1,.6,1.1);if(pond.shape===5){B=S.b;Bf.set(S.b);}}
function custSet(i,val){const S=SHAPES[5],old={h:S.h,b:S.b.slice()};pond.c[i]=val;custApply();if(pond.shape!==5)return;
  for(const o of items.concat(fish,pathNodes())){const a=Math.atan2(o.v,o.u),k=blobOf(S,a)/blobOf(old,a);o.u*=k;o.v*=k;}
  gKey='';resize();pathsDirty=true;sDirty=true;save();}
function pondExtra(b){
  if(pond.shape!==5)return;custApply();b.appendChild(mk('h3',null,'自訂邊緣'));
  CUST.forEach((q,i)=>{const l=mk('label','sl'),r=document.createElement('input');r.type='range';r.min=q[1];r.max=q[2];r.step=q[3];r.value=pond.c[i];r.addEventListener('change',()=>custSet(i,+r.value));l.append(mk('span',null,q[0]),r);b.appendChild(l);});
  b.appendChild(mk('p','note','放開滑桿之後池塘才會重畫。池裡和岸上的東西會跟著邊緣移動。'));}
/* ---------- 美術：統一的左上光源、落在地上的影子、材質 ----------
   光從左上來。高度 h 的東西，影子往右下偏 (h*LX, h*LY)。
   會旋轉的擺設不能把影子烘在圖裡，所以拆成圖層：本體跟著轉，影子在畫的當下照世界方向倒。 */
const LX=.5,LY=.75,SHC='#07180f';
const pp=pts=>{const p=new Path2D();pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p;};
const rrP=(x,y,w,h,r)=>{const p=new Path2D();if(p.roundRect)p.roundRect(x,y,w,h,r||0);else p.rect(x,y,w,h);return p;};
const circ=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,TAU);return p;};
const ngon=(n,R,a0,x,y)=>pp(Array.from({length:n},(_,i)=>[(x||0)+Math.cos(a0+i/n*TAU)*R,(y||0)+Math.sin(a0+i/n*TAU)*R]));
const shade=(q,k)=>'rgb('+(clamp(q[0]*k,0,255)|0)+','+(clamp(q[1]*k,0,255)|0)+','+(clamp(q[2]*k,0,255)|0)+')';
const litA=a=>.8+.27*(-.55*Math.cos(a)-.83*Math.sin(a));   // 朝向 a 的斜面有多亮
// 世界方向的位移換成轉了 th 之後的局部座標
const wl=(th,x,y)=>[x*Math.cos(th)+y*Math.sin(th),-x*Math.sin(th)+y*Math.cos(th)];
// 實心塊：左上亮邊、右下暗邊
function solid(c,p,col,d,hi,lo,th){const u=wl(th||0,.7,1);c.fillStyle=col;c.fill(p);c.save();c.clip(p);c.lineWidth=d*2;c.lineJoin='round';
  c.strokeStyle='rgba(18,22,16,'+(lo==null?.32:lo)+')';c.translate(-u[0]*d,-u[1]*d);c.stroke(p);
  c.strokeStyle='rgba(255,250,232,'+(hi==null?.42:hi)+')';c.translate(u[0]*d*2,u[1]*d*2);c.stroke(p);c.restore();}
function speck(c,p,x,y,w,h,n,seed,a){const r=rng(seed);c.save();c.clip(p);for(let i=0;i<n;i++){c.fillStyle=r()<.5?'rgba(34,40,36,'+(a||.15)+')':'rgba(255,255,246,'+(a||.15)+')';c.beginPath();c.arc(x+r()*w,y+r()*h,.6+r()*1.7,0,TAU);c.fill();}c.restore();}
// 一片木板：順著長邊的木紋
function woodP(c,x,y,w,h,q,seed,k,th){const p=rrP(x,y,w,h,Math.min(w,h)*.1),hz=w>=h;k=k||1;
  solid(c,p,LG(c,x,y,hz?x:x+w,hz?y+h:y,shade(q,k*1.07),shade(q,k*.9)),Math.min(1.3,Math.min(w,h)*.16),.3,.3,th);
  c.save();c.clip(p);const r=rng((seed|0)+11),n=Math.max(2,(hz?h:w)/2.6|0);c.lineWidth=.7;
  for(let i=0;i<n;i++){const t=(i+.2+r()*.6)/n,j=(r()-.5)*2;c.strokeStyle=r()<.62?'rgba(46,28,12,.2)':'rgba(255,238,204,.18)';c.beginPath();
    if(hz){const yy=y+t*h;c.moveTo(x,yy);c.bezierCurveTo(x+w*.3,yy+j,x+w*.7,yy-j,x+w,yy+j*.6);}else{const xx=x+t*w;c.moveTo(xx,y);c.bezierCurveTo(xx+j,y+h*.3,xx-j,y+h*.7,xx+j*.6,y+h);}c.stroke();}
  c.restore();}
function softFill(c,p,al){c.fillStyle='rgba(7,24,15,'+al+')';c.fill(p);c.lineJoin='round';c.strokeStyle='rgba(7,24,15,'+al*.32+')';c.lineWidth=7;c.stroke(p);c.lineWidth=3.2;c.stroke(p);}
// 立面剪影倒在地上（烘在圖裡，給不旋轉的擺設）。剪影座標：x 左右、y 往上為負
function castE(c,x,y,p,al){c.save();c.translate(x,y);c.transform(1,0,-LX,-LY,0,0);softFill(c,p,al||.3);c.restore();}
// 俯視輪廓往光的反方向拖出去
function castF(c,p,h,al,n,th){n=n||1;const u=wl(th||0,LX*h,LY*h);for(let i=1;i<=n;i++){c.save();c.translate(u[0]*i/n,u[1]*i/n);softFill(c,p,(al||.3)/Math.sqrt(n));c.restore();}}
// 腳邊的草，讓東西像長在地上
function tuft(c,x,y,seed,n,R){const r=rng(seed+5);c.lineCap='round';for(let i=0;i<(n||5);i++){const bx=x+(r()-.5)*(R||10),by=y+(r()-.5)*4,a=-1.57+(r()-.5)*1.3,l=5+r()*6;
  c.strokeStyle=['#2f6a2e','#4f8f3c','#6fae48','#3b7b33'][i%4];c.lineWidth=1.5;c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+Math.cos(a)*l*.5,by+Math.sin(a)*l*.6,bx+Math.cos(a)*l+(r()-.5)*3,by+Math.sin(a)*l);c.stroke();}}
// 立面常用的剪影
const prof={
  post:(w,h,x)=>rrP((x||0)-w/2,-h,w,h,1),
  lantern:()=>{const p=new Path2D();p.rect(-11,-6,22,6);p.rect(-4,-50,8,46);p.rect(-10,-66,20,16);p.moveTo(-19,-66);p.lineTo(19,-66);p.lineTo(6,-78);p.lineTo(-6,-78);p.closePath();p.arc(0,-82,4,0,TAU);return p;},
  tower:()=>{const p=new Path2D();[[46,0,12],[30,12,30],[40,26,34],[24,34,52],[32,48,56],[18,56,72],[24,68,76],[12,76,90],[16,86,93],[3,93,114]].forEach(q=>p.rect(-q[0]/2,-q[2],q[0],q[2]-q[1]));return p;},
  torii:()=>{const p=new Path2D();p.moveTo(-50,0);p.lineTo(-41,0);p.lineTo(-39,-96);p.lineTo(-48,-96);p.closePath();p.moveTo(50,0);p.lineTo(41,0);p.lineTo(39,-96);p.lineTo(48,-96);p.closePath();
    p.rect(-60,-76,120,8);p.rect(-4,-96,8,22);p.moveTo(-74,-112);p.quadraticCurveTo(0,-100,74,-112);p.lineTo(70,-96);p.lineTo(-70,-96);p.closePath();return p;},
  gate:()=>{const p=new Path2D();p.rect(-56,-62,6,62);p.rect(50,-62,6,62);p.rect(-58,-58,116,5);for(let i=0;i<13;i++)p.rect(-47+i*7.6,-48,2.6,44);p.rect(-50,-38,100,3);p.rect(-50,-16,100,3);return p;},
  koi:()=>{const p=new Path2D();p.rect(-1.6,-130,3.2,130);p.arc(0,-132,3.5,0,TAU);[[-126,54],[-108,48],[-92,42]].forEach(q=>{p.moveTo(2,q[0]);p.quadraticCurveTo(q[1]*.5,q[0]-7,q[1],q[0]+3);p.lineTo(q[1],q[0]+9);p.quadraticCurveTo(q[1]*.5,q[0]+13,2,q[0]+11);p.closePath();});return p;},
  chochin:()=>{const p=new Path2D();p.rect(-64,-58,3,58);p.rect(61,-58,3,58);for(let i=0;i<5;i++){const t=(i+.5)/5,x=lerp(-62,62,t);p.moveTo(x+8,-40+28*t*(1-t)*-1);p.ellipse(x,-44+34*t*(1-t),8,10,0,0,TAU);}return p;},
  pole:h=>rrP(-1.5,-h,3,h,1)};

/* ---------- 圖層 ---------- */
// ['s',圖,lx,ly,轉]　['f',影圖,lx,ly,轉,高,段數,濃度]　['e',立面影圖,lx,ly,濃度]
function drawDec(o,x,y,s,v,a){
  const d=DEC[o.k];if(d.nv){spr(o.k+(v%d.nv),x,y,s,0,a,1);return;}
  const th=d.rot?v*.7854:0,L=d.L;if(!L){spr(o.k+'0',x,y,s,th,a,1);return;}
  const co=Math.cos(th)*s,si=Math.sin(th)*s;
  for(let i=0;i<L.length;i++){const q=L[i],px=x+q[2]*co-q[3]*si,py=y+q[2]*si+q[3]*co;
    if(q[0]==='s')spr(q[1],px,py,s,q[4]?th:0,a,1);
    else if(q[0]==='f'){const n=q[6]||1,al=a*(q[7]||.3)/Math.sqrt(n);for(let j=1;j<=n;j++){const t=q[5]*s*j/n;spr(q[1],px+t*LX,py+t*LY,s,q[4]?th:0,al,1);}}
    else sprA(q[1],px,py,co,si,-LX*s,-LY*s,a*(q[4]||.3),1);}
}
// 用本體的圖自動做一張剪影，當俯視的影子
function silh(name,box,draw,sz){PAINT[name]={box,sz:sz||.4,draw:c=>{draw(c);c.globalCompositeOperation='source-in';c.fillStyle=SHC;c.fillRect(box[0]-2,box[1]-2,box[2]-box[0]+4,box[3]-box[1]+4);c.globalCompositeOperation='source-over';}};}
function elev(name,box,p,sz){PAINT[name]={box,sz:sz||.4,draw:c=>{c.fillStyle=SHC;c.fill(p);}};}
// 重畫一件擺設。o.L 圖層、o.nv 預先烘好幾個角度、o.icon 目錄用的圖
function AR(k,box,draw,o){o=o||{};const d=DEC[k],sz=o.sz||PAINT[k+'0'].sz;delete PAINT[k+'0'];
  if(o.nv){for(let i=0;i<o.nv;i++)PAINT[k+i]={box,sz,draw:c=>draw(c,i*.7854)};d.nv=o.nv;}
  else PAINT[k+'0']={box,sz,draw:c=>draw(c,0)};
  if(o.icon){PAINT[k+'0'].icon=o.icon;PAINT[k+'0'].ib=o.ib||box;}
  if(o.L)d.L=o.L;}
// 沿用舊畫法，只補上影子和腳邊的草
function WR(k,pre,post,box){const p=PAINT[k+'0'],old=p.draw;if(box)p.box=box;p.draw=c=>{if(pre)pre(c);old(c);if(post)post(c);};}

/* ---------- 石 ---------- */
// 俯視的傘形石蓋：n 邊，每一面照朝向打光
function stoneCap(c,R,n,a0,seed,q){q=q||[186,188,178];
  for(let i=0;i<n;i++){const a=a0+i/n*TAU,b=a+TAU/n,m=a+TAU/n/2,k=litA(m),g=c.createLinearGradient(0,0,Math.cos(m)*R,Math.sin(m)*R);
    g.addColorStop(0,shade(q,k*1.1));g.addColorStop(.75,shade(q,k*.95));g.addColorStop(1,shade(q,k*.74));c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R,Math.sin(a)*R);c.quadraticCurveTo(Math.cos(m)*R*.93,Math.sin(m)*R*.93,Math.cos(b)*R,Math.sin(b)*R);c.closePath();c.fill();}
  for(let i=0;i<n;i++){const a=a0+i/n*TAU;c.strokeStyle='rgba(30,36,32,.4)';c.lineWidth=1.6;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R,Math.sin(a)*R);c.stroke();
    c.strokeStyle='rgba(255,255,246,.28)';c.lineWidth=.9;c.beginPath();c.moveTo(-.8,-1.2);c.lineTo(Math.cos(a)*R-.8,Math.sin(a)*R-1.2);c.stroke();}
  const P0=circ(0,0,R);speck(c,P0,-R,-R,R*2,R*2,R*1.1|0,seed,.13);
  c.save();c.clip(P0);const mg=c.createRadialGradient(R*.5,R*.55,0,R*.5,R*.55,R*.6);mg.addColorStop(0,'rgba(92,146,60,.75)');mg.addColorStop(1,'rgba(92,146,60,0)');c.fillStyle=mg;c.fillRect(-R,-R,R*2,R*2);
  const r=rng(seed+2);for(let i=0;i<R*.5;i++){const a=r()*TAU,d=r()*R*.45;dot(c,R*.5+Math.cos(a)*d,R*.55+Math.sin(a)*d,.8+r()*1.6,r()<.5?'rgba(150,200,90,.5)':'rgba(44,92,40,.4)');}c.restore();}
function finial(c,R){dot(c,R*.25,R*.4,R*1.25,'rgba(10,24,16,.32)');dot(c,0,0,R*1.25,'#7c817a');c.fillStyle=RG(c,0,0,R,'#eeeee4','#8a8f87');c.beginPath();c.arc(0,0,R,0,TAU);c.fill();}

AR('tsukubai',[-64,-62,78,82],c=>{
  stone(c,43,31,true);const b=circ(0,-1,21);c.fillStyle='#3a433d';c.fill(b);
  c.save();c.clip(b);c.fillStyle=RG(c,3,4,24,'#7cc0c0','#285a62');c.beginPath();c.arc(1,1,19.5,0,TAU);c.fill();c.strokeStyle='rgba(8,26,22,.5)';c.lineWidth=7;c.beginPath();c.arc(4,5,22,0,TAU);c.stroke();c.restore();
  c.strokeStyle='rgba(255,255,244,.42)';c.lineWidth=1.6;c.beginPath();c.arc(0,-1,20.5,.25,1.7);c.stroke();
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1.2;c.beginPath();c.arc(1,1,11,3.5,4.5);c.stroke();c.beginPath();c.arc(1,1,6,.4,1.2);c.stroke();
  c.strokeStyle='rgba(8,24,16,.3)';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(-42,-26);c.lineTo(2,-2);c.stroke();
  pole(c,-46,-32,0,-8,3,'#d2c080');dot(c,5,-5,7.5,'#7d6c3c');dot(c,5,-5,6.2,'#d6c58a');dot(c,5.6,-4.4,4.6,'#4a6f6c');dot(c,4,-6.4,1.4,'rgba(255,255,255,.6)');
  c.save();c.translate(-36,30);stone(c,12,7,true);c.restore();c.save();c.translate(34,34);stone(c,10,12,false);c.restore();tuft(c,-50,6,3,5);tuft(c,14,46,8,4);});

AR('lantern2',[-70,-70,92,100],c=>{
  for(let i=0;i<3;i++){const a=i/3*TAU+.5,x=Math.cos(a)*38,y=Math.sin(a)*38;dot(c,x+3,y+5,10,'rgba(8,24,16,.3)');c.fillStyle=RG(c,x,y,9,'#c9cbc0','#6c726b');c.beginPath();c.arc(x,y,9,0,TAU);c.fill();}
  const cap=ngon(6,52,.26);castF(c,cap,34,.34,3);c.save();c.translate(2,3.5);c.fillStyle='#4f5550';c.fill(cap);c.restore();
  stoneCap(c,50,6,.26,3);c.strokeStyle='rgba(255,255,246,.3)';c.lineWidth=1.4;c.beginPath();c.arc(0,0,48.5,3.3,5);c.stroke();
  dot(c,3,5,15,'rgba(10,24,16,.3)');c.fill(ngon(6,14,.26));c.fillStyle='#8d928a';c.fill(ngon(6,13,.26));finial(c,7);tuft(c,-46,34,2,5);tuft(c,40,52,6,4);},
  {});

AR('lantern3',[-34,-34,76,104],c=>{
  castE(c,0,0,prof.lantern(),.33);const base=ngon(6,22,.52);c.save();c.translate(2,3);c.fillStyle='rgba(8,24,16,.35)';c.fill(base);c.restore();solid(c,base,'#878c84',1.4);speck(c,base,-22,-22,44,44,26,4);
  const cap=ngon(6,19,.52);c.save();c.translate(1.5,2.5);c.fillStyle='#4a504b';c.fill(cap);c.restore();stoneCap(c,18,6,.52,5,[196,198,188]);finial(c,4.2);tuft(c,-22,16,4,4);},{sz:1});

AR('tower',[-62,-62,124,160],c=>{
  castE(c,0,0,prof.tower(),.34);
  [[46,0],[40,1],[32,2],[24,3],[16,4]].forEach((q,i)=>{const R=q[0];c.save();c.rotate(.785);
    c.save();c.rotate(-.785);c.translate(3+i,5+i);c.fillStyle='rgba(8,22,16,.36)';c.fill(ngon(4,R*1.4+2,.785));c.restore();
    for(let j=0;j<4;j++){const a=j*1.5708-.785,k=litA(a+.785),g=c.createLinearGradient(0,0,Math.cos(a+.785)*R*1.4,Math.sin(a+.785)*R*1.4);g.addColorStop(0,shade([200,201,190],k*1.08));g.addColorStop(1,shade([200,201,190],k*.78));
      c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R*1.44,Math.sin(a)*R*1.44);c.quadraticCurveTo(Math.cos(a+.785)*R*.92,Math.sin(a+.785)*R*.92,Math.cos(a+1.5708)*R*1.44,Math.sin(a+1.5708)*R*1.44);c.closePath();c.fill();
      c.strokeStyle='rgba(30,36,32,.4)';c.lineWidth=1.2;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R*1.44,Math.sin(a)*R*1.44);c.stroke();}
    c.restore();speck(c,circ(0,0,R*1.1),-R,-R,R*2,R*2,R*.7|0,i+8,.12);});
  finial(c,5);c.save();c.beginPath();c.arc(0,0,60,0,TAU);c.clip();const mg=c.createRadialGradient(30,34,0,30,34,30);mg.addColorStop(0,'rgba(92,146,60,.6)');mg.addColorStop(1,'rgba(92,146,60,0)');c.fillStyle=mg;c.fillRect(0,0,64,64);c.restore();tuft(c,-40,40,3,5);},{sz:.8});

WR('stones',null,c=>{tuft(c,-48,26,1,6,16);tuft(c,40,40,5,5);tuft(c,2,-30,9,3);});
WR('frogst',c=>{const p=new Path2D();p.ellipse(0,-12,22,14,0,0,TAU);p.ellipse(0,-30,15,11,0,0,TAU);castE(c,0,14,p,.3);const s=new Path2D();s.ellipse(0,10,32,24,0,0,TAU);solid(c,s,'#8f948a',1.6);speck(c,s,-32,-14,64,48,40,3);},c=>tuft(c,-30,24,7,5),[-44,-46,62,60]);
WR('jizo',c=>{const p=new Path2D();p.ellipse(0,-20,18,22,0,0,TAU);p.arc(0,-48,13,0,TAU);castE(c,0,20,p,.3);const s=rrP(-27,-12,54,44,8);c.save();c.translate(2,3);c.fillStyle='rgba(8,24,16,.3)';c.fill(s);c.restore();solid(c,s,'#8a8f86',1.6);speck(c,s,-27,-12,54,44,36,6);},c=>{tuft(c,-28,30,2,5);dot(c,22,26,3,'#f4a8c0');dot(c,25,22,2.4,'#f6d66a');},[-44,-50,66,64]);
WR('koihi',c=>castE(c,0,26,rrP(-22,-56,44,56,8),.3),c=>tuft(c,-24,32,4,5),[-44,-44,70,70]);
WR('kinen',null,c=>{tuft(c,-34,26,3,6,14);tuft(c,30,36,5,4);});
WR('stool',c=>castF(c,circ(0,0,20),12,.3,2),null,[-34,-34,46,50]);

/* ---------- 水景 ---------- */
// 筧：石缽不轉，竹管繞著它轉
AR('kakei',[-46,-44,60,64],c=>{stone(c,30,9,true);const b=circ(0,0,15);c.fillStyle='#39423c';c.fill(b);c.save();c.clip(b);c.fillStyle=RG(c,3,4,18,'#7cc0c0','#285a62');c.beginPath();c.arc(1,1,13.5,0,TAU);c.fill();c.strokeStyle='rgba(8,26,22,.5)';c.lineWidth=5;c.beginPath();c.arc(3,4,16,0,TAU);c.stroke();c.restore();
  c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.1;for(const R of[4,8])c.beginPath(),c.arc(-3,-2,R,0,TAU),c.stroke();tuft(c,-30,22,3,5);tuft(c,26,34,8,4);},
  {sz:1,L:[['s','kakei0',0,0,0],['f','kakei_ps',0,0,1,22,2,.3],['s','kakei_p',0,0,1]],icon:c=>{PAINT.kakei0.draw(c);PAINT.kakei_p.draw(c);},ib:[-80,-50,50,60]});
PAINT.kakei_p={box:[-84,-14,10,14],sz:1,draw:c=>{dot(c,-62,0,6.5,'#5c4c2c');dot(c,-62.8,-1,4,'#8a7646');dot(c,-30,0,5.5,'#5c4c2c');dot(c,-30.8,-1,3.4,'#8a7646');
  const g=c.createLinearGradient(0,-5,0,5);g.addColorStop(0,'#dfe6a0');g.addColorStop(.45,'#b3be62');g.addColorStop(1,'#7a8438');c.fillStyle=g;c.fill(rrP(-80,-5,78,10,4));
  c.strokeStyle='rgba(60,72,24,.7)';c.lineWidth=1.3;for(const x of[-60,-36,-14]){c.beginPath();c.moveTo(x,-5);c.lineTo(x,5);c.stroke();}c.strokeStyle='#3a3020';c.lineWidth=1.6;c.beginPath();c.moveTo(-64,-5);c.lineTo(-60,5);c.moveTo(-60,-5);c.lineTo(-64,5);c.stroke();
  E(c,-2,0,2.6,4.2,0,'#4a5220');dot(c,2,0,2.2,'rgba(255,255,255,.85)');dot(c,6,0,1.5,'rgba(255,255,255,.6)');}};
silh('kakei_ps',[-84,-14,10,14],PAINT.kakei_p.draw);
AR('shishi',[-46,-44,60,64],c=>{stone(c,30,14,true);const b=circ(0,0,14);c.fillStyle='#39423c';c.fill(b);c.save();c.clip(b);c.fillStyle=RG(c,3,4,17,'#7cc0c0','#285a62');c.beginPath();c.arc(1,1,12.5,0,TAU);c.fill();c.strokeStyle='rgba(8,26,22,.5)';c.lineWidth=5;c.beginPath();c.arc(3,4,15,0,TAU);c.stroke();c.restore();tuft(c,-30,24,3,5);tuft(c,28,32,8,4);},
  {sz:1,L:[['s','shishi0',0,0,0],['f','shishi_ps',0,0,1,26,2,.3],['s','shishi_p',0,0,1]],icon:c=>{PAINT.shishi0.draw(c);PAINT.shishi_p.draw(c);},ib:[-84,-50,50,60]});
PAINT.shishi_p={box:[-90,-22,14,22],sz:1,draw:c=>{for(const y of[-13,13]){dot(c,-44,y,5.5,'#5c4c2c');dot(c,-44.8,y-1,3.4,'#8a7646');}c.fillStyle='#6a5a34';c.fill(rrP(-46,-13,4,26,2));
  const g=c.createLinearGradient(0,-6.5,0,6.5);g.addColorStop(0,'#e2e8a4');g.addColorStop(.45,'#b6c064');g.addColorStop(1,'#788236');c.fillStyle=g;c.fill(rrP(-86,-6.5,86,13,5));
  c.strokeStyle='rgba(60,72,24,.7)';c.lineWidth=1.4;for(const x of[-66,-44,-22]){c.beginPath();c.moveTo(x,-6.5);c.lineTo(x,6.5);c.stroke();}c.fillStyle='#4a5220';c.beginPath();c.moveTo(0,-6.5);c.lineTo(8,0);c.lineTo(0,6.5);c.closePath();c.fill();
  c.strokeStyle='rgba(255,255,236,.5)';c.lineWidth=1.6;c.beginPath();c.moveTo(-82,-3.4);c.lineTo(-4,-3.4);c.stroke();}};
silh('shishi_ps',[-90,-22,14,22],PAINT.shishi_p.draw);
// 小瀑布：石頭要照世界的光，所以八個方向各烘一張
AR('fall',[-104,-104,116,122],(c,th)=>{const R=(x,y)=>[x*Math.cos(th)-y*Math.sin(th),x*Math.sin(th)+y*Math.cos(th)];
  [[-58,-8,30,3,1],[-34,-44,34,17,0],[2,-58,30,5,1],[36,-44,32,29,0],[58,-6,28,41,1]].forEach(q=>{const p=R(q[0],q[1]);c.save();c.translate(p[0],p[1]);stone(c,q[2],q[3],!!q[4],-8);c.restore();});
  c.save();c.rotate(th);const g=c.createLinearGradient(0,-36,0,74);g.addColorStop(0,'rgba(236,250,250,.96)');g.addColorStop(.35,'rgba(190,232,236,.86)');g.addColorStop(.8,'rgba(150,214,222,.5)');g.addColorStop(1,'rgba(150,214,222,0)');
  const w=new Path2D();w.moveTo(-22,-30);w.quadraticCurveTo(0,-38,24,-30);w.quadraticCurveTo(34,26,46,66);w.quadraticCurveTo(0,84,-46,66);w.quadraticCurveTo(-34,26,-22,-30);c.fillStyle=g;c.fill(w);
  c.save();c.clip(w);const r=rng(9);for(let i=0;i<16;i++){const x=-20+i*2.7,k=1+i%3*.5;c.strokeStyle=i%2?'rgba(255,255,255,.75)':'rgba(96,170,184,.4)';c.lineWidth=k;c.beginPath();c.moveTo(x,-34);c.quadraticCurveTo(x*1.4,10+r()*10,x*2.1,56+r()*20);c.stroke();}c.restore();
  for(let i=0;i<22;i++){const a=r()*3.14,d=30+r()*22;dot(c,Math.cos(a)*d*1.05,44+Math.sin(a)*d*.5,3+r()*5,'rgba(255,255,255,'+(.3+r()*.4)+')');}
  c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=1.4;for(const R2 of[58,70])c.beginPath(),c.ellipse(0,50,R2,R2*.45,0,.3,2.84),c.stroke();c.restore();
  [[-40,-14,18,11,1],[38,-12,16,23,0]].forEach(q=>{const p=R(q[0],q[1]);c.save();c.translate(p[0],p[1]);stone(c,q[2],q[3],!!q[4]);c.restore();});},{nv:8,sz:.62});

/* ---------- 竹木與建築 ---------- */
AR('bench',[-52,-24,52,24],c=>{for(let i=0;i<4;i++)woodP(c,-48,-19+i*9.6,96,9,[176,138,90],i*3+1,i%2?1:.94);for(const x of[-38,34]){c.fillStyle='rgba(50,32,14,.5)';c.fillRect(x,-19,4,38);}for(const x of[-36,36])for(const y of[-14,-4.5,5,14.5])dot(c,x,y,1,'rgba(30,18,8,.7)');},
  {L:[['f','bench_s',0,0,1,14,2,.34],['s','bench0',0,0,1]]});
silh('bench_s',[-52,-24,52,24],c=>PAINT.bench0.draw(c));
AR('pavilion',[-150,-150,158,164],(c,th)=>{const Rf=74,C=80,Dk=100,sq=R=>pp([[-R,-R],[R,-R],[R,R],[-R,R]]),roofP=d=>{const p=new Path2D(),c2=C+d,m=Rf*.93+d;p.moveTo(-c2,-c2);p.quadraticCurveTo(0,-m*2+c2,c2,-c2);p.quadraticCurveTo(m*2-c2,0,c2,c2);p.quadraticCurveTo(0,m*2-c2,-c2,c2);p.quadraticCurveTo(-m*2+c2,0,-c2,-c2);p.closePath();return p;};c.save();c.rotate(th);
  castF(c,sq(Dk),9,.34,1,th);
  for(let i=0;i<12;i++)woodP(c,-Dk,-Dk+i*Dk/6,Dk*2,Dk/6-.6,[168,134,92],i*7+2,i%3?1:.93,th);
  c.strokeStyle='#5c4428';c.lineWidth=7;c.strokeRect(-Dk+3.5,-Dk+3.5,Dk*2-7,Dk*2-7);c.strokeStyle='rgba(255,236,200,.25)';c.lineWidth=1.2;c.strokeRect(-Dk+1,-Dk+1,Dk*2-2,Dk*2-2);
  for(const sx of[-1,1])for(const sy of[-1,1]){c.fillStyle='#3f2f1c';c.fillRect(sx*88-6,sy*88-6,12,12);c.fillStyle='#8a6a44';c.fillRect(sx*88-6,sy*88-6,10,10);}
  const st=rrP(-26,Dk+2,52,20,6);castF(c,st,5,.3,1,th);solid(c,st,'#a3a69a',1.6,.4,.3,th);speck(c,st,-26,Dk+2,52,20,26,4);
  castF(c,roofP(2),56,.42,4,th);
  const e=wl(th,2.5,4);c.save();c.translate(e[0],e[1]);c.fillStyle='#2e2318';c.fill(roofP(1.5));c.restore();
  const r=rng(14),base=[176,146,108];
  for(let i=0;i<4;i++){c.save();c.rotate(i*1.5708);const k=litA(th+i*1.5708),f=new Path2D(),g=c.createLinearGradient(0,0,Rf,0);f.moveTo(0,0);f.lineTo(C,-C);f.quadraticCurveTo(Rf*1.86-C,0,C,C);f.closePath();g.addColorStop(0,shade(base,k*1.12));g.addColorStop(1,shade(base,k*.84));c.fillStyle=g;c.fill(f);c.save();c.clip(f);
    for(let j=1;j<11;j++){const x=j*Rf/10.5;c.strokeStyle='rgba(30,20,10,.2)';c.lineWidth=1.1;c.beginPath();c.moveTo(x,-C);c.lineTo(x,C);c.stroke();c.strokeStyle='rgba(255,238,206,'+(.06+.12*k)+')';c.lineWidth=.8;c.beginPath();c.moveTo(x+1.4,-C);c.lineTo(x+1.4,C);c.stroke();
      c.strokeStyle='rgba(30,20,10,.13)';c.lineWidth=.8;for(let q=-C+r()*7;q<C;q+=5+r()*5){c.beginPath();c.moveTo(x,q);c.lineTo(x+Rf/10.5,q);c.stroke();}}
    if(k<.7)for(let j=0;j<3;j++){const x=20+r()*50,y=(r()-.5)*x;const mg=c.createRadialGradient(x,y,0,x,y,9+r()*8);mg.addColorStop(0,'rgba(96,140,62,.55)');mg.addColorStop(1,'rgba(96,140,62,0)');c.fillStyle=mg;c.fillRect(x-18,y-18,36,36);}
    c.restore();c.restore();}
  const h=wl(th,-1,-1.5);for(let i=0;i<4;i++){const a=i*1.5708+.785,x=Math.cos(a)*C*1.414,y=Math.sin(a)*C*1.414;c.lineCap='round';c.strokeStyle='#3a2c1e';c.lineWidth=5.5;c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke();c.strokeStyle='rgba(236,214,176,.5)';c.lineWidth=1.3;c.beginPath();c.moveTo(h[0],h[1]);c.lineTo(x+h[0],y+h[1]);c.stroke();}
  c.restore();dot(c,3,5,12,'rgba(8,20,14,.4)');dot(c,0,0,10,'#3a2c1e');c.fillStyle=RG(c,0,0,7,'#bcd4bc','#4f7460');c.beginPath();c.arc(0,0,7,0,TAU);c.fill();
  const lf=rng(5);for(let i=0;i<7;i++){const a=lf()*TAU,d=20+lf()*70;c.save();c.translate(Math.cos(a)*d*.8,Math.sin(a)*d*.8);c.rotate(lf()*6);c.fillStyle=['#c9682e','#d9a23a','#b84a2a'][i%3];leaf(c,4.5);c.fill();c.restore();}},{nv:2,sz:.6});
// 野點傘：紅毯跟著轉，傘不轉（傘面的明暗要照世界的光）
AR('parasol',[-62,-40,62,40],c=>{const m=rrP(-58,-34,116,68,3);c.fillStyle='#2a2320';c.fill(rrP(-60,-36,120,72,4));solid(c,m,LG(c,-58,-34,58,34,'#c9483a','#a8342a'),1.5,.2,.25);
  c.save();c.clip(m);const r=rng(8);for(let i=0;i<260;i++){c.fillStyle=r()<.5?'rgba(255,200,180,.07)':'rgba(60,0,0,.08)';c.fillRect(-58+r()*116,-34+r()*68,1.2,3);}c.restore();
  const t=rrP(22,4,30,22,3);c.fillStyle='rgba(40,6,4,.35)';c.fill(rrP(24,7,30,22,3));solid(c,t,'#2c2622',1.2,.25,.3);
  dot(c,32,15,6.4,'#1c1a18');dot(c,32,15,5.2,'#e8e2d0');dot(c,32.4,15.4,4,'#7f9f4a');dot(c,31,14,1.2,'rgba(255,255,255,.5)');
  E(c,44,15,5,3.4,0,'#e8e2d0');for(let i=0;i<3;i++)dot(c,41.4+i*2.6,15,1.7,['#f4b8c8','#f5f0e8','#9cc46a'][i]);
  c.fillStyle='rgba(40,6,4,.3)';c.fill(rrP(-50,16,26,14,2));c.fillStyle='#5a4a8a';c.fill(rrP(-52,14,26,14,2));c.fillStyle='rgba(255,255,255,.18)';c.fillRect(-52,14,26,3);},
  {L:[['f','parasol_s',0,0,1,9,1,.34],['s','parasol0',0,0,1],['f','parasol_ts',-14,-10,0,50,1,.36],['s','parasol_t',-14,-10,0]],
   icon:c=>{PAINT.parasol0.draw(c);c.translate(-14,-10);PAINT.parasol_t.draw(c);},ib:[-70,-66,62,46]});
silh('parasol_s',[-62,-40,62,40],c=>{c.fill(rrP(-60,-36,120,72,4));});
PAINT.parasol_t={box:[-56,-56,56,56],sz:.9,draw:c=>{const R=52,n=24;
  for(let i=0;i<n;i++){const a=i/n*TAU,b=a+TAU/n,m=a+TAU/n/2,k=litA(m)*(i%2?1:.95),g=c.createLinearGradient(0,0,Math.cos(m)*R,Math.sin(m)*R);
    g.addColorStop(0,shade([206,62,46],k*1.1));g.addColorStop(.52,shade([196,56,42],k));g.addColorStop(.53,shade([238,226,204],k));g.addColorStop(.66,shade([238,226,204],k*.97));g.addColorStop(.67,shade([188,52,40],k*.96));g.addColorStop(1,shade([168,44,34],k*.84));
    c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R,Math.sin(a)*R);c.lineTo(Math.cos(m)*R*.985,Math.sin(m)*R*.985);c.lineTo(Math.cos(b)*R,Math.sin(b)*R);c.closePath();c.fill();
    c.strokeStyle='rgba(50,10,6,.35)';c.lineWidth=.8;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R,Math.sin(a)*R);c.stroke();}
  const hl=c.createRadialGradient(-16,-22,0,-16,-22,34);hl.addColorStop(0,'rgba(255,240,220,.22)');hl.addColorStop(1,'rgba(255,240,220,0)');c.fillStyle=hl;c.beginPath();c.arc(0,0,R,0,TAU);c.fill();
  dot(c,1,1.5,6,'rgba(30,6,4,.5)');dot(c,0,0,5,'#2c2220');dot(c,-1,-1.4,2,'#c9a86a');}};
PAINT.parasol_ts={box:[-56,-56,56,56],sz:.35,draw:c=>{c.fillStyle=SHC;c.beginPath();c.arc(0,0,52,0,TAU);c.fill();}};
// 鳥居：俯視只看得到笠木，靠倒在地上的立面影子認出它
AR('torii',[-80,-16,80,16],c=>{for(const x of[-45,45]){dot(c,x,0,12,'#8d9088');dot(c,x-1,-1,10.5,'#b4b6ac');dot(c,x,0,8.6,'#a83426');dot(c,x-1,-1.4,6.6,'#cf4c36');}
  const s=new Path2D();s.moveTo(-74,-9);s.quadraticCurveTo(0,-6,74,-9);s.lineTo(76,9);s.quadraticCurveTo(0,6,-76,9);s.closePath();solid(c,s,LG(c,0,-9,0,9,'#d9523a','#a8301f'),1.4,.3,.3);
  const k=new Path2D();k.moveTo(-77,-5.5);k.quadraticCurveTo(0,-3.4,77,-5.5);k.lineTo(78,5.5);k.quadraticCurveTo(0,3.4,-78,5.5);k.closePath();solid(c,k,LG(c,0,-5,0,5,'#4a4440','#24201e'),1,.35,.3);
  c.strokeStyle='rgba(255,246,226,.3)';c.lineWidth=1;c.beginPath();c.moveTo(-74,-1);c.quadraticCurveTo(0,.6,74,-1);c.stroke();},
  {L:[['e','torii_e',0,0,.36],['f','torii_s',0,0,1,4,1,.3],['s','torii0',0,0,1]],
   icon:c=>{c.translate(0,34);c.fillStyle='#a8301f';c.fill(prof.torii());c.fillStyle='#2a2422';const p=new Path2D();p.moveTo(-76,-116);p.quadraticCurveTo(0,-104,76,-116);p.lineTo(74,-108);p.quadraticCurveTo(0,-97,-74,-108);p.closePath();c.fill(p);},ib:[-80,-90,80,40]});
elev('torii_e',[-78,-116,78,0],prof.torii());silh('torii_s',[-80,-16,80,16],c=>PAINT.torii0.draw(c));
AR('gate',[-64,-10,64,10],c=>{woodP(c,-60,-4,120,8,[150,128,84],3);for(const x of[-53,53]){dot(c,x,0,7,'#4a3c22');dot(c,x-.8,-1,5.6,'#a08a56');dot(c,x-1.6,-2,2,'rgba(255,240,200,.5)');}
  for(let i=0;i<13;i++){const x=-45.6+i*7.6;dot(c,x,0,2,'#6f7a34');dot(c,x-.4,-.5,1.3,'#c2cc78');}},
  {L:[['e','gate_e',0,0,.3],['f','gate_s',0,0,1,3,1,.3],['s','gate0',0,0,1]],icon:c=>{c.translate(0,30);c.fillStyle='#9a8a52';c.fill(prof.gate());},ib:[-64,-40,64,36]});
elev('gate_e',[-60,-64,60,0],prof.gate());silh('gate_s',[-64,-10,64,10],c=>PAINT.gate0.draw(c));
AR('trellis',[-84,-64,84,64],c=>{for(const x of[-70,70])for(const y of[-52,52]){c.fillStyle='#3f2f1c';c.fillRect(x-5,y-5,10,10);}
  for(let i=0;i<4;i++)woodP(c,-80,-52+i*34.6-3,160,6,[140,104,66],i+2);for(let i=0;i<7;i++)woodP(c,-72+i*24-2.5,-60,5,120,[166,128,84],i+9);
  const r=rng(12);for(let i=0;i<70;i++){const x=(r()-.5)*150,y=(r()-.5)*112,a=r()*6,L=8+r()*6;c.save();c.translate(x,y);c.rotate(a);E(c,1,1.6,L,L*.42,0,'rgba(10,30,14,.3)');E(c,0,0,L,L*.42,0,['#3f7f38','#55953f','#6aa848','#2f6a30'][i%4]);c.strokeStyle='rgba(210,240,150,.35)';c.lineWidth=.7;c.beginPath();c.moveTo(-L,0);c.lineTo(L,0);c.stroke();c.restore();}
  for(let i=0;i<30;i++){const x=(r()-.5)*144,y=(r()-.5)*104;for(let j=0;j<7;j++){const rr=3.4-j*.38;dot(c,x+(r()-.5)*5+1,y+j*3+1.4,rr,'rgba(30,10,50,.2)');dot(c,x+(r()-.5)*5,y+j*3,rr,['#b79be8','#9a7ad6','#d3c0f6','#8468c4'][(i+j)%4]);}}},
  {L:[['f','trellis_s',0,0,1,46,3,.34],['s','trellis0',0,0,1]]});
silh('trellis_s',[-84,-64,84,64],c=>PAINT.trellis0.draw(c),.3);
WR('birdhouse',c=>{const p=new Path2D();p.rect(-1.6,-52,3.2,52);p.rect(-12,-72,24,20);castE(c,0,6,p,.3);},null,[-30,-34,70,80]);
WR('feeder',c=>{const p=new Path2D();p.rect(-1.6,-40,3.2,40);p.rect(-22,-44,44,4);castE(c,0,6,p,.3);},null,[-40,-40,70,70]);

/* ---------- 小物 ---------- */
WR('bonsai',null,c=>tuft(c,-22,24,2,4),null);
WR('urn',c=>castF(c,circ(0,0,23),20,.3,2),null,[-36,-36,52,58]);
WR('bowl',c=>castF(c,circ(0,0,29),14,.3,2),null,[-44,-44,60,64]);
AR('takeakari',[-30,-30,44,52],c=>{[[-9,6,10,26],[9,3,9,18],[0,-10,8,34]].forEach(q=>{castE(c,q[0],q[1],prof.post(q[2]*1.6,q[3]),.28);});
  [[-9,6,10],[9,3,9],[0,-10,8]].forEach(q=>{dot(c,q[0],q[1],q[2],'#6f7a34');c.fillStyle=RG(c,q[0],q[1],q[2],'#dbe29a','#8f9a46');c.beginPath();c.arc(q[0],q[1],q[2]-.8,0,TAU);c.fill();dot(c,q[0],q[1],q[2]-2.8,'#5a4a1c');const g=c.createRadialGradient(q[0],q[1],0,q[0],q[1],q[2]-3);g.addColorStop(0,'#fff6cc');g.addColorStop(1,'#f0b84a');c.fillStyle=g;c.beginPath();c.arc(q[0],q[1],q[2]-3.4,0,TAU);c.fill();});tuft(c,-18,18,3,4);},{sz:1});

/* ---------- 季節與紀念 ---------- */
AR('hanami',[-58,-44,58,44],c=>{const m=rrP(-54,-40,108,80,3);solid(c,m,'#d8647a',1.4,.25,.25);c.save();c.clip(m);for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2){c.fillStyle='rgba(248,196,208,.85)';c.fillRect(-54+i*18,-40+j*20,18,20);}c.restore();
  const b=rrP(-20,-14,36,28,3);c.fillStyle='rgba(60,10,20,.3)';c.fill(rrP(-18,-11,36,28,3));solid(c,b,'#2a2422',1.2,.25,.3);c.fillStyle='#b0312a';c.fill(rrP(-17,-11,30,22,2));
  [['#f6d66a',-10,-4],['#7ab04a',0,-4],['#f5f0e8',8,4],['#e8a0b0',-8,5]].forEach(q=>{dot(c,q[1]+.6,q[2]+1,4,'rgba(40,0,0,.3)');dot(c,q[1],q[2],4,q[0]);});
  for(let i=0;i<3;i++){dot(c,31+i*7,-20+i*5,4.5,'rgba(60,10,20,.25)');dot(c,30+i*7,-22+i*5,4.5,['#f4a8c0','#f5f0e8','#9ac46a'][i]);}const r=rng(3);for(let i=0;i<22;i++)E(c,(r()-.5)*104,(r()-.5)*76,2.6,1.6,r()*3,'rgba(255,228,236,.95)');},
  {L:[['f','hanami_s',0,0,1,3,1,.3],['s','hanami0',0,0,1]]});
silh('hanami_s',[-58,-44,58,44],c=>c.fill(rrP(-54,-40,108,80,3)),.3);
AR('tsukimi',[-40,-32,52,34],c=>{for(let i=0;i<5;i++)woodP(c,-36,-28+i*11.6,72,11,[176,140,90],i+4,i%2?1:.94);
  const s=rrP(-16,-14,30,30,2);c.fillStyle='rgba(40,24,8,.3)';c.fill(rrP(-14,-11,30,30,2));solid(c,s,'#ece4d0',1.2,.4,.25);
  [[-8,-4],[4,-4],[-8,8],[4,8],[-2,2]].forEach((q,i)=>{dot(c,q[0]+.8,q[1]+1.2,6,'rgba(60,50,30,.25)');c.fillStyle=RG(c,q[0],q[1],6,'#ffffff','#d8d2c0');c.beginPath();c.arc(q[0],q[1],i===4?6.4:5.8,0,TAU);c.fill();});
  dot(c,30,20,5.5,'#3a4a6a');dot(c,30,20,3.6,'#1c2430');pole(c,30,20,46,-18,1.4,'#b8a878');pole(c,30,20,39,-24,1.4,'#b8a878');E(c,47,-23,3.6,8,.4,'#efe4c0');E(c,39,-29,3.6,8,.2,'#efe4c0');},
  {L:[['f','tsukimi_s',0,0,1,12,2,.34],['s','tsukimi0',0,0,1]]});
silh('tsukimi_s',[-40,-32,52,34],c=>c.fill(rrP(-36,-28,72,58,2)),.35);
DEC.koinobori.L=[['e','koi_e',-42,-34,.3],['s','koinobori0',0,0,1]];elev('koi_e',[-4,-136,56,0],prof.koi());
DEC.chochin.L=[['e','cho_e',0,6,.28],['s','chochin0',0,0,1]];elev('cho_e',[-66,-60,72,0],prof.chochin());

/* ---------- 小徑與橋 ---------- */
PAINT.p_plank={box:[-32,-9,32,9],sz:1,draw:c=>{woodP(c,-29,-6.4,58,12.8,[178,142,96],5);for(const x of[-25,25])dot(c,x,0,1.1,'rgba(36,22,10,.7)');}};
PAINT.p_plank2={box:[-32,-9,32,9],sz:1,draw:c=>{woodP(c,-29,-6.4,58,12.8,[160,126,84],23,.96);for(const x of[-25,25])dot(c,x,0,1.1,'rgba(36,22,10,.7)');}};
PAINT.p_plankR={box:[-32,-9,32,9],sz:1,draw:c=>{woodP(c,-29,-6.4,58,12.8,[204,74,54],7);for(const x of[-25,25])dot(c,x,0,1.1,'rgba(40,8,4,.7)');}};
PAINT.p_bsh={box:[-36,-14,36,14],sz:.4,draw:c=>{c.fillStyle='rgba(6,22,20,.16)';c.fill(rrP(-31,-11,62,22,5));}};
PAINT.p_rail={box:[-22,-6,22,6],sz:1,draw:c=>{woodP(c,-21,-2.6,42,5.2,[112,80,48],3);dot(c,.8,1.2,5,'rgba(10,20,14,.35)');dot(c,0,0,4.4,'#4a3420');dot(c,-.6,-.8,3,'#9a7448');}};
PAINT.p_railR={box:[-22,-6,22,6],sz:1,draw:c=>{woodP(c,-21,-2.6,42,5.2,[190,60,44],3);dot(c,.8,1.2,5.4,'rgba(10,20,14,.35)');dot(c,0,0,4.8,'#2a2422');dot(c,-.7,-1,2.4,'#dcb44c');}};
PAINT.p_fsh={box:[-26,-6,26,6],sz:.4,draw:c=>{c.fillStyle='rgba(6,22,16,.15)';c.fill(rrP(-23,-4,46,8,4));}};
PAINT.p_fence={box:[-24,-6,24,6],sz:1,draw:c=>{const g=c.createLinearGradient(0,-2.6,0,2.6);g.addColorStop(0,'#e4dc9c');g.addColorStop(1,'#8f8444');c.fillStyle=g;c.fill(rrP(-22,-2.4,44,4.8,2));for(const x of[-14,0,14]){dot(c,x,0,3.6,'#5c5226');dot(c,x-.5,-.7,2.6,'#d2c680');c.strokeStyle='#2c2416';c.lineWidth=.9;c.beginPath();c.moveTo(x-2.4,-2.4);c.lineTo(x+2.4,2.4);c.stroke();}}};
PAINT.p_fence2={box:[-24,-6,24,6],sz:1,draw:c=>{c.fillStyle='#5c5226';c.fill(rrP(-21,-4,42,8,2));for(let i=0;i<10;i++){const x=-20+i*4.1,g=c.createLinearGradient(x,0,x+3.4,0);g.addColorStop(0,'#e0d694');g.addColorStop(1,'#9a8e4c');c.fillStyle=g;c.fill(rrP(x,-3.4,3.4,6.8,1.4));}c.strokeStyle='#2c2416';c.lineWidth=1.1;c.beginPath();c.moveTo(-21,0);c.lineTo(21,0);c.stroke();}};

/* ---------- 地面：柔和的苔地、草叢、小花，外圍一圈灌木 ---------- */
function groundMoss(c,r){
  const gc=['#35643a','#3f7240','#4a8044','#578e48','#659b4e'];
  for(let i=0;i<W*H/2600;i++){const x=r()*W,y=r()*H,R=14+r()*44,g=c.createRadialGradient(x,y,0,x,y,R),q=r();
    const col=q<.4?'30,82,46':q<.7?'112,160,74':q<.9?'70,118,60':'150,170,90';g.addColorStop(0,'rgba('+col+',.16)');g.addColorStop(1,'rgba('+col+',0)');c.fillStyle=g;c.beginPath();c.arc(x,y,R,0,TAU);c.fill();}
  const nd=Math.min(lite?16000:mobile?44000:70000,W*H/70|0);
  for(let i=0;i<nd;i++){const x=r()*W,y=r()*H,q=r(),rr=.9+r()*2;c.globalAlpha=.16+r()*.22;c.fillStyle=gc[q*5|0];c.beginPath();c.arc(x,y,rr,0,TAU);c.fill();}
  c.globalAlpha=1;c.lineCap='round';
  const nt=Math.min(lite?2500:9000,W*H/520|0);
  for(let i=0;i<nt;i++){const x=r()*W,y=r()*H,n=3+(r()*3|0);c.globalAlpha=.5+r()*.35;dot(c,x+1.5,y+2,4,'rgba(16,48,28,.22)');
    for(let j=0;j<n;j++){const a=-1.57+(j-(n-1)/2)*.5+(r()-.5)*.3,l=4+r()*5;c.strokeStyle=['#2d6232','#3f7a3a','#5c9a46','#7ab256'][(j+i)%4];c.lineWidth=1.2;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(a)*l*.5,y+Math.sin(a)*l*.7,x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke();}}
  c.globalAlpha=1;
  for(let i=0;i<W*H/52000;i++){const x=r()*W,y=r()*H,col=r()<.6?'#f4f2e6':r()<.6?'#f2dc78':'#e8b8d0',n=3+(r()*6|0);
    for(let j=0;j<n;j++){const a=r()*TAU,d=r()*20,fx=x+Math.cos(a)*d,fy=y+Math.sin(a)*d;dot(c,fx+.6,fy+.9,2,'rgba(12,40,22,.3)');dot(c,fx,fy,1.7,col);dot(c,fx,fy,.6,'#e0b040');}}
  // 外圍灌木
  const edge=(x,y)=>Math.min(x,y,W-x,H-y);
  for(const[x0,y0,x1,y1]of[[0,0,0,H],[W,0,W,H],[0,0,W,0],[0,H,W,H]]){const g=c.createLinearGradient(x0,y0,x0===x1?(x0?W-150:150):x0,y0===y1?(y0?H-150:150):y0);g.addColorStop(0,'rgba(12,42,28,.5)');g.addColorStop(1,'rgba(12,42,28,0)');c.fillStyle=g;c.fillRect(0,0,W,H);}
  const bs=[];for(let i=0;i<(W+H)*2/15;i++){const t=r()*(W+H)*2,d=Math.pow(r(),1.7)*84;let x,y;if(t<W){x=t;y=d;}else if(t<W+H){x=W-d;y=t-W;}else if(t<W*2+H){x=t-W-H;y=H-d;}else{x=d;y=t-W*2-H;}bs.push([x,y,16+r()*24*(1-d/120),r()]);}
  bs.sort((a,b)=>edge(b[0],b[1])-edge(a[0],a[1]));
  for(const b of bs){const[x,y,R,q]=b;dot(c,x+R*.3,y+R*.45,R,'rgba(8,30,18,.3)');const base=q<.5?[52,104,54]:q<.8?[40,88,56]:[74,122,58];
    for(let j=0;j<7;j++){const a=j/7*TAU+q*6,d=R*.45,xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d,rr=R*.56,g=c.createRadialGradient(xx-rr*.35,yy-rr*.4,0,xx,yy,rr);g.addColorStop(0,shade(base,1.3));g.addColorStop(.6,shade(base,.98));g.addColorStop(1,shade(base,.66));c.fillStyle=g;c.beginPath();c.arc(xx,yy,rr,0,TAU);c.fill();}
    const g=c.createRadialGradient(x-R*.3,y-R*.35,0,x,y,R*.8);g.addColorStop(0,shade(base,1.42));g.addColorStop(1,shade(base,1));c.fillStyle=g;c.beginPath();c.arc(x,y,R*.62,0,TAU);c.fill();
    for(let j=0;j<R*.5;j++){const a=r()*TAU,d=Math.sqrt(r())*R*.9;dot(c,x+Math.cos(a)*d,y+Math.sin(a)*d,1+r()*1.4,r()<.5?'rgba(190,226,130,.4)':'rgba(14,44,26,.3)');}
    if(q>.86)for(let j=0;j<6;j++){const a=r()*TAU,d=r()*R*.7;dot(c,x+Math.cos(a)*d,y+Math.sin(a)*d,2.2,['#f4a8c0','#f5f0e8','#e86a8a'][j%3]);}}
}

/* ---------- 第二輪：小物 ---------- */
// 一團枝葉：底暗、中間色、左上亮點
function clump(c,x,y,R,base,seed){const r=rng(seed+3);dot(c,x+R*.22,y+R*.32,R*1.02,'rgba(8,26,16,.3)');
  for(let i=0;i<8;i++){const a=i/8*TAU+r(),d=R*.5,xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d,rr=R*.52,g=c.createRadialGradient(xx-rr*.35,yy-rr*.4,0,xx,yy,rr);g.addColorStop(0,shade(base,1.3));g.addColorStop(.6,shade(base,.98));g.addColorStop(1,shade(base,.64));c.fillStyle=g;c.beginPath();c.arc(xx,yy,rr,0,TAU);c.fill();}
  const g=c.createRadialGradient(x-R*.3,y-R*.35,0,x,y,R*.75);g.addColorStop(0,shade(base,1.45));g.addColorStop(1,shade(base,1.02));c.fillStyle=g;c.beginPath();c.arc(x,y,R*.6,0,TAU);c.fill();
  for(let i=0;i<R*1.2;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.95;dot(c,x+Math.cos(a)*d,y+Math.sin(a)*d,.7+r()*1.1,r()<.55?'rgba(200,232,140,.45)':'rgba(12,40,22,.3)');}}
AR('bonsai',[-40,-44,56,58],c=>{const pot=rrP(-24,-2,48,30,6);castF(c,pot,10,.32,2);solid(c,pot,LG(c,-24,-2,24,28,'#6f7896','#3c4460'),2,.45,.35);
  const soil=rrP(-19,3,38,20,4);c.fillStyle='#2c2219';c.fill(soil);c.save();c.clip(soil);c.strokeStyle='rgba(0,0,0,.45)';c.lineWidth=5;c.strokeRect(-17,6,40,22);
  const r=rng(6);for(let i=0;i<26;i++)dot(c,-19+r()*38,3+r()*20,1+r()*1.6,r()<.5?'rgba(96,146,62,.8)':'rgba(120,100,70,.5)');c.restore();
  c.lineCap='round';c.strokeStyle='rgba(8,20,12,.35)';c.lineWidth=6;c.beginPath();c.moveTo(6,16);c.quadraticCurveTo(-8,6,2,-8);c.stroke();
  c.strokeStyle='#5a4028';c.lineWidth=5;c.beginPath();c.moveTo(4,14);c.quadraticCurveTo(-10,4,0,-10);c.stroke();c.strokeStyle='rgba(220,190,150,.5)';c.lineWidth=1.2;c.beginPath();c.moveTo(2.6,12.6);c.quadraticCurveTo(-11,3,-1.4,-11);c.stroke();
  clump(c,14,2,10,[52,104,50],2);clump(c,-13,-8,12,[46,96,48],5);clump(c,4,-20,14,[58,112,52],9);tuft(c,-26,30,2,4);},{sz:1});
AR('urn',[-36,-36,54,60],c=>{castF(c,circ(0,0,24),24,.34,3);const b=circ(0,0,26);c.fillStyle=RG(c,0,0,26,'#c08a56','#4e3018');c.fill(b);
  c.save();c.clip(b);const r=rng(4);for(let i=0;i<8;i++){c.strokeStyle='rgba(40,20,8,'+(.12+r()*.14)+')';c.lineWidth=1+r()*2;c.beginPath();c.arc(0,0,15+i*1.5,r()*6,r()*6+2+r()*3);c.stroke();}
  c.strokeStyle='rgba(120,170,150,.3)';c.lineWidth=5;c.beginPath();c.arc(2,3,21,.2,1.6);c.stroke();c.restore();
  c.strokeStyle='rgba(255,236,206,.5)';c.lineWidth=2;c.beginPath();c.arc(0,0,22,3.5,4.8);c.stroke();
  dot(c,1,1.5,15,'rgba(20,10,4,.5)');solid(c,circ(0,0,14),'#8a5c34',1.6,.5,.4);const m=circ(0,0,10.5);c.fillStyle='#16282a';c.fill(m);c.save();c.clip(m);c.fillStyle=RG(c,4,5,12,'#4f8f96','#16282a');c.beginPath();c.arc(1.5,2,9,0,TAU);c.fill();c.restore();
  c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1;c.beginPath();c.arc(1,1,5,3.6,4.6);c.stroke();tuft(c,-24,20,7,4);},{sz:1});
AR('bowl',[-44,-44,60,62],c=>{castF(c,circ(0,0,31),14,.34,2);const b=circ(0,0,32);c.fillStyle=RG(c,0,0,32,'#aab4c2','#3a4452');c.fill(b);speck(c,b,-32,-32,64,64,36,5,.1);
  c.strokeStyle='rgba(255,255,250,.5)';c.lineWidth=1.8;c.beginPath();c.arc(0,0,30.5,3.4,4.9);c.stroke();
  const w=circ(0,0,26);c.fillStyle='#1c3438';c.fill(w);c.save();c.clip(w);c.fillStyle=RG(c,5,6,30,'#76bcbc','#27565e');c.beginPath();c.arc(1.5,2,24.5,0,TAU);c.fill();c.strokeStyle='rgba(6,22,20,.5)';c.lineWidth=8;c.beginPath();c.arc(4,6,28,0,TAU);c.stroke();
  [[-9,-7,10,.5],[10,5,9,2.2],[-3,13,7,4]].forEach(q=>{c.fillStyle='rgba(6,30,24,.3)';c.beginPath();c.arc(q[0]+1.5,q[1]+2.2,q[2],0,TAU);c.fill();c.fillStyle=RG(c,q[0],q[1],q[2],'#7cc060','#357a36');c.beginPath();c.moveTo(q[0],q[1]);c.arc(q[0],q[1],q[2],q[3],q[3]+TAU-.5);c.closePath();c.fill();
    c.strokeStyle='rgba(220,246,170,.4)';c.lineWidth=.6;for(let i=0;i<5;i++){const a=q[3]+.5+i*1.1;c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(q[0]+Math.cos(a)*q[2]*.9,q[1]+Math.sin(a)*q[2]*.9);c.stroke();}});c.restore();
  for(let i=0;i<8;i++){const a=i/8*TAU;E(c,10+Math.cos(a)*3.4,4+Math.sin(a)*3.4,3.4,1.8,a,i%2?'#f7bcd0':'#f08fb0');}dot(c,10,4,1.8,'#f6d66a');tuft(c,-30,24,3,4);},{sz:1});
AR('birdhouse',[-30,-34,72,84],c=>{const p=new Path2D();p.rect(-1.6,-52,3.2,52);p.rect(-13,-72,26,20);castE(c,0,6,p,.32);
  castF(c,rrP(-20,-18,40,36,2),5,.25,1);woodP(c,-21,-19,21,38,[178,138,90],3,1.08);woodP(c,0,-19,21,38,[150,112,70],8,.82);
  c.strokeStyle='rgba(30,18,8,.3)';c.lineWidth=.9;for(let y=-12;y<19;y+=7){c.beginPath();c.moveTo(-21,y);c.lineTo(21,y);c.stroke();}
  c.strokeStyle='#3c2a18';c.lineWidth=3;c.beginPath();c.moveTo(0,-20);c.lineTo(0,20);c.stroke();c.strokeStyle='rgba(255,236,200,.5)';c.lineWidth=1;c.beginPath();c.moveTo(-1.2,-20);c.lineTo(-1.2,20);c.stroke();
  E(c,-9,-6,4.4,2.6,.5,'#6a5a4a');dot(c,-12,-8,2,'#5a4a3c');E(c,-8,-6.4,2,1.2,.5,'rgba(255,240,220,.5)');},{sz:1});

/* ---------- 刈込：修成圓丘的灌木，四種樣子 ---------- */
PRICE.shrub=20;D('shrub','刈込','land',32,[0,0,0],2,3,c=>{},{});VAR.shrub=[0,1,2,3];
AR('shrub',[-48,-46,58,60],(c,th)=>{const i=Math.round(th/.7854),R=[32,28,36,24][i],b=[[58,116,56],[50,106,60],[72,128,58],[44,96,52]][i],r=rng(i*9+4);
  clump(c,10,8,R*.62,shade(b,.9).match(/\d+/g).map(Number),i+20);clump(c,-4,-3,R*.86,b,i*7+3);
  if(i===1||i===3)for(let j=0;j<16;j++){const a=r()*TAU,d=Math.sqrt(r())*R*.8,x=-4+Math.cos(a)*d,y=-3+Math.sin(a)*d;dot(c,x+.6,y+.9,2.4,'rgba(20,40,24,.3)');dot(c,x,y,2.2,i===1?(j%3?'#f08fb0':'#f7c4d4'):(j%3?'#f5f2ea':'#ffe9f0'));dot(c,x,y,.7,'#f2d060');}},{nv:4,sz:1});
/* ---------- 階段 E：水景自動補活水、天氣、苔蔓延、拍照 ---------- */
// 水景讓水自己活著：回傳「每秒補幾秒活水」
function autoRate(){let r=0;for(const o of items)if(AUTO[o.k])r+=AUTO[o.k];r=Math.min(.5,r);if(G.rain)r+=.3;G.auto=r>0?1:0;return Math.min(.75,r);}

/* 天氣：每 90 分鐘一段，由時間算出來，所以離線和快轉都一致 */
const WXN=['晴','雨','霧','雪'],WXP=[[.2,.07,0],[.24,.03,0],[.14,.1,0],[.04,.06,.3]];
function wxAt(ms){const b=Math.floor((ms+(G.co||0))/5400e3),r=rng(b*7919+13)(),p=WXP[season()];return r<p[0]?1:r<p[0]+p[1]?2:r<p[0]+p[1]+p[2]?3:0;}
let wxT=99,wxA=0;
function worldStep(sec,quiet){
  wxT+=sec;if(wxT<20&&!quiet)return;wxT=0;
  const w=G.wxF!=null?G.wxF:wxAt(Date.now());if(w!==(G.wx|0)){G.wx=w;G.rain=w===1;G.snow=w===3;
    if(!quiet)toast(w===1?'下雨了。雨天水會自己活起來':w===2?'起霧了':w===3?'下雪了':'天氣放晴了',3200);}
  const d=gameDay();if(G.md!==d){const first=G.md==null;G.md=d;if(!first)mossSpread(quiet);}
}
function mossSpread(quiet){
  const ms=items.filter(o=>o.k==='moss');if(!ms.length||ms.length>=12||items.length>=150||Math.random()>.45)return;
  const m=ms[Math.random()*ms.length|0];
  for(let n=0;n<12;n++){const a=Math.random()*TAU,d=80+Math.random()*50,x=P.cx+m.u*P.rx+Math.cos(a)*d,y=P.cy+m.v*P.ry+Math.sin(a)*d;
    if(x<40||y<40||x>W-40||y>H-40||depth(x,y)>-.06)continue;let ok=true;for(const o of items){if(Math.hypot(P.cx+o.u*P.rx-x,P.cy+o.v*P.ry-y)<64){ok=false;break;}}if(!ok)continue;
    items.push({k:'moss',u:(x-P.cx)/P.rx,v:(y-P.cy)/P.ry,s:Math.random()*1e6|0,sz:.8,va:0,st:0,g:0,w:0,lt:Date.now(),b0:-99,grow:quiet?1:0,wild:1});G.mossS=1;sDirty=true;say('苔悄悄蔓延出去了',quiet,3000);return;}
}
PAINT.w_fog={box:[-32,-32,32,32],sz:.5,draw:c=>{const g=c.createRadialGradient(0,0,0,0,0,32);g.addColorStop(0,'rgba(236,240,238,1)');g.addColorStop(.6,'rgba(236,240,238,.8)');g.addColorStop(1,'rgba(236,240,238,0)');c.fillStyle=g;c.fillRect(-32,-32,64,64);}};
PAINT.w_dark={box:[-32,-32,32,32],sz:.5,draw:c=>{const g=c.createRadialGradient(0,0,0,0,0,32);g.addColorStop(0,'rgba(40,56,70,1)');g.addColorStop(.7,'rgba(40,56,70,.9)');g.addColorStop(1,'rgba(40,56,70,0)');c.fillStyle=g;c.fillRect(-32,-32,64,64);}};
PAINT.w_rain={box:[-3,-14,3,14],sz:1,draw:c=>{c.strokeStyle='rgba(220,236,246,.75)';c.lineWidth=1.6;c.lineCap='round';c.beginPath();c.moveTo(1.5,-12);c.lineTo(-1.5,12);c.stroke();}};
PAINT.w_flake={box:[-6,-6,6,6],sz:1.2,draw:c=>{const g=c.createRadialGradient(0,0,0,0,0,6);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.7)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,6,0,TAU);c.fill();}};
let wxR=0,fxT=0;
function wxAnim(dt){
  const w=G.wx|0;wxA+=clamp((w?1:0)-wxA,-dt*.5,dt*.5);
  if(w===1&&!reduce&&(wxR-=dt)<0){wxR=.16+Math.random()*.2;const a=Math.random()*TAU,r=Math.sqrt(Math.random())*.9*blob(a);ripple(P.cx+Math.cos(a)*P.rx*r,P.cy+Math.sin(a)*P.ry*r,.4);}
  if((fxT-=dt)<0){fxT=2.4+Math.random()*2;for(const o of items){if(o.k==='fount'||o.k==='fall'){const x=P.cx+o.u*P.rx,y=P.cy+o.v*P.ry;if(depth(x,y)>0)ripple(x,y,.5);else{const a=Math.atan2(P.cy-y,P.cx-x);for(let d=30;d<260;d+=30){const qx=x+Math.cos(a)*d,qy=y+Math.sin(a)*d;if(depth(qx,qy)>.03){ripple(qx,qy,.6);break;}}}}
      else if(o.k==='shishi'&&Math.random()<.35&&!document.hidden){tok();}}}
}
function wxDraw(){
  if(wxA<.01)return;const w=G.wx|0||wxLast,vx0=cam.x,vy0=cam.y,vw_=W/cam.z,vh_=H/cam.z,cx=vx0+vw_/2,cy=vy0+vh_/2,S=Math.hypot(vw_,vh_)/36;wxLast=w;
  if(w===1){spr('w_dark',cx,cy,S,0,.2*wxA,0);if(!reduce)for(let i=0;i<46;i++){const px=(i*137.5+T*90)%(vw_+60)-30,py=(i*71.3+T*(620+i%5*60))%(vh_+60)-30;spr('w_rain',vx0+px,vy0+py,1.3/cam.z*GS,0,.55*wxA,0);}}
  else if(w===2){spr('w_fog',cx,cy,S,0,.34*wxA,0);for(let i=0;i<5;i++)spr('w_fog',vx0+((i*211+T*14)%(vw_+400))-200,vy0+vh_*(.15+i*.18),7,0,.22*wxA,0);}
  else if(w===3){spr('w_fog',cx,cy,S,0,.16*wxA,0);if(!reduce)for(let i=0;i<60;i++){const px=(i*97.3+Math.sin(T*.6+i)*26+T*12)%(vw_+40)-20,py=(i*53.7+T*(34+i%7*7))%(vh_+40)-20;spr('w_flake',vx0+px,vy0+py,(.7+i%4*.25)/cam.z*GS,0,.85*wxA,0);}}
}
let wxLast=0;

/* 拍照：藏起介面；存圖在下一幀畫完後抓畫面 */
let shotReq=0;
function photoMode(){closeSheet();document.body.classList.add('photo');toast('點一下畫面就會把介面叫回來',2600);}
function shotNow(){shotReq=0;try{cv.toBlob(b=>{if(!b){toast('這個瀏覽器不能存圖，請直接截圖');return;}const f=new File([b],'pond-garden.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[f]})){document.body.classList.remove('photo');navigator.share({files:[f]}).catch(()=>{});return;}
  photoMode();toast('這裡不能直接存圖。介面已經藏起來了，請用手機截圖；點一下畫面叫回介面',4600);},'image/png');}catch(e){toast('這裡不能存圖，請直接截圖');}}
function photoPanel(b){b.appendChild(mk('h3',null,'拍照'));const o=mk('div','opts');
  const a=mk('button','opt','藏起介面');a.addEventListener('click',photoMode);const s=mk('button','opt','存成圖片');s.addEventListener('click',()=>{closeSheet();document.body.classList.add('photo');setTimeout(()=>{shotReq=1;},350);});
  o.append(a,s);b.appendChild(o);}
/* ---------- 互動：餵食、畫圈起漩渦、魚跟著手指 ---------- */
const FOOD_MAX=6,FOOD_SEC=480;let food=[],whirl=null,playT=0,playS=0;
ICONP.feed={box:[-30,-30,30,30],draw:c=>{dot(c,2,5,24,'rgba(6,24,18,.3)');c.fillStyle=RG(c,0,0,24,'#c9a070','#6a4424');c.beginPath();c.arc(0,0,24,0,TAU);c.fill();dot(c,0,0,18,'#3a2616');
  const r=rng(5);for(let i=0;i<22;i++){const a=r()*TAU,d=Math.sqrt(r())*14,x=Math.cos(a)*d,y=Math.sin(a)*d;dot(c,x+.6,y+1,3.4,'rgba(0,0,0,.3)');c.fillStyle=RG(c,x,y,3.2,'#f0c478','#9a6428');c.beginPath();c.arc(x,y,3.2,0,TAU);c.fill();}}};
PAINT.pellet={box:[-8,-8,10,11],sz:2,draw:c=>{dot(c,1.6,2.6,5.4,'rgba(6,40,44,.28)');c.fillStyle=RG(c,0,0,5,'#f4cc84','#96602a');c.beginPath();c.arc(0,0,5,0,TAU);c.fill();dot(c,-1.6,-1.8,1.3,'rgba(255,250,230,.7)');}};
PAINT.whirl={box:[-104,-104,104,104],sz:.8,draw:c=>{c.lineCap='round';for(let k=0;k<3;k++)for(let i=0;i<46;i++){const t0=i/46,t1=(i+1.2)/46,a0=k*TAU/3+t0*5.6,a1=k*TAU/3+t1*5.6,r0=7+t0*92,r1=7+t1*92;
  c.strokeStyle='rgba(255,255,255,'+(.62*(1-t0)*(1-t0)+.04)+')';c.lineWidth=5.5*(1-t0)+1.2;c.beginPath();c.moveTo(Math.cos(a0)*r0,Math.sin(a0)*r0);c.lineTo(Math.cos(a1)*r1,Math.sin(a1)*r1);c.stroke();}
  const g=c.createRadialGradient(0,0,0,0,0,26);g.addColorStop(0,'rgba(10,70,90,.5)');g.addColorStop(1,'rgba(10,70,90,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,26,0,TAU);c.fill();}};
function foodN(){const now=Date.now();if(G.fd==null){G.fd=FOOD_MAX;G.ft=now;}
  if(G.fd<FOOD_MAX){const n=Math.floor((now-G.ft)/1000/FOOD_SEC);if(n>0){G.fd=Math.min(FOOD_MAX,G.fd+n);G.ft+=n*FOOD_SEC*1000;}}else G.ft=now;return G.fd;}
function playSync(){const e=$('sub_feed');if(e)e.textContent='×'+foodN();}
function feedAt(x,y){
  if(depth(x,y)<=.03){toast('飼料要撒在水面上');return;}if(!fish.length){toast('池裡還沒有魚，等魚來了再餵');return;}
  if(foodN()<1){toast('飼料用完了，約 '+Math.max(1,Math.ceil((FOOD_SEC-(Date.now()-G.ft)/1000)/60))+' 分鐘後補一份');return;}
  G.fd--;G.fe=(G.fe|0)+1;for(let i=0;i<8;i++){const a=Math.random()*TAU,d=8+Math.random()*50,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;if(depth(px,py)>.03)food.push({x:px,y:py,t:T+i*.06,s:Math.random()*9});}
  ripple(x,y,.8);plop();playSync();save();}
function fedFish(f){const g0=f.gr==null?1:f.gr;if(g0>=2)return;f.gr=Math.min(2,g0+.004);fishSize(f);
  if(g0<1&&f.gr>=1)toast('一尾'+KOI[f.k].name+'長成成魚了',2800);else if(g0<2&&f.gr>=2)toast('一尾'+KOI[f.k].name+'長成巨鯉了',3600);}
// 手指在水面畫圈：累積轉過的角度，轉滿一圈就起漩渦
function swirlMove(p,x,y){
  if(!p.sw)p.sw={x,y,h:null,a:0,pts:[]};const s=p.sw,dx=x-s.x,dy=y-s.y;if(Math.hypot(dx,dy)<22)return;
  const h=Math.atan2(dy,dx);if(s.h!=null)s.a+=((h-s.h+Math.PI*3)%TAU)-Math.PI;s.h=h;s.x=x;s.y=y;s.pts.push(x,y);if(s.pts.length>36)s.pts.splice(0,2);
  if(Math.abs(s.a)>5.4){let cx=0,cy=0;for(let i=0;i<s.pts.length;i+=2){cx+=s.pts[i];cy+=s.pts[i+1];}cx/=s.pts.length/2;cy/=s.pts.length/2;
    if(depth(cx,cy)>.05){whirl={x:cx,y:cy,t:T,life:7,R:270,dir:s.a>0?1:-1};G.wh=(G.wh|0)+1;plop();ripple(cx,cy,1.4);}s.a=0;s.pts.length=0;}}
function playDraw(){
  const dt=Math.min(.1,Math.max(0,T-playT));playT=T;
  if(T-playS>1){playS=T;playSync();}
  driftDraw();
  for(let i=food.length-1;i>=0;i--){const p=food[i];if(T-p.t>45){food.splice(i,1);continue;}if(T<p.t)continue;const k=Math.min(1,(T-p.t)*4);spr('pellet',p.x+Math.sin(T*1.3+p.s)*2,p.y+Math.cos(T*1.1+p.s)*2,.9+.5*(1-k),0,k*Math.min(1,(45-(T-p.t))/3),1);}
  if(whirl){const k=1-(T-whirl.t)/whirl.life;if(k<=0)whirl=null;else{const a=Math.min(1,k*2.5)*Math.min(1,(T-whirl.t)*3),s=1.25*(.8+.2*k),r=whirl.dir*T*2.6,co=Math.cos(r)*s,si=Math.sin(r)*s;
      sprA('whirl',whirl.x,whirl.y,co*whirl.dir,si*whirl.dir,-si,co,a*.85,1);if(((T*2)|0)!==(((T-dt)*2)|0))ripple(whirl.x,whirl.y,.45);}}
}
/* ---------- 養成感：每次回來都看得見變化 ---------- */
function snap(){const s={bloom:0,fish:fish.length,size:0,st:{},food:simOn?0:foodN(),lvl:lvl()};
  for(const o of items)if((o.k==='lotus'||o.k==='herb')&&o.st===4)s.bloom++;
  for(const f of fish){const g=f.gr==null?1:f.gr,n=koiStage(g);s.size+=sizeK(g);s.st[n]=(s.st[n]|0)+1;}return s;}
// 把離開前後的差別整理成一行一行的話
function awayRows(a,b){const r=[];
  if(b.bloom>0)r.push(['花','有 '+b.bloom+' 朵花開了，點它就能收成']);
  if(b.fish>a.fish)r.push(['魚','池裡多了 '+(b.fish-a.fish)+' 尾魚']);
  const up=(b.st['成魚']|0)-(a.st['成魚']|0),gi=(b.st['巨鯉']|0)-(a.st['巨鯉']|0),yo=(b.st['幼魚']|0)-(a.st['幼魚']|0);
  if(gi>0)r.push(['魚',gi+' 尾成魚長成了巨鯉']);if(up+gi>0)r.push(['魚',(up+gi)+' 尾幼魚長成了成魚']);else if(yo>0)r.push(['魚',yo+' 尾魚苗長成了幼魚']);
  if(a.fish&&b.fish>=a.fish){const k=(b.size/b.fish)/(a.size/a.fish)-1;if(k>=.01&&gi<=0&&up+gi<=0)r.push(['魚','魚群又長大了一圈（約 '+Math.max(1,Math.round(k*100))+'%）']);}
  for(const n of [...new Set(G.note.splice(0))].slice(0,5))r.push(['記',n]);
  if(drift.length)r.push(['漂','水面漂來 '+drift.length+' 片'+['花瓣','葉子','紅葉','雪花瓣'][SE]+'，點它撿起來']);
  if(b.food>a.food)r.push(['飼','飼料補到 '+b.food+' 份，可以餵魚了']);
  if(b.lvl>a.lvl)r.push(['庭','庭園升到 '+b.lvl+' 級']);
  return r;}
function awayShow(a,sec,away){
  if(!(sec>=600)||!fish.length&&!items.length){toast(awayMsg(away),4600);return;}
  driftSpawn(sec);const rows=awayRows(a,snap()),h=Math.floor(sec/3600),m=Math.round(sec%3600/60);
  openSheet('你不在的時候',b=>{b.appendChild(mk('p','note','離開了 '+(h?h+' 小時 ':'')+m+' 分鐘。'));
    if(!rows.length)b.appendChild(mk('p',null,'水面靜靜的。點點水面、餵餵魚，花和魚才會繼續長。'));
    for(const q of rows){const d=mk('div','aw');d.append(mk('b',null,q[0]),mk('span',null,q[1]));b.appendChild(d);}
    const o=mk('div','opts'),bt=mk('button','opt','去看看');bt.addEventListener('click',closeSheet);o.appendChild(bt);b.appendChild(o);});}
// 模擬每小時回來一次的玩家：看有幾次回來時什麼都沒變
function simHourly(days,per,min){per=per||14;min=min||10;simOn=true;const out={n:0,empty:0,kind:{bloom:0,fish:0,grow:0,note:0,lvl:0},first:[]};
  try{for(let d=0;d<days;d++)for(let s=0;s<per;s++){const gap=s?3600-min*60:86400-per*3600+3600-min*60;G.note.length=0;const a=snap();adv(gap,true);const b=snap(),k=out.kind;let any=0;
      if(b.bloom>0){k.bloom++;any=1;}if(b.fish>a.fish){k.fish++;any=1;}if(a.fish&&b.size/Math.max(1,b.fish)>=a.size/a.fish*1.01){k.grow++;any=1;}if(G.note.length){k.note++;any=1;}if(b.lvl>a.lvl){k.lvl++;any=1;}
      out.n++;if(!any){out.empty++;if(out.first.length<8)out.first.push('d'+(d+1)+'s'+(s+1));}G.note.length=0;simSession(min);}}
  finally{simOn=false;}
  G.note.length=0;sparks.length=0;ripples.length=0;sDirty=true;pathsDirty=true;out.lvl=lvl();out.fish=fish.length;return out;}

/* 漂流物：離開越久，水面漂來越多，回來點它撿 */
let drift=[];
function driftSpawn(sec){const n=Math.min(6,Math.floor(sec/900))-drift.length;for(let i=0;i<n;i++){let x,y,k=0;do{const a=Math.random()*TAU,d=.15+Math.random()*.6;x=P.cx+Math.cos(a)*P.rx*d;y=P.cy+Math.sin(a)*P.ry*d;}while(depth(x,y)<.12&&++k<20);
  const[u,v]=toUV(x,y);drift.push({u,v,c:[3,4,[0,1,2][i%3],3][SE],s:Math.random()*9});}}
function driftDraw(){for(let i=0;i<drift.length;i++){const d=drift[i],x=P.cx+d.u*P.rx+Math.sin(T*.4+d.s)*9,y=P.cy+d.v*P.ry+Math.cos(T*.33+d.s)*7;
  spr('spark',x,y,2.2+Math.sin(T*2+d.s)*.5,0,.5,0);spr('leaf'+d.c,x,y,2.6,d.s+T*.2,1,1);}}
function driftTap(x,y){for(let i=0;i<drift.length;i++){const d=drift[i],dx=P.cx+d.u*P.rx,dy=P.cy+d.v*P.ry;if(Math.hypot(x-dx,y-dy)<44){drift.splice(i,1);G.dc=(G.dc|0)+1;G.petals+=2;let m='撿到花瓣 2 片';
    if(Math.random()<.25){const w=Math.random()<.5;G.mat[w?'wood':'stone']=(G.mat[w?'wood':'stone']|0)+1;m+=w?'、竹木 1':'、石材 1';}
    ripple(dx,dy,.6);for(let j=0;j<6;j++)sparks.push({x:dx,y:dy,vx:(Math.random()-.5)*70,vy:(Math.random()-.5)*70,t:T,life:.8+Math.random()*.5});tone(SCALE[5],.07,1.6);toast(m,1800);lvlCheck(false);syncUI();save();return true;}}return false;}
/* ---------- 代玩小幫手：照一般玩家的玩法自動玩，用來驗證一個月的節奏，也給預覽用 ---------- */
function simSpot(kind,minD,va){
  for(let n=0;n<80;n++){const a=Math.random()*TAU;let r;
    if(kind==='water')r=Math.sqrt(Math.random())*.8*blob(a);else if(kind==='shallow')r=(.9+Math.random()*.09)*blob(a);else r=(1.14+Math.random()*(kind==='far'?1.1:.7))*blob(a);
    const x=P.cx+Math.cos(a)*P.rx*r,y=P.cy+Math.sin(a)*P.ry*r;if(x<50||y<50||x>W-50||y>H-50)continue;
    const d=depth(x,y);if(kind==='water'?d<.12:kind==='land'||kind==='far'?d>-.07:false)continue;
    if(va!=null&&herbZone(va,x,y))continue;
    let ok=true;for(const o of items){if(Math.hypot(P.cx+o.u*P.rx-x,P.cy+o.v*P.ry-y)<minD){ok=false;break;}}if(ok)return[x,y];}
  return null;
}
function simMats(q){ // 建材不夠就用花瓣換
  for(const[i,m]of[[1,'stone'],[2,'wood']]){let need=q[i]-(G.mat[m]|0);while(need>0&&G.petals>=MATP+q[0]){G.petals-=MATP;G.mat[m]=(G.mat[m]|0)+1;need--;}}
  return afford(q);
}
function simLine(t){
  const L=LN[t];
  if(L.br){for(let n=0;n<30;n++){const a=Math.random()*TAU,b=a+2.2+Math.random()*1.4,ra=1.12*blob(a),rb=1.12*blob(b);
      if(simMats(L.cost.map(v=>v*6))&&lineCommit(t,[P.cx+Math.cos(a)*P.rx*ra,P.cy+Math.sin(a)*P.ry*ra,P.cx+Math.cos(b)*P.rx*rb,P.cy+Math.sin(b)*P.ry*rb]))return true;}return false;}
  for(let n=0;n<30;n++){const s=simSpot('far',20);if(!s)return false;const a=Math.random()*TAU,x1=s[0]+Math.cos(a)*230,y1=s[1]+Math.sin(a)*230;
    if(x1<40||y1<40||x1>W-40||y1>H-40||depth(x1,y1)>-.08||depth((s[0]+x1)/2,(s[1]+y1)/2)>-.08)continue;
    if(simMats(L.cost.map(v=>v*2))&&lineCommit(t,[s[0],s[1],(s[0]+x1)/2,(s[1]+y1)/2,x1,y1]))return true;}
  return false;
}
function simAct(){
  const L=lvl();
  for(const o of items.slice()){if((o.k==='lotus'||o.k==='herb')&&o.st===4)harvest(o);else if(o.k==='tree'&&o.st<2&&Date.now()>o.w)waterTree(o);}
  // 種：蓮子、草花、樹苗
  const padT=lotusCap();
  for(let i=LOTUS.length-1;i>=0;i--)while(G.seeds[i]>0&&cntItems('lotus')<padT){const s=simSpot('water',78);if(!s)break;const n0=items.length;place('seed'+i,s[0],s[1]);if(items.length===n0)break;}
  if(L>=2){const hT=Math.min(herbCap()-2,3+L*2+6);
    for(let i=HERBS.length-1;i>=0;i--)while(G.hs[i]>0&&(cntItems('herb')<hT||!items.some(o=>o.k==='herb'&&o.va===i))){const h=HERBS[i],s=simSpot(h.zone==='shallow'?'shallow':h.zone==='water'?'water':'land',60,i);if(!s)break;const n0=items.length;place('herb'+i,s[0],s[1]);if(items.length===n0)break;}
    // 水草：水不清或魚快住滿就多種幾株
    const wi=HID.weed;if(L>=5&&G.petals>=HPRICE&&G.hs[wi]<1){let w=0;for(const o of items)if(o.k==='herb'&&o.va===wi)w++;if(w<8&&(w<2||G.wq<70||fish.length>=fishCap(env()))){G.petals-=HPRICE;G.hs[wi]++;}}
    if(G.hs[wi]>0&&cntItems('herb')<herbCap()){const s=simSpot('water',60,wi);if(s)place('herb'+wi,s[0],s[1]);}
    // 買沒種過的草花種子，一次一種；先買現在這一季會開的
    const want=i=>{const h=HERBS[i];return!(G.dh[i]||G.hs[i]>0||h.gift||(h.zone&&L<5)||G.petals<HPRICE||items.some(o=>o.k==='herb'&&o.va===i));};
    let b=-1;for(let i=0;i<HERBS.length;i++)if(want(i)&&(HERBS[i].se===SE||HERBS[i].se<0)){b=i;break;}if(b<0&&cntItems('herb')<hT-4)for(let i=0;i<HERBS.length;i++)if(want(i)){b=i;break;}
    if(b>=0){G.petals-=HPRICE;G.hs[b]++;}}
  if(L>=4){for(let i=0;i<TREES.length;i++){if(G.ts[i]>0){const s=simSpot('far',130);if(s)place('tree'+i,s[0],s[1]);}
      else if(!items.some(o=>o.k==='tree'&&o.va===i)&&G.petals>=TPRICE+6&&cntItems('tree')<8){G.petals-=TPRICE;G.ts[i]++;break;}}}
  // 佈置：沒用過的擺設各放一個
  let spent=0;
  for(const k in DEC){if(spent)break;const d=DEC[k];if(G.dd[k]||L<d.lv||(d.own&&!G.own[k])||items.length>=140)continue;if(!simMats(d.cost))continue;
    const z=ITEMS[k].zone,s=simSpot(z==='water'||(k==='step'&&!cntItems('step'))||(k==='rock'&&cntItems('rock')===1)?'water':'land',ITEMS[k].r+50);if(!s)continue;const n0=items.length;place(k,s[0],s[1]);if(items.length>n0)spent=1;}
  if(!spent)for(let t=0;t<LN.length;t++){if(G.dd['ln'+t]||L<LN[t].lv)continue;if(simLine(t))break;}
  // 照圖鑑提示佈置：岸上三塊飛石、芒草和蘆葦各三叢、五級後換大池塘
  if(L>=3&&Math.random()<.1){let sl=0;for(const o of items)if(o.k==='step'&&dUV(o)<=0)sl++;if(sl<3&&G.petals>=COST.step+10){const s=simSpot('land',90);if(s)place('step',s[0],s[1]);}}
  if(L>=2)for(const id of['pampas','reed']){const i=HID[id];if(HERBS[i].zone&&L<5)continue;let n=0;for(const o of items)if(o.k==='herb'&&o.va===i)n++;if(n>0&&n<3&&G.hs[i]<1&&G.petals>=HPRICE+10){G.petals-=HPRICE;G.hs[i]++;}}
  if(L>=5&&pond.size<2){setPond(pond.shape,2);}
  // 魚住滿就放生最多的那一種，留位置給新品種
  if(fish.length>=Math.min(24,cntItems('lotus'),fishCap(env())+1)&&fish.length>=6&&Math.random()<.1){const c={};for(const f of fish)c[f.k]=(c[f.k]|0)+1;let top=null;for(const k in c)if(c[k]>2&&(!top||c[k]>c[top]))top=k;
    if(top){const f=fish.find(q=>q.k===top&&q.gr<2);if(f){freeSlot(f);fish=fish.filter(q=>q!==f);}}}
}
function simSession(min){for(let s=0;s<min*2;s++){G.bank=Math.min(bankCap(),G.bank+120);G.tp=(G.tp|0)+5;simAct();adv(30,true);}}
function discKeys(){const k=[];G.dl.forEach((v,i)=>v&&k.push(LOTUS[i].name));G.dh.forEach((v,i)=>v&&k.push(HERBS[i].name));G.dt.forEach((v,i)=>v&&k.push(TREES[i].name));
  for(const i in G.dk)k.push(KOI[i].name);for(const i in G.dd)if(ITEMS[i])k.push(ITEMS[i].name);for(const r of RES)if(G.dr[r.id])k.push(r.name);for(const v of VIS)if(G.dv[v.id])k.push(v.name);return k;}
// days 天、每天 per 次、每次 min 分鐘；回傳每天的紀錄
function simRun(days,per,min){
  simOn=true;const log=[];let seen=new Set(discKeys());
  try{for(let d=0;d<days;d++){
    for(let s=0;s<per;s++){adv(Math.max(60,86400/per-min*60),true);G.note.length=0;simSession(min);}
    const now=discKeys(),nw=now.filter(n=>!seen.has(n));seen=new Set(now);
    log.push({day:gameDay(),se:SEAS[SE],lvl:lvl(),disc:discN(),new:nw,petals:G.petals,stone:G.mat.stone|0,wood:G.mat.wood|0,fish:fish.length,koi:cntK(G.dk),vis:cntK(G.dv),wish:cntK(G.wd||{}),items:items.length,paths:paths.length,wq:Math.round(G.wq)});}}
  finally{simOn=false;}
  G.note.length=0;sparks.length=0;ripples.length=0;sDirty=true;pathsDirty=true;save();buildTray();syncUI();return log;
}
// 沒做到的圖鑑項目
function simMissing(){const m=[];LOTUS.forEach((L,i)=>{if(!G.dl[i]&&L.src!=='shop')m.push(L.name);});HERBS.forEach((h,i)=>{if(!G.dh[i])m.push(h.name);});TREES.forEach((t,i)=>{if(!G.dt[i])m.push(t.name);});
  for(const k in KOI)if(!G.dk[k])m.push(KOI[k].name);for(const k in DEC)if(!G.dd[k])m.push(ITEMS[k].name);LN.forEach((L,i)=>{if(!G.dd['ln'+i])m.push(L.n);});for(const r of RES)if(!G.dr[r.id])m.push(r.name);for(const v of VIS)if(!G.dv[v.id])m.push(v.name);return m;}
const discTotal=()=>LOTUS.filter(L=>L.src!=='shop').length+HERBS.length+TREES.length+Object.keys(KOI).length+Object.keys(DEC).length+LN.length+RES.length+VIS.length;

/* 池塘選單裡的試玩工具（正式版會拿掉） */
function devPanel(b){
  b.appendChild(mk('h3',null,'試玩用（正式版會拿掉）'));
  b.appendChild(mk('p','note','「代玩」會請小幫手照一般玩法幫你玩（每天 3 次、每次 10 分鐘），讓你直接看到之後的庭園。「快轉」只讓時間過去，不幫你照顧。'));
  const o=mk('div','opts');
  [['代玩 1 天',1],['代玩 7 天',7],['代玩 28 天',28]].forEach(q=>{const bt=mk('button','opt',q[0]);bt.addEventListener('click',()=>{closeSheet();toast('小幫手玩了起來…',1200);setTimeout(()=>{const l0=lvl(),n0=discN();simRun(q[1],3,10);toast('代玩了 '+q[1]+' 天：庭園 '+l0+' → '+lvl()+' 級，圖鑑多了 '+(discN()-n0)+' 種',5200);},60);});o.appendChild(bt);});
  [['快轉 1 小時',3600],['快轉 1 天',86400]].forEach(q=>{const bt=mk('button','opt',q[0]);bt.addEventListener('click',()=>{adv(q[1],true);save();syncUI();pondSheet();toast(awayMsg(q[1]),3600);});o.appendChild(bt);});
  b.appendChild(o);
  const w=mk('div','opts');['自動','晴','雨','霧','雪'].forEach((n,i)=>{const bt=mk('button','opt',n);bt.setAttribute('aria-pressed',i===0?G.wxF==null:G.wxF===i-1);bt.addEventListener('click',()=>{if(i)G.wxF=i-1;else delete G.wxF;wxT=99;worldStep(0,false);save();syncUI();pondSheet();});w.appendChild(bt);});
  b.appendChild(mk('p','note','天氣（試玩用）：'));b.appendChild(w);
}
/* ---------- 啟動 ---------- */
if(!initGL()){g2=cv.getContext('2d');buildAtlas();}
bindInput();
const d0=load()||starter();
if(d0.pond&&Array.isArray(d0.pond.c))pond.c=d0.pond.c;custApply();
if(d0.pond&&SHAPES[d0.pond.shape|0]){pond.shape=d0.pond.shape|0;pond.size=clamp(d0.pond.size|0,0,2);B=SHAPES[pond.shape].b;HB=SHAPES[pond.shape].h;Bf.set(B);}
resize();homeCam();
apply(d0);
const awaySec=(Date.now()-G.t)/1000,snap0=snap(),away=offline(awaySec);syncUI();
addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();else{const sec=(Date.now()-G.t)/1000,a=snap();offline(sec);G.t=Date.now();last=0;syncUI();if(sec>=600)awayShow(a,sec,0);else if(G.note.length)toast(awayMsg(0),4200);}});
showFps();
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(resize,120);});
setTimeout(()=>awayShow(snap0,awaySec,away),700);
if(location.hash==='#dev')Object.assign(window.__pond,{adv,env,api:{G:()=>G,items:()=>items,fish:()=>fish,place,harvest,waterTree,toW,depth,blob,P,VIS,HERBS,TREES,LOTUS,RES,COST,DECOR,HID,save,syncUI,setTool:t=>{tool=t;},used:()=>atlasUsed,simRun,simHourly,simMissing,discTotal,lvl,discN,paths:()=>paths,lineCommit,cam,atlas:()=>[AW,AH,atlasM]}});
if(location.hash==='#dev')window.__pond.addKoi=(k,gr)=>newKoi(k,gr==null?1:gr,true);
requestAnimationFrame(frame);
})();
