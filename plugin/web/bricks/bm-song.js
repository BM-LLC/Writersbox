/* BM brick: song. One song shared by every instructor app on the page (same origin).
   Load it in each app; the first app that changes the song tells all the others.
   BM.song.get()                  the current song, or null
   BM.song.rev()                  its version number (goes up on every change)
   BM.song.set(song, from)        replace the song; returns the new rev (no change, no new rev)
   BM.song.patch(fields, from)    change some fields of the song
   BM.song.on(fn)                 fn(song, info) when another app changes it ({rev, from})
   BM.song.seed(song, from)       set it only if there is no song yet
   Song: {title, artist, genre, key:"G", mode:"minor", bpm, ts:"4/4", note,
          sections:[{name, bars:["Cm7","F7","C_G7","N.C."], times}],
          melody:[{s,e,p}] (quarter-note beats from bar 1, MIDI pitch), lib:{id, shift}}
   Helpers: BM.song.chord, pcs, trans, sameBars, keyName, useFlats, minorish, steps */
(function(g){const BM=g.BM=g.BM||{};if(BM.song)return;
const K="bm-song",me=Math.random().toString(36).slice(2);
const LS={get(){try{return JSON.parse(localStorage.getItem(K)||"null")}catch(e){return null}},set(v){try{localStorage.setItem(K,JSON.stringify(v));return true}catch(e){return false}}};
function top(){try{return g.top&&g.top.document?g.top:null}catch(e){return null}}
function read(){const a=LS.get();let b=null;const T=top();try{b=T&&T.__bmSong||null}catch(e){}if(a&&b)return a.rev>=b.rev?a:b;return a||b}
function write(r){LS.set(r);const T=top();try{if(T)T.__bmSong=r}catch(e){}}
function frames(){const out=[];try{const T=top();if(!T)return out;const walk=w=>{for(let i=0;i<w.frames.length;i++){try{const f=w.frames[i];if(f!==g)out.push(f);walk(f)}catch(e){}}};walk(T);if(T!==g)out.push(T)}catch(e){}return out}
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
function get(){const r=read();return r&&r.song?clone(r.song):null}
function rev(){const r=read();return r?r.rev:0}
let seen=rev();const L=[];
function set(song,from){const prev=read();if(prev&&JSON.stringify(prev.song)===JSON.stringify(song))return prev.rev;
 const r={rev:Math.max((prev&&prev.rev||0)+1,Date.now()),from:from||"",src:me,song:clone(song)};write(r);seen=r.rev;
 for(const w of frames())try{w.postMessage({bmsong:r.rev},"*")}catch(e){}return r.rev}
function patch(f,from){return set(Object.assign(get()||{},clone(f)),from)}
function seed(song,from){if(read())return 0;return set(song,from)}
function check(){const r=read();if(!r||r.rev===seen)return;seen=r.rev;if(r.src===me)return;const s=clone(r.song);L.forEach(fn=>{try{fn(s,{rev:r.rev,from:r.from})}catch(e){console.error(e)}})}
function on(fn){L.push(fn)}
g.addEventListener("storage",e=>{if(e.key===K)check()});
g.addEventListener("message",e=>{if(e.data&&e.data.bmsong)setTimeout(check,0)});
g.addEventListener("focus",check);
try{g.document.addEventListener("visibilitychange",()=>{if(!g.document.hidden)check()})}catch(e){}
setInterval(check,1500);

/* music helpers */
const PC={C:0,"B#":0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,Fb:4,F:5,"E#":5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11,Cb:11};
const SH=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"],FL=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
const asc=s=>String(s||"").replace(/\u266d/g,"b").replace(/\u266f/g,"#").replace(/\u2013|\u2014/g,"-").trim();
const CH=/^([A-G](?:#|b)?)([^\s]*?)(?:\/([A-G](?:#|b)?))?$/;
const minorish=m=>/minor|dorian|phrygian|aeolian|locrian|^m$/.test(String(m||"").toLowerCase());
const useFlats=(pc,mode)=>[5,10,3,8,1,6].includes(minorish(mode)?(pc+3)%12:pc);
const nm=(pc,fl)=>(fl?FL:SH)[((pc%12)+12)%12];
/* chord("Bbmaj7/D") -> {r:10,q:"maj7",b:2,name:"Bbmaj7/D"} or null (N.C., stomp\u2026) */
function chord(s){s=asc(s);const m=CH.exec(s);if(!m||PC[m[1]]==null)return null;return{r:PC[m[1]],q:m[2],b:m[3]!=null&&PC[m[3]]!=null?PC[m[3]]:null,name:s}}
/* chord types: the same notes as the Chart Builder's chord box and diagrams (BMChords.Q), root first, then 3rd, 5th, 7th, upper notes */
const QI={"":[0,4,7],m:[0,3,7],dim:[0,3,6],aug:[0,4,8],sus2:[0,2,7],sus4:[0,5,7],"5":[0,7],
 "6":[0,4,7,9],m6:[0,3,7,9],"6/9":[0,4,7,9,14],add9:[0,4,7,14],madd9:[0,3,7,14],add11:[0,4,7,17],
 "7":[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],"m(maj7)":[0,3,7,11],m7b5:[0,3,6,10],dim7:[0,3,6,9],"7sus4":[0,5,7,10],"7sus2":[0,2,7,10],
 "9":[0,4,7,10,14],maj9:[0,4,7,11,14],m9:[0,3,7,10,14],"9sus4":[0,5,7,10,14],"11":[0,7,10,14,17],m11:[0,3,7,10,14,17],"13":[0,4,7,10,14,21],maj13:[0,4,7,11,14,21],m13:[0,3,7,10,14,21],
 "7b9":[0,4,7,10,13],"7#9":[0,4,7,10,15],"7#11":[0,4,7,10,18],"7b5":[0,4,6,10],"7#5":[0,4,8,10],"7b13":[0,4,7,10,20],"7alt":[0,4,10,13,15,20],"maj7#11":[0,4,7,11,18],"maj7#5":[0,4,8,11]};
const QA={maj:"",M:"",major:"",min:"m","-":"m",minor:"m","\u00b0":"dim",o:"dim","+":"aug",sus:"sus4","2":"sus2",min6:"m6","69":"6/9","6add9":"6/9",add2:"add9",madd2:"madd9","m(add9)":"madd9",add4:"add11",
 dom7:"7",M7:"maj7","\u0394":"maj7","\u03947":"maj7",ma7:"maj7",min7:"m7","-7":"m7",mmaj7:"m(maj7)",mM7:"m(maj7)","m#7":"m(maj7)","m7(b5)":"m7b5","\u00f8":"m7b5","\u00f87":"m7b5","-7b5":"m7b5","\u00b07":"dim7",o7:"dim7",
 "7sus":"7sus4",M9:"maj9",min9:"m9","9sus":"9sus4",min11:"m11",M13:"maj13",min13:"m13","7+5":"7#5",aug7:"7#5","+7":"7#5",alt:"7alt"};
function qiv(q){q=asc(q);if(QI[q])return QI[q];if(QA[q]!=null)return QI[QA[q]];const r=q.replace(/[()]/g,"");if(QI[r])return QI[r];if(QA[r]!=null)return QI[QA[r]];return null}
/* pcs("Am7b5") -> {bass, root, pcs:[root, 3rd, 5th, 7th, upper notes]} */
function pcs(s){const c=typeof s==="string"?chord(s):s;if(!c)return null;let iv=qiv(c.q);
 if(!iv){const q=c.q;iv=/^(m(?!aj)|min|-)/.test(q)?[0,3,7]:/dim|\u00b0/.test(q)?[0,3,6]:/aug|\+/.test(q)?[0,4,8]:/sus2/.test(q)?[0,2,7]:/sus/.test(q)?[0,5,7]:[0,4,7];if(/maj7|M7|\u0394/.test(q))iv=iv.concat(11);else if(/7|9|11|13/.test(q))iv=iv.concat(10)}
 return{root:c.r,bass:c.b!=null?c.b:c.r,pcs:[...new Set(iv.map(i=>(c.r+i)%12))]}}
function trans(s,n,fl){const c=chord(s);if(!c)return s;return nm(c.r+n,fl)+c.q+(c.b!=null?"/"+nm(c.b+n,fl):"")}
function same(a,b){const x=chord(a),y=chord(b);if(!x||!y)return asc(a).toLowerCase()===asc(b).toLowerCase();return x.r===y.r&&x.q===y.q&&(x.b==null?x.r:x.b)===(y.b==null?y.r:y.b)}
function sameBar(a,b){const A=String(a).split("_"),B=String(b).split("_");return A.length===B.length&&A.every((x,i)=>same(x,B[i]))}
/* same chords in the same order (enharmonic spellings count as the same) */
function sameBars(a,b){if(!a||!b||a.length!==b.length)return false;return a.every((s,i)=>{const t=b[i];return String(s.name||"")===String(t.name||"")&&(s.times||1)===(t.times||1)&&s.bars.length===t.bars.length&&s.bars.every((x,j)=>sameBar(x,t.bars[j]))})}
function keyName(pc,mode){return nm(pc,useFlats(((pc%12)+12)%12,mode))}
/* steps(song): bars of 16th-note steps for a time signature */
function meter(ts){const m=/^(\d+)\/(\d+)$/.exec(ts||"")||[0,4,4];const n=+m[1]||4,d=+m[2]||4;const comp=d===8&&n%3===0&&n>3;return{n,d,comp,bar:d===8?n*2:n*4}}
BM.song={get,rev,set,patch,seed,on,check,chord,pcs,qiv,trans,same,sameBar,sameBars,keyName,useFlats,minorish,meter,PC,asc,nm};
})(typeof window!=="undefined"?window:this);
