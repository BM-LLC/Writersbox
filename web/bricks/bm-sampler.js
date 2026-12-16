/* bm-sampler.js : Barrington Music shared brick for real instrument samples.
   One loader + player for every app (WritersBox, WritersBox Lite, instructor apps).
   BMSampler.unlock()                      call inside the first tap: wakes audio, plays with the iPhone silent switch on
   BMSampler.load(ac, id, base)            -> Promise<inst>   (id from BMSampler.CATALOG, base = folder that holds the sets)
   inst.play(dest, midi, when, dur, vel, gain) -> {stop(t), kill(), onend}  (gain: optional level, onend: optional callback you set)
*/
(function(W){
 const CATALOG={
  'gtr-steel':{name:'Acoustic steel guitar',src:'tonejs-instruments, Nicholaus Brosowsky',lic:'CC BY 3.0',rel:.25},
  'gtr-nylon':{name:'Nylon guitar',src:'tonejs-instruments, Nicholaus Brosowsky',lic:'CC BY 3.0',rel:.25},
  'gtr-elec':{name:'Electric guitar',src:'tonejs-instruments, Nicholaus Brosowsky',lic:'CC BY 3.0',rel:.2},
  'gtr-steel-f':{name:'Acoustic steel guitar 2',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.25},
  'gtr-clean-f':{name:'Clean electric guitar 2',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.2},
  'bass-t':{name:'Electric bass',src:'tonejs-instruments, Nicholaus Brosowsky',lic:'CC BY 3.0',rel:.08},
  'bass-finger-f':{name:'Finger bass 2',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.08},
  'bass-pick-f':{name:'Pick bass 2',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.08},
  'keys-salamander':{name:'Grand piano',src:'Salamander Grand Piano V3, Alexander Holm',lic:'CC BY 3.0',rel:.35},
  'keys-grand-f':{name:'Grand piano 2',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.35},
  'keys-ep-f':{name:'Electric piano',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.4},
  'keys-organ-f':{name:'Organ',src:'FluidR3 GM, Frank Wen',lic:'CC BY 3.0',rel:.12}
 };
 const NOTES={"gtr-steel":[40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74],"gtr-nylon":[40,42,44,45,47,49,50,52,54,55,57,59,61,63,64,66,68,69,71,73,74,76],"gtr-elec":[37,40,42,45,48,51,54,57,60,63,66,69,72,75,78],"gtr-steel-f":[40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76],"gtr-clean-f":[40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76],"bass-t":[25,28,31,34,37,40,43,46,49,52,55],"bass-finger-f":[26,28,30,32,34,36,38,40,42,44,46,48,50,52],"bass-pick-f":[26,28,30,32,34,36,38,40,42,44,46,48,50,52],"keys-salamander":[33,36,39,42,45,48,51,54,57,60,63,66,69,72,75,78,81,84],"keys-grand-f":[36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84],"keys-ep-f":[36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84],"keys-organ-f":[36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84]};

 let unlocked=0;
 function unlock(ac){
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  if(!unlocked){unlocked=1;try{const a=new Audio('data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==');a.setAttribute('playsinline','');a.loop=true;a.volume=.01;a.play().catch(()=>{unlocked=0})}catch(e){unlocked=0}}
  if(ac&&ac.state!=='running')ac.resume().catch(()=>{});
 }
 const decode=(ac,ab)=>new Promise((ok,no)=>{const p=ac.decodeAudioData(ab,ok,no);if(p&&p.catch)p.catch(no)});
 function prep(b){const d=b.getChannelData(0);let pk=0;for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}
  let on=0;while(on<d.length&&Math.abs(d[on])<pk*.04)on++;on=Math.max(0,on-Math.round(b.sampleRate*.002));
  const n=Math.min(d.length-on,Math.round(b.sampleRate*.5));let s=0;for(let i=on;i<on+n;i++)s+=d[i]*d[i];
  b._on=on/b.sampleRate;b._rms=Math.sqrt(s/Math.max(1,n))||.1;return b}
 const cache={};
 function load(ac,id,base){
  const key=id+'|'+(base||'');if(cache[key])return cache[key];
  const meta=CATALOG[id]||{},notes=NOTES[id]||[],b={};let bytes=0;
  return cache[key]=Promise.all(notes.map(m=>fetch((base||'samples/')+id+'/'+m+'.mp3').then(r=>{if(!r.ok)throw r.status;return r.arrayBuffer()}).then(a=>{bytes+=a.byteLength;return decode(ac,a)}).then(x=>{b[m]=prep(x)}).catch(()=>{})))
  .then(()=>{const ks=Object.keys(b).map(Number).sort((x,y)=>x-y);if(!ks.length)throw new Error('no samples for '+id);
   const r=ks.map(k=>b[k]._rms).sort((x,y)=>x-y),norm=.1/r[r.length>>1];
   return{id,meta,bytes,keys:ks,norm,play(dest,m,t,dur,vel=.8,gain=1){
    let best=ks[0];for(const k of ks)if(Math.abs(k-m)<Math.abs(best-m))best=k;
    const buf=b[best],s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
    s.buffer=buf;s.playbackRate.value=Math.pow(2,(m-best)/12);
    f.type='lowpass';f.frequency.value=Math.min(18000,1800+vel*vel*16000);
    const pk=norm*Math.pow(vel,1.4)*(meta.gain||1)*gain,rel=meta.rel||.2;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+.003);
    s.connect(f);f.connect(g);g.connect(dest);s.start(t,buf._on||0);
    let done=0;const h={stop(te){if(done)return;done=1;te=Math.max(te,t+.01);g.gain.setTargetAtTime(0,te,rel/3);try{s.stop(te+rel*2+.05)}catch(e){}},
     kill(){const n=ac.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(0,n,.02);try{s.stop(n+.15)}catch(e){}}};
    s.onended=()=>{try{g.disconnect()}catch(e){}if(h.onend)h.onend()};if(dur!=null)h.stop(t+dur);return h}}})
  .catch(e=>{delete cache[key];throw e});
 }
 W.BMSampler={CATALOG,NOTES,unlock,load};
})(window);
