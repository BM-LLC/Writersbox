const vm=require('vm'),fs=require('fs');const w={addEventListener(){},document:{addEventListener(){}},setInterval(){},localStorage:{getItem(){return null},setItem(){}},console};w.window=w;w.top=null;w.frames=[];vm.createContext(w);
for(const f of ['bm-song','bm-arrange','bm-writer'])vm.runInContext(fs.readFileSync(__dirname+'/../src/bricks/'+f+'.js','utf8'),w);
const W=w.BM.writer;const s=W.fresh({genre:process.argv[2]||'Rock',key:'G'});const r=W.render(s);
fs.writeFileSync(process.argv[3]||'/tmp/events.json',JSON.stringify({ppq:r.ppq,len:r.len,bpm:s.bpm,parts:r.parts,secs:r.secs}));
console.log(s.genre,s.bpm,r.bars,'bars',Object.values(r.parts).map(a=>a.length));
