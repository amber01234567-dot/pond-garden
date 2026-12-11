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
function blob(a){return 1+0.07*Math.sin(2*a+1.1)+0.05*Math.sin(3*a+2.3)+0.03*Math.sin(5*a+0.4);}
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
  maple:{name:'楓樹',zone:'land',r:70}
};
const ORDER={step:0,rock:1,moss:2,flower:3,lantern:4,maple:5};
// 每種物件只烘幾個樣式，同一種樣式共用一張圖
const VAR={pad:[3,11,24,37,58,71,86,97],rock:[4,19,33,47,62,80],step:[2,15,29,44,61],moss:[5,18,31,46,63],flower:[5,12,22,35,40,53,66,79],lantern:[1],maple:[1,2,3]};
VAR.lotus=VAR.pad;
const vi=o=>Math.abs(o.s|0)%VAR[o.k].length;
const PADR=VAR.pad.map(s=>ITEMS.pad.r*(.85+rng(s)()*.5));
const padR=o=>PADR[vi(o)];
let items=[],fish=[],ripples=[],leaves=[],flies=[];
let night=0,nightOn=false,muted=false,tool='hand',sel=null,T=0,sDirty=true;
const cam={x:0,y:0,z:1};
function clampCam(){cam.z=clamp(cam.z,1,2.8);cam.x=clamp(cam.x,0,W-W/cam.z);cam.y=clamp(cam.y,0,H-H/cam.z);}
function zoomAt(px,py,z){const wx=cam.x+px/(sc*cam.z),wy=cam.y+py/(sc*cam.z);cam.z=clamp(z,1,2.8);cam.x=wx-px/(sc*cam.z);cam.y=wy-py/(sc*cam.z);clampCam();syncUI();}

/* ---------- 存檔 ---------- */
const KEY='pondgarden.v1';
function save(){try{localStorage.setItem(KEY,JSON.stringify({items:items.map(o=>({k:o.k,u:o.u,v:o.v,s:o.s,b:o.b})),fish:fish.map(f=>({k:f.k,s:f.s})),night:nightOn,muted}));}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&Array.isArray(d.items)&&Array.isArray(d.fish))return d;}catch(e){}return null;}
function starter(){return{night:false,muted:false,
  items:[['pad',-.45,-.5],['pad',-.64,-.28],['lotus',-.28,-.66],['pad',.52,.42],['lotus',.36,.62],['pad',.64,.2],['pad',-.5,.55],
    ['rock',-1.04,-.55],['rock',.99,.62],['rock',-.8,.84],['step',.2,1.22],['step',.42,1.36],['step',.02,1.1],
    ['moss',-1.02,.3],['moss',.95,-.7],['moss',.75,-.94],['flower',-.9,-.85],['flower',1.04,.1],['flower',-.6,1.12],
    ['lantern',.86,1.02],['maple',-.72,-1.12]].map((a,i)=>({k:a[0],u:a[1],v:a[2],s:101+i*37,b:0})),
  fish:['kohaku','kohaku','showa','ogon','platina','kohaku','showa'].map((k,i)=>({k,s:11+i*53}))};}
