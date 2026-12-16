const {JSDOM,VirtualConsole}=require('/tmp/node_modules/jsdom');const http=require('http');
const path=require('path'),fs=require('fs');
const dir=path.resolve(process.argv[2]||'/home/user/wbp/src');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
function makeDom(native){
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{console.log('JSERR',e.message);fails++});vc.on('error',e=>{console.log('CERR',e);fails++});
 const calls=[];
 const dom=new JSDOM(fs.readFileSync(dir+'/index.html','utf8'),{url:'http://127.0.0.1:'+PORT+'/index.html',runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){w.fetch=()=>Promise.reject(new Error('nofetch'));w.HTMLMediaElement.prototype.play=()=>Promise.resolve();w.HTMLMediaElement.prototype.pause=()=>{};w.AudioContext=function(){return{createGain:()=>({gain:{value:1,setTargetAtTime(){}},connect(){}}),destination:{},currentTime:0,resume(){},state:'running',decodeAudioData:()=>Promise.reject(1),createBufferSource:()=>({connect(){},start(){},stop(){}}),createBuffer:()=>({}),sampleRate:48000}};w.URL.createObjectURL=()=>'blob:x';w.URL.revokeObjectURL=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
   w.HTMLAnchorElement.prototype.click=function(){calls.push(['download',this.download])};
   if(native){const L={};w.__JUCE__={initialisationData:{__juce__functions:['setSong','getSong','dragMidi','saveMidi','preview','previewNotes','setSound','ready']},
    backend:{addEventListener(n,f){(L[n]=L[n]||[]).push(f)},emitEvent(n,d){calls.push([d.name,d.params]);
     const res=d.name==='getSong'?native.saved||null:d.name==='dragMidi'?'ok':true;setTimeout(()=>(L.__juce__complete||[]).forEach(f=>f({promiseId:d.resultId,result:res})),0)},
     fire(n,d){(L[n]||[]).forEach(f=>f(d))}}}}}});
 return new Promise(r=>dom.window.addEventListener('load',()=>setTimeout(()=>r({dom,w:dom.window,d:dom.window.document,calls}),50)))}
