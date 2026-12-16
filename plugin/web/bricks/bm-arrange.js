/* BM brick: arrange. Writes the shared song (BM.song) out for one instrument as Long tones:
   one long chord for each chord change, with the same notes as the Chart Builder's chord diagrams.
   BM.arrange.LEVELS                          [{id:"beg", group, name, help}]  (Long tones only)
   BM.arrange.score(song, {inst})             -> {snap, level:"beg"} or null
     inst: guitar | bass | piano | uke | voice
   BM.arrange.voicing(chordName, inst)        -> {p:[midi\u2026], lo:[midi\u2026]} the notes written for one chord
   BM.arrange.BUILTIN[id]                     public-domain melodies (with full charts) for library songs
   Times: 16th-note steps (4 per quarter note), so simple and compound meters share one grid.
   The melody is added by recording it in the Transcriber; it is kept with the song, not arranged here. */
(function(g){const BM=g.BM=g.BM||{};if(BM.arrange)return;
const LEVELS=[{id:"beg",group:"Beginner",name:"Long tones",help:"One long chord for each chord change."}];
const TSOK=["4/4","3/4","2/4","6/8","12/8","3/8","9/8","5/4"];
const KEYS=["C","Db","D","Eb","E","F","F#","G","Ab","A","Bb","B"],MKEYS=["Cm","C#m","Dm","Ebm","Em","Fm","F#m","Gm","G#m","Am","Bbm","Bm"];
const above=(pc,min)=>min+((((pc-min)%12)+12)%12);

/* chord spans: a bar of two or more chords splits on the beats (3/4 "C_G" = C for 2 beats, G for 1);
   the same chord written twice in a row inside a bar is one longer chord (Chart Builder writes "C_C_G") */
function spans(song,BS,beat){const out=[],secs=[];let t=0;const nb=Math.max(1,Math.round(BS/beat));
 (song.sections||[]).forEach(sec=>{const reps=Math.max(1,Math.min(8,sec.times|0||1));for(let r=0;r<reps;r++){secs.push({s:t,name:sec.name||""});
  (sec.bars||[]).forEach(bar=>{const parts=String(bar||"").split("_");const n=parts.length;let at=t;
   const len=k=>{if(n>nb||nb%n===0)return Math.round((k+1)*BS/n)-Math.round(k*BS/n);const base=Math.floor(nb/n),extra=nb-base*n;return(base+(k<extra?1:0))*beat};
   parts.forEach((x,k)=>{const d=len(k),c=BM.song.chord(x),gname=c?c.name:null,L=out[out.length-1];
    if(k>0&&L&&L.g&&gname&&BM.song.same(L.g,gname))L.e=at+d;else out.push({s:at,e:at+d,g:gname});at+=d});t+=BS})}});
 return{sp:out,secs,end:t}}

/* fretted shapes: the Chart Builder's playable-shape finder (one note per string, root lowest on guitar,
   span of 3 frets or less, 4 fingers or less), so the written notes match the chord diagram on the chart */
const TUN={guitar:[40,45,50,55,59,64],uke:[67,60,64,69]};
function fingers(f){const P=f.map((fr,i)=>[i,fr]).filter(x=>x[1]>0).sort((a,b)=>a[1]-b[1]||a[0]-b[0]),n=f.map(()=>0);if(!P.length)return{n};const mn=P[0][1];let bar=null,k=1,rest=P;
 if(P.length>4){const at=P.filter(x=>x[1]===mn).map(x=>x[0]),a=Math.min(...at),z=Math.max(...at);if(at.length>1&&f.slice(a,z+1).every(x=>x>=mn)){bar={f:mn,a,z};at.forEach(i=>n[i]=1);rest=P.filter(x=>x[1]>mn);k=2}}
 rest.forEach(([i])=>{n[i]=Math.min(4,k++)});return{n,bar,over:k>5}}
function shapeT(c,need,low,rootLow,req,gap){const S=low.length;let best=null;
 for(let w=0;w<=12;w++){const fr=w===0?[0,1,2,3]:[w,w+1,w+2,w+3];const opts=low.map(o=>[-1,...fr.filter(f=>need.includes((o+f)%12))]);
  const rec=(s,cur)=>{if(s===S){const pl=cur.map((f,i)=>[i,f]).filter(x=>x[1]>=0);if(pl.length<Math.min(S,3))return;const a=pl[0][0],z=pl[pl.length-1][0];if(z-a+1-pl.length>gap)return;
   if(rootLow&&(low[a]+pl[0][1])%12!==(c.b??c.r))return;const got=new Set(pl.map(([i,f])=>(low[i]+f)%12));if(!req.every(p=>got.has(p)))return;
   const fd=pl.filter(x=>x[1]>0).map(x=>x[1]);if(fd.length&&Math.max(...fd)-Math.min(...fd)>3)return;const mn=fd.length?Math.min(...fd):0,fing=fd.filter(f=>f>mn).length+(fd.includes(mn)?1:0);if(fing>4||fingers(cur).over)return;
   const sc=pl.length*10-fing-mn*2.5;if(!best||sc>best.sc)best={sc,f:cur.slice()};return}for(const f of opts[s]){cur.push(f);rec(s+1,cur);cur.pop()}};
  rec(0,[]);if(best&&w===0)break}
 return best?best.f:null}
function shape(name,low,rootLow){const ch=BM.song.chord(name);if(!ch)return null;const iv0=BM.song.qiv(ch.q);if(!iv0)return null;
 const c={r:ch.r,q:ch.q,b:ch.b!=null&&ch.b!==ch.r?ch.b:undefined},iv=iv0,P=x=>(c.r+x)%12,has=x=>iv.includes(x),L=[];
 const need=iv.map(P);if(c.b!=null&&!need.includes(c.b))need.push(c.b);
 const lv=a=>{const d=a.map(P).filter(p=>p!==c.r&&p!==c.b);L.push(need.filter(p=>!d.includes(p)))};
 if(need.length>3)lv([7]);else lv([]);
 if(has(13)&&has(15))lv([7,13]);if(has(17)||has(21))lv([7,14]);if(has(21))lv([7,14,17]);if(has(17)&&(has(4)||has(5))&&has(10))lv([7,4,14]);
 if(need.length>4)lv([7,14]);
 for(const gap of [0,1])for(const req of L){const f=shapeT(c,need,low,rootLow,req,gap);if(f)return f}return null}

/* the notes written for one chord, per instrument (every chord tone where the instrument can hold it) */
function stack(tones,from){const up=[];let p=from-1;tones.forEach(pc=>{p=above(pc,p+1);up.push(p)});return up}
function voicing(name,inst){const v=BM.song.pcs(name);if(!v)return null;const b=v.bass;
 if(inst==="bass")return{p:[above(b,28)]};
 if(inst==="voice")return{p:[above(v.root,55)]};
 if(inst==="guitar"||inst==="uke"){const T=TUN[inst],f=shape(name,T,inst==="guitar");
  if(f){const p=f.map((x,i)=>x>=0?T[i]+x:null).filter(x=>x!=null).sort((a,c)=>a-c);return{p:[...new Set(p)],frets:f}}
  /* no clean shape: bass note, then the other chord tones stacked above it */
  if(inst==="guitar"){const lo=above(b,40),up=stack(v.pcs.filter(x=>x!==b),Math.max(lo+1,52));return{p:[lo,...up].sort((a,c)=>a-c)}}
  return{p:stack(v.pcs.slice(0,4),60)}}
 /* piano: bass note in the left hand; right hand has every other chord tone in close position near middle C
   (the root stays out of the right hand when the left hand already plays it and there are 4 or more tones) */
 let rh=v.pcs.slice();if(rh.length>=4&&b===v.root)rh=rh.filter(x=>x!==v.root);
 rh.sort((a,c)=>a-c);let best=null;for(let k=0;k<rh.length;k++){const order=rh.slice(k).concat(rh.slice(0,k));for(const from of [55,60]){const up=stack(order,from);
  const lo=up[0],hi=up[up.length-1],sc=Math.abs((lo+hi)/2-67)+Math.max(0,hi-81)*3+Math.max(0,55-lo)*3+(hi-lo)*.2;if(!best||sc<best.sc)best={sc,up}}}
 return{p:best.up,lo:[above(b,36)]}}

function score(song,o){if(!song)return null;o=o||{};const inst=o.inst||"piano";if(inst==="drums")return null;
 const ts=TSOK.includes(song.ts)?song.ts:"4/4",Mt=BM.song.meter(ts),BS=Mt.bar,sub=/\/8$/.test(ts)?6:4,beat=/\/8$/.test(ts)?(Mt.n%3===0?6:2):4;
 const{sp,secs,end}=spans(song,BS,beat);if(!end||!sp.some(x=>x.g))return null;
 let id=1;const P=[],Lh=[];
 sp.forEach((h,i)=>{if(!h.g)return;const v=voicing(h.g,inst);if(!v)return;const prev=sp[i-1];
  const first=!prev||!prev.g||prev.e!==h.s||!BM.song.same(prev.g,h.g)||secs.some(x=>x.s===h.s);
  const e={id:id++,s:h.s,e:h.e,p:v.p.slice()};if(first)e.g=h.g;P.push(e);if(v.lo)Lh.push({id:id++,s:h.s,e:h.e,p:v.lo.slice()})});
 secs.forEach(x=>{const e=P.find(v=>v.s===x.s);if(e&&x.name&&!e.n)e.n=x.name});
 const streams=inst==="piano"?[{id:"RH",clef:"treble",ev:P},{id:"LH",clef:"bass",ev:Lh}]:[{id:"P",clef:inst==="bass"?"bass":"treble",ev:P}];
 const pc=BM.song.PC[BM.song.asc(song.key)]!=null?BM.song.PC[BM.song.asc(song.key)]:0,key=BM.song.minorish(song.mode)?MKEYS[pc]:KEYS[pc];
 return{level:"beg",fellBack:false,made:false,snap:{v:1,from:"song",inst,ts,sub,key,wf:0,mel:0,title:song.title||"",bpm:song.bpm||90,streams,drum:null,level:"beg",levelName:"Long tones",date:Date.now()}}}

/* public-domain tunes, written out once: [pitch, beats] in order, and full charts */
const seq=a=>{let t=0;return a.map(([p,d])=>{const n={s:t,e:t+d,p};t+=d;return n})};
const ODE_A=[[64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1]];
const BUILTIN={
 "ode-to-joy":{sections:[{name:"A",bars:["C","G","C","G"]},{name:"A",bars:["C","G","C","G_C"]},{name:"B",bars:["G","G_C","G_C","C_G"]},{name:"A",bars:["C","G","C","G_C"]}],
  melody:seq([...ODE_A,[64,1.5],[62,.5],[62,2],...ODE_A,[62,1.5],[60,.5],[60,2],
   [62,1],[62,1],[64,1],[60,1],[62,1],[64,.5],[65,.5],[64,1],[60,1],[62,1],[64,.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[55,2],
   ...ODE_A,[62,1.5],[60,.5],[60,2]])},
 "jingle-bells":{sections:[{name:"Chorus",bars:["G","G","G","G","C","G","A7","D7"]},{name:"Chorus end",bars:["G","G","G","G","C","G","D7","G"]}],
  melody:seq((()=>{const a=[[71,1],[71,1],[71,2],[71,1],[71,1],[71,2],[71,1],[74,1],[67,1.5],[69,.5],[71,4]];
   return[...a,[72,1],[72,1],[72,1.5],[72,.5],[72,1],[71,1],[71,1],[71,.5],[71,.5],[71,1],[69,1],[69,1],[71,1],[69,2],[74,2],
    ...a,[72,1],[72,1],[72,1],[72,1],[72,1],[71,1],[71,1],[71,.5],[71,.5],[74,1],[74,1],[72,1],[69,1],[67,4]]})())}};
BM.arrange={LEVELS,score,voicing,shape,BUILTIN};
})(typeof window!=="undefined"?window:this);
