(function(){
'use strict';
const TAU=Math.PI*2;
const cv=document.getElementById('scene'), g=cv.getContext('2d');
const glc=document.getElementById('water');
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
// 手機降載；上次載入若沒撐過幾秒就當掉，這次自動改用輕量畫面
const mobile=matchMedia('(pointer: coarse)').matches||Math.min(screen.width,screen.height)<700;
let lite=location.hash==='#lite';
try{if(localStorage.getItem('pondgarden.boot'))lite=true;localStorage.setItem('pondgarden.boot','1');}catch(e){}
setTimeout(()=>{try{localStorage.removeItem('pondgarden.boot');}catch(e){}},6000);

/* ---------- 世界與池塘 ---------- */
let vw=0,vh=0,dpr=1,sc=1,W=1000,H=1500,P={cx:500,cy:700,rx:430,ry:560};
function blob(a){return 1+0.07*Math.sin(2*a+1.1)+0.05*Math.sin(3*a+2.3)+0.03*Math.sin(5*a+0.4);}
// 深度：>0 在水裡（1 為池心），<0 在岸上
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
let items=[],fish=[],ripples=[],leaves=[],flies=[];
let night=0,nightOn=false,muted=false,tool='hand',sel=null,T=0;
const cam={x:0,y:0,z:1};
function clampCam(){cam.z=clamp(cam.z,1,2.8);cam.x=clamp(cam.x,0,W-W/cam.z);cam.y=clamp(cam.y,0,H-H/cam.z);}
function worldT(c,k){const m=k*cam.z;c.setTransform(m,0,0,m,-cam.x*m,-cam.y*m);}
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
  items=d.items.filter(o=>ITEMS[o.k]).map(o=>({k:o.k,u:o.u,v:o.v,s:o.s||1,b:o.b||0,b0:-99,grow:1}));
  fish=[];d.fish.forEach(f=>{if(KOI[f.k])addFish(f.k,f.s,null);});
  nightOn=!!d.night;night=nightOn?1:0;muted=!!d.muted;sel=null;syncUI();
}

/* ---------- 魚 ---------- */
function addFish(k,seed,at){
  const r=rng(seed||Math.random()*1e9|0);let x,y,n=0;
  if(at){x=at[0];y=at[1];}else do{const a=r()*TAU,d=r()*.6;x=P.cx+Math.cos(a)*P.rx*d;y=P.cy+Math.sin(a)*P.ry*d;}while(depth(x,y)<.25&&++n<20);
  const [u,v]=toUV(x,y);
  const spots=[];const ns=KOI[k].spots.length?3+(r()*3|0):0;
  for(let i=0;i<ns;i++)spots.push({t:.04+r()*.8,o:(r()-.5)*1.3,r:.8+r()*1.0,c:r()*KOI[k].spots.length|0,a:r()*3,e:.5+r()*.7});
  if(k==='showa')spots.push({t:.02,o:.5,r:.7,c:1,a:1,e:.8});
  fish.push({k,s:seed,u,v,a:r()*TAU,sp:28+r()*18,len:150+r()*60,ph:r()*9,wn:r()*100,spots,born:at?T:-9,boost:0});
}
function stepFish(f,dt){
  let [x,y]=toW(f.u,f.v);
  f.wn+=dt*.35;let turn=(Math.sin(f.wn*1.3+f.ph)+Math.sin(f.wn*.7+f.ph*2))*.32;
  let tx=null,ty=null,best=1e9;
  for(const r of ripples){if(!r.lure||T-r.t>7)continue;const d=Math.hypot(r.x-x,r.y-y);if(d<best&&d<560){best=d;tx=r.x;ty=r.y;}}
  let want=null;
  if(tx!==null&&best>50){want=Math.atan2(ty-y,tx-x);}
  const dp=depth(x,y);
  if(dp<.22){want=Math.atan2(P.cy-y,P.cx-x);}
  if(want!==null){let d=((want-f.a+Math.PI*3)%TAU)-Math.PI;turn+=clamp(d,-1,1)*(dp<.22?2.4:1.4);}
  f.a+=turn*dt;f.tr=lerp(f.tr||0,clamp(turn,-1.6,1.6),Math.min(1,dt*3));
  f.boost=Math.max(0,f.boost-dt*1.2);
  const lure=tx!==null&&best>50?1.6:1;
  const v=f.sp*(lure+f.boost*3)*(tx!==null&&best<=50?.35:1);
  f.v_=v;x+=Math.cos(f.a)*v*dt;y+=Math.sin(f.a)*v*dt;
  f.ph+=dt*(2+v*.04);
  [f.u,f.v]=toUV(x,y);
}
const WD=[.52,.82,.95,1,1,.98,.94,.87,.78,.67,.55,.43,.33,.25,.2],FN=14,HW=.124;
function spine(f,len){
  const amp=.042+Math.min(.03,(f.v_||30)*.0004),pts=[];
  for(let i=0;i<=FN;i++){const t=i/FN;pts.push([len*.42-t*len*.8,Math.sin(f.ph-t*3.6)*amp*len*Math.pow(t,1.3)+(f.tr||0)*len*.1*t*t]);}
  return pts;
}
function bodyPath(c,pts,hw){
  c.beginPath();c.moveTo(pts[0][0],pts[0][1]-WD[0]*hw);
  for(let i=1;i<=FN;i++)c.lineTo(pts[i][0],pts[i][1]-WD[i]*hw);
  for(let i=FN;i>=0;i--)c.lineTo(pts[i][0],pts[i][1]+WD[i]*hw);
  c.bezierCurveTo(pts[0][0]+hw*.75,pts[0][1]+WD[0]*hw*.8,pts[0][0]+hw*.75,pts[0][1]-WD[0]*hw*.8,pts[0][0],pts[0][1]-WD[0]*hw);
  c.closePath();
}
function tailGeom(f,pts,len){
  const b=pts[FN],tr=f.tr||0,sw=Math.sin(f.ph-4.3)*len*.1+tr*len*.05,sw2=Math.sin(f.ph-5.2)*len*.15+tr*len*.11,w=WD[FN]*len*HW;
  return{b,w,up:[b[0]-len*.37,b[1]-len*.15+sw2],mid:[b[0]-len*.23,b[1]+sw*.95],lo:[b[0]-len*.37,b[1]+len*.15+sw2],sw};
}
function tailPath(c,t,len){
  c.beginPath();c.moveTo(t.b[0]+len*.03,t.b[1]-t.w);
  c.quadraticCurveTo(t.b[0]-len*.12,t.b[1]-len*.1+t.sw*.5,t.up[0],t.up[1]);
  c.quadraticCurveTo(t.mid[0]+len*.02,(t.up[1]+t.mid[1])/2,t.mid[0],t.mid[1]);
  c.quadraticCurveTo(t.mid[0]+len*.02,(t.lo[1]+t.mid[1])/2,t.lo[0],t.lo[1]);
  c.quadraticCurveTo(t.b[0]-len*.12,t.b[1]+len*.1+t.sw*.5,t.b[0]+len*.03,t.b[1]+t.w);c.closePath();
}
function finPath(c,L){c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-L*.3,-L*.5,-L,-L*.2);c.quadraticCurveTo(-L*1.02,L*.12,-L*.72,L*.3);c.quadraticCurveTo(-L*.3,L*.22,0,0);c.closePath();}
function fins(c,f,pts,len,cb){
  for(const d of[[3,.22,1.0,.16],[8,.125,.75,.1]])for(const sgn of[-1,1]){
    const p=pts[d[0]],hw=WD[d[0]]*len*HW;c.save();c.translate(p[0],p[1]+sgn*hw*.85);c.scale(1,sgn);
    c.rotate(-(d[2]+Math.sin(f.ph*.8+d[0])*d[3])*-1);cb(len*d[1]);c.restore();}
}
let scalePat=null;
function scales(c){
  if(scalePat)return scalePat;const s=document.createElement('canvas');s.width=12;s.height=10;const x=s.getContext('2d');
  for(const o of[[0,0],[12,0],[6,5],[0,10],[12,10],[-6,5],[18,5]]){
    x.strokeStyle='rgba(0,28,40,.5)';x.lineWidth=1;x.beginPath();x.arc(o[0]+3,o[1],5.2,2.2,4.08);x.stroke();
    x.strokeStyle='rgba(255,255,255,.55)';x.beginPath();x.arc(o[0]+4.2,o[1],5.2,2.4,3.9);x.stroke();}
  return scalePat=c.createPattern(s,'repeat');
}
function drawFish(c,f,x,y,sil){
  const K=KOI[f.k],len=f.len*clamp((T-f.born)/.6,0.2,1),hw=len*HW;
  c.save();c.translate(x,y);c.rotate(f.a);
  const pts=spine(f,len),tl=tailGeom(f,pts,len);
  if(sil){bodyPath(c,pts,hw);c.fill();tailPath(c,tl,len);c.fill();fins(c,f,pts,len,L=>{finPath(c,L);c.fill();});c.restore();return;}
  // 鰭
  c.lineWidth=Math.max(.6,len*.005);
  const tg=c.createLinearGradient(tl.b[0],tl.b[1],tl.b[0]-len*.36,tl.b[1]+tl.sw);tg.addColorStop(0,K.finB);tg.addColorStop(.35,K.fin);tg.addColorStop(1,K.fin);
  tailPath(c,tl,len);c.fillStyle=tg;c.fill();
  c.strokeStyle=K.ray;c.beginPath();
  for(let i=0;i<=8;i++){const t=i/8,e=t<.5?[lerp(tl.up[0],tl.mid[0],t*2),lerp(tl.up[1],tl.mid[1],t*2)]:[lerp(tl.mid[0],tl.lo[0],t*2-1),lerp(tl.mid[1],tl.lo[1],t*2-1)];
    c.moveTo(tl.b[0],tl.b[1]+(t-.5)*tl.w*1.6);c.lineTo(lerp(tl.b[0],e[0],.94),lerp(tl.b[1],e[1],.94));}
  c.stroke();
  fins(c,f,pts,len,L=>{const fg=c.createLinearGradient(0,0,-L,0);fg.addColorStop(0,K.finB);fg.addColorStop(.45,K.fin);fg.addColorStop(1,K.fin);finPath(c,L);c.fillStyle=fg;c.fill();c.strokeStyle=K.ray;c.beginPath();
    for(let i=0;i<5;i++){const t=i/4;c.moveTo(0,0);c.lineTo(-L*(.9-.12*t),lerp(-L*.2,L*.26,t));}c.stroke();});
  // 身體
  bodyPath(c,pts,hw);c.save();c.clip();
  c.fillStyle=K.base;c.fillRect(-len,-len,len*2,len*2);
  for(const s of f.spots){const i=Math.min(FN,s.t*FN|0),p=pts[i];c.fillStyle=K.spots[s.c];
    c.beginPath();c.ellipse(p[0],p[1]+s.o*hw*.7,s.r*len*.085,s.r*len*.085*s.e,s.a,0,TAU);c.fill();
    c.beginPath();c.ellipse(p[0]-s.r*len*.05,p[1]+s.o*hw*.7+Math.sin(s.a*3)*hw*.4,s.r*len*.06,s.r*len*.05,s.a+1,0,TAU);c.fill();}
  // 鱗片（頭部不畫）
  c.save();c.scale(len/150,len/150);c.globalAlpha=K.metal?.85:.68;c.fillStyle=scales(c);c.fillRect(-150,-60,150+pts[2][0]*150/len,120);c.restore();
  // 立體感：邊緣壓暗、背脊提亮
  const lx=(-Math.cos(f.a)-Math.sin(f.a))*.7*hw*.26,ly=(Math.sin(f.a)-Math.cos(f.a))*.7*hw*.26;
  c.lineJoin='round';c.strokeStyle='rgba(0,26,38,.36)';c.lineWidth=hw*1.05;bodyPath(c,pts,hw);c.stroke();
  c.strokeStyle='rgba(0,20,30,.22)';c.lineWidth=hw*.45;c.stroke();
  c.lineCap='round';
  c.strokeStyle='rgba(0,22,32,.16)';c.lineWidth=hw*.7;c.beginPath();for(let i=1;i<=12;i++){const p=pts[i];i===1?c.moveTo(p[0]-lx*2.4,p[1]-ly*2.4):c.lineTo(p[0]-lx*2.4,p[1]-ly*2.4);}c.stroke();
  c.strokeStyle=K.metal?'rgba(255,255,255,.4)':'rgba(255,255,255,.24)';c.lineWidth=hw*.7;
  c.beginPath();for(let i=0;i<=11;i++){const p=pts[i];i===0?c.moveTo(p[0]+lx,p[1]+ly):c.lineTo(p[0]+lx,p[1]+ly);}c.stroke();
  c.strokeStyle=K.metal?'rgba(255,255,255,.55)':'rgba(255,255,255,.22)';c.lineWidth=hw*.2;c.stroke();
  c.restore();
  // 背鰭
  c.strokeStyle=f.k==='ogon'?'rgba(150,95,10,.45)':f.k==='showa'?'rgba(20,20,24,.5)':'rgba(120,130,140,.4)';c.lineWidth=len*.02;c.lineCap='round';
  c.beginPath();for(let i=4;i<=9;i++){const p=pts[i];i===4?c.moveTo(p[0],p[1]):c.lineTo(p[0],p[1]);}c.stroke();
  // 眼睛
  for(const sgn of[-1,1]){const ex=pts[1][0]+len*.012,ey=pts[1][1]+sgn*WD[1]*hw*.74;
    c.fillStyle='#15171a';c.beginPath();c.arc(ex,ey,len*.013,0,TAU);c.fill();
    c.fillStyle='rgba(255,255,255,.8)';c.beginPath();c.arc(ex+len*.004,ey-len*.004,len*.004,0,TAU);c.fill();}
  c.restore();
}

