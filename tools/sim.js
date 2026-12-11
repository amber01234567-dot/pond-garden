// 模擬玩家：用無頭瀏覽器載入遊戲，請「代玩小幫手」照一般玩法玩 N 天，印出每天的進度。
// 用法：node tools/sim.js [天數=28] [每天幾次=3] [每次幾分鐘=10] [跑幾輪=1]
const {chromium,devices}=require('playwright');const path=require('path');
(async()=>{
  const [days,per,min,runs]=[28,3,10,1].map((d,i)=>+process.argv[2+i]||d);
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  for(let r=0;r<runs;r++){
    const ctx=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];
    p.on('pageerror',e=>errs.push(e.message));
    await p.goto('file://'+path.resolve(__dirname,'../index.html')+'#dev');await p.waitForTimeout(1500);
    const out=await p.evaluate(([d,pe,mi])=>{const a=__pond.api,log=a.simRun(d,pe,mi);return{log,missing:a.simMissing(),total:a.discTotal()};},[days,per,min]);
    console.log(`\n=== 第 ${r+1} 輪：${days} 天、每天 ${per} 次、每次 ${min} 分鐘（圖鑑共 ${out.total} 種）===`);
    console.log('天 季 等級 發現 花瓣 石 木 魚 鯉種 訪客 手帖 物件 水質 | 當天新發現');
    let lv=0,dry=0,maxDry=0;const lvDay={};
    for(const l of out.log){if(l.lvl>lv){for(let q=lv+1;q<=l.lvl;q++)lvDay[q]=l.day;lv=l.lvl;}if(l.new.length){dry=0;}else{dry++;maxDry=Math.max(maxDry,dry);}
      console.log([l.day,l.se,l.lvl,l.disc,l.petals,l.stone,l.wood,l.fish,l.koi,l.vis,l.wish,l.items,l.wq].join(' ')+' | +'+l.new.length+' '+l.new.join(' '));}
    const none=out.log.filter(l=>!l.new.length).length;
    console.log('升級日：'+Object.keys(lvDay).map(k=>k+'級=第'+lvDay[k]+'天').join('、'));
    console.log(`沒有新發現的天數：${none} / ${days}，最長連續 ${maxDry} 天`);
    console.log(`一個月內沒拿到的（${out.missing.length}）：`+out.missing.join('、'));
    if(errs.length)console.log('錯誤：',errs.slice(0,5));
    await ctx.close();
  }
  await b.close();
})();
