/* bm-coach.js \u2014 WritersBox Coach brick: short DAW missions for beginners.
   BM.coach.MISSIONS = {logic:[...], reaper:[...]}; BM.coach.mount(opts) -> {mark(what), setHost(name), daw} */
(function(){
const BM=window.BM=window.BM||{};
const K=s=>'<kbd>'+s+'</kbd>';
const MISSIONS={
 logic:[
  {t:'Make a drum track',auto:null,steps:[
   'Press '+K('\u2325\u2318S')+' (Track \u203a New Software Instrument Track).',
   'Press '+K('Y')+' to open the Library.',
   'Pick <b>Drums</b>, then any kit.']},
  {t:'Drop the drums in',auto:'drag',steps:[
   'Back in WritersBox, press <b>Build</b> until you like it.',
   'Drag the <b>Drums MIDI</b> tile onto the drum track at bar 1.',
   'Press '+K('Space')+' to hear it.']},
  {t:'Add bass and keys',auto:null,steps:[
   'Make two more instrument tracks with '+K('\u2325\u2318S')+'.',
   'In the Library pick a <b>Bass</b> sound for one and a <b>Piano</b> for the other.',
   'Drag the <b>Bass</b> and <b>Keys</b> tiles onto them.']},
  {t:'Change a note',auto:null,steps:[
   'Click the bass region.',
   'Press '+K('P')+' to open the Piano Roll.',
   'Drag one note up or down, then press '+K('Space')+'.']},
  {t:'Loop and bounce',auto:null,steps:[
   'Drag across the top ruler over the Chorus bars. Press '+K('C')+' if the loop is off.',
   'Press '+K('Space')+' and play along.',
   'Press '+K('\u2318B')+' (File \u203a Bounce \u203a Project or Section) to make an audio file.']}
 ],
 reaper:[
  {t:'Make a drum track',auto:null,steps:[
   'Press '+K('\u2318T')+' (Track \u203a Insert new track).',
   'Click the track\'s <b>FX</b> button.',
   'Pick an instrument. On a Mac, <b>AUi: DLSMusicDevice</b> plays drums with no setup.']},
  {t:'Drop the drums in',auto:'drag',steps:[
   'Back in WritersBox, press <b>Build</b> until you like it.',
   'Drag the <b>Drums MIDI</b> tile onto the drum track at the start.',
   'Press '+K('Space')+' to hear it.']},
  {t:'Add bass and keys',auto:null,steps:[
   'Make two more tracks with '+K('\u2318T')+'.',
   'Add an instrument to each with the <b>FX</b> button.',
   'Drag the <b>Bass</b> and <b>Keys</b> tiles onto them.']},
  {t:'Change a note',auto:null,steps:[
   'Double-click the bass item to open the MIDI editor.',
   'Drag one note up or down.',
   'Close the editor and press '+K('Space')+'.']},
  {t:'Loop and render',auto:null,steps:[
   'Drag in the timeline ruler over the Chorus bars.',
   'Press '+K('R')+' to turn on repeat, then '+K('Space')+'.',
   'Use <b>File \u203a Render</b> to make an audio file.']}
 ]
};
const NAME={logic:'Logic',reaper:'Reaper'};
function dawFrom(host){host=(host||'').toLowerCase();if(host.includes('logic')||host.includes('garageband'))return'logic';if(host.includes('reaper'))return'reaper';return null}

function mount(o){
 const SK='wb-coach';let st={daw:'logic',done:{logic:[],reaper:[]},picked:false};
 try{const s=JSON.parse(localStorage.getItem(SK)||'null');if(s&&s.done)st=Object.assign(st,s)}catch(e){}
 const save=()=>{try{localStorage.setItem(SK,JSON.stringify(st))}catch(e){}};
 function draw(){const list=MISSIONS[st.daw],done=st.done[st.daw],next=list.findIndex((m,i)=>!done.includes(i));
  o.list.innerHTML=`<p style="margin:2px 0 6px;color:var(--mute);font-size:13px">${NAME[st.daw]} basics, one small win at a time.</p>`+
   list.map((m,i)=>{const d=done.includes(i);return`<div class="ms${d?' done':''}${i===next?' next':''}" data-i="${i}"><div class="msh"><span class="mn">${d?'\u2713':i+1}</span><b>${m.t}</b>
   <button class="check" data-done="${i}">${d?'Done':'Did it'}</button></div>${d&&i!==next?'':`<ol>${m.steps.map(s=>`<li>${s}</li>`).join('')}</ol>`}</div>`}).join('')+
   (done.length===list.length?`<p style="text-align:center;color:var(--gold2);font-weight:800">All 5 done. You can build a song in ${NAME[st.daw]}.</p>`:'');
  const n=done.length,txt=n?'\u2605'.repeat(n):'';o.stars.forEach(s=>{if(s)s.textContent=txt});
  [...o.seg.querySelectorAll('button')].forEach(b=>b.classList.toggle('on',b.dataset.v===st.daw))}
 function complete(i,quiet){const d=st.done[st.daw];if(d.includes(i))return;d.push(i);save();draw();
  if(!quiet&&o.toast)o.toast('Mission '+(i+1)+' done \u2605')}
 o.list.addEventListener('click',e=>{const b=e.target.closest('[data-done]');if(!b)return;const i=+b.dataset.done,d=st.done[st.daw];
  if(d.includes(i)){d.splice(d.indexOf(i),1);save();draw()}else complete(i)});
 o.seg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st.daw=b.dataset.v;st.picked=true;save();draw()});
 o.open.addEventListener('click',()=>o.drawer.classList.add('open'));
 o.close.addEventListener('click',()=>o.drawer.classList.remove('open'));
 draw();
 return{
  get daw(){return st.daw},
  setHost(name){const d=dawFrom(name);if(d&&d!==st.daw&&!st.picked){st.daw=d;save();draw()}},
  mark(what){const list=MISSIONS[st.daw],i=list.findIndex((m,k)=>m.auto===what&&!st.done[st.daw].includes(k));
   /* auto-tick only the next open mission, so the order still teaches */
   const next=list.findIndex((m,k)=>!st.done[st.daw].includes(k));if(i>=0&&i===next)complete(i)}
 }}
BM.coach={MISSIONS,mount,dawFrom};
})();
