const fs=require('fs'),vm=require('vm');
const win={addEventListener(){},document:{addEventListener(){}},setInterval(){},localStorage:{getItem(){return null},setItem(){}},Blob:class{}};
win.window=win;win.top=null;win.frames=[];
const ctx=vm.createContext(Object.assign(win,{console,unescape,encodeURIComponent,Buffer,setInterval(){} }));
for(const f of ['bm-song','bm-arrange','bm-writer','bm-midi'])vm.runInContext(fs.readFileSync(__dirname+'/../src/bricks/'+f+'.js','utf8'),ctx,{filename:f});
const BM=ctx.BM;let seed=1;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
let ok=0,bad=0;const t=(c,m)=>{if(c)ok++;else{bad++;console.log('FAIL',m)}};
for(const genre of BM.writer.GENRES)for(const mode of ['major','minor'])for(const key of ['C','F#','Bb']){
 const s=BM.writer.fresh({genre,mode,key,R});const r=BM.writer.render(s);
 t(r.bars===16,'bars '+r.bars);t(r.parts.drums.length>50,'drums '+genre);t(r.parts.bass.length>=16,'bass '+genre+r.parts.bass.length);t(r.parts.keys.length>16,'keys '+genre);
 for(const k in r.parts)for(const n of r.parts[k]){if(!(n.p>=0&&n.p<128&&n.d>0&&n.t>=0&&n.t<r.len+1))t(0,'note '+k+JSON.stringify(n))}
 const bytes=BM.midi.file([{name:'Drums',drum:1,notes:r.parts.drums},{name:'Bass',prog:33,notes:r.parts.bass},{name:'Keys',prog:0,notes:r.parts.keys}],{bpm:s.bpm});
 t(bytes[0]===0x4D&&bytes.length>200,'midi');
}
const s=BM.writer.fresh({key:'G',R});console.log(s.sections.map(x=>x.name+': '+x.bars.join(' ')+' ('+x.prog+')').join(' | '));
for(const st of BM.writer.KEYS){s.parts.keys.style=st;const r=BM.writer.render(s);t(r.parts.keys.length>0,'keys style '+st)}
for(const st of BM.writer.BASS){s.parts.bass.style=st;const r=BM.writer.render(s);t(r.parts.bass.length>0,'bass style '+st)}
s.sections[0].bars=['C_G','Am','F_G','C'];const r=BM.writer.render(s);t(r.parts.keys.length>0,'split bars');
fs.writeFileSync('/tmp/test.mid',BM.midi.file([{name:'Drums',drum:1,notes:r.parts.drums},{name:'Bass',prog:33,notes:r.parts.bass},{name:'Keys',notes:r.parts.keys}],{bpm:100}));
console.log('ok',ok,'bad',bad);
{const z=BM.midi.zip([{name:'a.mid',bytes:new Uint8Array([1,2,3])},{name:'b.mid',bytes:new Uint8Array([4,5])}]);fs.writeFileSync('/tmp/t.zip',Buffer.from(z))}
