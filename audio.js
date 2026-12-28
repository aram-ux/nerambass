// Klankmotor: drumgenerator, samplebewerking, synth, mixer. Werkt op een live én een offline AudioContext.
const SR=44100, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const GENS={kick:'Kick',snare:'Snare',clap:'Clap',hat:'Hi-hat dicht',open:'Hi-hat open',shaker:'Shaker',rim:'Rim',tom:'Tom',bell:'Koebel',crash:'Crash',zap:'Zap',riser:'Riser'};
const LEN={kick:.7,snare:.35,clap:.4,hat:.1,open:.45,shaker:.12,rim:.08,tom:.5,bell:.4,crash:1.8,zap:.3,riser:3.4};
function makeDrum(g){
  const dur=LEN[g.type]*g.decay, n=Math.ceil(dur*SR), o=new Float32Array(n), k=2**(g.tune/12);
  let seed=(g.seed||1)*7919%2147483647||1; const rnd=()=>(seed=seed*16807%2147483647)/1073741823.5-1;
  let ph=0,lp=0,bp=0,l2=0; const metal=[205,304,369,522,540,800].map(f=>f*(1+rnd()*.06)*k*(g.type=='crash'?1.4:2)), wob=1+rnd()*.12;
  const svf=(x,f,q)=>{const a=2*Math.sin(Math.PI*Math.min(f,7000)/SR);lp+=a*bp;const hp=x-lp-q*bp;bp+=a*hp;return[lp,bp,hp]};
  for(let i=0;i<n;i++){const t=i/SR,u=t/dur,e=Math.exp(-5*u);let y=0,f;
    switch(g.type){
      case'kick':f=47*k*wob+(110+330*g.tone)*Math.exp(-t*34);ph+=f/SR;y=Math.sin(ph*6.2832)*Math.exp(-4*u)+rnd()*.25*g.tone*Math.exp(-t*400);break;
      case'tom':f=105*k*wob*(1+.6*Math.exp(-t*18));ph+=f/SR;y=Math.sin(ph*6.2832)*e+rnd()*.1*g.tone*Math.exp(-t*60);break;
      case'snare':ph+=185*k*wob*(1+.5*Math.exp(-t*60))/SR;y=Math.sin(ph*6.2832)*Math.exp(-9*u)*.8+svf(rnd(),1500+5000*g.tone,.7)[2]*e*.6;break;
      case'clap':{const b=t<.03?Math.exp(-(t%.0105)*260):Math.exp(-(t-.03)*14/g.decay);y=svf(rnd(),(900+1500*g.tone)*k*wob,.45)[1]*b;break}
      case'hat':case'open':case'crash':{let m=0;for(const q of metal)m+=(t*q%1<.5?1:-1);const x=m/6*.6+rnd()*(.3+.7*g.tone);y=svf(x,6500,.8)[2]*e;break}
      case'shaker':y=svf(rnd(),(3500+3000*g.tone)*k,.5)[1]*Math.sin(Math.PI*Math.min(1,u*1.6))*Math.exp(-2*u);break;
      case'rim':y=(Math.sin(t*6.2832*1700*k*wob)+Math.sin(t*6.2832*(500+700*g.tone)*k))*Math.exp(-7*u);break;
      case'bell':y=svf((t*562*k*wob%1<.5?1:-1)+(t*845*k*wob%1<.5?1:-1),1200+3000*g.tone,.6)[1]*e;break;
      case'zap':f=(200+3800*g.tone)*k*Math.exp(-t*22*wob)+60;ph+=f/SR;y=(ph%1*2-1)*e;break;
      case'riser':y=svf(rnd(),300*k+6000*u*u*(.4+g.tone),.25)[1]*u*u*Math.min(1,(1-u)*60);break;
    }
    o[i]=y;}
  let mx=1e-6;for(const v of o)mx=Math.max(mx,Math.abs(v));
  const d=1+g.drive*8,z=Math.tanh(d);for(let i=0;i<n;i++)o[i]=Math.tanh(o[i]/mx*d)/z*.9*Math.min(1,(n-i)/90);
  return[o];
}
// Rekt of krimpt geluid zonder de toonhoogte te wijzigen (WSOLA).
function stretch(chs,out){
  const x=chs[0],N=2048,H=1024,r=x.length/out,res=chs.map(()=>new Float32Array(out+N)),w=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));let prev=0;
  for(let k=0;k*H<out;k++){let p=Math.round(k*H*r);
    if(k){let best=-1e9,b=0;for(let d=-512;d<=512;d+=8){let s=0;for(let i=0;i<H;i+=8)s+=(x[p+d+i]||0)*(x[prev+H+i]||0);if(s>best){best=s;b=d}}p+=b}
    chs.forEach((c,j)=>{const o=res[j];for(let i=0;i<N;i++)o[k*H+i]+=(c[p+i]||0)*(k||i>H?w[i]:1)});prev=p}
  return res.map(a=>a.slice(0,out));
}
const rawBuf=new Map(), genCache=new Map(), cooked=new Map();
const toBuf=(chs,rate)=>{const b=new AudioBuffer({numberOfChannels:chs.length,length:Math.max(1,chs[0].length),sampleRate:rate});chs.forEach((c,i)=>b.copyToChannel(c,i));return b};
function sourceOf(c){
  if(c.sid)return rawBuf.get(c.sid);
  const k=JSON.stringify(c.gen);let b=genCache.get(k);
  if(!b){b=toBuf(makeDrum(c.gen),SR);genCache.set(k,b);if(genCache.size>150)genCache.delete(genCache.keys().next().value)}
  return b;
}
function sampleBuf(c,bpm){
  const src=sourceOf(c);if(!src)return null;const e=c.edit,key=JSON.stringify([c.sid||c.gen,e,e.fit?bpm:0]),old=cooked.get(c.id);
  if(old&&old.key==key)return old.buf;
  const a=Math.floor(e.start*src.length),z=Math.max(a+64,Math.floor(e.end*src.length));
  let chs=[];for(let i=0;i<Math.min(2,src.numberOfChannels);i++)chs.push(src.getChannelData(i).slice(a,z));
  if(e.rev)chs.forEach(x=>x.reverse());
  if(e.fit)chs=stretch(chs,Math.round(e.fit*15/bpm*src.sampleRate*2**(e.semi/12)));
  const n=chs[0].length,fi=e.fin*n,fo=e.fout*n,d=1+e.drive*10,zt=Math.tanh(d);
  for(const x of chs)for(let i=0;i<n;i++){let v=x[i];if(e.drive)v=Math.tanh(v*d)/zt;x[i]=v*Math.min(1,fi?i/fi:1,fo?(n-i)/fo:1,(n-i)/64)}
  const buf=toBuf(chs,src.sampleRate);cooked.set(c.id,{key,buf});return buf;
}
// Galm moet exact dezelfde samplefrequentie hebben als de context (vaak 48 kHz), anders weigert de browser ze.
const irs=new Map();
function ir(rate){if(!irs.has(rate)){const n=rate*2.4|0;irs.set(rate,toBuf([0,1].map(()=>{let l=0;return Float32Array.from({length:n},(_,i)=>{l+=((Math.random()*2-1)-l)*.45;return l*Math.exp(-i/rate*2.6)*.5})}),rate))}return irs.get(rate)}
// Bouwt mixer; G.strips groeit mee met de kanalen.
function graph(ctx,raw){
  const G={ctx,strips:new Map(),voices:new Set(),last:new Map()},g=v=>{const n=ctx.createGain();n.gain.value=v;return n};
  G.mk=g;G.master=g(1);G.an=ctx.createAnalyser();G.an.fftSize=512;
  if(raw)G.master.connect(ctx.destination);else{const c=ctx.createDynamicsCompressor();c.threshold.value=-9;c.ratio.value=8;c.attack.value=.004;c.release.value=.12;const out=g(.42),lim=ctx.createWaveShaper(); // zachte begrenzer: lineair tot 0,75, daarna afronden tot 0,97
    lim.curve=Float32Array.from({length:4097},(_,i)=>{const x=(i/2048-1)*2,a=Math.abs(x);return Math.sign(x)*(a<.75?a:.75+.22*Math.tanh((a-.75)/.22))});
    G.master.connect(c).connect(out).connect(lim).connect(G.an);G.an.connect(ctx.destination)}
  G.rev=ctx.createConvolver();G.rev.buffer=ir(ctx.sampleRate);G.rev.connect(G.master);
  G.dly=ctx.createDelay(2);const fb=g(.42),f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=300;G.dly.connect(f).connect(fb).connect(G.dly);f.connect(G.master);return G;
}
function syncGraph(G,P,only){
  const solo=P.ch.some(c=>c.solo),ids=new Set(P.ch.map(c=>c.id));
  for(const[id,s]of G.strips)if(!ids.has(id)){s.vol.disconnect();s.duck.disconnect();s.rs.disconnect();s.ds.disconnect();G.strips.delete(id)}
  G.dly.delayTime.value=45/P.bpm;G.master.gain.value=P.vol;
  for(const c of P.ch){let s=G.strips.get(c.id);
    if(!s){const x=G.ctx;s={inp:G.mk(1),lp:x.createBiquadFilter(),hp:x.createBiquadFilter(),pan:x.createStereoPanner(),vol:G.mk(0),duck:G.mk(1),rs:G.mk(0),ds:G.mk(0),an:x.createAnalyser()};
      s.hp.type='highpass';s.an.fftSize=256;s.inp.connect(s.lp).connect(s.hp).connect(s.pan).connect(s.vol).connect(s.duck).connect(G.master);
      s.duck.connect(s.rs).connect(G.rev);s.duck.connect(s.ds).connect(G.dly);s.duck.connect(s.an);G.strips.set(c.id,s)}
    const on=only?c.id==only:!c.mute&&(!solo||c.solo);
    s.vol.gain.value=on?c.vol*c.vol*1.2:0;s.pan.pan.value=c.pan;s.rs.gain.value=c.rev;s.ds.gain.value=c.dly;
    s.lp.frequency.value=c.filt<0?20000*2**(c.filt*8):20000;s.hp.frequency.value=c.filt>0?20*2**(c.filt*8.5):10;}
}
function trig(G,P,c,p,t,len,v){
  const s=G.strips.get(c.id),x=G.ctx;if(!s)return;const mine=!G.only||G.only==c.id;if(!mine&&!c.kick)return;const amp=G.mk(0),A=amp.gain;let srcs=[],end;
  if(c.kind=='smp'){const b=sampleBuf(c,P.bpm);if(!b)return;const n=x.createBufferSource();n.buffer=b;n.playbackRate.value=2**((p-60+c.edit.semi)/12);A.value=v;n.connect(amp);srcs=[n];
    const prev=G.last.get(c.id);if(prev&&c.choke!==false)prev.gain.setTargetAtTime(0,t,.004);G.last.set(c.id,amp);end=t+b.duration/n.playbackRate.value+.02;
    if(c.kick&&!c.mute)for(const d of P.ch)if(d.duck>0){const q=G.strips.get(d.id)?.duck.gain;if(q){q.setTargetAtTime(1-d.duck,t,.006);q.setTargetAtTime(1,t+.07,.075)}}
  }else{const y=c.syn,f=440*2**((p-69)/12),fl=x.createBiquadFilter(),a=Math.max(.003,y.a),hold=t+Math.max(len,a+.01);end=hold+y.r*5+.05;
    const add=(type,fr,det,lv)=>{const o=x.createOscillator(),g=G.mk(lv);o.type=type;o.frequency.value=fr;o.detune.value=det;o.connect(g).connect(fl);srcs.push(o)};
    const u=y.uni;for(let i=0;i<u;i++)add(y.wave,f,u>1?(i/(u-1)*2-1)*y.det:0,1.05/Math.sqrt(u));if(y.sub)add('sine',f/2,0,y.sub*.8);
    if(y.lfo){const o=x.createOscillator(),g=G.mk(y.lfo*3000);o.frequency.value=P.bpm/15/(y.lfr||4);o.connect(g).connect(fl.detune);srcs.push(o)}
    fl.Q.value=y.q;const lo=Math.min(18000,60*2**(y.cut*8)),hi=Math.min(19000,lo*2**(y.env*5));fl.frequency.setValueAtTime(hi,t);fl.frequency.setTargetAtTime(lo,t,Math.max(.01,y.d/3));
    A.setValueAtTime(0,t);A.linearRampToValueAtTime(v,t+a);A.setTargetAtTime(v*y.s,t+a,Math.max(.01,y.d/3));
    A.setTargetAtTime(0,hold,Math.max(.006,y.r));fl.connect(amp)}
  if(!mine)return;amp.connect(s.inp);const voice={srcs,amp,end};G.voices.add(voice);for(const o of srcs){o.start(t);o.stop(end)}
  srcs[0].onended=()=>{G.voices.delete(voice);amp.disconnect()};
}
function hush(G){const t=G.ctx.currentTime;for(const v of G.voices){v.amp.gain.cancelScheduledValues(t);v.amp.gain.setTargetAtTime(0,t,.01);for(const o of v.srcs)try{o.stop(t+.08)}catch{}}for(const s of G.strips.values()){s.lp.frequency.cancelScheduledValues(t);s.duck.gain.cancelScheduledValues(t);s.duck.gain.setTargetAtTime(1,t,.01)}}
const songSteps=P=>(Math.max(-1,...P.pat.flatMap(p=>p.on))+1)*16;
function playStep(G,P,step,t,pat){
  const sd=15/P.bpm,bar=step>>4;if(step%2)t+=P.swing*sd*.66;
  const run=pat?[[pat,step,step,pat.bars*16]]:P.pat.filter(p=>p.on.includes(bar)).map(p=>{let a=bar;while(p.on.includes(a-1))a--;let z=bar+1;if(p.sw)while(p.on.includes(z))z++;return[p,(bar-a)%p.bars*16+step%16,(bar-a)*16+step%16,(z-a)*16]});
  // Filterbeweging over de hele aaneengesloten lengte van het patroon.
  for(const[p,,k,n]of run)if(p.sw)for(const c of P.ch)if(p.n[c.id]?.length){const f=G.strips.get(c.id)?.lp.frequency;if(!f)continue;const top=c.filt<0?20000*2**(c.filt*8):18000,u=k/(n-1),v=p.sw=='op'?u:1-u;f.setTargetAtTime(260*(top/260)**v,t,sd);if(k==n-1)f.setValueAtTime(top,t+sd*.98)}
  for(const[p,l]of run)for(const c of P.ch)for(const n of p.n[c.id]||[])if(n.t==l)trig(G,P,c,n.p,t,n.l*sd,n.v);
}
async function render(P,only){
  const n=songSteps(P);if(!n)throw Error('Het arrangement is nog leeg.');const sd=15/P.bpm,ctx=new OfflineAudioContext(2,Math.ceil((n*sd+2.5)*SR),SR),G=graph(ctx,!!only),B=8;G.only=only;
  // Per halve maat inplannen en oude stemmen loskoppelen: veel sneller dan alles vooraf klaarzetten.
  const chunk=a=>{for(const v of G.voices)if(v.end<a*sd-.1){v.amp.disconnect();G.voices.delete(v)}for(let s=a;s<Math.min(n,a+B);s++)playStep(G,P,s,s*sd+.02)};
  syncGraph(G,P,only);
  if(ctx.suspend){chunk(0);for(let a=B;a<n;a+=B)ctx.suspend(a*sd).then(()=>{chunk(a);ctx.resume()})}else for(let a=0;a<n;a+=B)chunk(a);
  return ctx.startRendering();
}
const pcm=f=>{const o=new Int16Array(f.length);for(let i=0;i<f.length;i++)o[i]=clamp(f[i],-1,1)*32767;return o};
function wav(b){const L=pcm(b.getChannelData(0)),R=pcm(b.getChannelData(1)),n=L.length,a=new ArrayBuffer(44+n*4),d=new DataView(a),s=(o,t)=>[...t].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));
  s(0,'RIFF');d.setUint32(4,36+n*4,true);s(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,SR,true);d.setUint32(28,SR*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);s(36,'data');d.setUint32(40,n*4,true);
  const q=new Int16Array(a,44);for(let i=0;i<n;i++){q[2*i]=L[i];q[2*i+1]=R[i]}return new Uint8Array(a)}
function zip(files){const T=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xEDB88320^i>>>1:i>>>1;return i}),crc=u=>{let c=-1;for(let i=0;i<u.length;i++)c=T[(c^u[i])&255]^c>>>8;return(c^-1)>>>0},parts=[],cen=[];let off=0,cs=0;
  for(const[name,u]of files){const nm=new TextEncoder().encode(name),c=crc(u),h=(sig,x)=>{const b=new Uint8Array((x?46:30)+nm.length),d=new DataView(b.buffer),o=x?2:0;d.setUint32(0,sig,true);if(x)d.setUint16(4,20,true);d.setUint16(4+o,20,true);d.setUint16(6+o,2048,true);d.setUint16(12+o,33,true);d.setUint32(14+o,c,true);d.setUint32(18+o,u.length,true);d.setUint32(22+o,u.length,true);d.setUint16(26+o,nm.length,true);if(x)d.setUint32(42,off,true);b.set(nm,x?46:30);return b};
    const l=h(0x04034b50),x=h(0x02014b50,1);parts.push(l,u);cen.push(x);off+=l.length+u.length;cs+=x.length}
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);return new Blob([...parts,...cen,e.buffer])}
