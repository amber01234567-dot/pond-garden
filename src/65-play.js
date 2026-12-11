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