function apply(d){
  for(const f of fish)freeSlot(f);
  items=d.items.filter(o=>ITEMS[o.k]).map(o=>({k:o.k,u:o.u,v:o.v,s:o.s||1,b:o.b||0,b0:-99,grow:1}));
  fish=[];d.fish.slice(0,24).forEach(f=>{if(KOI[f.k])addFish(f.k,f.s,null);});
  nightOn=!!d.night;night=nightOn?1:0;muted=!!d.muted;sel=null;sDirty=true;syncUI();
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
function drawLotusFlower(c,R){
  const pr=R*.56;shadow(c,pr*.8,5,8,.3);
  const rings=[[10,1,0,'#f07fa6','#fbd3df'],[9,.78,.31,'#f596b6','#fde3ea'],[7,.55,.1,'#f9b9cd','#fff3f1'],[5,.32,.4,'#fcd5df','#fffaf3']];
  for(const rg of rings){const rr=pr*rg[1];
    for(let i=0;i<rg[0];i++){c.save();c.rotate(i/rg[0]*TAU+rg[2]);
      const pg=c.createLinearGradient(rr*.15,0,rr,0);pg.addColorStop(0,rg[4]);pg.addColorStop(1,rg[3]);
      c.fillStyle=pg;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(rr*.3,-rr*.38,rr*.75,-rr*.3,rr,0);c.bezierCurveTo(rr*.75,rr*.3,rr*.3,rr*.38,0,0);c.fill();
      c.strokeStyle='rgba(190,70,120,.22)';c.lineWidth=.8;c.stroke();
      c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(rr*.2,0);c.lineTo(rr*.85,0);c.stroke();c.restore();}}
  const cr=pr*.13+2;c.fillStyle='#e9b93a';c.beginPath();c.arc(0,0,cr,0,TAU);c.fill();
  c.fillStyle='#fbe48a';for(let i=0;i<9;i++){const a=i/9*TAU;c.beginPath();c.arc(Math.cos(a)*cr*.95,Math.sin(a)*cr*.95,cr*.22,0,TAU);c.fill();}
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
function drawCanopy(c,seed){
  const R=150,r=rng(seed+13),layers=[['#5e1414','#761a17','#8a1f1a'],['#a52620','#be3220','#cf4024'],['#dd5529','#ea6f2f','#f28e3c','#f6a94e']];
  layers.forEach((cols,li)=>{const n=li===0?150:li===1?170:120,off=(2-li)*7;
    for(let i=0;i<n;i++){const a=r()*TAU,d=Math.pow(r(),.62)*R*(.9-li*.06),x=Math.cos(a)*d+off-li*4,y=Math.sin(a)*d+off*1.3-li*5,sz=9+r()*8;
      c.save();c.translate(x,y);c.rotate(r()*TAU);c.fillStyle=cols[r()*cols.length|0];c.globalAlpha=li===0?.95:.92;leaf(c,sz);c.fill();
      if(li===2){c.strokeStyle='rgba(255,225,170,.35)';c.lineWidth=.7;c.beginPath();c.moveTo(-sz*.5,0);c.lineTo(sz,0);c.stroke();}
      c.restore();}});
}
function drawMapleBase(c,seed){
  const R=150,r=rng(seed);shadow(c,R*.95,34,46,.34);
  c.strokeStyle='#3d2a20';c.lineCap='round';
  for(let i=0;i<6;i++){const a=r()*TAU;c.lineWidth=8-i*.6;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a+.3)*R*.3,Math.sin(a+.3)*R*.3,Math.cos(a)*R*.62,Math.sin(a)*R*.62);c.stroke();}
  c.fillStyle='#4a3326';c.beginPath();c.arc(0,0,14,0,TAU);c.fill();
}
const LEAFC=['#d8472a','#ee7b34','#b32a1f'];
// 圖集：把所有物件畫進一張大圖，之後由顯示卡整批貼
let SP={},atlasC=null,AW=2048,AH=0,ak=2;
function buildAtlas(){
  ak=lite?1.2:mobile?1.5:2;const jobs=[];
  const J=(n,x0,y0,x1,y1,draw,k)=>jobs.push({n,x0,y0,x1,y1,draw,k:k||ak});
  VAR.pad.forEach((s,i)=>J('pad'+i,-92,-92,92,92,c=>drawPadLeaf(c,s)));
  J('lotusf',-48,-48,48,48,c=>drawLotusFlower(c,ITEMS.pad.r));
  VAR.rock.forEach((s,i)=>J('rock'+i,-72,-72,88,92,c=>stone(c,ITEMS.rock.r,s,true)));
  VAR.step.forEach((s,i)=>J('step'+i,-58,-58,64,66,c=>drawStep(c,s)));
  VAR.moss.forEach((s,i)=>J('moss'+i,-62,-62,80,84,c=>drawMoss(c,s)));
  VAR.flower.forEach((s,i)=>J('flower'+i,-58,-58,62,66,c=>drawFlower(c,s)));
  J('lantern0',-54,-54,80,86,c=>drawLantern(c,1));
  VAR.maple.forEach((s,i)=>{J('mapleb'+i,-134,-124,206,220,c=>drawMapleBase(c,s),ak*.5);J('maplec'+i,-184,-184,184,184,c=>drawCanopy(c,s));});
  LEAFC.forEach((col,i)=>J('leaf'+i,-13,-13,15,16,c=>{c.fillStyle='rgba(10,30,20,.25)';c.translate(2,3);leaf(c,8);c.fill();c.translate(-2,-3);c.fillStyle=col;leaf(c,8);c.fill();},Math.max(ak,2)));
  J('glow',-330,-330,330,330,c=>{const lg=c.createRadialGradient(0,0,0,0,0,330);lg.addColorStop(0,'rgba(255,214,130,.85)');lg.addColorStop(.12,'rgba(255,180,84,.5)');lg.addColorStop(.45,'rgba(255,150,60,.16)');lg.addColorStop(1,'rgba(255,140,50,0)');c.fillStyle=lg;c.beginPath();c.arc(0,0,330,0,TAU);c.fill();},160/660);
  J('fly',-22,-22,22,22,c=>{const fg=c.createRadialGradient(0,0,0,0,0,22);fg.addColorStop(0,'rgba(232,255,160,1)');fg.addColorStop(.3,'rgba(190,255,110,.35)');fg.addColorStop(1,'rgba(190,255,110,0)');c.fillStyle=fg;c.beginPath();c.arc(0,0,22,0,TAU);c.fill();},2);
  for(const j of jobs){j.w=Math.ceil((j.x1-j.x0)*j.k);j.h=Math.ceil((j.y1-j.y0)*j.k);}
  jobs.sort((a,b)=>b.h-a.h);
  let x=4,y=4,rowH=0;
  for(const j of jobs){if(x+j.w+4>AW){x=4;y+=rowH+8;rowH=0;}j.px=x;j.py=y;x+=j.w+8;rowH=Math.max(rowH,j.h);}
  AH=y+rowH+4;AH=AH<=1024?1024:AH<=2048?2048:4096;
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
  P.cx=W/2;P.cy=H*.46;P.rx=Math.min(W*.43,900);P.ry=Math.min(H*.3,560);clampCam();
  const key=vw+'x'+vh;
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
varying vec2 v;uniform sampler2D uG,uF;uniform vec2 uW,uCam,uView,uMoon,uRes,uVg;uniform vec4 uP;uniform float uT,uN;uniform vec4 uR[10];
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
float pd(vec2 wp){vec2 q=(wp-uP.xy)/uP.zw;float a=atan(q.y,q.x);return 1.0-length(q)/(1.0+0.07*sin(2.0*a+1.1)+0.05*sin(3.0*a+2.3)+0.03*sin(5.0*a+0.4));}
void main(){
  vec2 wp=uCam+v*uView;float d=pd(wp);float inW=smoothstep(0.0,0.03,d);
  vec3 col=texture2D(uG,wp/uW).rgb;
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
    w+=vec3(.80,.98,.90)*(c1*.58)*(.25+.75*dep)*(1.0-uN*.7);
#else
    float c2=caus(wp/900.0-off*.001+vec2(.37,.11),t*.21+4.0);
    w+=vec3(.80,.98,.90)*(c1*.42+c2*.24)*(.25+.75*dep)*(1.0-uN*.7);
#endif
    w+=vec3(1.0,1.0,.97)*max(hl,0.0)*.28;w-=vec3(.10,.08,.07)*max(-hl,0.0);
    w+=vec3(.9,1.0,1.0)*.006*(off.x+off.y);
    w+=vec3(.95,1.0,.98)*.16*smoothstep(.022,.0,abs(d-.012));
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
    let s=o.grow<1?(1-Math.pow(1-o.grow,3)):1;if(drag)s*=1.08;const a=drag?.9:1,v=vi(o);
    if(o.k==='pad'||o.k==='lotus'){const bx=x+Math.sin(T*.7+o.s)*2.5,by=y+Math.cos(T*.6+o.s*2)*2.5;
      spr('pad'+v,bx,by,s,reduce?0:Math.sin(T*.5+o.s)*.03,a,1);
      if(o.k==='lotus'){const R=PADR[v],open=lerp(.3,1,clamp((T-o.b0)/18,0,1));spr('lotusf',bx+R*.08*s,by-R*.04*s,s*open*R/ITEMS.pad.r,0,a,1);}}
    else if(o.k==='maple'){spr('mapleb'+v,x,y,s,0,a,1);const sw=reduce?0:Math.sin(T*.6+o.s)*3;spr('maplec'+v,x+sw*s,y+sw*.5*s,s,0,a,1);}
    else spr(o.k+v,x,y,s,0,a,1);}
}
function drawOverlays(){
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
  for(let i=0;i<list.length;i++){const o=list[i];if(o.k!=='pad'&&o.k!=='lotus')continue;spr('pad'+vi(o),P.cx+o.u*P.rx+30,P.cy+o.v*P.ry+44,o.grow*.98,0,1,0);}
  useTex(texFA);for(let i=0;i<fish.length;i++){const f=fish[i];fishMesh(f,P.cx+f.u*P.rx+17,P.cy+f.v*P.ry+25);}
  flush();
  // 2) 水下層：柔影 + 魚
  gl.bindFramebuffer(gl.FRAMEBUFFER,fboU);gl.viewport(0,0,uW_,uH_);gl.clear(gl.COLOR_BUFFER_BIT);
  setS(0,0,0);useTex(texS);
  {const x0=cam.x,y0=cam.y,x1=cam.x+W/cam.z,y1=cam.y+H/cam.z;
   vx(x0,y0,0,1,.46,0,0,0);vx(x1,y0,1,1,.46,0,0,0);vx(x0,y1,0,0,.46,0,0,0);vx(x1,y0,1,1,.46,0,0,0);vx(x1,y1,1,0,.46,0,0,0);vx(x0,y1,0,0,.46,0,0,0);}
  useTex(texFA);for(let i=0;i<fish.length;i++){const f=fish[i];fishMesh(f,P.cx+f.u*P.rx,P.cy+f.v*P.ry);}
  flush();
  // 3) 水面
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.disable(gl.BLEND);
  const pw=TIERS[tier].lq?PWL:PW,U=pw.U;gl.useProgram(pw);
  gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
  gl.uniform1i(U.uG,0);gl.uniform1i(U.uF,1);
  const n0=Math.max(0,ripples.length-10);for(let i=0;i<10;i++){const r=ripples[n0+i];ripBuf[i*4]=r?r.x:0;ripBuf[i*4+1]=r?r.y:0;ripBuf[i*4+2]=r?T-r.t:-1;ripBuf[i*4+3]=r?r.big:1;}
  gl.uniform4fv(U.uR,ripBuf);gl.uniform2f(U.uW,W,H);gl.uniform2f(U.uCam,cam.x,cam.y);gl.uniform2f(U.uView,W/cam.z,H/cam.z);gl.uniform4f(U.uP,P.cx,P.cy,P.rx,P.ry);
  gl.uniform1f(U.uT,reduce?0:T);gl.uniform1f(U.uN,night);gl.uniform2f(U.uMoon,P.cx-P.rx*.25,P.cy-P.ry*.3);
  const r0=Math.min(cv.width,cv.height)*.45,r1=Math.hypot(cv.width,cv.height)*.56;
  gl.uniform2f(U.uRes,cv.width,cv.height);gl.uniform2f(U.uVg,r0,r1);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  // 4) 水面上與岸上的物件：整批貼圖
  gl.bindBuffer(gl.ARRAY_BUFFER,bBuf);gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,32,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,32,8);gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,16);
  gl.useProgram(PS);gl.enable(gl.BLEND);setS(night,0,.34);gl.uniform2f(PS.U.uRes,cv.width,cv.height);gl.uniform2f(PS.U.uVg,r0,r1);
  useTex(texA);drawItems(list);drawOverlays();flush();
}
// 備援：沒有 WebGL 時用 2D 貼圖，沒有水波效果
function draw2D(list){
  const m=sc*dpr*cam.z;g2.setTransform(m,0,0,m,-cam.x*m,-cam.y*m);
  g2.drawImage(ground,0,0,W,H);
  g2.save();pondPath(g2,1);g2.clip();
  g2.globalAlpha=.3;g2.fillStyle='#04262c';for(let i=0;i<list.length;i++){const o=list[i];if(o.k!=='pad'&&o.k!=='lotus')continue;g2.beginPath();g2.arc(P.cx+o.u*P.rx+30,P.cy+o.v*P.ry+44,padR(o)*o.grow,0,TAU);g2.fill();}
  g2.globalAlpha=1;for(let i=0;i<fish.length;i++){const f=fish[i];fishMesh(f,P.cx+f.u*P.rx,P.cy+f.v*P.ry);}
  for(const r of ripples){const age=T-r.t;for(let i=0;i<3;i++){const a=age-i*.28;if(a<=0)continue;const rad=a*95*r.big+6,al=Math.max(0,1-a/(2.6*r.big))*.5;if(al<=0)continue;
    g2.lineWidth=3-i*.6;g2.strokeStyle='rgba(255,255,255,'+al+')';g2.beginPath();g2.arc(r.x,r.y,rad,0,TAU);g2.stroke();}}
  g2.restore();
  drawItems(list);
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
function zoneOK(k,x,y){const z=ITEMS[k].zone,d=depth(x,y);if(z==='water')return d>.09;if(z==='land')return d<-.05;return true;}
function hitItem(x,y){
  const list=sorted();
  for(let i=list.length-1;i>=0;i--){const o=list[i],[ox,oy]=toW(o.u,o.v),R=o.k==='maple'?40:ITEMS[o.k].r;if(Math.hypot(x-ox,y-oy)<R+8)return o;}
  return null;
}
function hitFish(x,y){for(const f of fish){const[fx,fy]=toW(f.u,f.v);if(Math.hypot(x-fx,y-fy)<f.len*.36)return f;}return null;}
function place(k,x,y){
  if(KOI[k]){
    if(depth(x,y)<.15){toast('錦鯉要放在水裡');return;}
    if(fish.length>=24){toast('池塘已經很熱鬧了，先讓幾條魚離開吧');return;}
    addFish(k,Math.random()*1e9|0,[x,y]);ripple(x,y,1.2);plop();save();syncUI();return;
  }
  if(!zoneOK(k,x,y)){toast(ITEMS[k].name+(ITEMS[k].zone==='water'?'要放在水面上':'要放在岸上'));return;}
  if(items.length>=140){toast('庭園已經擺滿了，先移除一些吧');return;}
  const[u,v]=toUV(x,y);items.push({k,u,v,s:Math.random()*1e6|0,b:Date.now(),b0:T,grow:0});
  if(depth(x,y)>0){ripple(x,y,1);plop();}else tok();
  save();syncUI();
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
    if(!zoneOK(p.obj.k,ox,oy)){p.obj.u=p.ou;p.obj.v=p.ov;toast(ITEMS[p.obj.k].name+(ITEMS[p.obj.k].zone==='water'?'要放在水面上':'要放在岸上'));}
    else{if(depth(ox,oy)>0){ripple(ox,oy,1);plop();}else tok();save();}
    return;}
  if(p.moved)return;
  if(tool!=='hand'){place(tool,x,y);return;}
  if(p.obj){sel=sel===p.obj?null:p.obj;return;}
  const f=hitFish(x,y);
  if(f&&depth(x,y)>0){sel=sel===f?null:f;ripple(x,y,.7);return;}
  sel=null;
  if(depth(x,y)>.02){
    ripple(x,y,1.5,true);plop();const[u,v]=toUV(x,y);
    const idx=clamp(Math.round((u*.5+.5)*6+(.5-v*.5)*4),0,SCALE.length-1);tone(SCALE[idx],.13,2.6);
    for(const q of fish){const[fx,fy]=toW(q.u,q.v);if(Math.hypot(fx-x,fy-y)<80){q.boost=1;q.a=Math.atan2(fy-y,fx-x);}}
  }
}
cv.addEventListener('pointerup',up);
cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(pts.size===0)hold=false;cancelPtr();});
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,cam.z*Math.exp(-e.deltaY*.0016));},{passive:false});
}
$('bZoom').addEventListener('click',()=>{if(cam.z>1.05)zoomAt(vw/2,vh/2,1);else{cam.z=1.9;cam.x=P.cx-W/3.8;cam.y=P.cy-H/3.8;clampCam();syncUI();}});
$('remove').addEventListener('click',()=>{
  if(!sel)return;if(sel.len){freeSlot(sel);fish=fish.filter(f=>f!==sel);}else{items=items.filter(o=>o!==sel);}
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
function buildTray(){
  const tray=$('tray');const defs=[['hand','觸碰']].concat(Object.keys(KOI).map(k=>[k,KOI[k].name]),[[null]],Object.keys(ITEMS).map(k=>[k,ITEMS[k].name]));
  defs.forEach((d,i)=>{
    if(!d[0]){const s=document.createElement('div');s.className='sep';tray.appendChild(s);return;}
    if(i===1){const s=document.createElement('div');s.className='sep';tray.appendChild(s);}
    const b=document.createElement('button');b.className='chip';b.dataset.k=d[0];b.setAttribute('aria-pressed',d[0]===tool);
    const c=document.createElement('canvas');c.width=c.height=132;const x=c.getContext('2d');x.scale(1.5,1.5);icon(x,d[0]);
    const l=document.createElement('span');l.textContent=d[1];b.append(c,l);
    b.addEventListener('click',()=>{tool=tool===d[0]?'hand':d[0];sel=null;syncUI();audio();
      if(tool!=='hand')toast('點畫面擺放'+d[1]+'，再點一次圖示回到觸碰',2000);});
    tray.appendChild(b);
  });
}
function icon(c,k){
  c.translate(44,44);
  if(k==='hand'){for(let i=0;i<3;i++){c.strokeStyle='rgba(243,239,228,'+(.9-i*.28)+')';c.lineWidth=3;c.beginPath();c.ellipse(0,2,9+i*11,7+i*8,0,0,TAU);c.stroke();}return;}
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
  $('count').textContent=fish.length+' 尾錦鯉';$('bZoom').setAttribute('aria-pressed',cam.z>1.05);
}
$('bNight').addEventListener('click',()=>{nightOn=!nightOn;audio();save();syncUI();});
$('bSound').addEventListener('click',()=>{muted=!muted;audio();if(master)master.gain.value=muted?0:1;save();syncUI();});
$('bReset').addEventListener('click',()=>$('dialog').classList.add('on'));
$('dNo').addEventListener('click',()=>$('dialog').classList.remove('on'));
$('dYes').addEventListener('click',()=>{$('dialog').classList.remove('on');apply(starter());if(master)master.gain.value=1;save();});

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

/* ---------- 每一幀 ---------- */
let last=0;
function frame(ms){
  const now=ms/1000,raw=last?now-last:.016;last=now;const dt=Math.min(.05,raw);T+=dt;tReal+=raw;
  const c0=performance.now();
  night+=clamp((nightOn?1:0)-night,-dt*.9,dt*.9);
  for(let i=0;i<fish.length;i++)stepFish(fish[i],dt);
  for(let i=0;i<items.length;i++){const o=items[i];if(o.grow<1)o.grow=Math.min(1,o.grow+dt*2.2);}
  while(ripples.length&&T-ripples[0].t>=8)ripples.shift();
  if(fish.length&&Math.random()<dt*.22){const f=fish[Math.random()*fish.length|0];ripple(P.cx+f.u*P.rx,P.cy+f.v*P.ry,.5);}
  if(!reduce&&leaves.length<26)for(let i=0;i<items.length;i++){const o=items[i];if(o.k!=='maple'||leaves.length>=26||Math.random()>=dt*.5)continue;const a=Math.random()*TAU,d=Math.random()*120;
    leaves.push({x:P.cx+o.u*P.rx+Math.cos(a)*d,y:P.cy+o.v*P.ry+Math.sin(a)*d,vx:22+Math.random()*26,vy:14+Math.random()*20,r:Math.random()*TAU,t:T,life:9+Math.random()*10,c:Math.random()*3|0,land:2+Math.random()*3,wet:0});}
  for(let i=leaves.length-1;i>=0;i--){const l=leaves[i],age=T-l.t;if(age>=l.life){leaves.splice(i,1);continue;}
    if(age<l.land){l.x+=(l.vx+Math.sin(T*2+l.r)*18)*dt;l.y+=l.vy*dt;l.r+=dt*1.5;}
    else if(depth(l.x,l.y)>0){l.x+=Math.sin(T*.4+l.r)*4*dt;l.y+=Math.cos(T*.3+l.r)*3*dt;l.r+=dt*.1;if(!l.wet){l.wet=1;ripple(l.x,l.y,.35);}}}
  if(night>.3&&flies.length<16)flies.push({x:Math.random()*W,y:Math.random()*H,p:Math.random()*9,a:Math.random()*TAU});
  if(night<.05)flies.length=0;
  for(let i=0;i<flies.length;i++){const f=flies[i];f.a+=(Math.random()-.5)*dt*4;f.x+=Math.cos(f.a)*26*dt;f.y+=Math.sin(f.a)*26*dt;
    if(f.x<0||f.x>W||f.y<0||f.y>H)f.a=Math.atan2(P.cy-f.y,P.cx-f.x);}
  if(night>.6&&(cricketTimer-=dt)<0){cricketTimer=1.2+Math.random()*3;cricket();}

  const list=sorted();
  if(gl){if(!glLost)drawGL(list);}else draw2D(list);

  // 選取圈與移除鈕（用網頁元素，不佔繪圖）
  const rm=$('remove'),ring=$('ring');
  if(sel&&(items.includes(sel)||fish.includes(sel))){const x=P.cx+sel.u*P.rx,y=P.cy+sel.v*P.ry,R=sel.len?sel.len*.55:(sel.k==='maple'?150:ITEMS[sel.k].r)+12,k=sc*cam.z,d=R*2*k;
    ring.style.display='block';ring.style.width=ring.style.height=d+'px';ring.style.transform='translate('+((x-cam.x)*k-d/2)+'px,'+((y-cam.y)*k-d/2)+'px)';
    rm.style.display='block';rm.style.left=clamp((x-cam.x)*k,50,vw-50)+'px';rm.style.top=clamp((y-cam.y-Math.min(R,80))*k-8,100,vh-150)+'px';
  }else if(sel!==null||rm.style.display!=='none'){rm.style.display='none';ring.style.display='none';sel=null;}

  // 量測：每幀間隔與本幀運算時間
  sCpu[si]=performance.now()-c0;sDt[si]=raw*1000;si=(si+1)%NS;if(sFill<NS)sFill++;
  if(fpsOn&&si%30===0)fpsText();
  // 自動畫質：連續兩段平均低於約 48fps 就降一檔
  if(qMode==='auto'&&gl&&tReal>3&&raw<.25){aAcc+=raw;aCnt++;
    if(aCnt>=120){const avg=aAcc/aCnt;aAcc=aCnt=0;
      if(avg>.021){if(++strikes>=2&&tier<2){tier++;strikes=0;saveQ();resize();}}else{strikes=0;if(tReal>12)saveQ();}}}
  requestAnimationFrame(frame);
}

/* ---------- 啟動 ---------- */
if(!initGL()){g2=cv.getContext('2d');buildAtlas();}
bindInput();
resize();buildTray();
apply(load()||starter());
showFps();
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(resize,120);});
setTimeout(()=>toast('點水面會起漣漪，錦鯉會游過來。雙指可以拉近看',4200),700);
requestAnimationFrame(frame);
})();
