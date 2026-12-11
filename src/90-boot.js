/* ---------- 啟動 ---------- */
if(!initGL()){g2=cv.getContext('2d');buildAtlas();}
bindInput();
const d0=load()||starter();
if(d0.pond&&Array.isArray(d0.pond.c))pond.c=d0.pond.c;custApply();
if(d0.pond&&SHAPES[d0.pond.shape|0]){pond.shape=d0.pond.shape|0;pond.size=clamp(d0.pond.size|0,0,2);B=SHAPES[pond.shape].b;HB=SHAPES[pond.shape].h;Bf.set(B);}
resize();homeCam();
apply(d0);
const awaySec=(Date.now()-G.t)/1000,snap0=snap(),away=offline(awaySec);syncUI();
addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();else{const sec=(Date.now()-G.t)/1000,a=snap();offline(sec);G.t=Date.now();last=0;syncUI();if(sec>=600)awayShow(a,sec,0);else if(G.note.length)toast(awayMsg(0),4200);}});
showFps();
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(resize,120);});
setTimeout(()=>awayShow(snap0,awaySec,away),700);
if(location.hash==='#dev')Object.assign(window.__pond,{adv,env,api:{G:()=>G,items:()=>items,fish:()=>fish,place,harvest,waterTree,toW,depth,blob,P,VIS,HERBS,TREES,LOTUS,RES,COST,DECOR,HID,save,syncUI,setTool:t=>{tool=t;},used:()=>atlasUsed,simRun,simHourly,simMissing,discTotal,lvl,discN,paths:()=>paths,lineCommit,cam,atlas:()=>[AW,AH,atlasM]}});
if(location.hash==='#dev')window.__pond.addKoi=(k,gr)=>newKoi(k,gr==null?1:gr,true);
requestAnimationFrame(frame);
})();
