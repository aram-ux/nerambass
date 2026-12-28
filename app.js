{
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const COL=['#e8432e','#f58a2c','#f7cf46','#f3e8dc','#e88aa0','#b9572f','#d8a47f','#c4456b'],STC=['--red','--or','--ye','--wh'];
const NOTE=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],TABS={nummers:'Nummers',beat:'Beat',noten:'Noten',klank:'Klank',mix:'Mixer',lib:'Bibliotheek'};
let P,sel=0,cp=0,tab='nummers',page=0,soft=false,nlen=2,songMode=true,ctx,G,playing=false,cur=0,home=0,nt=0,queue=[],timer,now=-1,hist=[],fut=[],snap='',lib=[],mine=[],q='',rec=null,mem=new Map(),busy=false,dl=null;
const ch=()=>P.ch[sel],pt=()=>P.pat[cp],notes=(c=ch())=>pt().n[c.id]||(pt().n[c.id]=[]);
let mt;const say=(s,keep)=>{$('#msg').textContent=s;clearTimeout(mt);if(!keep)mt=setTimeout(()=>$('#msg').textContent='',4500)};

// De naam 'muziekstudio' hieronder en in projectbestanden blijft, zodat eerder bewaard werk blijft laden.
// Opslag in deze browser: project, bibliotheekindex en audiobestanden.
const dbp=new Promise(r=>{setTimeout(r,1500,null);try{const o=indexedDB.open('muziekstudio',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onsuccess=()=>r(o.result);o.onerror=()=>r(null)}catch{r(null)}});
const rq=(m,f)=>dbp.then(d=>d&&new Promise(r=>{try{const t=d.transaction('k',m),x=f(t.objectStore('k'));t.oncomplete=()=>r(x.result??true);t.onerror=t.onabort=()=>r(null)}catch{r(null)}}));
const put=(k,v)=>rq('readwrite',s=>s.put(v,k)),get=k=>rq('readonly',s=>s.get(k)).then(v=>v===true?null:v),del=k=>rq('readwrite',s=>s.delete(k));
const blobOf=async id=>mem.get(id)||await get('s:'+id);
async function load(id){if(rawBuf.has(id))return rawBuf.get(id);const b=await blobOf(id);if(!b)return null;const a=await new OfflineAudioContext(1,1,SR).decodeAudioData(await b.arrayBuffer());rawBuf.set(id,a);return a}
const loadAll=()=>Promise.all(P.ch.filter(c=>c.sid).map(c=>load(c.sid).catch(()=>null)));

let st;
function commit(){let s=JSON.stringify(P);if(s==snap)return;if(snap){hist.push(snap);if(!P.mod){P.mod=true;s=JSON.stringify(P)}}if(hist.length>120)hist.shift();fut=[];snap=s;store()}
function store(){clearTimeout(st);st=setTimeout(()=>put('p',snap),250)}
function setP(p,fresh){P=p;for(const c of P.ch)if(c.syn){c.syn.lfo??=0;c.syn.lfr??=4}sel=clamp(sel,0,P.ch.length-1);cp=clamp(cp,0,P.pat.length-1);page=Math.min(page,pt().bars-1);if(fresh){sel=cp=page=0;hist=[];fut=[];snap='';commit()}loadAll().then(()=>tab=='klank'&&draw());sync();draw()}
// Aangepast werk gaat eerst naar 'Jouw versies' voor er iets anders geladen wordt.
function keep(){if(!P||P.mod===false)return;mine.unshift({id:uid(),name:P.name,when:new Date().toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),s:JSON.stringify(P)});mine=mine.slice(0,40);put('mine',mine)}
function open_(p,go){keep();stop();home=cur=0;now=-1;songMode=true;setP(p,true);ghost();$('#arr').scrollLeft=0;if(go)play()}
function undo(a,b){if(!a.length)return;b.push(snap);snap=a.pop();store();setP(JSON.parse(snap))}

// iPhone dempt webgeluid als de stilknop aanstaat; een stil audio-element zet de pagina op 'afspelen'.
let quiet;
function audio(){
  if(!ctx){const x=new AudioContext({latencyHint:'interactive'});G=graph(x);ctx=x;
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    if(/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.maxTouchPoints>1){quiet=new Audio(URL.createObjectURL(new Blob([wav(toBuf([new Float32Array(SR/2),new Float32Array(SR/2)],SR))],{type:'audio/wav'})));quiet.loop=true}}
  quiet?.play().catch(()=>{});if(ctx.state!='running')ctx.resume().catch(()=>{});sync()}
const sync=()=>{if(G)syncGraph(G,P)};
function hit(c,p=60,v=.9){audio();if(c.sid&&!rawBuf.has(c.sid))return load(c.sid).then(b=>b&&trig(G,P,c,p,ctx.currentTime+.01,.25,v));trig(G,P,c,p,ctx.currentTime+.01,.25,v)}
function total(){return songMode?songSteps(P):pt().bars*16}
function tick(){while(nt<ctx.currentTime+.16){const n=total();if(!n)return stop();if(cur>=n)cur=0;playStep(G,P,cur,nt,songMode?null:pt());queue.push([cur,nt]);cur++;nt+=15/P.bpm}}
async function play(){try{await start()}catch(e){stop();say('Afspelen lukt niet: '+(e?.message||e),1)}}
async function start(){if(playing)return stop();if(!P)return say('De studio laadt nog. Probeer het zo opnieuw.');if(songMode&&!songSteps(P))return say('Het arrangement is leeg. Klik eerst maten aan, of speel het patroon.');audio();playing=true;$('#play').textContent='Stop';await Promise.race([loadAll(),new Promise(r=>setTimeout(r,4000))]);if(!playing)return;setTimeout(()=>{if(playing&&ctx.state!='running'){stop();say('De browser houdt het geluid tegen. Klik nog eens op Speel, of open de pagina in Chrome of Safari.',1)}},1500);nt=ctx.currentTime+.06;queue=[];timer=setInterval(tick,30);tick()}
function stop(){playing=false;clearInterval(timer);if(G)hush(G);quiet?.pause();sync();queue=[];cur=songMode?home:0;now=cur||-1;$('#play').textContent='Speel';ghost()}

