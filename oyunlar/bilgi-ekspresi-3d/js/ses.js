// Ortak ses motoru. Eski DE.Ses arayüzü klasik mod için korunur.
;(()=>{
window.DE=window.DE||{}
let ctx,out,fx,music,send,live=false,quiet=false,enabled=true,song=true,beat=0,next=0,last='',braking=false,steam=true,route=0
const samples={},used={}
function prepare(id,b){
 const rate=b.sampleRate,loop=['wheel','rain','crowd','diesel','moving','sea','wind'].includes(id)
 const v=b.getChannelData(0)
 let peak=0,best=0,start=0
 for(let i=0;i<v.length;i++)peak=Math.max(peak,Math.abs(v[i]))
 if(!Number.isFinite(peak)||peak<.0001)throw Error('Boş ses '+id)
 const size=Math.floor(rate*.05)
 if(['brake','squeal'].includes(id)){
   for(let j=0;j<v.length;j+=size){
     let power=0
     for(let i=j;i<Math.min(j+size,v.length);i++)power+=v[i]*v[i]
     if(power>best){best=power;start=j}
   }
   start=Math.max(0,start-Math.floor(rate*(id==='horn'?.22:.1)))
 }
 const len=Math.min(v.length-start,Math.floor(rate*({horn:1.45,brake:1,squeal:1.1,thunder:4}[id]||30)))
 const overlap=loop?Math.floor(Math.min(len/5,rate*.18)):0
 const clip=ctx.createBuffer(1,len-overlap,rate),data=clip.getChannelData(0)
 for(let i=0;i<data.length;i++){
   let value=v[i+start]
   if(loop&&i<overlap)value=value*i/overlap+v[i+data.length]*(1-i/overlap)
   if(!loop)value*=Math.min(1,i/(rate*.009),(len-i)/(rate*(id==='joint'?.025:.14)))
   data[i]=value*Math.min(14,.84/peak)
 }
 return clip
}
async function recordings(){
 await Promise.all(Object.entries(DE.records||{}).map(async([id,raw])=>{
   try{
     const clip=prepare(id,await ctx.decodeAudioData(Uint8Array.from(atob(raw),x=>x.charCodeAt(0)).buffer))
     samples[id]=buffers[id]=clip
     for(const [key,l] of Object.entries(loops))if(l.id===id){
       const s=ctx.createBufferSource();s.buffer=clip;s.loop=true;s.playbackRate.value=l.s.playbackRate.value
       s.connect(l.node);s.start();l.s.stop();l.s.disconnect();l.s=s;used[id]=true
     }
   }catch(err){console.warn('Ses yedeği',id,err.message)}
 }))
 DE.records=null
}
const loops={},buffers={},buses={},lastHit={},voices=new Set()
const opt={master:80,motor:76,rail:71,horn:68,brake:66,ambient:57,ui:62,music:38}
try{Object.assign(opt,JSON.parse(localStorage.getItem('astra.mix')))}catch{}
const gain=(dest,v=1)=>{const n=ctx.createGain();n.gain.value=v;n.connect(dest);return n}
function fade(n,v,d=.1){if(n)n.gain.setTargetAtTime(v,ctx.currentTime,d)}
function levels(){
 if(!ctx)return
 fade(out,document.hidden?0:opt.master/100,.03)
 fade(fx,enabled?1:0)
 for(const k in buses)fade(buses[k],opt[k]/100,.025)
 fade(music,song&&live?(quiet?.2:1):0,.35)
}
function play(id,vol,bus='motor',rate=1,delay=0,x=0,loop=false,slot=id){
 if(ctx&&!buffers[id]&&(id==='horn'||id==='whistle')&&manager.ready){manager.ready.then(()=>{if(samples[id])play(id,vol,bus,1,delay,x)});return}
 if(!ctx||!buffers[id]||(!loop&&voices.size>=30))return
 const s=ctx.createBufferSource(),g=gain(buses[bus],vol)
 if(samples[id])used[id]=true
 let node=g
 s.buffer=buffers[id];s.loop=loop;s.playbackRate.value=rate
 if(x){const p=ctx.createPanner();node=p;p.positionX.value=x;p.positionZ.value=-1;p.rolloffFactor=.3;s.connect(p).connect(g)}
 else s.connect(g)
 s.start(ctx.currentTime+delay)
 if(!loop&&id==='steam'){g.gain.setTargetAtTime(0,ctx.currentTime+delay+.035,rate>2?.045:.21)}
 if(loop)loops[slot]={s,g,node,id}
 else{voices.add(s);s.onended=()=>{voices.delete(s);g.disconnect()}}
}
// Seeded breath noise and vocal tract resonances. These are designed effects.
function wildlife(){
 let seed=7337
 const noise=()=>((seed=seed*16807%2147483647)/2147483647)*2-1
 const rate=24000
 for(const [id,base,f1,f2,len] of [
   ['inek',110,410,850,1.14],['koyun',235,640,1480,.73],['at',398,790,1910,1.16],
   ['geyik',150,520,970,.61],['domuz',84,330,710,.41],['gravel',0,165,1540,1.7]
 ]){
   const clip=ctx.createBuffer(1,Math.ceil(len*rate),rate),a=clip.getChannelData(0)
   function band(freq,q){
     const r=Math.exp(-Math.PI*freq/(rate*q)),b=2*r*Math.cos(2*Math.PI*freq/rate)
     let prev=0,older=0
     return x=>{const v=(1-r)*x+b*prev-r*r*older;older=prev;prev=v;return v}
   }
   const throat=band(f1,4),nose=band(f2,5)
   let phase=0,env=0,peak=.001
   for(let i=0;i<a.length;i++){
     const t=i/rate,u=t/len,pulse=Math.sin(t*43+u*5)
     phase+=base*(1+.19*Math.sin(Math.PI*u)-.32*u*u+.044*pulse+.033*noise())/rate
     phase-=Math.floor(phase)
     const breath=noise()
     env=base?1:Math.max(env*.993,noise()>.998?1:.025)
     const src=base?(Math.exp(-phase*12)-.083+breath*(id==='domuz'?.42:.08)):breath*env
     const amplitude=Math.min(1,t*16,(len-t)*6)*(id==='at'||id==='koyun'?.76+.24*pulse:1)
     a[i]=(throat(src)+.85*nose(src))*amplitude
     peak=Math.max(peak,Math.abs(a[i]))
   }
   for(let i=0;i<a.length;i++)a[i]*=.73/peak
   buffers[id]=clip
 }
}
function init(){
 if(ctx){if(ctx.state==='suspended')ctx.resume();return}
 if(!window.AudioContext)return
 ctx=new AudioContext();wildlife()
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-13;limiter.ratio.value=6;limiter.connect(ctx.destination)
 out=gain(limiter,0);fx=gain(out);music=gain(out,0)
 for(const k of ['motor','rail','horn','brake','ambient','ui','music'])buses[k]=gain(k==='music'?music:fx)
 const ir=ctx.createBuffer(2,ctx.sampleRate*1.5,ctx.sampleRate)
 for(let j=0;j<2;j++){const a=ir.getChannelData(j);for(let i=900;i<a.length;i++)a[i]=(Math.random()-.5)*Math.exp(-6*i/a.length)}
 const rev=ctx.createConvolver();rev.buffer=ir;rev.connect(fx)
 send=gain(rev,0);for(const k of ['motor','rail','horn','brake'])buses[k].connect(send)
 for(const [k,data] of Object.entries(DE.pcm)){
   if(k==='horn'||k==='whistle')continue
   const v=atob(data),b=ctx.createBuffer(1,v.length/2,24000),a=b.getChannelData(0)
   for(let i=0;i<a.length;i++)a[i]=((v.charCodeAt(i*2)|v.charCodeAt(i*2+1)<<8)<<16>>16)/32768
   buffers[k]=b
 }
 DE.pcm=null
 manager.ready=recordings()
 buffers.moving=buffers.diesel
 buffers.chuff=buffers.steam
 for(const k of ['diesel','moving','wheel','wind','sea','rain','crowd','steam','electric'])play(k,0,['wind','sea','rain','crowd'].includes(k)?'ambient':k==='wheel'?'rail':'motor',1,0,k==='sea'?-1.5:k==='crowd'?2:0,true)
 levels()
 setInterval(()=>{
   if(!live||!song||document.hidden||ctx.state!=='running'||ctx.currentTime<next)return
   next=ctx.currentTime+.92
   const root=[-12,-17,-8,-15,-12,-5,-8,-10][Math.floor(beat/4)%8]
   if(beat%4===0)for(const i of [0,7,14])play('strings',.16,'music',2**((root+i)/12),i*.014,(i-7)/9)
   if(beat%2===0||manager.intense)play('pluck',.19,'music',2**((root+[12,19,26,19,24,19,14,26][beat%8])/12),.04,.4)
   beat++
 },80)
}
function hit(id,v=.4,rate=1,gap=.1,bus='ui',x=0){
 if(!ctx||ctx.currentTime-(lastHit[id]??-10)<gap)return
 lastHit[id]=ctx.currentTime;play(id,v,bus,rate,0,x)
}
function chord(notes){notes.forEach((n,i)=>play('pluck',.4,'ui',2**(n/12),i*.115,i*.3-.4))}
function tick(g,phase){
 if(!ctx)return
 const d=g.d-g.lap*320,v=g.v/24,on=phase==='drive',bridge=d>=145&&d<=187,tunnel=d>=205&&d<=262
 const state=phase+g.route+g.lap
 if(last!==state){
   if(on&&!last.startsWith('pause')){hit('link',.44,.75,.8,'rail');play('steam',.17,'motor',.86)}
   last=state;quiet=!on;levels()
 }
 route=g.route;steam=['buhar','safir'].includes(g.id)
 manager.intense=on&&(bridge||tunnel)
 const run=(id,vol,rate=1)=>{const l=loops[id];fade(l.g,on?vol:0,.16);l.s.playbackRate.setTargetAtTime(rate,ctx.currentTime,.19)}
 const traction=steam?0:g.id==='hizli'?.14:1
 run('diesel',g.air?.083:traction*(.32-.26*v),.84+v*.42)
 run('moving',traction*.28*v,.75+.48*v)
 run('electric',['hizli','yolcu'].includes(g.id)?.09*v:0,.5+1.4*v)
 run('steam',steam?.065+v*.05:0,.67+.6*v)
 run('wheel',(.29+(bridge?.19:0))*v,.65+.82*v)
 run('wind',.07+v*.1+(route===2?.13:0),route===2?1.46:.84)
 run('sea',route===1?.32:0,.76)
 run('rain',g.weather==='rain'?.19:0)
 run('crowd',.18*Math.max(0,1-Math.min(Math.abs(d),310-d)/40))
 fade(send,on&&tunnel?.74:.025)
 const force=Math.max(0,Math.min(1,(priorV-g.v)/Math.max(.016,ctx.currentTime-priorTime)/9))
 priorV=g.v;priorTime=ctx.currentTime
 if(on&&g.braking&&!braking&&v>.12){hit('brake',.105+.23*force,.78+.21*v,2,'brake');hit('squeal',.05+.15*force,.91,2,'brake')}
 braking=on&&g.braking
}
let priorV=0,priorTime=0
function raceMix(players){
 if(!ctx)return
 for(const k of ['diesel','moving','wheel','steam','electric','rain','sea'])fade(loops[k].g,0)
 fade(loops.wind.g,players.length?.054:0)
 fade(loops.crowd.g,players.some(p=>p.state==='quiz'||p.g.d%320>283)?.13:0)
 for(let i=0;i<2;i++){
   const p=players.find(q=>q.i===i),g=p?.g,side=i?1:-1
   const v=g&&!p.finished&&p.state==='drive'?g.v/24:0
   for(const id of ['wheel','diesel','moving']){
     const slot=id+i
     if(!loops[slot])play(id,0,id==='wheel'?'rail':'motor',1,0,side,true,slot)
     const l=loops[slot]
     fade(l.g,id==='diesel'?(p?.state==='drive'?.155*(1-v):0):v*(id==='wheel'?.21:.16))
     l.s.playbackRate.setTargetAtTime(.71+.74*v+(id==='diesel'&&g?.danger?g.danger.damage[0]*.0016*Math.sin(ctx.currentTime*19):0),ctx.currentTime,.13)
   }
   if(!g)continue
   if(g.braking&&!p.wasBraking&&v>.1)play('brake',.2+.17*v,'brake',.95,0,side)
   p.wasBraking=g.braking
   if(g.danger&&v&&g.d%320>=145&&g.d%320<=187&&p.bridgeBeat!==Math.floor(g.d/6)){p.bridgeBeat=Math.floor(g.d/6);play('joint',.16*v,'rail',.69,0,side)}
   if(v&&p.joint!==Math.floor(g.d/10)){p.joint=Math.floor(g.d/10);play('joint',.24*v,'rail',.9+.2*v,0,side)}
 }
 fade(send,players.some(p=>p.g.d%320>205&&p.g.d%320<263)?.34:.018)
}
const manager=DE.AudioManager=DE.Ses={
 raceMix,accident(id,i,species){
   const side=i?1:-1
   const fx=(clip,v,pitch,t=0)=>play(clip,v,'rail',pitch,t,side)
   if(id==='stone'||id==='storm'){
     if(id==='stone')fx('gravel',.53,.9)
     fx('thunder',.29,id==='stone'?1.48:.91)
     if(id==='stone')for(let j=0;j<6;j++)fx('joint',.15,.54+j*.06,j*.23)
   }else if(id==='metal'){
     fx('link',.5,.67);fx('squeal',.25,.63,.09);fx('joint',.32,.58,.24)
   }else if(id==='herd'){
     play(species,.26,'ambient',.94,0,side)
     for(let j=0;j<6;j++)fx('joint',.073,.8+j%2*.21,j*.105)
   }else if(id==='wood')fx('link',.31,.56)
   else fx('link',.14,1.23)
 },duelHorn(i){if(!ctx||ctx.currentTime-(lastHit['duel'+i]??-10)<1.5)return;lastHit['duel'+i]=ctx.currentTime;play('horn',.33,'horn',1,0,i?1:-1)},
 applause(){
   if(!ctx)return
   for(let i=0;i<95;i++){
     const n=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.095),ctx.sampleRate)
     const data=n.getChannelData(0)
     for(let j=0;j<data.length;j++)data[j]=(Math.random()*2-1)*Math.exp(-7*j/data.length)
     const src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
     filter.type='bandpass';filter.frequency.value=880+Math.random()*1800
     gain.gain.value=.19;src.buffer=n;src.connect(filter).connect(gain).connect(buses.ui);src.start(ctx.currentTime+Math.random()*2)
   }
 },samples,used,init,baslat:init,tick,loops,buses,get context(){return ctx},get output(){return out},opt,
 volume(k,v){opt[k]=v;levels();try{localStorage.setItem('astra.mix',JSON.stringify(opt))}catch{}},
 efektAyarla(v){enabled=v;levels()},muzikAyarla(v){song=v;levels()},muzikDuzey(v){quiet=v;levels()},muzikBaslat(){init();live=true;levels()},
 tik:()=>hit('key',.23,1.25),duduk:()=>hit(steam?'whistle':'horn',.55,1,steam?2.3:1.25,'horn',-.3),
 cufcuf(v){hit('chuff',.15+.12*v,.83+.47*v,.19,'motor')},
 ray(v,t,f){hit('joint', .33,.86+v/75+Math.random()*.08,.14,'rail',-.4);play('joint',.23,'rail',1.02+Math.random()*.07,1.6/(v+3),.45);if(f)hit('link',.24,.84,1,'rail')},
 doga(s){if(route===1||route===0||route===3)hit(route===1?'gull':'bird',.095,s?.92:1.1,4,'ambient',s?-3:3)},
 thunder:()=>hit('thunder',.42,.85,12,'ambient',-2),
 birak:()=>hit('key'),dusus:()=>hit('wind',.14,2),vagona:()=>hit('link'),sek:()=>hit('joint'),kirilma:()=>hit('link',.6,.56),
 dogru:()=>chord([0,7,16]),yanlis:()=>chord([-3,-8]),bonus:()=>hit('pluck',.26,1.5,.65),
 zil(){hit('bell',.19,.84);hit('brake',.25,1.1,.8,'brake')},uyari:()=>hit('brake',.29,.72,1,'brake'),sureBitti:()=>chord([0,-5]),
 kazanan:()=>chord([0,7,12,16,19,26]),bitti:()=>chord([12,7,0])
}
document.addEventListener('visibilitychange',levels)
document.addEventListener('click',e=>{if(e.target.closest('button')){init();manager.tik()}},true)
})()
