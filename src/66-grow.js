/* ---------- 養成感：每次回來都看得見變化 ---------- */
function snap(){const s={bloom:0,fish:fish.length,size:0,st:{},food:simOn?0:foodN(),lvl:lvl()};
  for(const o of items)if((o.k==='lotus'||o.k==='herb')&&o.st===4)s.bloom++;
  for(const f of fish){const g=f.gr==null?1:f.gr,n=koiStage(g);s.size+=sizeK(g);s.st[n]=(s.st[n]|0)+1;}return s;}
// 把離開前後的差別整理成一行一行的話
function awayRows(a,b){const r=[];
  if(b.bloom>0)r.push(['花','有 '+b.bloom+' 朵花開了，點它就能收成']);
  if(b.fish>a.fish)r.push(['魚','池裡多了 '+(b.fish-a.fish)+' 尾魚']);
  const up=(b.st['成魚']|0)-(a.st['成魚']|0),gi=(b.st['巨鯉']|0)-(a.st['巨鯉']|0),yo=(b.st['幼魚']|0)-(a.st['幼魚']|0);
  if(gi>0)r.push(['魚',gi+' 尾成魚長成了巨鯉']);if(up+gi>0)r.push(['魚',(up+gi)+' 尾幼魚長成了成魚']);else if(yo>0)r.push(['魚',yo+' 尾魚苗長成了幼魚']);
  if(a.fish&&b.fish>=a.fish){const k=(b.size/b.fish)/(a.size/a.fish)-1;if(k>=.01&&gi<=0&&up+gi<=0)r.push(['魚','魚群又長大了一圈（約 '+Math.max(1,Math.round(k*100))+'%）']);}
  for(const n of [...new Set(G.note.splice(0))].slice(0,5))r.push(['記',n]);
  if(drift.length)r.push(['漂','水面漂來 '+drift.length+' 片'+['花瓣','葉子','紅葉','雪花瓣'][SE]+'，點它撿起來']);
  if(b.food>a.food)r.push(['飼','飼料補到 '+b.food+' 份，可以餵魚了']);
  if(b.lvl>a.lvl)r.push(['庭','庭園升到 '+b.lvl+' 級']);
  return r;}
function awayShow(a,sec,away){
  if(!(sec>=600)||!fish.length&&!items.length){toast(awayMsg(away),4600);return;}
  driftSpawn(sec);const rows=awayRows(a,snap()),h=Math.floor(sec/3600),m=Math.round(sec%3600/60);
  openSheet('你不在的時候',b=>{b.appendChild(mk('p','note','離開了 '+(h?h+' 小時 ':'')+m+' 分鐘。'));
    if(!rows.length)b.appendChild(mk('p',null,'水面靜靜的。點點水面、餵餵魚，花和魚才會繼續長。'));
    for(const q of rows){const d=mk('div','aw');d.append(mk('b',null,q[0]),mk('span',null,q[1]));b.appendChild(d);}
    const o=mk('div','opts'),bt=mk('button','opt','去看看');bt.addEventListener('click',closeSheet);o.appendChild(bt);b.appendChild(o);});}
// 模擬每小時回來一次的玩家：看有幾次回來時什麼都沒變
function simHourly(days,per,min){per=per||14;min=min||10;simOn=true;const out={n:0,empty:0,kind:{bloom:0,fish:0,grow:0,note:0,lvl:0},first:[]};
  try{for(let d=0;d<days;d++)for(let s=0;s<per;s++){const gap=s?3600-min*60:86400-per*3600+3600-min*60;G.note.length=0;const a=snap();adv(gap,true);const b=snap(),k=out.kind;let any=0;
      if(b.bloom>0){k.bloom++;any=1;}if(b.fish>a.fish){k.fish++;any=1;}if(a.fish&&b.size/Math.max(1,b.fish)>=a.size/a.fish*1.01){k.grow++;any=1;}if(G.note.length){k.note++;any=1;}if(b.lvl>a.lvl){k.lvl++;any=1;}
      out.n++;if(!any){out.empty++;if(out.first.length<8)out.first.push('d'+(d+1)+'s'+(s+1));}G.note.length=0;simSession(min);}}
  finally{simOn=false;}
  G.note.length=0;sparks.length=0;ripples.length=0;sDirty=true;pathsDirty=true;out.lvl=lvl();out.fish=fish.length;return out;}

/* 漂流物：離開越久，水面漂來越多，回來點它撿 */
let drift=[];
function driftSpawn(sec){const n=Math.min(6,Math.floor(sec/900))-drift.length;for(let i=0;i<n;i++){let x,y,k=0;do{const a=Math.random()*TAU,d=.15+Math.random()*.6;x=P.cx+Math.cos(a)*P.rx*d;y=P.cy+Math.sin(a)*P.ry*d;}while(depth(x,y)<.12&&++k<20);
  const[u,v]=toUV(x,y);drift.push({u,v,c:[3,4,[0,1,2][i%3],3][SE],s:Math.random()*9});}}
function driftDraw(){for(let i=0;i<drift.length;i++){const d=drift[i],x=P.cx+d.u*P.rx+Math.sin(T*.4+d.s)*9,y=P.cy+d.v*P.ry+Math.cos(T*.33+d.s)*7;
  spr('spark',x,y,2.2+Math.sin(T*2+d.s)*.5,0,.5,0);spr('leaf'+d.c,x,y,2.6,d.s+T*.2,1,1);}}
function driftTap(x,y){for(let i=0;i<drift.length;i++){const d=drift[i],dx=P.cx+d.u*P.rx,dy=P.cy+d.v*P.ry;if(Math.hypot(x-dx,y-dy)<44){drift.splice(i,1);G.dc=(G.dc|0)+1;G.petals+=2;let m='撿到花瓣 2 片';
    if(Math.random()<.25){const w=Math.random()<.5;G.mat[w?'wood':'stone']=(G.mat[w?'wood':'stone']|0)+1;m+=w?'、竹木 1':'、石材 1';}
    ripple(dx,dy,.6);for(let j=0;j<6;j++)sparks.push({x:dx,y:dy,vx:(Math.random()-.5)*70,vy:(Math.random()-.5)*70,t:T,life:.8+Math.random()*.5});tone(SCALE[5],.07,1.6);toast(m,1800);lvlCheck(false);syncUI();save();return true;}}return false;}
