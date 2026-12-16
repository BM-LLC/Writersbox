const vm=require('vm'),fs=require('fs');const c={console,setInterval:()=>0,setTimeout:()=>0};c.window=c;c.addEventListener=()=>{};c.localStorage={getItem(){return null},setItem(){}};vm.createContext(c);
for(const f of ['bm-song','bm-arrange','bm-writer'])vm.runInContext(fs.readFileSync('src/bricks/'+f+'.js','utf8'),c);
const W=c.BM.writer;let ok=0,bad=0;const t=(n,v)=>{v?ok++:bad++;console.log((v?'ok  ':'BAD ')+n)};
const s=W.fresh({key:'C',genre:'Pop'});s.sections=[{name:'Verse',bars:['C','C^','C^_G','G'],times:1,drums:W.genDrums('Pop')}];
const r=W.render(s),k=r.parts.keys,b=r.parts.bass,BAR=1920;
const inBar=(a,i)=>a.filter(n=>n.t>=i*BAR&&n.t<(i+1)*BAR);
const hi=a=>Math.max(...a.map(n=>n.p)),lo=a=>Math.min(...a.map(n=>n.p));
t('keys bar 2 is bar 1 up an octave',hi(inBar(k,1))-hi(inBar(k,0))===12&&lo(inBar(k,1))-lo(inBar(k,0))===12);
t('bass bar 2 up an octave',lo(inBar(b,1))-lo(inBar(b,0))===12);
t('split C^_G: first half up, G normal',inBar(k,2).filter(n=>n.t<2.5*BAR).every(n=>n.p>=48)&&lo(inBar(b,2))===31&&inBar(b,2).some(n=>n.t>=2.5*BAR&&n.p<45));
t('diatonic numeral order C',W.diatonic(s).join(' ')==='C Dm Em F G Am Bdim');
console.log('ok',ok,'bad',bad)
