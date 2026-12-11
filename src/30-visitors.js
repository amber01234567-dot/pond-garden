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
