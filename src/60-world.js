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
  if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f]}).catch(()=>{});return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='pond-garden.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('已經存成圖片。如果沒有下載，請直接用手機截圖',3600);},'image/png');}catch(e){toast('這裡不能存圖，請直接截圖');}}
function photoPanel(b){b.appendChild(mk('h3',null,'拍照'));const o=mk('div','opts');
  const a=mk('button','opt','藏起介面');a.addEventListener('click',photoMode);const s=mk('button','opt','存成圖片');s.addEventListener('click',()=>{closeSheet();document.body.classList.add('photo');setTimeout(()=>{shotReq=1;},350);setTimeout(()=>document.body.classList.remove('photo'),1200);});
  o.append(a,s);b.appendChild(o);}
