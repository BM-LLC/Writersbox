/* BM brick: writer. The WritersBox song engine with no screen attached, so the web apps and the
   WritersBox plugin build the same song the same way.
   Uses BM.song (chords) and BM.arrange (voicings). Drum grooves, the drum randomizer, bass patterns,
   progressions and keys come from WritersBox Lite.
   BM.writer.GENRES, PROGS, BASS, KEYS, ROWS, GMD
   BM.writer.fresh(opts)               -> a new song {key, mode, bpm, ts, genre, sections, parts}
   BM.writer.build(song, opts)         -> the same song with new chords and new drums ("Build")
   BM.writer.diatonic(song)            -> the 7 chords of the key (names), for the chord picker
   A chord name ending in ^ ("C^") plays an octave up: Lite's 8th pad. BM.writer.up(name) -> [name, 0 or 12]
   BM.writer.randDrums(), genDrums(g)  -> a 16-step drum groove {K:[..16], S, H, ...} (0 off, 1 on, 2 accent, 3 ghost)
   BM.writer.render(song)              -> {ppq, bars, len, parts:{drums:[{t,d,p,v}], bass:[...], keys:[...]}}  (ticks)
   Times: 480 ticks per quarter note; 16 steps per bar of 4/4. v0.1 writes 4/4 only. */
