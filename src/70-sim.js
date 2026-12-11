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