const CW=26,RH=32,TOP=24,KW=26,KH=16,HI=96,LO=24;let bars=64;
function cv(c,w,h){const d=Math.min(2,devicePixelRatio||1);c.width=w*d;c.height=h*d;c.style.width=w+'px';c.style.height=h+'px';const g=c.getContext('2d');g.scale(d,d);g.font='12px Archivo,Arial';g.textBaseline='middle';return g}
function drawSong(){
  bars=Math.max(64,songSteps(P)/16+16);
  $('#rows').innerHTML=P.pat.map((p,i)=>`<button data-a="pat" data-i="${i}" aria-pressed="${i==cp}"><i style="background:${COL[i%8]}"></i>${esc(p.name)}</button>`).join('')+'<button class="new" data-a="newpat">+ patroon</button>';
  const g=cv($('#song'),bars*CW,TOP+RH*P.pat.length+8);
  for(let b=0;b<bars;b++){if(b%4==0){g.fillStyle='#cbb4b0';g.fillText(b+1,b*CW+3,12)}P.pat.forEach((p,i)=>{const y=TOP+i*RH,on=p.on.includes(b);g.fillStyle=on?COL[i%8]:b>>2&1?'#2b1f23':'#33262a';const j=on&&p.on.includes(b+1);g.fillRect(b*CW+1,y+1,CW-(j?0:2),RH-3);if(on&&!p.on.includes(b-1)){g.fillStyle='#21171a';g.fillRect(b*CW+4,y+6,3,RH-13)}})}
}
const RK=['beat'];
const vn=(n,s)=>`<label>${n}<output></output><input type="range" ${s}></label>`;
const sl=(n,path,a,b,s,f='')=>vn(n,`data-p="${path}" data-f="${f}" min="${a}" max="${b}" step="${s}"`);
const FMT={pct:v=>Math.round(v*100)+'%',st:v=>(v>0?'+':'')+v+' st',ms:v=>v<1?Math.round(v*1000)+' ms':(+v).toFixed(1)+' s',x:v=>(+v).toFixed(2)+'×',f:v=>!+v?'uit':v<0?'laag '+Math.round(-v*100):'hoog '+Math.round(v*100),pan:v=>!+v?'midden':v<0?'L'+Math.round(-v*100):'R'+Math.round(v*100),'':v=>v};
const ref=(o,p)=>{const k=p.split('.'),l=k.pop();return[k.reduce((a,b)=>a[b],o),l]};
function bind(root=$('#main')){root.querySelectorAll('[data-p]').forEach(e=>{const[o,k]=ref(e.dataset.c?P.ch[e.dataset.c]:e.dataset.g?P:ch(),e.dataset.p);e.value=o[k];const t=e.parentNode.querySelector('output');if(t)t.textContent=(FMT[e.dataset.f]||String)(o[k])})}
function opts(o,v){return Object.entries(o).map(([k,n])=>`<option value="${esc(k)}"${k==v?' selected':''}>${esc(n)}</option>`).join('')}
const chSel=()=>`<select id="chs" aria-label="Kanaal">${opts(P.ch.map(c=>c.name),sel)}</select>`;
function draw(){
  $('#bpm').value=P.bpm;$('#swing').value=P.swing;$('#mode').textContent=songMode?'Hele nummer':'Alleen patroon';
  drawSong();$('nav').innerHTML=Object.entries(TABS).map(([k,n])=>`<button role="tab" data-a="tab" data-t="${k}" aria-selected="${k==tab}">${n}</button>`).join('');
  const m=$('#main'),sx=[m.scrollLeft,m.scrollTop];m.innerHTML=VIEW[tab]();bind();AFTER[tab]?.();m.scrollTo(...sx)
}
const VIEW={
nummers(){const len=s=>{const b=s.form.split('/').reduce((a,x)=>a+parseInt(x),0)*240/s.bpm;return Math.floor(b/60)+':'+String(Math.round(b%60)).padStart(2,'0')};return`<div class="bar"><span>Naam van dit nummer</span><input id="sname" type="text" aria-label="Naam van dit nummer" value="${esc(P.name)}"></div>`+(mine.length?`<h2>Jouw versies</h2><div class="songs">${mine.map(m=>`<div><button data-a="myopen" data-k="${esc(m.id)}"><strong>${esc(m.name)}</strong><small>Bewaard ${esc(m.when)}</small></button><button data-a="mydel" data-k="${esc(m.id)}" aria-label="${esc(m.name)} wissen">×</button></div>`).join('')}</div>`:'')+Object.entries(DEMOS).map(([g,a])=>`<h2>${esc(g)}</h2><div class="songs">${a.map((s,i)=>`<button data-a="demo" data-g="${esc(g)}" data-i="${i}" aria-pressed="${s.t==P.name}"><strong>${esc(s.t)}</strong><em>${s.bpm} BPM, ${len(s)}</em><small>${esc(s.i)}</small></button>`).join('')}</div>`).join('')},
beat(){const p=pt(),pg=page*16;return`<div class="bar"><input id="pname" type="text" aria-label="Naam patroon" value="${esc(p.name)}" style="width:150px"><select id="pbars" aria-label="Lengte patroon">${opts({1:'1 maat',2:'2 maten',4:'4 maten',8:'8 maten'},p.bars)}</select>${p.bars>1?Array.from({length:p.bars},(_,i)=>`<button data-a="page" data-i="${i}" aria-pressed="${i==page}" aria-label="Maat ${i+1}">${i+1}</button>`).join(''):''}<button data-a="soft" aria-pressed="${soft}">Zachte aanslag</button><select id="psw" aria-label="Filterbeweging">${opts({'':'Filter staat stil',op:'Filter gaat open',neer:'Filter gaat dicht'},p.sw||'')}</select><button data-a="copypat">Kopieer patroon</button><button data-a="delpat">Wis patroon</button></div>`+
 P.ch.map((c,i)=>{const ns=p.n[c.id]||[],mel=c.kind=='syn'||ns.some(n=>n.p!=60);let r=`<button class="nm" data-a="sel" data-i="${i}" aria-pressed="${i==sel}">${esc(c.name)}</button><button class="m" data-a="mute" data-i="${i}" aria-pressed="${c.mute}" aria-label="Demp ${esc(c.name)}">M</button>`;
  if(mel){const v=ns.filter(n=>n.t>=pg&&n.t<pg+16),a=Math.min(...v.map(n=>n.p)),z=Math.max(...v.map(n=>n.p),a+1);r+=`<button class="mini" data-a="roll" data-i="${i}" aria-label="Noten van ${esc(c.name)}">${v.length?v.map(n=>`<b style="left:${(n.t-pg)/.16}%;width:${n.l/.16-.4}%;top:${4+(z-n.p)/(z-a)*27}px"></b>`).join(''):'Teken noten'}</button>`}
  else for(let s=0;s<16;s++){const n=ns.find(n=>n.t==pg+s);r+=`<button class="st${n?' on'+(n.v<.7?' soft':''):''}" style="--c:var(${STC[s>>2]})" data-a="step" data-i="${i}" data-s="${s}" aria-label="${esc(c.name)} stap ${s+1}" aria-pressed="${!!n}"></button>`}
  return`<div class="rk">${r}</div>`}).join('')+`<div class="bar" style="margin-top:12px"><select id="addch" aria-label="Kanaal toevoegen"><option value="">+ Drum of synth…</option><optgroup label="Drum">${opts(GENS)}</optgroup><optgroup label="Synth">${opts(Object.fromEntries(Object.keys(PRE).map(k=>['~'+k,k])))}</optgroup></select><label class="file">+ Eigen sample<input type="file" id="up1" accept="audio/*" multiple></label></div>`},
noten(){return`<div class="bar">${chSel()}<span>Nootlengte</span><select id="nlen" aria-label="Nootlengte">${opts({1:'1/16',2:'1/8',4:'1/4',8:'1/2',16:'1 maat'},nlen)}</select><span>Toonaard</span><select id="root" aria-label="Grondtoon">${opts(NOTE,P.root)}</select><select id="minor" aria-label="Majeur of mineur">${opts({1:'mineur',0:'majeur'},+P.minor)}</select><button data-a="idea">Verzin melodie</button><button data-a="chords">Verzin akkoorden</button><button data-a="clr">Wis noten</button></div><div id="roll"><canvas id="keys"></canvas><div class="cv"><canvas id="grid" aria-label="Pianorol"></canvas><div class="ph" id="ph2"></div></div></div>`},
klank(){const c=ch();let h=`<div class="bar">${chSel()}<input id="cname" type="text" aria-label="Naam kanaal" value="${esc(c.name)}" style="width:150px"><button data-a="hear">Luister</button><button data-a="dupch">Kopieer kanaal</button><button data-a="delch">Wis kanaal</button></div>`;
 if(c.kind=='syn')return h+`<div class="bar"><span>Preset</span><select id="pre"><option value="">Kies…</option>${opts(Object.fromEntries(Object.keys(PRE).map(k=>[k,k])))}</select><span>Golf</span><select id="wv">${opts({sawtooth:'Zaagtand',square:'Blok',triangle:'Driehoek',sine:'Sinus'},c.syn.wave)}</select><button data-a="rndsyn">Willekeurige klank</button></div><div class="ed">`+
  sl('Stemmen','syn.uni',1,5,1)+sl('Ontstemming','syn.det',0,50,1)+sl('Sub','syn.sub',0,1,.01,'pct')+sl('Filter','syn.cut',0,1,.01,'pct')+sl('Resonantie','syn.q',0,22,.5)+sl('Filteromhullende','syn.env',0,1,.01,'pct')+sl('Aanzet','syn.a',.003,1.5,.001,'ms')+sl('Verval','syn.d',.02,2,.01,'ms')+sl('Aanhouden','syn.s',0,1,.01,'pct')+sl('Uitsterven','syn.r',.01,1,.01,'ms')+sl('Wobbel','syn.lfo',0,1,.01,'pct')+sl('Wobbel om de … stappen','syn.lfr',1,32,1)+'</div>';
 h+=`<canvas id="wave" aria-label="Golfvorm, sleep begin en einde"></canvas>`;
 if(c.gen)h+=`<div class="bar"><span>Zelfgemaakte klank</span><select id="gt">${opts(GENS,c.gen.type)}</select><button data-a="rndgen">Nieuwe variant</button></div><div class="ed">`+sl('Stemming','gen.tune',-24,24,1,'st')+sl('Lengte','gen.decay',.2,3,.05,'x')+sl('Helderheid','gen.tone',0,1,.01,'pct')+sl('Vervorming','gen.drive',0,1,.01,'pct')+'</div><h2>Bewerken</h2>';
 const F={0:'Originele snelheid',2:'1/2 tel',4:'1 tel',8:'2 tellen',16:'1 maat',32:'2 maten',64:'4 maten',128:'8 maten'};
 return h+`<div class="bar"><button data-a="rev" aria-pressed="${c.edit.rev}">Omkeren</button><button data-a="kick" aria-pressed="${!!c.kick}">Stuurt pompeffect</button><span>Op tempo</span><select id="fit">${opts(F,c.edit.fit)}</select><button data-a="autofit">Raad de lengte</button><button data-a="slice">Knip in 8 kanalen</button></div><div class="ed">`+sl('Begin','edit.start',0,.99,.001,'pct')+sl('Einde','edit.end',.01,1,.001,'pct')+sl('Toonhoogte','edit.semi',-24,24,1,'st')+sl('Infaden','edit.fin',0,1,.01,'pct')+sl('Uitfaden','edit.fout',0,1,.01,'pct')+sl('Vervorming','edit.drive',0,1,.01,'pct')+'</div>'},
mix(){return`<div class="mix">`+P.ch.map((c,i)=>{const s=(n,p,a,b,f)=>vn(n,`data-c="${i}" data-p="${p}" data-f="${f}" min="${a}" max="${b}" step="0.01"`);return`<div class="strip"><h3>${esc(c.name)}</h3>${s('Volume','vol',0,1,'pct')}<div class="mt"><i data-m="${i}"></i></div>${s('Balans','pan',-1,1,'pan')}${s('Filter','filt',-1,1,'f')}${s('Galm','rev',0,1,'pct')}${s('Echo','dly',0,1,'pct')}${s('Pompen','duck',0,1,'pct')}<div class="two"><button class="m" data-a="mute" data-i="${i}" aria-pressed="${c.mute}" aria-label="Demp ${esc(c.name)}">M</button><button data-a="solo" data-i="${i}" aria-pressed="${c.solo}" aria-label="Solo ${esc(c.name)}">S</button></div></div>`}).join('')+`<div class="strip"><h3>Totaal</h3>${vn('Volume','data-g="1" data-p="vol" data-f="pct" min="0" max="1" step="0.01"')}<div class="mt"><i data-m="t"></i></div></div></div>`},
lib(){const l=lib.filter(x=>x.name.toLowerCase().includes(q.toLowerCase()));return`<div class="bar"><label class="file">Bestanden toevoegen<input type="file" id="up2" accept="audio/*" multiple></label><label class="file">Hele map toevoegen<input type="file" id="up3" webkitdirectory multiple></label><button data-a="rec" aria-pressed="${!!rec}">${rec?'Stop opname':'Neem op met microfoon'}</button><button data-a="pack">Maak 24 nieuwe drumklanken</button><input id="q" type="search" placeholder="Zoek" aria-label="Zoek sample" value="${esc(q)}" style="width:170px"></div><p>${lib.length?`${lib.length} klanken in deze browser. Klik om te luisteren, + zet er een in je nummer.${l.length>200?' De eerste 200 staan hieronder; zoek om te verfijnen.':''}`:'Nog leeg. Sleep geluidsbestanden hierheen, voeg een hele map toe of laat drumklanken maken.'}</p><div class="lib">${l.slice(0,200).map(x=>`<div><button data-a="lplay" data-k="${esc(x.id)}">${esc(x.name)}</button><button data-a="ladd" data-k="${esc(x.id)}" aria-label="${esc(x.name)} in nummer zetten">+</button><button data-a="ldel" data-k="${esc(x.id)}" aria-label="${esc(x.name)} wissen">×</button></div>`).join('')}</div>`}};
const inKey=p=>(P.minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).includes((p-P.root+120)%12);
function drawRoll(){const n=pt().bars*16,h=(HI-LO+1)*KH,g=cv($('#grid'),n*KW,h),k=cv($('#keys'),46,h);
  for(let p=HI;p>=LO;p--){const y=(HI-p)*KH,b=[1,3,6,8,10].includes(p%12);k.fillStyle=b?'#3a2a2f':'#f3e8dc';k.fillRect(0,y,45,KH-1);k.fillStyle=b?'#cbb4b0':'#21171a';if(p%12==0||p%12==P.root)k.fillText(NOTE[p%12]+(Math.floor(p/12)-1),6,y+8);g.fillStyle=inKey(p)?p%12==P.root?'#4a343a':'#392a2e':'#271c1f';g.fillRect(0,y,n*KW,KH-1)}
  for(let s=0;s<n;s++){g.fillStyle=s%16==0?'#a88b86':s%4==0?'#6d5259':'#2e2125';g.fillRect(s*KW,0,1,h)}
  for(const x of notes()){g.fillStyle=COL[sel%8];g.globalAlpha=.45+.55*x.v;g.fillRect(x.t*KW+1,(HI-x.p)*KH,x.l*KW-2,KH-1);g.globalAlpha=1}}
