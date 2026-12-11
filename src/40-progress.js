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
