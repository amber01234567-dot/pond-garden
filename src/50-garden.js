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