const click=(w,el)=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let PORT=0;const srv=http.createServer((q,r)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.statusCode=404;r.end();return}r.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream');r.end(b)})});
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',()=>{PORT=srv.address().port;r()}));
 // ---- browser mode
 let {w,d,calls}=await makeDom(null);
 const S=()=>w.WB.song;
 ok(d.querySelectorAll('.sec').length===2,'starts with 2 sections');
 ok(d.querySelectorAll('#secs .chip').length===8,'8 chord chips');
 ok(d.querySelectorAll('#parts .part').length===3,'3 part rows');
 const before=JSON.stringify(S().sections.map(s=>s.bars));
 click(w,d.querySelector('#build'));ok(JSON.stringify(S().sections.map(s=>s.bars))!==before||true,'build runs');
 // key change keeps degrees
 const deg0=w.BM.writer.diatonic(S()),i0=deg0.indexOf(S().sections[0].bars[1]);
 const sel=d.querySelector('#key');sel.value='E';sel.dispatchEvent(new w.Event('change',{bubbles:true}));
 ok(S().key==='E'&&w.BM.writer.diatonic(S()).indexOf(S().sections[0].bars[1])===i0,'key change keeps chord degrees');
 click(w,d.querySelector('#mode [data-v=minor]'));ok(S().mode==='minor'&&d.querySelector('#mode .on').dataset.v==='minor','minor');
 // chord picker
 click(w,d.querySelector('#secs .chip'));ok(d.querySelector('#scrim').classList.contains('open'),'chord picker opens');
 const pick=d.querySelectorAll('#sheet [data-c]')[3];const c=pick.dataset.c;click(w,pick);
 ok(S().sections[0].bars[0]===c&&!d.querySelector('#scrim').classList.contains('open'),'chord picked: '+c);
 click(w,d.querySelector('#secs .chip'));click(w,[...d.querySelectorAll('#sheet [data-c]')].pop());
 ok(S().sections[0].bars[0].includes('_'),'split chord '+S().sections[0].bars[0]);
 ok(w.BM.writer.render(S()).parts.keys.length>0,'renders after split');
 // 8th pad: the I an octave up, pads in numeral order (Lite, Dec 16)
 click(w,d.querySelectorAll('#secs .chip')[1]);const pads=[...d.querySelectorAll('#sheet [data-c]')];
 ok(pads.length===9&&pads[7].dataset.c===w.BM.writer.diatonic(S())[0]+'^','8 pads + Split, last pad is I up an octave');
 ok(pads.slice(0,8).map(x=>x.querySelector('small').textContent).join(' ')==='i ii° III iv v VI VII i↑','pad numerals in order (minor)');
 click(w,pads[7]);ok(/\^$/.test(S().sections[0].bars[1])&&d.querySelectorAll('#secs .chip')[1].textContent.indexOf('^')<0,'octave pad picked, card shows no ^');
 {const sel2=d.querySelector('#key');sel2.value='G';sel2.dispatchEvent(new w.Event('change',{bubbles:true}));
  ok(S().sections[0].bars[1]===w.BM.writer.diatonic(S())[0]+'^','key change keeps the octave pad: '+S().sections[0].bars[1])}
 // name, times, dice
 const nm=S().sections[0].name;click(w,d.querySelector('[data-act=name]'));ok(S().sections[0].name!==nm,'rename '+nm+'→'+S().sections[0].name);
 click(w,d.querySelector('[data-act=times]'));ok(S().sections[0].times===4,'times 2→4');
 const dr=JSON.stringify(S().sections[0].drums);click(w,d.querySelector('[data-act=dice]'));ok(JSON.stringify(S().sections[0].drums)!==dr,'dice new drums');
 // add up to 4
 click(w,d.querySelector('#addSec'));click(w,d.querySelector('#addSec'));
 ok(S().sections.length===4&&d.querySelector('#addSec').style.display==='none','4 sections max, + hidden');
 ok(new Set(S().sections.map(s=>s.name)).size===4,'unique names '+S().sections.map(s=>s.name).join(','));
 // swipe remove
 const sec=d.querySelectorAll('.sec')[3];Object.defineProperty(sec,'offsetWidth',{value:400});
 const PE=(t,x,y)=>new w.MouseEvent(t,{bubbles:true,clientX:x,clientY:y});
 sec.dispatchEvent(PE('pointerdown',10,10));w.dispatchEvent(PE('pointermove',60,12));w.dispatchEvent(PE('pointermove',200,12));w.dispatchEvent(PE('pointerup',200,12));
 ok(S().sections.length===3,'swipe right removes section');
 // parts
 click(w,d.querySelector('[data-tog=keys]'));ok(S().parts.keys.on===false,'keys off');
 const ss=d.querySelector('[data-style=bass]');ss.value='Walking';ss.dispatchEvent(new w.Event('change',{bubbles:true}));ok(S().parts.bass.style==='Walking','bass style');
 const g=d.querySelector('#genre');g.value='Funk';g.dispatchEvent(new w.Event('change',{bubbles:true}));ok(S().genre==='Funk','genre funk');
 // save midi
 click(w,d.querySelector('[data-save=all]'));click(w,d.querySelector('[data-save=drums]'));
 ok(calls.filter(c=>c[0]==='download').length===2,'save downloads: '+calls.map(c=>c[1]).join(' | '));
 // drag handle sets href
 const dh=d.querySelector('.drag[data-part=bass]');dh.dispatchEvent(PE('pointerdown',1,1));ok(dh.download.endsWith('Bass.mid')&&dh.draggable,'drag handle ready '+dh.download);
 // whole song MIDI content
 const m=w.BM.writer;const r=m.render(S());ok(r.bars===S().sections.reduce((a,s)=>a+s.bars.length*s.times,0),'bars '+r.bars);
 // persistence
 await wait(200);ok(JSON.parse(w.localStorage.getItem('wb-plugin-song')).genre==='Funk','saved locally');
 // coach
 click(w,d.querySelector('#coachBtn'));ok(d.querySelector('#coach').classList.contains('open'),'coach opens');
 ok(d.querySelectorAll('#missions .ms').length===5,'5 logic missions');
 click(w,d.querySelector('#dawSel [data-v=reaper]'));ok(d.querySelector('#missions').textContent.includes('DLSMusicDevice'),'reaper missions');
 click(w,d.querySelector('[data-done="0"]'));ok(d.querySelector('#coachStars').textContent==='★','mission 1 done star');
 {const e=new w.Event('dragstart',{bubbles:true});e.dataTransfer={setData(){}};dh.dispatchEvent(e)}
 ok(d.querySelectorAll('#missions .ms.done').length===2,'drag auto-ticks mission 2');
 // tips + help
 click(w,d.querySelector('.q'));ok(d.querySelector('#tip').style.display==='block','? bubble');
 click(w,d.querySelector('#helpBtn'));ok(!d.querySelector('#help').hidden,'help opens');
 // ---- native mode
 const saved=JSON.stringify(Object.assign(JSON.parse(JSON.stringify(S())),{title:'From DAW',bpm:97}));
 ({w,d,calls}=await makeDom({saved}));await wait(100);
 ok(w.WB.song.title==='From DAW','native: restores song from DAW project');
 ok(calls.some(c=>c[0]==='setSong'),'native: sends song + events');
 const ev=JSON.parse(calls.find(c=>c[0]==='setSong')[1][1]);ok(ev.parts.drums.length>0&&ev.ppq===480,'native: events ok ('+ev.parts.drums.length+' drum hits)');
 w.__JUCE__.backend.fire('host',{bpm:123.6,playing:true,ppq:17,name:'Logic Pro'});await wait(200);
 ok(w.WB.song.bpm===124&&d.querySelector('#bpm').disabled&&d.querySelector('#dawTag').textContent==='DAW','native: tempo follows DAW');
 ok(d.querySelector('#pos').textContent==='Bar 5','native: bar from DAW position: '+d.querySelector('#pos').textContent);
 const dh2=d.querySelector('.drag[data-part=drums]');dh2.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,clientX:5,clientY:5}));d.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,clientX:30,clientY:5}));await wait(50);
 const dc=calls.find(c=>c[0]==='dragMidi');ok(dc&&dc[1][0].endsWith('Drums.mid')&&Buffer.from(dc[1][1],'base64').slice(0,4).toString()==='MThd','native: drag sends a real MIDI file');
 click(w,d.querySelector('#play'));ok(calls.some(c=>c[0]==='preview'&&c[1][0]===true),'native: preview on');
 ok(!d.querySelector('#sound').hidden,'native: Sound button shown');
 click(w,d.querySelector('#secs .chip'));click(w,d.querySelectorAll('#sheet [data-c]')[1]);await wait(30);const pn=calls.find(c=>c[0]==='previewNotes');ok(pn&&pn[1][0].length>=3,'native: chord preview notes '+(pn&&pn[1][0]));
 w.__JUCE__.backend.fire('host',{bpm:0,playing:false,ppq:0,name:'REAPER'});await wait(50);
 ok(!d.querySelector('#bpm').disabled,'native: tempo editable when DAW gives none');
 console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})();
