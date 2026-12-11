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
