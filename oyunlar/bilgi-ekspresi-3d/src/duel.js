// Tren Düellosu • iki bağımsız sefer, tek çizim yüzeyi
DE.duel=(world,enter,leave)=>{
 const $=id=>document.getElementById(id),root=$('duel'),O=DE.Oyun,A=DE.Ayarlar,a=A.ayar,S=DE.Ses,e=O.esc
 let list=[],views=[world],mode,n,limit,rounds,stage='off',index=0,last,count,clock=0,prior,paintAt=0
 const keys=new Map()
 let sampleTime=0,sampleCount=0,compact=false
 const active=p=>mode!=='relay'||p.i===index
 const duration=p=>Math.round(p.t*100)
 const fmt=value=>{const t=Math.round(value*100)/100;return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.round(t*100)%100).padStart(2,'0')}
 function winners(ps,policy){
   let pool=ps.filter(p=>p.done)
   if(!pool.length&&policy==='score')pool=ps
   return pool.filter(p=>!pool.some(q=>q.score>p.score||q.score===p.score&&duration(q)<duration(p))).map(p=>p.i)
 }
 const physics=Object.freeze({gas:4,brake:7,drag:.7,max:22})
 let score,fixedRace,dangerMode,seed
 function pairs(){return DE.unitDeck(list.length,n)}
 function resetLeg(p){
   const g=p.g
   Object.assign(g,{lap:p.leg,d:p.leg*320-10,v:0,cam:0,branch:false,picked:false,cleared:false,braking:false,
     route:((a.ilkHat||0)+(dangerMode?0:p.i)+p.leg)%5})
   Object.assign(p,{state:'drive',stop:false,braked:false,mission:false,safe:true,notice:'',until:0})
   if(dangerMode){p.track=views[mode==='split'?p.i:0];DE.danger.start(p,seed)}
   p.box.hidden=true;release(p);hud(p)
 }
 function release(p){
   for(const [key,v] of keys)if(v.p===p){v.b.classList.remove('down');keys.delete(key)}
 }
 const held=(p,id)=>[...keys.values()].some(v=>v.p===p&&v.id===id)
 function note(p,msg){p.notice=msg;p.until=p.t+1.3}
 function points(p,val,msg){p.score+=val;note(p,msg+' +'+val);S.bonus()}
 function action(p,id){
   const g=p.g,d=g.d-g.lap*320
   if(id==='brake'&&d>=310){arrive(p);return}
   if(id==='switch'){
     if(d<39){g.branch=!g.branch;note(p,g.branch?'Yan hat seçildi':'Ana hat')}
     else if(p.stop){g.cleared=true;p.stop=false;note(p,'Engel kaldırıldı • Gaz')}
     else note(p,'Makas geçildi')
   }
   if(id==='horn'){
     S.duelHorn(p.i);if(g.danger)DE.danger.horn(p)
     if(!p.mission&&p.hits&&d>=205&&d<=262){p.mission=true;p.missions++;points(p,score.task,'Tünel sinyali')}
   }
 }
 const labels=DE.teamKeys((i,id,code,repeat)=>{
   if(stage!=='race')return false
   const p=list[i]
   if(!p||!active(p)||p.state!=='drive'||repeat||keys.has(code))return true
   const dir=id==='left'||id==='right'
   const b=p.el.querySelector('[data-key='+(dir?'switch':id)+']')
   keys.set(code,{p,id,b});b.classList.add('down')
   if(dir){
     if(p.stop||p.g.branch!==(id==='right'))action(p,'switch')
   }else action(p,id==='panic'?'brake':id)
   return true
 },code=>{
   const entry=keys.get(code)
   if(!entry)return
   keys.delete(code)
   if(![...keys.values()].some(k=>k.b===entry.b))entry.b.classList.remove('down')
 })
 function controls(p){
   for(const b of p.el.querySelectorAll('[data-key]')){
     const id=b.dataset.key
     b.onpointerdown=ev=>{
       if(stage!=='race'||p.state!=='drive'||!active(p)||ev.button!==0)return
       ev.preventDefault();b.setPointerCapture(ev.pointerId)
       keys.set(ev.pointerId,{p,id,b});b.classList.add('down');action(p,id==='panic'?'brake':id)
     }
     b.onlostpointercapture=b.onpointercancel=b.onpointerup=ev=>{
       if(keys.get(ev.pointerId)?.b===b)keys.delete(ev.pointerId)
       if(![...keys.values()].some(k=>k.b===b))b.classList.remove('down')
     }
   }
 }
 function pane(p){
   const el=document.createElement('div');el.className='lane '+(p.i?'blue':'red')
   el.innerHTML='<header><strong>'+e(p.name)+'</strong><b></b><time></time><em></em></header><progress max="1"></progress><div class="status"></div><div class="hint"></div><div class="quiz" hidden></div><footer>'+[['switch','Ray değiştir'],['horn','Korna'],['panic','Acil'],['brake','Fren'],['gas','Gaz']].map(([id,label])=>'<button data-key="'+id+'">'+label+'</button>').join('')+'</footer>'
   const [gas,brake,left,right,horn,panic]=labels(p.i)
   for(const b of el.querySelectorAll('footer button')){
     const key=document.createElement('small')
     key.textContent=({gas,brake,switch:left+' / '+right,horn,panic})[b.dataset.key]
     b.append(key)
   }
   if(dangerMode){
     p.health=document.createElement('div');p.health.className='integrity';el.append(p.health)
   }
   root.append(el);p.el=el;p.box=el.querySelector('.quiz');controls(p)
 }
 function hud(p){
   const g=p.g,d=g.d-320*g.lap,el=p.el
   el.querySelector('b').textContent=p.score+' puan'
   el.querySelector('time').textContent=fmt(p.t)
   const progress=Math.max(0,Math.min(1,(g.d+10)/(320*n*rounds+16)))
   el.querySelector('progress').value=progress
   el.querySelector('em').textContent='%'+Math.floor(progress*100)
   el.querySelector('.status').textContent=DE.hatlar[g.route].ad+'   •   '+Math.round(g.v*3.6)+' km/sa   •   '+p.answered+'/'+n+' soru   •   '+Math.ceil(Math.max(0,limit-p.t))+' sn kaldı'
   const hint=p.state!=='drive'?'':p.stop?'Engel • Ray değiştir düğmesine bas':d>=310?'Durmak için frene bas':d>=266?'İstasyona '+Math.ceil(310-d)+' m • Fren yap':p.t<p.until?p.notice:d<39&&!g.branch?'Ray değiştir ve gaza bas':d<90?g.branch?'Yan hat • Yıldızı yakala':'Engel yaklaşıyor':d<188?'Köprü • En fazla '+p.speed+' km/sa':d<205?'Tünel yaklaşıyor':p.hits&&!p.mission?'Korna çal • +'+score.task:'İstasyona hazırlan'
   el.querySelector('.hint').textContent=g.danger&&p.state==='drive'?(DE.danger.hint(p)||hint):hint
   if(g.danger){
     p.health.hidden=p.state!=='drive'
     p.health.textContent=(p.damage[3]>=80?'Vagon devre dışı · ':'')+'Hasar %'+p.wear+'   ·   Enerji %'+Math.ceil(p.energy)+'   ·   '+DE.danger.parts.map((k,i)=>k+' '+p.damage[i]).join('  ')
     p.health.classList.toggle('critical',p.wear>=60)
     el.classList.toggle('impact',g.danger.hit>.65)
   }
   el.querySelector('footer').hidden=p.state!=='drive'
 }
 function ask(p){
   p.state='quiz';release(p);hud(p)
   const q=p.deck[p.answered],box=p.box
   box.hidden=false;box.innerHTML='<small>İslam’ı Tanıyalım · '+(p.answered+1)+' / '+n+'</small><h2>'+e(q.soru)+'</h2><div class="options"></div>'
   for(const ans of O.karistir([q.cevap,...q.yanlislar])){
     const b=document.createElement('button');b.textContent=ans
     const answer=()=>{
       if(stage!=='race'||p.state!=='quiz'||!active(p))return
       p.answered++;p.state='feedback';p.until=p.t+1.45
       const ok=ans===q.cevap
       if(ok){
         if(p.g.danger){DE.danger.repair(p,24);p.energy=Math.min(100,p.energy+18)}
         p.score+=score.correct;p.hits++;p.g.gold=Math.floor(p.hits/5);a.toplam++;A.kaydet()
         if(p.hits%5===0)S.kazanan();else S.dogru()
       }else{p.score+=score.wrong;S.yanlis()}
       box.innerHTML='<h2>'+(ok?'Doğru · +'+score.correct:'+'+score.wrong+' · Doğru cevap · '+e(q.cevap))+'</h2><p>'+(ok?(p.hits%5===0?'Altın Vagon kazandın!':'Tünel görevi açık'):e(q.aciklama||'Sonraki durakta tekrar dene.'))+'</p>'
     }
     // Yalnızca aynı seçenekte başlayıp biten dokunuşu kabul et.
     const contacts=new Set()
     b.onpointerdown=ev=>{
       if(ev.button!==0||stage!=='race'||!active(p))return
       ev.preventDefault()
       b.setPointerCapture(ev.pointerId)
       contacts.add(ev.pointerId)
     }
     b.onpointercancel=b.onlostpointercapture=ev=>contacts.delete(ev.pointerId)
     b.onpointerup=ev=>{
       if(contacts.delete(ev.pointerId)&&document.elementFromPoint(ev.clientX,ev.clientY)===b)answer()
     }
     b.onclick=ev=>{if(ev.detail===0)answer()}
     box.lastChild.append(b)
   }
 }
 function advance(p,dt){
   if(p.finished||!active(p))return
   p.t=Math.min(limit,p.t+dt)
   if(p.t>=limit){finish(p,false);return}
   if(p.state==='disabled'){
     p.g.danger.age+=dt
     p.g.danger.hit=Math.max(0,p.g.danger.hit-.74*dt)
     return
   }
   if(p.state==='quiz')return
   const g=p.g
   if(p.state==='feedback'){
     if(p.t<p.until)return
     if(p.answered===n){p.state='sprint';p.box.hidden=true;g.cam=2;g.celebrate=g.gold>0}
     else{p.leg++;resetLeg(p)}
     return
   }
   if(p.state==='sprint'){
     g.v=Math.min(14,g.v+dt*7);g.d+=g.v*dt
     if(g.d>=320*g.lap+326){g.d=320*g.lap+326;finish(p,true)}
     return
   }
   const d=g.d-g.lap*320,panic=held(p,'panic'),brake=panic||held(p,'brake'),gas=held(p,'gas')
   g.braking=brake
   if(brake&&d>=260)p.braked=true
   const f=g.danger?DE.danger.factors(p):{max:physics.max,brake:1,power:1}
   g.v=p.stop?0:Math.max(0,Math.min(f.max,g.v+dt*(panic?-15:brake?-physics.brake*f.brake:gas?physics.gas*f.power:-physics.drag)))
   const end=Math.min(310,d+g.v*dt)
   g.d=g.lap*320+end
   if(g.danger){
     DE.danger.tick(p,dt,score.task)
     if(g.danger.failed){
       release(p);p.state='disabled';p.box.hidden=false
       p.box.innerHTML='<h2>Tren arızalandı</h2><p>Onarım ekibi bekliyor. Süre işlemeye devam ediyor.</p><button>Kontrol noktasına dön</button>'
       p.box.querySelector('button').onclick=()=>{
         if(p.state!=='disabled'||stage!=='race')return
         Object.assign(p,p.snapshot);resetLeg(p)
       }
       hud(p);return
     }
   }
   if(!g.danger&&!g.branch&&!g.cleared&&end>=73){p.stop=true;g.v=0}
   if(g.branch!==!!g.danger?.blockedRight&&!g.picked&&end>=90&&!g.danger?.crash){g.picked=true;p.stars++;points(p,score.star,'Yıldız')}
   if(end>=145&&end<=187&&g.v*3.6>p.speed)p.safe=false
   if(d<188&&end>=188&&p.safe){p.missions++;points(p,score.task,'Güvenli köprü')}
   if(end===310){
     const safe=p.braked&&g.v<=8
     if(d<310)p.stopSafe=safe
     g.v=0
     if(brake)arrive(p)
   }
 }
 function arrive(p){
   if(p.stopSafe){p.stops++;points(p,score.task,'Güvenli duruş')}
   if((p.leg+1)%rounds===0)ask(p)
   else{p.leg++;resetLeg(p)}
 }
 function finish(p,done){
   p.finished=true;p.done=done;p.state='finished';p.g.v=0;release(p)
   p.box.hidden=false;p.box.innerHTML='<h2>'+(done?'Finiş':'Süre doldu')+'</h2>'+p.score+' puan · '+fmt(p.t)+'<p>Diğer oyuncu bekleniyor</p>';hud(p)
 }
 function overlay(title,msg,buttons){
   $('duelOverlay')?.remove()
   const o=document.createElement('div');o.id='duelOverlay'
   o.innerHTML='<article><h2>'+title+'</h2>'+msg+'</article>'
   for(const [label,fn] of buttons){
     const b=document.createElement('button');b.textContent=label;b.onclick=fn;o.firstChild.append(b)
   }
   root.append(o)
 }
 function quit(){
   stage='off';list.forEach(release);root.replaceChildren();root.hidden=true;S.raceMix([]);S.intense=false
   world.renderer.setScissorTest(false);world.renderer.setViewport(0,0,$('ray').width,$('ray').height);world.reset();leave()
 }
 function results(){
   stage='results';S.raceMix([]);S.intense=false;S.kazanan()
   if(window.Sampiyon)Sampiyon.bitir(list.map(p=>({ham:1000*p.hits/Math.max(list.length>1?5:10,n),dogru:p.hits,yanlis:p.answered-p.hits})))
  const ids=winners(list,a.duelDNF),title=!ids.length?'Süre doldu · Kazanan yok':ids.length>1?'Berabere':list.length===1?'Parkur tamamlandı':e(list[ids[0]].name)+' kazandı!'
   const trophy='<svg width="100" height="96" viewBox="0 0 100 96" fill="#ffcc62"><path d="M25 9H75V31Q75 56 55 63V77H72V86H28V77H45V63Q25 56 25 31Z"/><path d="M25 18H8Q8 46 32 46M75 18H92Q92 46 68 46" fill="none" stroke="#ffcc62" stroke-width="7"/></svg>'
   const cards=list.map(p=>'<section class="'+(p.i?'azure':'ruby')+'"><b>'+e(p.name)+'</b><h3>'+p.score+' puan</h3><strong>'+(p.done?'Finiş':'Süre doldu')+' · '+fmt(p.t)+'</strong><div class="answers">'+p.hits+' doğru  ·  '+(p.answered-p.hits)+' yanlış'+(p.answered<n?'  ·  '+(n-p.answered)+' boş':'')+'</div><div>'+p.stars+' yıldız · '+(p.missions+p.stops)+' görev</div><div>'+p.stops+' güvenli duruş · '+p.g.gold+' altın vagon</div>'+(dangerMode?'<div>Hasar %'+p.wear+' · '+p.bonus+' bonus · '+p.accidents+' darbe</div>':'')+'</section>').join('')
   const reason=!list.some(p=>p.done)?'Süre sınırı doldu':list.length===1?'Yolculuk tamamlandı':ids.length>1?'Puan ve bitirme süreleri eşit':list.some(p=>!p.done)?'Parkuru tamamladı':list[0].score===list[1].score?'Puanlar eşit · Daha kısa süre kazandı':'En yüksek puan kazandı'
   overlay((ids.length?trophy:'')+title,'<div class="summaries">'+cards+'</div><p>'+reason+'</p>',[['Tekrar yarış',()=>open(fixedRace,dangerMode)],['Ana menü',quit]])
   if(ids.length)for(let i=0;i<58;i++){
     const c=document.createElement('i');c.style.left=Math.random()*100+'%';c.style.background=['#ffcf62','#ff6354','#6ed3ff'][i%3];$('duelOverlay').append(c)
     c.animate([{transform:'translateY(0)'},{transform:'translateY(1200px) rotate(520deg)'}],{duration:2100+Math.random()*1500,delay:i*17,fill:'forwards'})
   }
 }
 function countdown(){
   $('duelOverlay')?.remove();stage='count';count=3;last=performance.now()
   for(const p of list){p.el.hidden=!active(p);hud(p)}
 }
 function pause(){
   if(!['race','count'].includes(stage))return
   prior=stage;stage='pause';list.forEach(release);S.raceMix([])
   overlay('Öğretmen molası','<p>Her iki kronometre durdu.</p>',[['Devam et',()=>{$('duelOverlay').remove();stage=prior;last=performance.now()}],...(dangerMode==='solo'&&list[0].state==='drive'?[['Etaba dön',()=>{const p=list[0];Object.assign(p,p.snapshot);resetLeg(p);countdown()}]]:[]),['Ana menü',quit]])
 }
 addEventListener('blur',()=>{list.forEach(release);pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 async function open(teamRace=false,risk=''){
   if(stage==='loading')return
   dangerMode=risk;seed=Math.floor(Math.random()*2);fixedRace=teamRace;stage='loading';enter();root.hidden=false;root.replaceChildren()
   mode=risk==='solo'?'single':teamRace?'split':a.duelMode||'split';limit=a.duelLimit||300;rounds=a.duelRounds||1;n=a.duelN||3
   list=Array.from({length:mode==='single'?1:2},(_,i)=>({i,name:a.takimIsimleri[i],score:0,hits:0,stops:0,missions:0,stars:0,t:0,leg:0,answered:0,speed:{kolay:65,orta:55,zor:45}[a.zorluk],g:{id:'yolcu',gold:0,color:i?0x1266df:0xd52536}}))
   score=teamRace?{correct:100,wrong:0,star:20,task:50}:{correct:a.duelCorrect??100,wrong:a.duelWrong??0,star:a.duelStar??20,task:a.duelTask??50}
   const qs=pairs()
   if(qs.length<n){stage='blocked';overlay('Yeterli soru çifti yok','<p>Öğretmen panelinde konuyu genişletin veya soru sayısını azaltın.</p>',[['Ana menü',quit]]);return}
   S.baslat();S.muzikBaslat();S.muzikDuzey(false)
   if(mode==='split'&&!views[1]){
     try{views.push(await DE.dunya3($('ray'),world))}
     catch{stage='blocked';overlay('İkinci görünüm yüklenemedi','<p>Öğretmen panelinden sıralı yarışı seçin.</p>',[['Ana menü',quit]]);return}
   }
   index=0;clock=0;compact=false;sampleTime=sampleCount=0;root.className=mode
   root.innerHTML='<button id="duelPause">Mola</button><div id="duelCount"></div>'
   $('duelPause').onclick=pause
   list.forEach(p=>{p.deck=qs.map(pair=>pair[p.i]);pane(p);resetLeg(p)})
   views.forEach(v=>v.reset())
   countdown()
 }
 function step(dt){
   if(stage==='count'){
     count-=dt
     if(count>0)return
     stage='race';dt=-count
   }
   if(stage!=='race')return
   while(dt>0&&stage==='race'){
     const t=Math.min(dt,1/60);dt-=t;clock+=t
     for(const p of list)advance(p,t)
     if(list.every(p=>p.finished)){results();return}
     if(mode==='relay'&&index===0&&list[0].finished){
       index=1;stage='handoff';S.raceMix([])
       overlay(e(list[1].name)+' hazır mı?','<p>İkinci oyuncunun saati başlatılmadı.</p>',[['Başlat',()=>{world.reset();countdown()}],['Ana menü',quit]])
     }
   }
 }
 function frame(now){
   if(!['race','count'].includes(stage))return
   const dt=Math.max(0,(now-last)/1000);last=now
   if(stage==='race'&&dt>2){pause();return}
   step(stage==='count'?Math.min(dt,.2):dt)
   if(!['race','count'].includes(stage))return
   const digit=stage==='count'?String(Math.ceil(count)):''
   if($('duelCount').textContent!==digit)$('duelCount').textContent=digit
   // One downward resolution step per race. No change to either simulation clock.
   if(stage==='race'&&mode==='split'&&a.kalite==='dusuk'&&!compact){
     sampleCount++;sampleTime+=dt
     if(sampleTime>=3){
       compact=sampleCount/sampleTime<32
       sampleTime=sampleCount=0
     }
   }
   const racers=list.filter(active)
   for(const p of racers){
     const side=mode==='split'?p.i:-1
     views[Math.max(0,side)].frame(p.g,dt,side,compact)
     if(now-paintAt>=50)hud(p)
   }
   if(now-paintAt>=50){
     S.raceMix(racers)
     S.intense=racers.some(p=>!p.finished&&(limit-p.t<=30||p.answered===n))
     paintAt=now
   }
 }
 return {open,frame,step,winners,physics,state:()=>({list,stage,mode,limit,clock})}
}