function drawWave(){const e=$('#wave');if(!e)return;const c=ch(),b=sourceOf(c),w=e.clientWidth,h=130,g=cv(e,w,h);e.style.width='100%';if(!b){g.fillStyle='#cbb4b0';g.fillText('Sample niet gevonden in deze browser',12,65);return}
  const d=b.getChannelData(0),s=d.length/w;for(let x=0;x<w;x++){let m=0;for(let i=x*s|0,z=(x+1)*s,q=Math.max(1,s/60|0);i<z;i+=q)m=Math.max(m,Math.abs(d[i]||0));const u=x/w;g.fillStyle=u>=c.edit.start&&u<=c.edit.end?'#f58a2c':'#5b444a';g.fillRect(x,65-m*60,1,Math.max(1,m*120))}
  g.fillStyle='#fff';for(const u of[c.edit.start,c.edit.end])g.fillRect(clamp(u*w-1,0,w-3),0,3,h)}
const AFTER={noten(){drawRoll();const n=notes(),m=n.length?n.reduce((a,x)=>a+x.p,0)/n.length:60,r=$('#roll');r.scrollTop=(HI-m)*KH-r.clientHeight/2;},klank:drawWave};

const addCh=c=>{P.ch.push(c);sel=P.ch.length-1;sync();commit()};
async function addFiles(fs,toSong){fs=[...fs].filter(f=>/^audio|^video\/webm/.test(f.type)||/\.(wav|mp3|ogg|flac|aiff?|m4a)$/i.test(f.name));if(!fs.length)return say('Geen geluidsbestanden gevonden.');let bad=0,ok=0;const big=fs.length>40;
  for(const f of fs){const id=uid();try{const blob=new Blob([await f.arrayBuffer()],{type:f.type});mem.set(id,blob);if(!big)await load(id);if(await put('s:'+id,blob))mem.delete(id);lib.unshift({id,name:f.name.replace(/\.\w+$/,'')});ok++;if(toSong&&ok<=8)fromLib(id)}catch{mem.delete(id);bad++}if(big&&ok%25==0)say(`${ok} van ${fs.length} toegevoegd`,1)}
  put('lib',lib);draw();say(`${ok} ${ok==1?'sample':'samples'} toegevoegd${bad?`, ${bad} onleesbaar`:''}.`)}
