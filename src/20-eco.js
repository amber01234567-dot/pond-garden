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
