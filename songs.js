// Startnummers en klankpresets.
const uid=()=>Math.random().toString(36).slice(2,9);
const EDIT=()=>({start:0,end:1,semi:0,fin:0,fout:0,drive:0,rev:false,fit:0});
const base=(name,o)=>({id:uid(),name,vol:.75,pan:0,filt:0,rev:0,dly:0,duck:0,mute:false,solo:false,...o});
const drum=(type,name,o={},g={})=>base(name||GENS[type],{kind:'smp',kick:type=='kick',gen:{type,tune:0,decay:1,tone:.4,drive:.1,seed:1,...g},edit:EDIT(),...o});
const PRE={
 'Ronde bas':{wave:'triangle',uni:1,det:0,sub:.7,cut:.45,q:1,env:.2,a:.003,d:.2,s:.7,r:.03},
 'Rollende bas':{wave:'sawtooth',uni:1,det:0,sub:.8,cut:.24,q:4,env:.35,a:.003,d:.14,s:.25,r:.02},
 'Acid':{wave:'sawtooth',uni:1,det:0,sub:0,cut:.32,q:15,env:.7,a:.003,d:.2,s:.3,r:.02},
 'House-orgel':{wave:'square',uni:2,det:5,sub:.5,cut:.5,q:1,env:.3,a:.003,d:.25,s:.3,r:.05},
 'Akkoordstoot':{wave:'sawtooth',uni:3,det:14,sub:.1,cut:.42,q:3,env:.6,a:.003,d:.16,s:.12,r:.06},
 'Pluk':{wave:'sawtooth',uni:2,det:8,sub:0,cut:.4,q:2,env:.75,a:.003,d:.18,s:.08,r:.08},
 'Lead':{wave:'square',uni:2,det:9,sub:.1,cut:.68,q:1,env:.2,a:.01,d:.3,s:.6,r:.06},
 'Zwevende pad':{wave:'sawtooth',uni:3,det:18,sub:.2,cut:.42,q:1,env:.1,a:.5,d:1,s:.8,r:.45}};