function fromLib(id){const x=lib.find(l=>l.id==id);addCh(base(x.name,{kind:'smp',...(x.gen?{gen:{...x.gen}}:{sid:id}),kick:x.gen?.type=='kick',edit:EDIT()}))}
const R=(a,b)=>a+Math.random()*(b-a),rgen=type=>({type,tune:Math.round(R(-7,7)),decay:+R(.5,1.7).toFixed(2),tone:+R(0,1).toFixed(2),drive:+(R(0,1)**2).toFixed(2),seed:1+Math.floor(R(0,99999))});
async function record(){if(rec){rec.stop();return}try{const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false}}),r=new MediaRecorder(s),d=[];r.ondataavailable=e=>d.push(e.data);r.onstop=()=>{s.getTracks().forEach(t=>t.stop());rec=null;const b=new Blob(d,{type:r.mimeType});b.name='Opname '+new Date().toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'});addFiles([b],false)};r.start();rec=r;draw();say('Opname loopt…',1)}catch{say('De microfoon is hier niet beschikbaar. Voeg een geluidsbestand toe.')}}
function idea(chords){const n=pt().bars,sc=[];for(let p=LO;p<=HI;p++)if(inKey(p))sc.push(p);const out=[],b=sc.findIndex(p=>p>=(chords?53:64)&&p%12==P.root);
  if(chords){const pr=(P.minor?[[0,5,2,6],[0,3,5,4],[0,6,5,6]]:[[0,4,5,3],[5,3,0,4],[0,5,3,4]])[R(0,3)|0];for(let i=0;i<n;i++){const d=pr[i%4],r=d>3?d-7:d;for(const k of[0,2,4])for(const t of nlen>=8?[0]:[0,3,6,10,13])out.push({t:16*i+t,p:sc[b+r+k],l:nlen>=8?16:Math.min(nlen,3),v:.65})}}
  else{let d=0,m=[];for(let t=0;t<16;t+=Math.random()<.35?1:2)if(Math.random()<.68){d=clamp(d+Math.round(R(-2.4,2.4)),-4,7);m.push([t,d])}for(let i=0;i<n;i++)m.forEach(([t,k],j)=>out.push({t:16*i+t,p:sc[clamp(b+(i%4==3&&j>m.length-3?k-1:k),0,sc.length-1)],l:Math.min(nlen,2),v:.8}))}
  pt().n[ch().id]=out;commit();draw()}

const b64=async b=>{const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
async function give(filename,data){if(!dl)return say('Bewaren kan alleen als je deze pagina op claude.ai opent.');try{await dl.save({filename,data});say('Bestand klaar: '+filename)}catch(e){say(e.code=='declined'?'Niet bewaard.':'Bewaren lukte niet. Probeer het in de browser op je computer.')}}
async function doFile(w){if(w=='open')return $('#proj').click();if(busy)return;busy=true;stop();try{await loadAll();const nm=P.name;
  if(w=='save'){const s={};for(const c of P.ch)if(c.sid&&!s[c.sid]){const b=await blobOf(c.sid);if(b)s[c.sid]={type:b.type,name:c.name,d:await b64(b)}}await give(nm+'.json',JSON.stringify({muziekstudio:1,project:P,samples:s}))}
  if(w=='mp3'){say('Nummer wordt berekend…',1);if(!window.lamejs)await new Promise((r,j)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';s.onload=r;s.onerror=()=>j(Error('De MP3-module laadt niet. Kies de WAV-sporen.'));document.head.append(s)});
    const a=await render(P),L=pcm(a.getChannelData(0)),Rr=pcm(a.getChannelData(1)),e=new lamejs.Mp3Encoder(2,SR,192),o=[];for(let i=0,k=0;i<L.length;i+=1152,k++){o.push(new Uint8Array(e.encodeBuffer(L.subarray(i,i+1152),Rr.subarray(i,i+1152))));if(k%300==0){say(`MP3 maken: ${Math.round(i/L.length*100)}%`,1);await new Promise(r=>setTimeout(r))}}o.push(new Uint8Array(e.flush()));await give(nm+'.mp3',new Blob(o))}
  if(w=='wav'){const f=[['00 mix.wav',wav(await render(P))]];for(const[i,c]of P.ch.entries()){if(!P.pat.some(p=>p.on.length&&p.n[c.id]?.length))continue;say(`Spoor ${i+1} van ${P.ch.length}…`,1);f.push([String(i+1).padStart(2,'0')+' '+c.name.replace(/[^\p{L}\p{N} _-]/gu,'')+'.wav',wav(await render(P,c.id))])}await give(nm+'.zip',zip(f))}
 }catch(e){say(e.message||'Dat lukte niet.')}finally{busy=false}}
async function openProj(f){try{const j=JSON.parse(await f.text()),p=j.project;if(!j.muziekstudio||!p.ch.length||!p.pat.length||!p.ch.every(c=>c.id&&(c.kind=='syn'?c.syn:c.edit&&(c.gen||c.sid)))||!p.pat.every(x=>x.n&&Array.isArray(x.on)))throw 0;
  for(const[id,s]of Object.entries(j.samples||{})){const b=new Blob([Uint8Array.from(atob(s.d),c=>c.charCodeAt(0))],{type:s.type});mem.set(id,b);put('s:'+id,b);if(!lib.some(l=>l.id==id))lib.unshift({id,name:s.name})}put('lib',lib);p.bpm=clamp(+p.bpm||124,60,200);open_(p);say('Project geopend.')}catch{say('Dit is geen projectbestand van Nerambass.')}}

function setStep(i,s,on){const c=P.ch[i],a=notes(c),t=page*16+s,k=a.findIndex(n=>n.t==t);if(k>=0)a.splice(k,1);if(on)a.push({t,p:60,l:1,v:soft?.5:1});const e=$(`.st[data-i="${i}"][data-s="${s}"]`);e.className='st'+(on?' on'+(soft?' soft':''):'');e.setAttribute('aria-pressed',on);if(on&&!playing)hit(c,60,soft?.5:.9)}
const has=(i,s)=>(pt().n[P.ch[i].id]||[]).some(n=>n.t==page*16+s);
const later=f=>(commit(),sync(),draw(),f);
const ACT={
 demo(d){open_(build(DEMOS[d.g][d.i]),true)},myopen(d){const m=mine.find(x=>x.id==d.k),p=JSON.parse(m.s);keep();P.mod=false;mine=mine.filter(x=>x!=m);put('mine',mine);open_(p,true)},mydel(d){mine=mine.filter(x=>x.id!=d.k);put('mine',mine);draw()},
 play,undo:()=>undo(hist,fut),redo:()=>undo(fut,hist),mode(){const p=playing;if(p)stop();songMode=!songMode;cur=0;draw();if(p)play()},
 tab(d){tab=d.t;$('#main').scrollTo(0,0);draw()},pat(d){cp=+d.i;page=0;if(!songMode)cur=0;if(tab!='noten')tab='beat';draw()},
 newpat(){P.pat.push(pat('Patroon '+(P.pat.length+1),1,{},[]));cp=P.pat.length-1;page=0;tab='beat';later()},
 copypat(){const p=JSON.parse(JSON.stringify(pt()));p.id=uid();p.name+=' kopie';p.on=[];P.pat.push(p);cp=P.pat.length-1;later()},
 delpat(){if(P.pat.length<2)return say('Een nummer heeft minstens één patroon nodig.');P.pat.splice(cp,1);cp=Math.max(0,cp-1);page=0;later();say('Patroon gewist. ↶ zet het terug.')},
 page(d){page=+d.i;draw()},soft(){soft=!soft;draw()},sel(d){sel=+d.i;hit(ch(),ch().kind=='syn'?57:60);draw()},roll(d){sel=+d.i;tab='noten';draw()},
 mute(d){const c=P.ch[d.i];c.mute=!c.mute;later()},solo(d){const c=P.ch[d.i];c.solo=!c.solo;later()},
 hear(){hit(ch(),ch().kind=='syn'?57:60)},clr(){pt().n[ch().id]=[];later()},idea:()=>idea(0),chords:()=>idea(1),
 dupch(){const c=JSON.parse(JSON.stringify(ch()));c.id=uid();c.name+=' 2';addCh(c);draw()},
 delch(){if(P.ch.length<2)return say('Een nummer heeft minstens één kanaal nodig.');const id=ch().id;P.ch.splice(sel,1);for(const p of P.pat)delete p.n[id];sel=Math.max(0,sel-1);later();say('Kanaal gewist. ↶ zet het terug.')},
 rndgen(){ch().gen=rgen(ch().gen.type);later();hit(ch())},rndsyn(){const w=['sawtooth','square','triangle'];Object.assign(ch().syn,{wave:w[R(0,3)|0],uni:1+(R(0,4)|0),det:R(0,25)|0,sub:+R(0,.7).toFixed(2),cut:+R(.2,.75).toFixed(2),q:R(0,12)|0,env:+R(0,.8).toFixed(2),a:R(0,1)<.75?.003:.3,d:+R(.06,.8).toFixed(2),s:+R(0,.8).toFixed(2),r:+R(.02,.3).toFixed(2)});later();hit(ch(),57)},
 rev(){ch().edit.rev=!ch().edit.rev;later();hit(ch())},kick(){ch().kick=!ch().kick;later()},
 autofit(){const c=ch(),b=sourceOf(c);if(!b)return;const s=b.duration*(c.edit.end-c.edit.start)/(15/P.bpm);c.edit.fit=[2,4,8,16,32,64,128].reduce((a,x)=>Math.abs(Math.log(x/s))<Math.abs(Math.log(a/s))?x:a);later();hit(c)},
 slice(){const c=ch(),{start:a,end:z}=c.edit,n=pt(),st=n.bars*2;for(let i=0;i<8;i++){const d=JSON.parse(JSON.stringify(c));d.id=uid();d.name=c.name+' '+(i+1);d.kick=false;d.edit.start=a+(z-a)*i/8;d.edit.end=a+(z-a)*(i+1)/8;if(d.edit.fit)d.edit.fit/=8;P.ch.push(d);n.n[d.id]=[{t:i*st,p:60,l:1,v:1}]}n.n[c.id]=[];tab='beat';later();say('Geknipt: 8 kanalen staan onderaan de beat.')},
 rec:record,pack(){const t=Object.keys(GENS);for(let i=0;i<24;i++){const g=rgen(t[i%12]);lib.unshift({id:uid(),name:GENS[g.type]+' '+g.seed,gen:g})}put('lib',lib);draw()},
 lplay(d){const x=lib.find(l=>l.id==d.k);audio();(x.gen?Promise.resolve(toBuf(makeDrum(x.gen),SR)):load(x.id)).then(b=>{if(!b)throw 0;if(ACT.pv)try{ACT.pv.stop()}catch{}const n=ACT.pv=ctx.createBufferSource();n.buffer=b;n.connect(G.master);n.start()}).catch(()=>say('Dit bestand is niet te lezen.'))},
 ladd(d){fromLib(d.k);const n=ch().name;loadAll().then(()=>{draw();say(`${n} staat in de beat.`)})},
 ldel(d){if(P.ch.some(c=>c.sid==d.k)||mine.some(m=>m.s.includes(d.k)))return say('Deze sample zit in een van je nummers.');lib=lib.filter(l=>l.id!=d.k);del('s:'+d.k);mem.delete(d.k);put('lib',lib);draw()}};
let ptype='',paint=null;
addEventListener('pointerdown',e=>{ptype=e.pointerType;const b=e.target.closest?.('.st');if(b&&ptype=='mouse'&&e.button==0){const i=+b.dataset.i,s=+b.dataset.s;paint=!has(i,s);setStep(i,s,paint)}},true);
addEventListener('pointerover',e=>{const b=e.target.closest?.('.st');if(b&&paint!==null&&e.buttons&1&&has(+b.dataset.i,+b.dataset.s)!=paint)setStep(+b.dataset.i,+b.dataset.s,paint)});
addEventListener('pointerup',()=>{if(paint!==null){paint=null;commit()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const d=b.dataset;if(d.a=='step'){if(e.detail&&ptype=='mouse')return;setStep(+d.i,+d.s,!has(+d.i,+d.s));commit()}else ACT[d.a](d)});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.p){const[o,k]=ref(t.dataset.c?P.ch[t.dataset.c]:t.dataset.g?P:ch(),t.dataset.p);o[k]=+t.value;if(k=='start')o.end=Math.max(o.end,o.start+.01);if(k=='end')o.start=Math.min(o.start,o.end-.01);bind();sync();if(tab=='klank')drawWave()}
 if(t.id=='swing')P.swing=+t.value;if(t.id=='q'){q=t.value;const p=t.selectionStart;draw();$('#q').focus();$('#q').setSelectionRange(p,p)}});
document.addEventListener('change',e=>{const t=e.target,v=t.value,c=ch();if(t.dataset.p){commit();if(tab=='klank'&&!playing)hit(c,c.kind=='syn'?57:60);return}
 const H={bpm(){P.bpm=clamp(Math.round(+v)||124,60,200)},swing(){},sname(){P.name=v.trim()||'Nummer'},psw(){pt().sw=v},pname(){pt().name=v||'Patroon'},cname(){c.name=v||'Kanaal'},pbars(){const p=pt();p.bars=+v;for(const k in p.n)p.n[k]=p.n[k].filter(n=>n.t<v*16);page=0},chs(){sel=+v},nlen(){nlen=+v},root(){P.root=+v},minor(){P.minor=v=='1'},
  pre(){if(v)c.syn={...PRE[v]}},wv(){c.syn.wave=v},gt(){c.gen.type=v;c.kick=v=='kick'},fit(){c.edit.fit=+v},addch(){if(v)addCh(v[0]=='~'?synth(v.slice(1)):drum(v))},
  start(){if(v){const n=SONGS[v]();n.name=v=='leeg'?'Nieuw nummer':v;n.mod=false;tab='beat';open_(n);say('Nieuw nummer. Aangepast werk staat bij Nummers.')}t.value=''},
  file(){t.value='';if(v)doFile(v)},up1(){addFiles(t.files,true)},up2(){addFiles(t.files)},up3(){addFiles(t.files)},proj(){if(t.files[0])openProj(t.files[0]);t.value=''}};
 if(!H[t.id])return;H[t.id]();if(['start','file','up1','up2','up3','proj'].includes(t.id))return;later();if(['pre','wv','gt','fit'].includes(t.id))hit(c,c.kind=='syn'?57:60)});

// Tekenen: muis sleept, aanraking tikt zodat scrollen blijft werken.
const pos=(e,c)=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
let sp=null;const songAt=e=>{const[x,y]=pos(e,$('#song'));return[clamp(x/CW|0,0,bars-1),y<TOP?-1:(y-TOP)/RH|0]};
const setBar=(i,b,on)=>{const p=P.pat[i];if(!p||p.on.includes(b)==on)return;p.on=on?[...p.on,b]:p.on.filter(x=>x!=b);drawSong()};
$('#song').addEventListener('pointerdown',e=>{if(e.pointerType!='mouse'||e.button)return;const[b,i]=songAt(e);if(i<0){home=cur=b*16;if(playing&&songMode){hush(G);queue=[];nt=ctx.currentTime+.05}else{now=cur;ghost()}return}if(!P.pat[i])return;sp={i,on:!P.pat[i].on.includes(b)};e.target.setPointerCapture(e.pointerId);setBar(i,b,sp.on)});
$('#song').addEventListener('pointermove',e=>{if(sp)setBar(sp.i,songAt(e)[0],sp.on)});
$('#song').addEventListener('pointerup',()=>{if(sp){sp=null;commit()}});
$('#song').addEventListener('click',e=>{if(ptype=='mouse')return;const[b,i]=songAt(e);if(i<0){home=cur=b*16;if(!playing){now=cur;ghost()}return}if(P.pat[i]){setBar(i,b,!P.pat[i].on.includes(b));commit()}});
let nd=null,wd=null;const rollAt=e=>{const[x,y]=pos(e,$('#grid'));return[clamp(x/KW,0,pt().bars*16-.01),clamp(HI-(y/KH|0),LO,HI)]};
const put1=e=>{const[x,p]=rollAt(e),a=notes(),k=a.findIndex(n=>n.p==p&&x>=n.t&&x<n.t+n.l);if(k>=0){a.splice(k,1);drawRoll();return null}const n={t:x|0,p,l:Math.min(nlen,pt().bars*16-(x|0)),v:soft?.5:.85};a.push(n);if(!playing)hit(ch(),p);drawRoll();return n};
$('#main').addEventListener('pointerdown',e=>{if(e.target.id=='grid'&&e.pointerType=='mouse'&&!e.button){nd=put1(e)||1;e.target.setPointerCapture(e.pointerId)}
 if(e.target.id=='wave'){const u=pos(e,e.target)[0]/e.target.clientWidth,d=ch().edit;wd=Math.abs(u-d.start)<Math.abs(u-d.end)?'start':'end';e.target.setPointerCapture(e.pointerId);drag(e)}});
function drag(e){if(nd&&nd!==1){const l=Math.max(1,Math.ceil(rollAt(e)[0]-nd.t));if(l>nlen||nd.big){nd.big=1;nd.l=l;drawRoll()}}
 if(wd){const u=clamp(pos(e,e.target)[0]/e.target.clientWidth,0,1),d=ch().edit;d[wd]=wd=='start'?Math.min(u,d.end-.01):Math.max(u,d.start+.01);bind();drawWave()}}
$('#main').addEventListener('pointermove',drag);
$('#main').addEventListener('pointerup',()=>{if(nd){delete nd.big;nd=null;commit()}if(wd){wd=null;commit();hit(ch())}});
$('#main').addEventListener('click',e=>{if(e.target.id=='grid'&&ptype!='mouse'){put1(e);commit()}});
const KEYS='awsedftgyhujkolp';
addEventListener('keydown',e=>{if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!='range')return;const k=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&(k=='z'||k=='y')){e.preventDefault();return k=='y'||e.shiftKey?ACT.redo():ACT.undo()}if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 if(e.code=='Space'){e.preventDefault();play()}else if(KEYS.includes(k))hit(ch(),(/bas/i.test(ch().name)?36:60)+KEYS.indexOf(k))});
addEventListener('keyup',e=>{if(e.code=='Space'&&e.target.tagName=='BUTTON')e.preventDefault()});
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drop')});addEventListener('dragleave',()=>document.body.classList.remove('drop'));
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drop');if(e.dataTransfer.files.length)addFiles(e.dataTransfer.files,tab!='lib')});
addEventListener('resize',()=>tab=='klank'&&drawWave());