(function(g){const BM=g.BM=g.BM||{};if(BM.writer)return;
const PPQ=480,STEP=PPQ/4,BAR=PPQ*4;
const ROWS=[['C','Crash'],['R','Ride'],['O','Open hat'],['H','Closed hat'],['T1','High tom'],['T2','Mid tom'],['T3','Floor tom'],['S','Snare'],['K','Kick']];
const GMD={K:36,S:38,H:42,O:46,T1:50,T2:47,T3:43,C:49,R:51};
/* genre grooves (WritersBox Lite) */
const PAT={Rock:{K:'X.....x.X.x.....',S:'....X.......X...',H:'X.x.X.x.X.x.X.x.',C:'X...............'},
 Pop:{K:'X.....x...x.....',S:'....X.......X...',H:'x.X.x.X.x.X.x.X.',O:'..............x.'},
 'Hip hop':{K:'X......x..X.....',S:'....X.......X..g',H:'x.x.x.x.x.x.x.x.'},
 Dance:{K:'X...X...X...X...',S:'....X.......X...',H:'x...x...x...x...',O:'..X...X...X...X.'},
 Dub:{K:'........X.......',S:'........X.......',H:'x..x..x.x..x..x.'},
 Country:{K:'X.......X.......',S:'..g.X.g...g.X.g.',H:'x.x.x.x.x.x.x.x.'},
 Metal:{K:'X.x.X.x.X.x.X.x.',S:'....X.......X...',H:'X.x.X.x.X.x.X.x.',C:'X...............'},
 Funk:{K:'X..x..x...X..x..',S:'..g.X..g.g.gX..g',H:'xgxgxgxgxgxgxgxg',O:'......x.......x.'},
 Punk:{K:'X...X...X...X...',S:'..X...X...X...X.',H:'X.X.X.X.X.X.X.X.',C:'X...............'}};
const GENRES=Object.keys(PAT);
/* genre -> bass pattern and keys style (from Lite's GEN table) */
const GEN={Rock:['Root 8ths','Pulse 8ths'],Pop:['Root 8ths','Long tones'],'Hip hop':['Whole notes','Long tones'],Dance:['Octave disco','Pulse 8ths'],
 Dub:['Dub drop','Offbeat skank'],Country:['Root & fifth','Long tones'],Metal:['Root 8ths','Long tones'],Funk:['Funk slap','Offbeat skank'],Punk:['Punk drive','Pulse 8ths']};
/* bass patterns (WritersBox Lite BP) */
const BP={'Whole notes':s=>s===0?'W':0,'Root quarters':s=>s%4===0?'R':0,'Root 8ths':s=>s%2===0?'r':0,'Root & fifth':s=>s%8===0?'R':s%8===4?'F':0,
 'Octave disco':s=>s%4===0?'R':s%4===2?'O':0,'Dub drop':s=>({0:'W',6:'F',8:'R',14:'O'})[s%16]||0,'Walking':s=>s%4===0?'K':0,
 'Funk slap':s=>({0:'r',3:'O',6:'r',7:'O',8:'r',10:'f',11:'r',14:'O'})[s%16]||0,'Punk drive':s=>s%16===14?'O':s%2===0?'r':0};
const BASS=Object.keys(BP);
/* keys styles: which steps of the bar get the chord (L = hold to the next hit) */
const KP={'Long tones':s=>s===0?'L':0,'Half notes':s=>s%8===0?'L':0,'Pulse 8ths':s=>s%2===0?'P':0,'Offbeat skank':s=>s%4===2?'P':0,'Arpeggio':s=>s%2===0?'A':0};
const KEYS=Object.keys(KP);
/* progressions (Lite PROGS plus a few), as scale degrees 0-6 */
const PROGS={'I-V-vi-IV':[0,4,5,3],'I-vi-IV-V':[0,5,3,4],'vi-IV-I-V':[5,3,0,4],'ii-V-I-I':[1,4,0,0],'I-IV-V-IV':[0,3,4,3],
 'I-IV-vi-V':[0,3,5,4],'IV-I-V-vi':[3,0,4,5],'I-iii-IV-V':[0,2,3,4]};
const MPROGS={'i-VII-VI-VII':[0,6,5,6],'i-VI-III-VII':[0,5,2,6],'i-iv-v-i':[0,3,4,0],'i-VI-VII-i':[0,5,6,0],'VI-VII-i-i':[5,6,0,0]};
const SC={major:[[0,''],[2,'m'],[4,'m'],[5,''],[7,''],[9,'m'],[11,'dim']],minor:[[0,'m'],[2,'dim'],[3,''],[5,'m'],[7,''],[8,''],[10,'']]};
const NAMES=['Intro','Verse','Chorus','Bridge','Outro','Pre'];
const S=()=>BM.song;
const mo=m=>S().minorish(m)?'minor':'major';
const pick=(a,R)=>a[Math.floor((R||Math.random)()*a.length)];

function diatonic(song){const pc=S().PC[S().asc(song.key)]||0,M=mo(song.mode),fl=S().useFlats(pc,M);
 return SC[M].map(([d,q])=>S().nm(pc+d,fl)+q)}
function progBars(song,deg){const d=diatonic(song);return deg.map(i=>d[i])}
function parse(str){const o={};for(const r in str)o[r]=[...str[r]].map(c=>c==='X'?2:c==='x'?1:c==='g'?3:0);return o}
function blank(){const P={};ROWS.forEach(([r])=>P[r]=Array(16).fill(0));return P}
function genDrums(gen){const P=blank(),src=parse(PAT[gen]||PAT.Pop);for(const r in src)P[r]=src[r];return P}
/* the WritersBox drum randomizer, 4/4 (beats on steps 0, 4, 8, 12) */
function randDrums(R){R=R||Math.random;const n=16,bs=[0,4,8,12],per=4,hb=2,P=blank();
 const pos=s=>s%4,busy=[.6,1,1.45][Math.floor(R()*3)];
 bs.forEach((b,i)=>{if(i%2)P.S[b]=2});
 P.K[0]=2;for(let s=1;s<n;s++){if(P.S[s])continue;const p=pos(s),pr=p===0?(bs.indexOf(s)%2?.12:.6):p===hb?.3:.09;if(R()<pr*busy)P.K[s]=p===0?2:1}
 const hr=R()<.18?'R':'H',st=['8','8','16','4','off'][Math.floor(R()*5)];
 for(let s=0;s<n;s++){const p=pos(s);if(st==='16'||(st==='8'&&p%hb===0)||(st==='4'&&p===0)||(st==='off'&&p===hb))P[hr][s]=p===0?2:1}
 if(R()<.4){const c=[];for(let s=0;s<n;s++)if(pos(s)===hb)c.push(s);const s=c[Math.floor(R()*c.length)];if(s!=null){P.O[s]=1;P.H[s]=0}}
 if(R()<.45)for(let k=0;k<2;k++){const s=Math.floor(R()*n);if(pos(s)!==0&&!P.S[s]&&!P.K[s])P.S[s]=3}
 if(R()<.25)P.C[0]=1;
 return P}
/* a one-bar fill for the last bar of a section (Lite's tom run) */
function fill(P){const F=JSON.parse(JSON.stringify(P)),T=['T1','T1','T2','T3'];
 for(let j=0;j<4;j++){const s=12+j;F.H[s]=F.R[s]=F.O[s]=F.K[s]=0;F.S[s]=j===0?2:0;if(j)F[T[j]][s]=j===3?2:1}return F}

function fresh(o){o=o||{};const genre=o.genre||'Pop',key=o.key||'C',mode=o.mode||'major';
 const song={v:1,title:o.title||'New song',key,mode,bpm:o.bpm||100,ts:'4/4',genre,
  sections:[{name:'Verse',bars:[],times:2,drums:null,fill:true},{name:'Chorus',bars:[],times:2,drums:null,fill:true}],
  parts:{drums:{on:true},bass:{on:true,style:GEN[genre][0],oct:0},keys:{on:true,style:GEN[genre][1],oct:0}}};
 return build(song,{keepDrums:false,R:o.R})}
/* Build: new progressions for each section and new grooves; the chorus gets its own chords */
function build(song,o){o=o||{};const R=o.R||Math.random,s=JSON.parse(JSON.stringify(song)),P=mo(s.mode)==='minor'?MPROGS:PROGS;
 const names=Object.keys(P);let used=[];
 s.sections.forEach((sec,i)=>{if(sec.lock)return;let nm=pick(names.filter(n=>!used.includes(n)),R)||pick(names,R);used.push(nm);
  sec.prog=nm;sec.bars=progBars(s,P[nm]);
  if(!o.keepDrums){const base=i===0?genDrums(s.genre):(R()<.5?genDrums(s.genre):randDrums(R));sec.drums=base;
   if(/chorus/i.test(sec.name)&&R()<.6){sec.drums.C[0]=1}}});
 return s}
function setGenre(song,genre){const s=JSON.parse(JSON.stringify(song));s.genre=genre;s.parts.bass.style=GEN[genre][0];s.parts.keys.style=GEN[genre][1];
 s.sections.forEach(sec=>sec.drums=genDrums(genre));return s}

/* MIDI helpers */
const above=(pc,min)=>min+((((pc-min)%12)+12)%12);
/* a chord name ending in ^ is the same chord an octave up (Lite's 8th pad, I an octave up) */
const up=n=>n&&/\^$/.test(n)?[n.slice(0,-1),12]:[n,0];
function chordsOfBar(bar){return String(bar||'').split('_').map(x=>x.trim()).filter(Boolean)}
/* the chord sounding at step s of a bar (bars like "C_G" split on the half bar) */
function chordAt(bar,s){const parts=chordsOfBar(bar);if(!parts.length)return null;const k=Math.min(parts.length-1,Math.floor(s*parts.length/16));return parts[k]}
function nextChange(bar,s){const n=chordsOfBar(bar).length||1;const k=Math.floor(s*n/16);return Math.min(16,Math.ceil((k+1)*16/n))}

function render(song){const out={drums:[],bass:[],keys:[]},secs=[];let bar=0;
 const keyPc=S().PC[S().asc(song.key)]||0;
 (song.sections||[]).forEach(sec=>{const reps=Math.max(1,Math.min(8,sec.times|0||1)),bars=sec.bars&&sec.bars.length?sec.bars:['N.C.'];
  for(let r=0;r<reps;r++){secs.push({name:sec.name,bar,bars:bars.length});
   bars.forEach((b,bi)=>{const t0=bar*BAR,last=r===reps-1&&bi===bars.length-1;
    /* drums */
    if(song.parts.drums.on&&sec.drums){const D=last&&sec.fill?fill(sec.drums):sec.drums;
     for(const row in D){const a=D[row];for(let s=0;s<16;s++){const v=a[s];if(!v)continue;out.drums.push({t:t0+s*STEP,d:STEP,p:GMD[row],v:v===2?110:v===3?50:85})}}}
    /* bass */
    if(song.parts.bass.on){const f=BP[song.parts.bass.style]||BP['Root 8ths'];
     for(let s=0;s<16;s++){const a=f(s);if(!a)continue;const [name,u]=up(chordAt(b,s));const pc=name&&S().pcs(name);if(!pc)continue;
      const root=above(pc.bass,28)+12*(song.parts.bass.oct|0)+u;let m=root,d=STEP*3.6;const rem=nextChange(b,s)-s;
      if(a==='W')d=STEP*rem*.97;else if(a==='r')d=STEP*.9;else if(a==='F')m=root+7;else if(a==='O'){m=root+12;d=STEP*.9}else if(a==='f'){m=root+7;d=STEP*.9}
      else if(a==='K'){const bi4=s/4,iv=pc.pcs.map(x=>((x-pc.root)+12)%12);if(bi4===1)m=root+(iv[1]||4);else if(bi4===2)m=root+(iv[2]||7);
       else if(bi4===3){const nb=bars[(bi+1)%bars.length],nc=S().pcs(up(chordAt(nb,0))[0]||name);m=above(nc.bass,29)-1}}
      out.bass.push({t:t0+s*STEP,d:Math.max(30,Math.round(Math.min(d,rem*STEP))),p:m,v:a==='O'?95:85})}}
    /* keys: the same piano notes as the Chart Builder (BM.arrange voicing) */
    if(song.parts.keys.on){const f=KP[song.parts.keys.style]||KP['Long tones'],hits=[];for(let s=0;s<16;s++){const a=f(s);if(a)hits.push([s,a])}
     /* a chord change always gets a hit in held styles */
     chordsOfBar(b).forEach((x,k,arr)=>{const s=Math.round(k*16/arr.length);if(!hits.some(h=>h[0]===s))hits.push([s,hits.length?hits[0][1]:'L'])});
     hits.sort((x,y)=>x[0]-y[0]);
     hits.forEach(([s,a],hi)=>{const [name,u]=up(chordAt(b,s));if(!name)return;const v=BM.arrange.voicing(name,'piano');if(!v)return;
      const nxt=hi+1<hits.length?hits[hi+1][0]:16,end=Math.min(nxt,nextChange(b,s));const o12=12*(song.parts.keys.oct|0)+u;
      if(a==='A'){const notes=v.p.concat(v.p[0]+12);const p=notes[(s/2)%notes.length];out.keys.push({t:t0+s*STEP,d:STEP*2-20,p:p+o12,v:80});if(s===0&&v.lo)out.keys.push({t:t0,d:BAR/2,p:v.lo[0]+o12,v:70});return}
      const d=a==='P'?STEP*1.6:STEP*(end-s)-10;
      v.p.forEach(p=>out.keys.push({t:t0+s*STEP,d:Math.round(d),p:p+o12,v:a==='P'?78:72}));
      if(v.lo&&(a==='L'||s%8===0))out.keys.push({t:t0+s*STEP,d:Math.round(a==='L'?d:STEP*(Math.min(16,s+8)-s)-10),p:v.lo[0]+o12,v:70})})}
    bar++})}});
 for(const k in out)out[k].sort((a,b)=>a.t-b.t||a.p-b.p);
 return{ppq:PPQ,bars:bar,len:bar*BAR,secs,parts:out}}
BM.writer={up,PPQ,ROWS,GMD,GENRES,BASS,KEYS,PROGS,MPROGS,NAMES,diatonic,fresh,build,setGenre,genDrums,randDrums,render,chordAt};
})(typeof window!=="undefined"?window:this);