/* ---------- 物件繪製（共用於場景與圖示） ---------- */
function shadow(c,r,ox,oy,a){const gr=c.createRadialGradient(ox,oy,r*.3,ox,oy,r*1.15);gr.addColorStop(0,'rgba(8,26,18,'+a+')');gr.addColorStop(1,'rgba(8,26,18,0)');c.fillStyle=gr;c.beginPath();c.arc(ox,oy,r*1.15,0,TAU);c.fill();}
function padR(o){return ITEMS.pad.r*(.85+rng(o.s)()*.5);}
function drawPad(c,o,bloom){
  const r=rng(o.s),R=ITEMS.pad.r*(.85+r()*.5),rot=r()*TAU,notch=.09+r()*.08;
  c.save();c.rotate(rot+Math.sin(T*.5+o.s)*.03);
  const edge=()=>{c.beginPath();c.moveTo(0,0);for(let i=0;i<=56;i++){const a=notch+(TAU-notch*2)*i/56,rr=R*(1+.016*Math.sin(a*7+o.s)+.011*Math.sin(a*13+1));c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}c.closePath();};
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
  // 水珠
  for(let i=0;i<2;i++){const a=r()*TAU,d=R*(.3+r()*.4),dx=Math.cos(a)*d,dy=Math.sin(a)*d,dr=2+r()*2.5;
    c.fillStyle='rgba(20,80,50,.25)';c.beginPath();c.arc(dx+1,dy+1.5,dr,0,TAU);c.fill();
    c.fillStyle='rgba(235,255,240,.55)';c.beginPath();c.arc(dx,dy,dr,0,TAU);c.fill();
    c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(dx-dr*.3,dy-dr*.3,dr*.35,0,TAU);c.fill();}
  if(bloom!==undefined){
    const open=lerp(.3,1,bloom),pr=R*.56;
    c.save();c.translate(R*.08,-R*.04);
    shadow(c,pr*.8*open,5,8,.3);
    const rings=[[10,1,0,'#f07fa6','#fbd3df'],[9,.78,.31,'#f596b6','#fde3ea'],[7,.55,.1,'#f9b9cd','#fff3f1'],[5,.32,.4,'#fcd5df','#fffaf3']];
    for(const rg of rings){const rr=pr*rg[1]*open;
      for(let i=0;i<rg[0];i++){c.save();c.rotate(i/rg[0]*TAU+rg[2]);
        const pg=c.createLinearGradient(rr*.15,0,rr,0);pg.addColorStop(0,rg[4]);pg.addColorStop(1,rg[3]);
        c.fillStyle=pg;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(rr*.3,-rr*.38,rr*.75,-rr*.3,rr,0);c.bezierCurveTo(rr*.75,rr*.3,rr*.3,rr*.38,0,0);c.fill();
        c.strokeStyle='rgba(190,70,120,.22)';c.lineWidth=.8;c.stroke();
        c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(rr*.2,0);c.lineTo(rr*.85,0);c.stroke();c.restore();}}
    const cr=pr*.13*open+2;c.fillStyle='#e9b93a';c.beginPath();c.arc(0,0,cr,0,TAU);c.fill();
    c.fillStyle='#fbe48a';for(let i=0;i<9;i++){const a=i/9*TAU;c.beginPath();c.arc(Math.cos(a)*cr*.95,Math.sin(a)*cr*.95,cr*.22,0,TAU);c.fill();}
    c.restore();
  }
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
function drawRock(c,o){stone(c,ITEMS.rock.r,o.s,true);}
function drawStep(c,o){
  const R=ITEMS.step.r,r=rng(o.s+9);c.save();c.rotate(r()*TAU);
  c.save();c.translate(5,8);c.fillStyle='rgba(8,26,20,.22)';stoneShape(c,R*1.05,o.s,true);c.fill();c.fillStyle='rgba(8,26,20,.22)';stoneShape(c,R*.98,o.s,true);c.fill();c.restore();
  const gr=c.createLinearGradient(-R,-R,R,R);gr.addColorStop(0,'#d2d0c4');gr.addColorStop(.5,'#b3b2a6');gr.addColorStop(1,'#8d8f85');
  c.fillStyle=gr;stoneShape(c,R,o.s,true);c.fill();c.save();c.clip();
  for(let i=0;i<34;i++){c.fillStyle=r()<.6?'rgba(60,70,62,.14)':'rgba(255,255,248,.2)';c.beginPath();c.arc((r()-.5)*R*1.8,(r()-.5)*R*1.5,.8+r()*2.6,0,TAU);c.fill();}
  c.strokeStyle='rgba(255,255,250,.3)';c.lineWidth=3;c.translate(-1.5,-2);stoneShape(c,R,o.s,true);c.stroke();
  c.restore();c.restore();
}
function drawMoss(c,o){
  const R=ITEMS.moss.r,r=rng(o.s+3);shadow(c,R,9,14,.42);
  const cols=['#2f6a2e','#3b7b33','#4a8d39','#5c9e41','#72b04b','#8bc257'];
  for(let i=0;i<26;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.62,rr=R*(.2+r()*.2),li=Math.min(5,i/4.4|0),x=Math.cos(a)*d-i*.35,y=Math.sin(a)*d-i*.45;
    const gr=c.createRadialGradient(x-rr*.3,y-rr*.35,rr*.1,x,y,rr);gr.addColorStop(0,cols[Math.min(5,li+1)]);gr.addColorStop(1,cols[Math.max(0,li-1)]);
    c.fillStyle=gr;c.beginPath();c.arc(x,y,rr,0,TAU);c.fill();}
  for(let i=0;i<70;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.72;c.fillStyle=r()<.6?'rgba(205,235,140,.4)':'rgba(30,80,35,.35)';c.beginPath();c.arc(Math.cos(a)*d-R*.1,Math.sin(a)*d-R*.14,.8+r()*1.8,0,TAU);c.fill();}
}
function drawFlower(c,o){
  const R=ITEMS.flower.r,r=rng(o.s+7);
  const pal=[['#c3a8f5','#8565d6','#5a3fb0'],['#ffd0de','#f089ac','#d45c86'],['#fffdf5','#f3e4c0','#dcc48f'],['#ffe78f','#f4b63a','#d68f1a']][o.s%4];
  shadow(c,R*.85,7,11,.34);c.lineCap='round';
  for(let i=0;i<22;i++){const a=r()*TAU,l=R*(.5+r()*.55),ex=Math.cos(a)*l,ey=Math.sin(a)*l,mx=Math.cos(a+.45)*l*.5,my=Math.sin(a+.45)*l*.5;
    c.strokeStyle=['#2f6d33','#3f8339','#55993f','#6aac48'][i%4];c.lineWidth=5.5-r()*2;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();
    c.strokeStyle='rgba(190,230,130,.3)';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();}
  for(let i=0;i<7;i++){const a=r()*TAU,d=R*(.12+r()*.62),x=Math.cos(a)*d,y=Math.sin(a)*d,pr=6+r()*3.5,sway=Math.sin(T*1.1+i+o.s)*.08;
    c.fillStyle='rgba(10,40,20,.22)';c.beginPath();c.arc(x+2.5,y+4,pr*1.1,0,TAU);c.fill();
    c.save();c.translate(x,y);c.rotate(r()*TAU+sway);
    for(let p=0;p<5;p++){c.rotate(TAU/5);const pg=c.createLinearGradient(0,0,pr*1.5,0);pg.addColorStop(0,pal[2]);pg.addColorStop(.45,pal[1]);pg.addColorStop(1,pal[0]);
      c.fillStyle=pg;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(pr*.5,-pr*.75,pr*1.4,-pr*.55,pr*1.5,0);c.bezierCurveTo(pr*1.4,pr*.55,pr*.5,pr*.75,0,0);c.fill();}
    c.fillStyle='#f6d66a';c.beginPath();c.arc(0,0,pr*.3,0,TAU);c.fill();c.fillStyle='#fff3c0';c.beginPath();c.arc(-pr*.08,-pr*.08,pr*.13,0,TAU);c.fill();c.restore();}
}
function drawLantern(c,o){
  const R=ITEMS.lantern.r;shadow(c,R*1.15,11,17,.5);
  // 基座
  c.fillStyle='#6f746e';c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU;c.lineTo(Math.cos(a)*R*.78,Math.sin(a)*R*.78);}c.closePath();c.fill();
  const glow=.5+night*.5;
  c.fillStyle='rgba(255,200,100,'+glow+')';c.beginPath();c.arc(0,0,R*.6,0,TAU);c.fill();
  for(let i=0;i<6;i++){const a=i/6*TAU+.52,b=a+TAU/6,m=a+TAU/12,sh=.5+.5*Math.cos(m+2.5);
    const gr=c.createLinearGradient(0,0,Math.cos(m)*R,Math.sin(m)*R);const v=110+sh*84|0;
    gr.addColorStop(0,'rgb('+(v+22)+','+(v+24)+','+(v+16)+')');gr.addColorStop(1,'rgb('+(v-18)+','+(v-12)+','+(v-16)+')');
    c.fillStyle=gr;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*R,Math.sin(a)*R);c.quadraticCurveTo(Math.cos(m)*R*.9,Math.sin(m)*R*.9,Math.cos(b)*R,Math.sin(b)*R);c.closePath();c.fill();
    c.strokeStyle='rgba(40,46,42,.45)';c.lineWidth=1.1;c.stroke();}
  const r=rng(o.s+1);for(let i=0;i<40;i++){const a=r()*TAU,d=Math.sqrt(r())*R*.9;c.fillStyle=r()<.5?'rgba(40,48,44,.14)':'rgba(255,255,248,.14)';c.beginPath();c.arc(Math.cos(a)*d,Math.sin(a)*d,.8+r()*1.8,0,TAU);c.fill();}
  const mg=c.createRadialGradient(R*.4,R*.42,0,R*.4,R*.42,R*.5);mg.addColorStop(0,'rgba(96,150,62,.8)');mg.addColorStop(1,'rgba(96,150,62,0)');c.fillStyle=mg;c.beginPath();c.arc(R*.4,R*.42,R*.5,0,TAU);c.fill();
  c.fillStyle='rgba(20,30,26,.3)';c.beginPath();c.arc(2,3,R*.22,0,TAU);c.fill();
  const fg=c.createRadialGradient(-R*.06,-R*.07,1,0,0,R*.2);fg.addColorStop(0,'#e6e7df');fg.addColorStop(1,'#8f948c');c.fillStyle=fg;c.beginPath();c.arc(0,0,R*.2,0,TAU);c.fill();
}
const mapleCache={};
function leaf(c,sz){c.beginPath();for(let k=0;k<7;k++){const b=k/7*TAU,l=sz*(k===0?1.15:k===3||k===4?.7:1);c.lineTo(Math.cos(b)*l,Math.sin(b)*l);c.lineTo(Math.cos(b+TAU/14)*sz*.36,Math.sin(b+TAU/14)*sz*.36);}c.closePath();}
function mapleSprite(seed){
  if(mapleCache[seed])return mapleCache[seed];
  const R=150,s=document.createElement('canvas');s.width=s.height=R*2+60;const c=s.getContext('2d');c.translate(R+30,R+30);
  const r=rng(seed+13),layers=[['#5e1414','#761a17','#8a1f1a'],['#a52620','#be3220','#cf4024'],['#dd5529','#ea6f2f','#f28e3c','#f6a94e']];
  layers.forEach((cols,li)=>{const n=li===0?150:li===1?170:120,off=(2-li)*7;
    for(let i=0;i<n;i++){const a=r()*TAU,d=Math.pow(r(),.62)*R*(.9-li*.06),x=Math.cos(a)*d+off-li*4,y=Math.sin(a)*d+off*1.3-li*5,sz=9+r()*8;
      c.save();c.translate(x,y);c.rotate(r()*TAU);c.fillStyle=cols[r()*cols.length|0];c.globalAlpha=li===0?.95:.92;leaf(c,sz);c.fill();
      if(li===2){c.strokeStyle='rgba(255,225,170,.35)';c.lineWidth=.7;c.beginPath();c.moveTo(-sz*.5,0);c.lineTo(sz,0);c.stroke();}
      c.restore();}});
  return mapleCache[seed]=s;
}
function drawMaple(c,o,icon){
  const sp=mapleSprite(icon?1:o.s%5),R=150,sw=icon?0:Math.sin(T*.6+o.s)*3,r=rng(o.s);
  shadow(c,R*.95,34,46,.34);
  c.strokeStyle='#3d2a20';c.lineCap='round';
  for(let i=0;i<6;i++){const a=r()*TAU;c.lineWidth=8-i*.6;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a+.3)*R*.3,Math.sin(a+.3)*R*.3,Math.cos(a)*R*.62,Math.sin(a)*R*.62);c.stroke();}
  c.fillStyle='#4a3326';c.beginPath();c.arc(0,0,14,0,TAU);c.fill();
  c.drawImage(sp,-R-30+sw,-R-30+sw*.5);
}
function drawItem(c,o,icon){
  switch(o.k){
    case 'pad':drawPad(c,o);break;
    case 'lotus':drawPad(c,o,icon?1:clamp((T-o.b0)/18,0,1));break;
    case 'rock':drawRock(c,o);break;case 'step':drawStep(c,o);break;
    case 'moss':drawMoss(c,o);break;case 'flower':drawFlower(c,o);break;
    case 'lantern':drawLantern(c,o);break;case 'maple':drawMaple(c,o,icon);break;
  }
}