const synth=(pre,name,o={})=>base(name||pre,{kind:'syn',syn:{...PRE[pre]},...o});
const X=(s,p=60)=>[...s.replace(/\s/g,'')].flatMap((c,t)=>c=='x'?[{t,p,l:1,v:1}]:c=='o'?[{t,p,l:1,v:.5}]:[]);
const seq=(a,l,v=.85)=>a.flatMap(([t,ps,ln])=>[].concat(ps).map(p=>({t,p,l:ln||l,v})));
const pat=(name,bars,n,on)=>({id:uid(),name,bars,n,on});
const rng=(...r)=>r.flatMap(([a,b])=>Array.from({length:b-a},(_,i)=>a+i));
const song=(o)=>({v:1,vol:.85,swing:0,root:9,minor:true,name:'nummer',...o});
const SONGS={
 techno(){const k=drum('kick','Kick',{vol:.66},{drive:.5,tone:.5}),c=drum('clap','Clap',{rev:.25,vol:.6}),h=drum('hat','Hi-hat',{vol:.45,pan:.15}),o=drum('open','Open hat',{vol:.5}),r=drum('rim','Rim',{vol:.45,dly:.3,pan:-.3}),z=drum('riser','Riser',{vol:.5,rev:.3}),
  b=synth('Rollende bas','Bas',{duck:.8,vol:.6}),a=synth('Acid','Acid',{vol:.5,dly:.2,duck:.3}),p=synth('Zwevende pad','Pad',{vol:.42,rev:.5,duck:.6});
  const acid=[33,33,45,33,36,33,48,40,33,45,33,31,33,43,36,45];
  return song({bpm:135,ch:[k,c,h,o,r,z,b,a,p],pat:[
   pat('Kick',1,{[k.id]:X('x...x...x...x...')},rng([0,16],[20,36])),
   pat('Hats en clap',1,{[c.id]:X('....x.......x...'),[h.id]:X('x.ooxxoox.ooxxoo'),[o.id]:X('..x...x...x...x.')},rng([4,16],[20,34])),
   pat('Bas',1,{[b.id]:seq([1,2,3,5,6,7,9,10,11,13,14,15].map(t=>[t,t==15?36:33]),1)},rng([2,16],[20,36])),
   pat('Acid',1,{[a.id]:seq(acid.flatMap((n,t)=>[2,9,13].includes(t)?[]:[[t,n+12]]),1,.8),[r.id]:X('...x..x....x..x.')},rng([8,18],[20,32])),
   pat('Pad',2,{[p.id]:seq([[0,[57,60,64],16],[16,[57,60,65],16]],16,.7)},rng([12,28])),
   pat('Riser',2,{[z.id]:X('x')},rng([18,20]))]})},
 house(){const k=drum('kick','Kick',{vol:.66}),c=drum('clap','Clap',{rev:.2,vol:.65}),h=drum('shaker','Shaker',{vol:.45,pan:-.2}),o=drum('open','Open hat',{vol:.5}),t=drum('tom','Conga',{vol:.45,pan:.35,rev:.15},{tune:9,decay:.5}),
  b=synth('Ronde bas','Bas',{duck:.5,vol:.62}),s=synth('House-orgel','Orgelakkoorden',{vol:.55,rev:.25,dly:.12,duck:.35}),l=synth('Pluk','Pluk',{vol:.5,dly:.35,rev:.2});
  const C=[[57,60,64,67],[53,57,60,64],[48,55,60,64],[55,59,62,65]],R=[33,29,36,31];
  return song({bpm:124,swing:.24,ch:[k,c,h,o,t,b,s,l],pat:[
   pat('Kick en clap',1,{[k.id]:X('x...x...x...x...'),[c.id]:X('....x.......x...')},rng([0,20],[24,40])),
   pat('Percussie',1,{[h.id]:X('xoxoxoxoxoxoxoxo'),[o.id]:X('..x...x...x...x.'),[t.id]:X('...x..o...x..x..')},rng([4,20],[24,38])),
   pat('Bas',4,{[b.id]:R.flatMap((r,i)=>seq([[0,r,2],[3,r,1],[6,r+12,2],[10,r,2],[14,r+7,1]].map(([t,...x])=>[t+16*i,...x])))},rng([4,20],[24,40])),
   pat('Akkoorden',4,{[s.id]:C.flatMap((c,i)=>seq([0,3,6,10,13].map(t=>[t+16*i,c]),1,.6))},rng([8,36])),
   pat('Pluk',4,{[l.id]:seq([[2,76],[5,72],[8,74],[11,72],[14,69],[18,72],[21,69],[24,72],[28,76],[34,79],[37,76],[40,74],[43,72],[50,74],[53,71],[56,74],[60,71]],2,.75)},rng([12,32]))]})},
 pop(){const k=drum('kick','Kick',{vol:.66}),s=drum('snare','Snare',{vol:.65,rev:.2}),h=drum('hat','Hi-hat',{vol:.4,pan:.2}),x=drum('crash','Crash',{vol:.4,rev:.2}),
  b=synth('Ronde bas','Bas',{duck:.3,vol:.6}),p=synth('Zwevende pad','Akkoorden',{vol:.5,rev:.35,duck:.3}),l=synth('Lead','Melodie',{vol:.48,dly:.2,rev:.25}),a=synth('Pluk','Arpeggio',{vol:.42,dly:.3,pan:-.2});
  const C=[[60,64,67],[59,62,67],[57,60,64],[57,60,65]],R=[36,31,33,29];
  return song({bpm:110,root:0,minor:false,ch:[k,s,h,x,b,p,l,a],pat:[
   pat('Drums',1,{[k.id]:X('x.....x.x.......'),[s.id]:X('....x.......x...'),[h.id]:X('x.x.x.x.x.x.x.xo')},rng([4,36])),
   pat('Bas',4,{[b.id]:R.flatMap((r,i)=>seq([0,2,4,6,8,10,12,14].map(t=>[t+16*i,r]),2))},rng([4,20],[24,36])),
   pat('Akkoorden',4,{[p.id]:C.flatMap((c,i)=>seq([[16*i,c,16]],16,.65))},rng([0,40])),
   pat('Arpeggio',4,{[a.id]:C.flatMap((c,i)=>seq([0,2,4,6,8,10,12,14].map((t,j)=>[t+16*i,c[j%3]+12*(1+(j%6>2))]),2,.7))},rng([0,12],[20,40])),
   pat('Refrein',4,{[l.id]:seq([[0,76,4],[4,79,4],[8,76,2],[10,74,2],[12,72,4],[18,74,4],[22,71,4],[26,74,6],[32,76,4],[36,72,4],[40,69,2],[42,72,2],[44,74,4],[48,72,6],[54,69,2],[56,72,8]],2,.85),[x.id]:X('x')},rng([12,20],[24,36]))]})},
 leeg(){const c=[drum('kick'),drum('clap'),drum('hat'),drum('open'),synth('Ronde bas','Bas',{duck:.4}),synth('Akkoordstoot','Akkoorden',{rev:.2})];return song({bpm:124,ch:c,pat:[pat('Patroon 1',1,{},[0,1,2,3])]})}};
