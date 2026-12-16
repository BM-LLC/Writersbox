/* BM brick: midi. Writes standard MIDI files (the same writer as WritersBox's MIDI export).
   BM.midi.file(tracks, {bpm, ts, ppq, name}) -> Uint8Array   tracks: [{name, drum, prog, notes:[{t,d,p,v}]}]
   BM.midi.b64(bytes) -> base64 string;  BM.midi.blob(bytes) -> Blob (browser) */
(function(g){const BM=g.BM=g.BM||{};if(BM.midi)return;
const vlq=n=>{n=Math.max(0,Math.round(n));const b=[n&127];while(n>>=7)b.unshift((n&127)|128);return b};
const be32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255];
const txt=s=>{const o=[];for(const c of unescape(encodeURIComponent(s)))o.push(c.charCodeAt(0));return o};
const meta=(type,d)=>[0xFF,type,...vlq(d.length),...d];
function chunk(ev){const out=[];let last=0;ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);for(const e of ev){out.push(...vlq(e[0]-last),...e[2]);last=e[0]}out.push(0,0xFF,0x2F,0);return[0x4D,0x54,0x72,0x6B,...be32(out.length),...out]}
function file(tracks,o){o=o||{};const ppq=o.ppq||480,[nn,dd]=String(o.ts||'4/4').split('/').map(Number),us=Math.round(60000000/(o.bpm||100));
 const files=[chunk([[0,0,meta(3,txt(o.name||'WritersBox'))],[0,0,meta(0x51,[us>>16&255,us>>8&255,us&255])],[0,0,meta(0x58,[nn,Math.round(Math.log2(dd)),24,8])]])];
 let ch=0;for(const t of tracks){if(!t.notes||!t.notes.length)continue;const c=t.drum?9:ch++;if(ch===9)ch++;
  const ev=[[0,0,meta(3,txt(t.name||'Part'))]];if(!t.drum&&t.prog!=null)ev.push([0,0,[0xC0|c,t.prog&127]]);
  for(const n of t.notes){const p=Math.max(0,Math.min(127,n.p|0)),v=Math.max(1,Math.min(127,n.v|0));ev.push([n.t,1,[0x90|c,p,v]],[n.t+Math.max(1,n.d|0),0,[0x80|c,p,0]])}
  files.push(chunk(ev))}
 const hd=[0x4D,0x54,0x68,0x64,0,0,0,6,0,1,0,files.length,ppq>>8&255,ppq&255];return new Uint8Array(hd.concat(...files))}
function b64(bytes){let s='';for(let i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);return(typeof btoa!=='undefined'?btoa(s):Buffer.from(bytes).toString('base64'))}
function blob(bytes){return new Blob([bytes],{type:'audio/midi'})}
/* zip([{name,bytes}]) -> Uint8Array: a plain (stored) zip, for places that only take .zip */
let CRC=null;function crc32(b){if(!CRC){CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0}}
 let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){const out=[],cen=[];let off=0;const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>>24&255];
 for(const f of files){const nm=Array.from(f.name,ch=>ch.charCodeAt(0)&127),crc=crc32(f.bytes),n=f.bytes.length;
  const head=[0x50,0x4B,3,4,...u16(20),...u16(0),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(n),...u32(n),...u16(nm.length),...u16(0),...nm];
  cen.push([0x50,0x4B,1,2,...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(n),...u32(n),...u16(nm.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off),...nm]);
  out.push(new Uint8Array(head),f.bytes);off+=head.length+n}
 const c=cen.flat(),end=[0x50,0x4B,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(c.length),...u32(off),0,0];
 const all=[...out,new Uint8Array(c),new Uint8Array(end)],z=new Uint8Array(all.reduce((a,x)=>a+x.length,0));let p=0;for(const x of all){z.set(x,p);p+=x.length}return z}
BM.midi={file,b64,blob,zip};
})(typeof window!=="undefined"?window:this);