/* ---------- 靜態底圖 ---------- */
let ground=null,gdpr=1,fishC=null,fc=null,shC=null,sx=null,fres=1;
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
function resize(){
  vw=innerWidth;vh=innerHeight;dpr=Math.min(lite?1.5:2,devicePixelRatio||1);
  cv.width=glc.width=Math.round(vw*dpr);cv.height=glc.height=Math.round(vh*dpr);
  sc=Math.min(vw/1000,vh/1500);W=vw/sc;H=vh/sc;
  P.cx=W/2;P.cy=H*.46;P.rx=Math.min(W*.43,900);P.ry=Math.min(H*.3,560);
  fres=lite?1:Math.min(dpr,mobile?1.25:1.5);gdpr=lite?dpr:Math.min(dpr*(mobile?1.25:1.7),4096/Math.max(vw,vh),Math.sqrt((mobile?2.4e6:6.5e6)/(vw*vh)));clampCam();
  fishC=document.createElement('canvas');fishC.width=Math.round(vw*fres);fishC.height=Math.round(vh*fres);fc=fishC.getContext('2d');
  shC=document.createElement('canvas');shC.width=Math.ceil(fishC.width/5);shC.height=Math.ceil(fishC.height/5);sx=shC.getContext('2d');
  buildGround();scalePat=null;
  if(gl){gl.viewport(0,0,glc.width,glc.height);upload(texG,ground,false);}
}