const buf=new Float32Array(256);
function ghost(){const a=$('#ph1'),s=songMode&&now>=0;a.style.display=s?'block':'none';if(s)a.style.transform=`translateX(${now/16*CW}px)`;
 let l=-1;if(now>=0){const p=pt();if(!songMode)l=now;else{const b=now>>4;if(p.on.includes(b)){let r=b;while(p.on.includes(r-1))r--;l=(b-r)%p.bars*16+now%16}}}
 const r=$('#ph2');if(r){r.style.display=l>=0?'block':'none';r.style.transform=`translateX(${l*KW}px)`}
 if(tab=='beat'){document.querySelectorAll('.st.now').forEach(e=>e.classList.remove('now'));if(l>=0&&l>>4==page)document.querySelectorAll(`.st[data-s="${l%16}"]`).forEach(e=>e.classList.add('now'))}}
function frame(){requestAnimationFrame(frame);if(!G)return;if(playing){let v=now;while(queue.length&&queue[0][1]<=ctx.currentTime)v=queue.shift()[0];if(v!=now){now=v;ghost()}}
 if(tab=='mix')document.querySelectorAll('[data-m]').forEach(e=>{const a=e.dataset.m=='t'?G.an:G.strips.get(P.ch[e.dataset.m]?.id)?.an;if(!a)return;a.getFloatTimeDomainData(buf);let m=0;for(const x of buf)m=Math.max(m,Math.abs(x));e.style.transform=`scaleX(${Math.min(1,Math.sqrt(m))})`})}
(async()=>{lib=await get('lib')||[];mine=await get('mine')||[];let p;try{p=JSON.parse(await get('p'))}catch{}if(!p?.ch?.length)p=build(DEMOS['Melodic house'][0]);setP(p,true);frame()})().catch(e=>say('De studio start niet: '+e.message,1));
window.claude?.use?.('downloads').then(d=>dl=d).catch(()=>{});
}
