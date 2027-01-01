(async function(){
 'use strict'
 const $=id=>document.getElementById(id),A=DE.Ayarlar,a=A.ayar,S=DE.Ses,O=DE.Oyun,e=O.esc
 const ids=['buhar','yolcu','yuk','hizli','safir'],names=['Anadolu Buharı','Kıyı Ekspresi','Toros Yük','Yıldırım','Kraliyet Safiri']
 let world,g,players,deck,turn,mode,phase,remain,auto,attempt,locked=false
 const player=()=>players[turn%players.length],press=new Set()
 const routes=DE.hatlar
 routes.forEach((r,i)=>$('ilkHat').add(new Option((i+1)+' · '+r.ad,i)))
 $('ilkHat').value=String(a.ilkHat||0)
 $('ilkHat').onchange=()=>{
   a.ilkHat=Number($('ilkHat').value);A.kaydet()
   g.route=a.ilkHat;world?.reset()
 }
 function dialog(title,body,actions,label='ASTRA &nbsp; / &nbsp; BİLGİ EKSPRESİ'){
   press.clear()
   $('perde').hidden=false
   const card=$('kart')
   card.classList.toggle('small',title==='Mola'||title==='Ses düzeyleri')
   card.innerHTML='<div class="etiket">'+label+'</div><h2>'+title+'</h2>'+body
   card.classList.remove('gir');void card.offsetWidth;card.classList.add('gir')
   for(const [name,fn] of actions){
     const b=document.createElement('button');b.textContent=name;b.onclick=fn;card.append(b)
   }
 }
 function garage(){
   $('duelStart').textContent=({relay:'Sıralı Düello',single:'Tekli Düello',classic:'Sıralı Sefer'})[a.duelMode]||'Özel Düello'
   g.route=a.ilkHat||0;$('ilkHat').value=String(g.route)
   if(a.arac===4&&a.toplam<5)a.arac=0
   g.id=ids[a.arac]
   $('arac').textContent=names[a.arac]
   $('birikim').textContent=a.toplam+' doğru  ·  '+(a.toplam>=5?'Safir açık':'Safir için '+(5-a.toplam)+' doğru')
 }
 function home(){
   phase='menu';g={d:23,menu:true,v:0,cam:0,gold:0,lap:0,cleared:true,picked:true}
   $('lobi').hidden=false;$('perde').hidden=$('surus').hidden=$('kutla').hidden=true
   garage();world?.reset();S.muzikDuzey(true)
 }
 $('klasik').onclick=()=>{$('astra').hidden=true;O.cipCiz()}
 $('geri3').onclick=()=>{$('astra').hidden=false;home()}
 $('tam').onclick=O.tamEkran
 $('og').onclick=()=>DE.Ogretmen.ac()
 $('ayar').onclick=()=>{$('og').click();document.querySelector('[data-sekme="ayarlar"]').click()}
 $('ogKapat').addEventListener('click',()=>{if(phase==='menu')garage()})
 for(const [id,n] of [['once',-1],['sonra',1]])$(id).onclick=()=>{
   a.arac=(a.arac+5+n)%5
   if(a.arac===4&&a.toplam<5){a.arac=n<0?3:0;O.toast('Safir treni toplam 5 doğruyla açılır.')}
   garage();A.kaydet()
 }
 const tasks=['Kırmızı sinyalde 2 sn bekle','Feneri geçerken korna çal','Karlı geçitte 52 km/sa sınırını koru','Köprüde gaz vermeden süzül','Son 50 m içinde 40 km/sa sınırını koru']
 let freight=false,weather='auto',express=false
 function setup(){
   const i=a.ilkHat||0
   phase='setup'
   dialog('Profesyonel Makinist','<p>'+routes[i].ad+' · '+tasks[i]+'</p><p>Önce makası yan hatta al. Köprü sınırı '+routes[i].limit+' km/sa. Gaz ve freni basılı tut. Bu seferde soru yok.</p><label class="volume">Sefer<select id="load"><option>Yolcu · 1 vagon</option><option>Yük · 2 vagon</option></select></label><label class="volume">Hava<select id="iklim"><option value="auto">Hat koşulları</option><option value="night">Gece</option><option value="rain">Yağmur</option></select></label>',[['Seferi başlat',()=>depart(false)],...(a.ekspres?[['Gece ekspresi · 5 hat',()=>depart(true)]]:[]),['Geri',home]])
 }
 function depart(long){
   freight=$('load').selectedIndex===1;express=long
   weather=long?'night':$('iklim').value
   start('pro')
 }
 $('pro').onclick=setup
 $('ekran').onclick=O.tamEkran
 function start(m){
   if(!world){O.toast('3D modeller hazırlanıyor.');return}
   mode=m;turn=0;auto=m==='pro'?false:a.otomatik
   const race=m==='race',count=race?a.takimSoru*2:a.soruSayisi
   const unique=new Map(O.havuzHazirla().map(q=>[q.soru.toLocaleLowerCase('tr').replace(/[^\p{L}\d]/gu,''),q]))
   deck=race?DE.unitDeck(2,a.takimSoru).flat():[...unique.values()].slice(0,count)
   if(!['pro','free'].includes(m)&&deck.length<count){
     dialog('Bu konuda '+deck.length+' farklı soru var.','<p>'+count+' soru için konuyu genişletin veya soru sayısını azaltın.</p>',[['Ayarlar',()=>{home();$('ayar').click()}],['Geri',home]])
     return
   }
   players=Array.from({length:race?2:1},(_,i)=>({name:race?a.takimIsimleri[i]:'Makinist',score:0,hits:0,stars:0,energy:100}))
   S.baslat();S.muzikBaslat();S.muzikDuzey(false)
   $('lobi').hidden=true;$('surus').hidden=false
   g={id:ids[a.arac],cam:0};world.reset()
   journey()
 }
 function journey(){
   const p=player(),lap=Math.floor(turn/players.length)
   g.route=((a.ilkHat||0)+lap)%routes.length
   g.pro=mode==='pro';g.load=g.pro&&freight
   g.weather=g.pro?(weather==='auto'&&g.route===0?'rain':weather):'auto'
   g.elapsed=0;g.deadline=[49,40,47,44,42][g.route]+(g.load?8:0)
   g.wait=0;g.signal=g.pro&&g.route===0;g.clean=true;g.coast=true;g.approach=true;g.acc=0
   $('tarife').hidden=!g.pro;$('oto').hidden=g.pro
   world.setRoute(g.route)
   g.special=false;g.snowSafe=true;g.watch=0
   Object.assign(g,{menu:false,d:320*lap-10,v:0,lap,branch:false,cleared:false,picked:false,braking:false,bridge:true,tunnel:false,
     gold:Math.floor(p.hits/5),color:mode==='race'?O.TAKIMLAR[turn%2].renk:null,energy:p.energy,stop:false})
   press.clear();attempt=0;phase='drive';$('perde').hidden=true;g.celebrate=false
   if(mode==='race'){
     auto=a.otomatik;g.cam=0;phase='handoff'
     const r=routes[g.route]
     dialog(e(p.name)+' sürüyor','<p>'+r.ad+' · Tur '+(lap+1)+' / '+a.takimSoru+'</p><p>'+r.gorev+'. Köprüde '+r.limit+' km/sa sınırını koru.</p>',[['Sürüşe başla',resume],['Ana menü',home]])
   }
   hud()
 }
 function resume(){phase='drive';$('perde').hidden=true}
 $('mix').onclick=$('mixer').onclick=()=>{
   if(!['menu','drive'].includes(phase))return
   const back=phase==='drive'?resume:home
   phase='mix';S.init()
   dialog('Ses düzeyleri',Object.entries({master:'Genel',motor:'Motor',rail:'Ray',horn:'Korna',brake:'Fren',ambient:'Çevre',music:'Müzik',ui:'Arayüz'}).map(([k,n])=>'<label class="volume">'+n+'<input type="range" max="100" data-channel="'+k+'" value="'+S.opt[k]+'"></label>').join(''),[['Sessiz',()=>{S.volume('master',0);back()}],['Tamam',back]])
   for(const el of $('kart').querySelectorAll('input'))el.oninput=()=>S.volume(el.dataset.channel,+el.value)
 }
 function pause(){
   if(phase!=='drive')return
   phase='pause'
   dialog('Mola','<p>Gaz ve frene basılı tut. Makası ilk 40 metrede değiştir. Tünelde korna çal. Gar girişinde güvenlik freni devreye girer.</p>',[['Devam et',resume],['Yolculuğu bitir',results]])
 }
 function reward(n,msg){
   const p=player();p.stars++;p.score+=n;O.toast(msg+'  +'+n,1.6);S.bonus()
 }
 function question(){
   phase='question';locked=false;remain=a.sure
   hud()
   const q=deck[turn]
   dialog(e(q.soru),'<div id="secenek" class="ikili"></div>',[],e(player().name)+' &nbsp; • &nbsp; '+routes[g.route].ad+' '+(turn+1)+' / '+deck.length+' &nbsp; <span id="zaman"></span>')
   for(const ans of O.karistir([q.cevap,...q.yanlislar])){
     const b=document.createElement('button');b.textContent=ans;b.onclick=()=>answer(ans);$('secenek').append(b)
   }
 }
 function answer(ans){
   if(phase!=='question'||locked)return
   locked=true;phase='feedback'
   const q=deck[turn],p=player()
   if(ans!==q.cevap){
     attempt++;S.yanlis()
     const actions=[['Öğrenerek devam et',next]]
     if(attempt===1)actions.unshift(['Tekrar dene',question])
     dialog(ans===null?'Süre doldu':'Birlikte öğrenelim','<p>Doğru cevap <b>'+e(q.cevap)+'</b></p><p>'+e(q.aciklama||'Bu bilgiyi bir sonraki durakta hatırla.')+'</p>',actions)
     return
   }
   const points=attempt?40:O.PUAN_DOGRU
   p.score+=points;p.hits++;a.toplam++;A.kaydet();S.dogru()
   const gold=p.hits%5===0
   if(gold){
     g.gold++;p.score+=50;S.kazanan();S.duduk()
     $('kutla').textContent='✦  Altın Vagon  +50  ✦';$('kutla').hidden=false
     g.celebrate=true
   }
   $('perde').hidden=true;O.toast('Doğru!  +'+points,1.2);hud()
   phase='reward';remain=gold?2.15:1.05
 }
 function next(){
   $('kutla').hidden=true;g.celebrate=false;turn++
   if(turn>=deck.length)results();else journey()
 }
 function results(){
   phase='results'
   const [p,b]=players
   if(window.Sampiyon){const n=deck.length/players.length;Sampiyon.bitir(players.map(t=>({ham:1000*t.hits/Math.max(b?5:10,n),dogru:t.hits,yanlis:Math.round(n)-t.hits})))}
  const title=b?(p.score===b.score?'Berabere!':e(p.score>b.score?p.name:b.name)+' kazandı!'):'Yolculuk tamamlandı'
   S.kazanan()
   dialog(title,players.map(t=>'<p><b>'+e(t.name)+' · '+t.score+' puan</b><br>'+t.hits+' doğru &nbsp; / &nbsp; '+t.stars+' görev &nbsp; / &nbsp; '+Math.floor(t.hits/5)+' altın vagon</p>').join(''),[['Tekrar oyna',()=>start(mode)],['Ana menü',home]])
 }
 function manual(){auto=false;g.stop=false}
 function bonus(){
   if(g.special)return
   g.special=true;reward(25,routes[g.route].odul)
   if(g.lap%2){g.energy=100;O.toast('Sürpriz • Tam enerji ve 25 puan!')}
 }
 function horn(){
   if(phase!=='drive')return
   S.duduk()
   const d=g.d-g.lap*320
   if((g.route===1&&d>=80&&d<=133)||(!g.pro&&g.route===3&&d>=65&&d<=131))bonus()
   if(!g.pro&&g.route===0&&d>=205&&d<=262)bonus()
   if(d>=205&&d<=262&&!g.tunnel){g.tunnel=true;reward(15,'Tünel sinyali')}
 }
 function toggle(){
   if(phase!=='drive')return
   if(g.d-g.lap*320>=39){O.toast('Makas geçildi. Sonraki turda tekrar dene.');return}
   g.branch=!g.branch
 }
 const controls={makas:toggle,oto:()=>{if(g.pro)return;auto=!auto;g.stop=false},acil:()=>{manual();g.stop=true;S.uyari()},korna:horn,kamera:()=>g.cam=(g.cam+1)%3,dur:pause}
 for(const [id,fn] of Object.entries(controls))$(id).onclick=()=>{if(phase==='drive')fn()}
 for(const id of ['gaz','fren']){
   const b=$(id)
   b.onpointerdown=ev=>{if(phase==='drive'){b.setPointerCapture(ev.pointerId);manual();press.add(id)}}
   b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>press.delete(id)
 }
 const keys={ArrowUp:'gaz',ArrowDown:'fren',Space:'acil',KeyM:'makas',KeyC:'kamera',KeyH:'korna',KeyA:'oto',Escape:'dur'}
 addEventListener('keydown',ev=>{
   let id=keys[ev.code];if(!id||phase!=='drive')return
   ev.preventDefault();if(ev.repeat)return
   if(controls[id])controls[id]();else{manual();press.add(id)}
 })
 addEventListener('keyup',ev=>press.delete(keys[ev.code]))
 addEventListener('blur',()=>{press.clear();pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 function hud(){
   let d=g.d-g.lap*320
   $('puan').textContent=players.map((t,i)=>(t===player()?'▶ ':'')+t.name.slice(0,14)+' '+t.score).join('  •  ')
   const route=routes[g.route]
   $('mesafe').textContent=route.ad+' · '+Math.ceil(310-d)+' m'
   $('yol').value=d+10;$('hiz').textContent=Math.round(g.v*3.6);$('enerji').textContent='Enerji %'+Math.round(g.energy)
   $('kamera').textContent=['Takip','Kabin','Dış çekim'][g.cam]
   $('kab').hidden=g.cam!==1&&!(d>205&&d<274)
   $('makas').textContent=g.branch?'★ Yan hat':'Ana hat'
   $('oto').classList.toggle('sec',auto);$('makas').classList.toggle('sec',g.branch)
   for(const id of ['gaz','fren'])$(id).classList.toggle('held',press.has(id))
   const special=[[205,262],[80,133],[192,260],[65,131],[88,135]][g.route]
   let tip='İstasyon • Güvenli duruş'
   if(g.stop)tip='Acil fren • Gaz veya otomatik sürüşle devam et'
   else if(!auto&&g.v===0)tip='Başlamak için Gaz düğmesini basılı tut'
   else if(d<39)tip=g.branch?'Yan hat seçildi • Yıldızı yakala':route.engel+' var! Makas düğmesiyle yan hatta geç'
   else if(!g.branch&&!g.cleared&&d<77)tip='Engelden önce durmak için fren yap'
   else if(g.route===2&&d>=205&&d<260&&!g.tunnel)tip='En fazla 52 km/sa • Tünelde korna çal'
   else if(d>=special[0]&&d<special[1]&&!g.special)tip=route.gorev
   else if(d<96)tip=g.picked?'Enerji toplandı':'Yıldız ve enerji ileride'
   else if(d<187)tip='Köprü • En fazla '+route.limit+' km/sa'
   else if(d<205)tip='Dağ geçidi • Tünele hazırlan'
   else if(d<262)tip=g.tunnel?'Sinyal verildi':'Tünelde korna çal'
   else if(g.v>11)tip='Gar yaklaşıyor • Hızını azalt'
   if(g.pro){
     if(d>=39&&g.branch&&d<188)tip=g.signal?'Kırmızı • '+Math.ceil(122-d)+' m • Dur ve yeşili bekle':'Yeşil • Köprü '+route.limit+' km/sa'
     if(g.route===1&&d>=80&&d<133&&!g.special)tip='Fener • Şimdi korna çal'
     if(d>=188)tip=d<260?'Geçit • 52 km/sa':'Gar • 40 km/sa'
     $('tarife').textContent=(g.load?'Yük':'Yolcu')+' · '+Math.ceil(g.deadline-g.elapsed)+' sn · Fren '+Math.ceil(g.v*g.v/(g.load?4.6:6)+g.v*.5)+' m  |  '+(g.special?'Görev tamam':tasks[g.route])
   }
   $('hiz').parentElement.style.setProperty('--speed',Math.min(1,g.v/24)*260+'deg')
   $('gorev').textContent=tip
 }
 function advance(dt){
   if(phase==='reward'){remain-=dt;if(remain<=0)next();return}
   if(phase==='question'&&a.sure){
     remain-=dt;$('zaman').textContent=Math.max(0,Math.ceil(remain))+' sn'
     if(remain<=0)answer(null)
     return
   }
   if(phase!=='drive')return
   const d=g.d-g.lap*320,p=player()
   if(auto&&d>=28&&d<39)g.branch=true
   const limit=g.pro?22:{kolay:16,orta:20,zor:24}[a.zorluk]
   const bridgeLimit=routes[g.route].limit/3.6
   // 6 m/s² frenleme ve hedef hıza yaklaşırken yumuşama payı
   const brakeAt=Math.min(109,145-(limit*limit-bridgeLimit*bridgeLimit)/12-4)
   const target=auto&&d>=brakeAt&&d<187?bridgeLimit-.5:g.route===2&&d>=187&&d<261?13.6:limit
   let accel=g.stop?-13:press.has('fren')?-7:auto?Math.max(-6,Math.min(4,(target-g.v)*3)):press.has('gaz')?4:-.55
   if(auto&&!g.branch&&!g.cleared&&d>39&&d<80&&g.v*g.v>=12*(77-d))accel=-7
   let safe=10*(310-d)
   if(g.pro){
     g.elapsed+=dt
     const brake=g.load?2.3:3
     const wanted=g.stop?-6:press.has('fren')?-brake:press.has('gaz')?(g.load?1.12:1.58)*(1-g.v/32):-.16
     g.acc+=Math.max(-dt*5,Math.min(dt*3,wanted-g.acc))
     accel=g.acc;safe=2*brake*(310-d)
     if(g.signal){
       safe=Math.min(safe,2*brake*(122-d))
       if(d>=121.96&&g.v<.1){
         g.wait+=dt
         if(g.wait>=2){g.signal=false;bonus();O.toast('Yeşil • Hareket izni')}
       }
     }
     if(g.weather==='rain'&&d<42&&g.d+g.v*dt-g.lap*320>=42)S.thunder()
     if(g.stop)g.clean=false
     if(d>=145&&d<187&&press.has('gaz'))g.coast=false
     if(d>=260&&g.v>40/3.6)g.approach=false
     if(d>=192&&d<=260&&g.v>52/3.6)g.clean=false
   }
   const v=Math.min(g.energy>0?limit:9,Math.sqrt(Math.max(0,safe)),Math.max(0,g.v+accel*dt))
   g.braking=v<g.v;g.v=v
   const dist=v*dt
   if(dist)g.d=world.along(g.d,dist,g.branch)
   g.energy=Math.max(0,g.energy-dist*.07)
   const end=g.d-g.lap*320,cross=n=>d<n&&end>=n
   if(Math.floor(d/5)!==Math.floor(end/5)){
     if(g.id==='buhar'||g.id==='safir')S.cufcuf(v/24)
     if(Math.floor(end/5)%2===0)S.ray(v,d>=215&&d<=261,g.braking)
   }
   if(cross(15)||cross(150))S.doga(d>100)
   if(!g.branch&&!g.cleared&&end>=60&&end<80&&v<1){g.cleared=true;reward(10,'Güvenli fren')}
   if(!g.branch&&!g.cleared&&cross(76)){
     g.cleared=true;g.v=0;S.kirilma();O.toast('Engel kaldırıldı. Devam edebilirsin.')
     $('ray').animate([{filter:'sepia(1)'},{filter:'none'}],350)
   }
   if(g.branch&&cross(89)){g.picked=true;g.energy=Math.min(100,g.energy+25);reward(25,'Yıldız ve enerji')}
   if(end>=145&&d<187&&v>bridgeLimit)g.bridge=false
   if(g.route===2&&d>=192&&d<=260&&v>52/3.6)g.snowSafe=false
   if(g.route===2&&cross(260)&&g.snowSafe)bonus()
   if(g.pro&&g.route===3&&cross(187)&&g.coast&&g.bridge)bonus()
   if(!g.pro&&g.route===4&&d>=88&&d<=135&&g.cam===2&&v>0){
     g.watch+=dt
     if(g.watch>.65)bonus()
   }
   if(cross(187)&&g.bridge)reward(20,'Güvenli köprü')
   if(cross(263)&&g.bridge&&g.tunnel&&g.picked){
     reward(30,'Gizli dağ hazinesi')
   }
   if(end>=309.96){
     g.d=g.lap*320+310;g.v=0;p.energy=Math.min(100,g.energy+15);S.zil()
     if(g.pro){
       if(g.route===4&&g.approach)bonus()
       phase='arrival'
       const ok=g.branch&&g.special&&g.clean&&g.bridge&&g.approach&&g.elapsed<=g.deadline
       if(ok){p.score+=100;a.ekspres=true;A.kaydet()}
       const again=()=>{if(express&&turn<4&&ok){turn++;journey()}else setup()}
       dialog(ok?'Sefer başarılı':'Sefer değerlendirmesi','<p>'+routes[g.route].ad+' · '+(g.load?'24 ton yük':'48 yolcu')+' · '+g.elapsed.toFixed(1)+' / '+g.deadline+' sn</p><p>'+[!g.branch&&'Makas kaçtı',!g.special&&'Hat görevi eksik',!g.clean&&'Acil fren veya geçit ihlali',!g.bridge&&'Köprü hızı',!g.approach&&'Gar hızı',g.elapsed>g.deadline&&'Gecikme',ok&&'Gece ekspresi açık'].filter(Boolean).join(' · ')+'</p>',[[express&&turn<4&&ok?'Sonraki hat':'Yeni sefer',again],['Ana menü',home]])
       return
     }
     if(mode==='free'){turn++;journey()}else question()
   }
 }
 function update(dt){
   while(dt>0){const step=Math.min(dt,1/60);advance(step);dt-=step}
 }
 home()
 try{
   world=await DE.dunya3($('ray'))
   world.frame(g,0)
 }catch(err){
   console.error(err)
   dialog('3D sahne açılamadı','<p>WebGL 2 destekli Chrome veya Edge kullanın. '+e(err.message)+'</p>',[['Klasik oyun',()=>$('klasik').click()]])
   return
 }
 $('basla').onclick=()=>start('solo');$('serbest').onclick=()=>start('free')
 const air=DE.air(world,dialog,()=>{phase='air';$('lobi').hidden=true},home)
 $('airStart').disabled=false;$('airStart').onclick=air.menu
 const duel=DE.duel(world,()=>{phase='duel';$('lobi').hidden=true},home)
 $('yarıs').onclick=()=>duel.open(true)
 $('survival').onclick=()=>duel.open(true,'solo')
 $('actionRace').onclick=()=>duel.open(true,'pair')
 $('duelStart').onclick=()=>a.duelMode==='classic'?start('race'):duel.open()
 let last=performance.now(),previous='',stamp=0,lastHud=0
 function frame(now){
   const dt=Math.min(.5,(now-last)/1000);last=now
   if(phase==='air'){air.frame(now,dt);previous=phase;requestAnimationFrame(frame);return}
   if(phase==='duel'){duel.frame(now);previous='duel';requestAnimationFrame(frame);return}
   if(!$('astra').hidden&&$('ogretmen').hidden&&!document.hidden){
     update(dt)
     if(phase!==previous||phase==='drive'&&now-lastHud>=50)S.tick(g,phase)
     if(phase==='drive'&&now-lastHud>=50){hud();lastHud=now}
     if(phase==='drive'||phase==='reward'||previous!==phase||phase==='menu'&&now-stamp>80){
       world.frame(g,phase==='menu'?Math.min(.16,(now-stamp)/1000):dt);stamp=now
     }
     previous=phase
   }
   requestAnimationFrame(frame)
 }
 DE.Astra={air,duel,world,update,state:()=>({g,players,turn,phase,deck,auto})}
 requestAnimationFrame(frame)
})()