/* ---------- 水面著色器 ---------- */
let gl=null,prog=null,texG,texF,texM,U={};
const FS=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;uniform sampler2D uG,uF;uniform vec2 uW,uCam,uView,uMoon;uniform vec4 uP;uniform float uT,uN;uniform vec4 uR[10];
float caus(vec2 uv,float time){
  vec2 p=mod(uv*6.28318,6.28318)-250.0;vec2 i=p;float c=1.0;
  for(int n=0;n<4;n++){float t=time*(1.0-(3.5/float(n+1)));
    i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
    c+=1.0/length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}
  c/=4.0;c=1.17-pow(c,1.4);return pow(abs(c),8.0);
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
    vec3 bed=texture2D(uG,(wp+off)/uW).rgb;vec4 f=texture2D(uF,v+off/uView);
    vec3 w=f.rgb+bed*(1.0-f.a);
    float dep=smoothstep(0.0,.3,d);
    w=mix(w,vec3(.13,.40,.43),.16*smoothstep(0.0,.6,d));
    w*=1.0-.30*exp(-d*16.0);
    float c1=caus(wp/560.0+off*.0016,t*.32);
    float c2=caus(wp/900.0-off*.001+vec2(.37,.11),t*.21+4.0);
    w+=vec3(.80,.98,.90)*(c1*.42+c2*.24)*(.25+.75*dep)*(1.0-uN*.7);
    w+=vec3(1.0,1.0,.97)*max(hl,0.0)*.28;w-=vec3(.10,.08,.07)*max(-hl,0.0);
    w+=vec3(.9,1.0,1.0)*.006*(off.x+off.y);
    w+=vec3(.95,1.0,.98)*.16*smoothstep(.022,.0,abs(d-.012));
    col=mix(col,w,inW);
  }
  col=col*(1.0-.68*uN)+vec3(.02,.05,.136)*uN;
  if(uN>0.01){vec2 mw=(wp-uMoon)/vec2(120.0,140.0);col+=vec3(.92,.96,1.0)*uN*inW*(exp(-dot(mw,mw)*3.2)*.26+exp(-dot(mw,mw)*.4)*.07);}
  gl_FragColor=vec4(col,1.0);
}`;
function initGL(){
  if(lite)return;
  try{gl=glc.getContext('webgl',{alpha:false,antialias:false,premultipliedAlpha:false})||glc.getContext('experimental-webgl');}catch(e){gl=null;}
  if(!gl)return;
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(s));return null;}return s;};
  const vs=sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'),fs=sh(gl.FRAGMENT_SHADER,FS);
  if(!vs||!fs){gl=null;return;}
  prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){gl=null;return;}
  gl.useProgram(prog);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const mk=u=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return{t,u};};
  texG=mk(0);texF=mk(1);
  for(const n of['uG','uF','uW','uCam','uView','uP','uT','uN','uR','uMoon'])U[n]=gl.getUniformLocation(prog,n);
  gl.uniform1i(U.uG,0);gl.uniform1i(U.uF,1);
  glc.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;});
}
function upload(tx,src,premul){gl.activeTexture(gl.TEXTURE0+tx.u);gl.bindTexture(gl.TEXTURE_2D,tx.t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premul?1:0);
  // 尺寸沒變就只更新內容，避免每一幀都重新配置貼圖記憶體
  if(tx.w===src.width&&tx.h===src.height)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,src);
  else{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);tx.w=src.width;tx.h=src.height;}}
const ripBuf=new Float32Array(40);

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
function sorted(){
  const land=items.filter(o=>ORDER[o.k]!==undefined).sort((a,b)=>ORDER[a.k]-ORDER[b.k]||a.v-b.v);
  return items.filter(o=>ORDER[o.k]===undefined).concat(land);
}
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
$('bZoom').addEventListener('click',()=>{if(cam.z>1.05)zoomAt(vw/2,vh/2,1);else{cam.z=1.9;cam.x=P.cx-W/3.8;cam.y=P.cy-H/3.8;clampCam();syncUI();}});
$('remove').addEventListener('click',()=>{
  if(!sel)return;if(sel.len){fish=fish.filter(f=>f!==sel);}else{items=items.filter(o=>o!==sel);}
  sel=null;save();syncUI();
});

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
  if(KOI[k]){const f={k,a:-.6,len:72,ph:1.2,spots:KOI[k].spots.length?[{t:.1,o:.3,r:1.3,c:0,a:1,e:.8},{t:.42,o:-.4,r:1.4,c:KOI[k].spots.length-1,a:2,e:.7},{t:.7,o:.2,r:1,c:0,a:.4,e:.9}]:[],born:-9,v_:30};const t0=T;T=0;drawFish(c,f,-3,3);T=t0;return;}
  const s={pad:.52,lotus:.5,rock:.62,step:.74,moss:.66,flower:.74,lantern:.74,maple:.24}[k];c.scale(s,s);
  drawItem(c,{k,s:{pad:3,lotus:3,rock:4,step:2,moss:5,flower:5,lantern:1,maple:1}[k],b0:-99},true);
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

/* ---------- 繪製 ---------- */
function frame(ms){
  const now=ms/1000,dt=Math.min(.05,now-(frame.last||now));frame.last=now;T+=dt;
  night+=clamp((nightOn?1:0)-night,-dt*.9,dt*.9);
  for(const f of fish)stepFish(f,dt);
  for(const o of items)if(o.grow<1)o.grow=Math.min(1,o.grow+dt*2.2);
  ripples=ripples.filter(r=>T-r.t<8);
  if(fish.length&&Math.random()<dt*.22){const f=fish[Math.random()*fish.length|0],[x,y]=toW(f.u,f.v);ripple(x,y,.5);}
  if(!reduce)for(const o of items)if(o.k==='maple'&&leaves.length<26&&Math.random()<dt*.5){const[x,y]=toW(o.u,o.v),a=Math.random()*TAU,d=Math.random()*120;
    leaves.push({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,vx:22+Math.random()*26,vy:14+Math.random()*20,r:Math.random()*TAU,t:T,life:9+Math.random()*10,c:['#d8472a','#ee7b34','#b32a1f'][Math.random()*3|0],land:2+Math.random()*3});}
  leaves=leaves.filter(l=>T-l.t<l.life);
  for(const l of leaves){const age=T-l.t;if(age<l.land){l.x+=(l.vx+Math.sin(T*2+l.r)*18)*dt;l.y+=l.vy*dt;l.r+=dt*1.5;}
    else if(depth(l.x,l.y)>0){l.x+=Math.sin(T*.4+l.r)*4*dt;l.y+=Math.cos(T*.3+l.r)*3*dt;l.r+=dt*.1;if(!l.wet){l.wet=1;ripple(l.x,l.y,.35);}}}
  if(night>.3&&flies.length<16)flies.push({x:Math.random()*W,y:Math.random()*H,p:Math.random()*9,a:Math.random()*TAU});
  if(night<.05)flies.length=0;
  for(const f of flies){f.a+=(Math.random()-.5)*dt*4;f.x+=Math.cos(f.a)*26*dt;f.y+=Math.sin(f.a)*26*dt;
    if(f.x<0||f.x>W||f.y<0||f.y>H)f.a=Math.atan2(P.cy-f.y,P.cx-f.x);}
  if(night>.6&&(cricketTimer-=dt)<0){cricketTimer=1.2+Math.random()*3;cricket();}

  // 1) 水下層：柔影 + 魚
  const ks=sc*fres;
  sx.setTransform(1,0,0,1,0,0);sx.clearRect(0,0,shC.width,shC.height);worldT(sx,ks/5);sx.fillStyle='#04262c';
  for(const o of items)if(o.k==='pad'||o.k==='lotus'){const[x,y]=toW(o.u,o.v);sx.beginPath();sx.arc(x+30,y+44,padR(o)*o.grow*.98,0,TAU);sx.fill();}
  for(const f of fish){const[x,y]=toW(f.u,f.v);drawFish(sx,f,x+17,y+25,true);}
  fc.setTransform(1,0,0,1,0,0);fc.clearRect(0,0,fishC.width,fishC.height);
  fc.globalAlpha=.46;fc.imageSmoothingEnabled=true;fc.drawImage(shC,0,0,shC.width*5,shC.height*5);fc.globalAlpha=1;
  worldT(fc,ks);
  for(const f of fish){const[x,y]=toW(f.u,f.v);drawFish(fc,f,x,y);}

  // 2) 水面
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
  if(gl){
    upload(texF,fishC,true);
    const rs=ripples.slice(-10);for(let i=0;i<10;i++){const r=rs[i];ripBuf[i*4]=r?r.x:0;ripBuf[i*4+1]=r?r.y:0;ripBuf[i*4+2]=r?T-r.t:-1;ripBuf[i*4+3]=r?r.big:1;}
    gl.uniform4fv(U.uR,ripBuf);gl.uniform2f(U.uW,W,H);gl.uniform2f(U.uCam,cam.x,cam.y);gl.uniform2f(U.uView,W/cam.z,H/cam.z);gl.uniform4f(U.uP,P.cx,P.cy,P.rx,P.ry);gl.uniform1f(U.uT,reduce?0:T);gl.uniform1f(U.uN,night);
    gl.uniform2f(U.uMoon,P.cx-P.rx*.25,P.cy-P.ry*.3);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }else{
    worldT(g,sc*dpr);g.drawImage(ground,0,0,W,H);g.setTransform(1,0,0,1,0,0);g.drawImage(fishC,0,0,cv.width,cv.height);worldT(g,sc*dpr);
    for(const r of ripples){const age=T-r.t;for(let i=0;i<3;i++){const a=age-i*.28;if(a<=0)continue;const rad=a*95*r.big+6,al=Math.max(0,1-a/(2.6*r.big))*.5;if(al<=0)continue;
      g.lineWidth=3-i*.6;g.strokeStyle='rgba(255,255,255,'+al+')';g.beginPath();g.arc(r.x,r.y,rad,0,TAU);g.stroke();}}
  }
  worldT(g,sc*dpr);

  // 3) 水面上與岸上的物件
  const list=sorted();
  for(const o of list){const[x,y]=toW(o.u,o.v);let s=o.grow<1?(1-Math.pow(1-o.grow,3)):1;const drag=ptr&&ptr.obj===o&&ptr.moved;if(drag)s*=1.08;
    let bx=0,by=0;if(o.k==='pad'||o.k==='lotus'){bx=Math.sin(T*.7+o.s)*2.5;by=Math.cos(T*.6+o.s*2)*2.5;}
    g.save();g.translate(x+bx,y+by);g.scale(s,s);if(drag)g.globalAlpha=.9;drawItem(g,o);g.restore();}
  for(const l of leaves){const age=T-l.t,al=Math.min(1,age*2,(l.life-age));g.save();g.translate(l.x,l.y);g.rotate(l.r);g.globalAlpha=Math.max(0,al);
    g.fillStyle='rgba(10,30,20,.25)';g.translate(2,3);leaf(g,8);g.fill();g.translate(-2,-3);g.fillStyle=l.c;leaf(g,8);g.fill();g.restore();}
  // 4) 夜色（只染已畫上的物件，水面由著色器處理）
  if(night>.01){
    if(gl)g.globalCompositeOperation='source-atop';g.fillStyle='rgba(8,19,51,'+(.68*night)+')';g.fillRect(0,0,W,H);
    g.globalCompositeOperation='source-over';
    for(const o of items)if(o.k==='lantern'){const[x,y]=toW(o.u,o.v),fl=1+Math.sin(T*7+o.s)*.04+Math.sin(T*13+o.s)*.03,R=330*fl;
      const lg=g.createRadialGradient(x,y,0,x,y,R);lg.addColorStop(0,'rgba(255,214,130,'+.85*night+')');lg.addColorStop(.12,'rgba(255,180,84,'+.5*night+')');lg.addColorStop(.45,'rgba(255,150,60,'+.16*night+')');lg.addColorStop(1,'rgba(255,140,50,0)');
      g.fillStyle=lg;g.beginPath();g.arc(x,y,R,0,TAU);g.fill();}
    for(const f of flies){const b=(.5+.5*Math.sin(T*2.2+f.p))*night;const fg=g.createRadialGradient(f.x,f.y,0,f.x,f.y,22);fg.addColorStop(0,'rgba(232,255,160,'+b+')');fg.addColorStop(.3,'rgba(190,255,110,'+b*.35+')');fg.addColorStop(1,'rgba(190,255,110,0)');
      g.fillStyle=fg;g.beginPath();g.arc(f.x,f.y,22,0,TAU);g.fill();}
  }
  // 5) 暗角
  g.setTransform(sc*dpr,0,0,sc*dpr,0,0);
  const vg=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.45,W/2,H/2,Math.hypot(W,H)*.56);vg.addColorStop(0,'rgba(6,20,16,0)');vg.addColorStop(1,'rgba(6,20,16,.34)');g.fillStyle=vg;g.fillRect(0,0,W,H);worldT(g,sc*dpr);
  // 6) 選取圈
  const rm=$('remove');
  if(sel&&(items.includes(sel)||fish.includes(sel))){const[x,y]=toW(sel.u,sel.v),R=sel.len?sel.len*.55:(sel.k==='maple'?150:ITEMS[sel.k].r)+12;
    g.strokeStyle='rgba(255,236,190,.9)';g.lineWidth=2.5;g.setLineDash([9,8]);g.lineDashOffset=-T*14;g.beginPath();g.arc(x,y,R,0,TAU);g.stroke();g.setLineDash([]);
    rm.style.display='block';rm.style.left=clamp((x-cam.x)*sc*cam.z,50,vw-50)+'px';rm.style.top=clamp((y-cam.y-Math.min(R,80))*sc*cam.z-8,100,vh-150)+'px';
  }else{rm.style.display='none';sel=null;}
  requestAnimationFrame(frame);
}

/* ---------- 啟動 ---------- */
initGL();resize();buildTray();
apply(load()||starter());
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(resize,120);});
setTimeout(()=>toast(lite?'已改用輕量畫面，讓這台裝置跑得動':'點水面會起漣漪，錦鯉會游過來。雙指可以拉近看',4200),700);
requestAnimationFrame(frame);
})();
