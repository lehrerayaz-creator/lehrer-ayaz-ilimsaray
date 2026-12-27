// Metres, seconds. Track-relative axes: lateral, height, route distance.
DE.danger=(()=>{
 const types=['Heyelan','Su baskını','Çığ','Devrilmiş ağaç','Kaya düşmesi']
 const fauna=[['geyik','domuz'],['at','koyun'],['geyik','at'],['inek','koyun'],['domuz','at']]
 const parts=['Motor','Fren','Teker','Vagon','Cam','Gövde']
 const clip=v=>Math.max(0,Math.min(100,v))
 const sound=(p,id)=>DE.Ses.accident?.(id,p.i,p.g.danger?.species)
 function start(p,seed){
   if(!p.damage)Object.assign(p,{damage:parts.map(()=>0),wear:0,energy:80,bonus:0,accidents:0})
   const r=p.g.route,variant=(seed+p.leg)%2
   const rocks=[]
   if([0,2,4].includes(r)){
     for(let j=0;j<(r===4?1:3);j++){
       const radius=j===0?1.17:.66
       rocks.push({x:-13.65-j*2,y:9+j*1.5,z:83+j*3+variant,r:radius,vx:4.3,vy:0,vz:-.25,roll:0,hit:false})
     }
   }
   const h=p.g.danger={rocks,r,variant,kind:types[r],species:fauna[r][variant],age:0,fall:0,
    hit:0,cooling:0,escaped:false,flee:0,herd:190+variant*5,herdX:-5,damage:p.damage,impact:0,blockedRight:r===3&&!!variant,
    wear:p.wear,energy:p.energy,failed:false,storm:r===2||r===1,
    target:Math.max(26,46-3*p.leg-(variant?3:0))}
   p.snapshot={damage:p.damage.slice(),wear:p.wear,energy:p.energy,bonus:p.bonus,accidents:p.accidents,
     score:p.score,missions:p.missions,stars:p.stars,stops:p.stops}
   return h
 }
 function repair(p,n){
   p.wear=Math.max(0,p.wear-n)
   for(let i=0;i<6;i++)p.damage[i]=Math.max(0,p.damage[i]-n)
   p.g.danger.wear=p.wear
 }
 function impact(p,mass,wagon,animal=false){
   const g=p.g,h=g.danger
   if(h.cooling>0)return
   const n=Math.round(Math.min(72,5+mass*(g.v*g.v+24)*.093))
   const weights=wagon?[.15,.38,.55,1.65,1.1,.6]:[.86,.52,.68,.13,.83,1.23]
   weights.forEach((w,i)=>p.damage[i]=clip(p.damage[i]+Math.round(w*n)))
   p.wear=clip(p.wear+n);h.wear=p.wear;p.accidents++
   h.hit=1;h.impact=n;h.wagon=wagon;h.cooling=1.5
   h.message=animal?'Sürü geçişi başarısız':wagon?'Vagon darbesi':'Ön gövde darbesi'
   h.until=h.age+2.4
   g.v=n>36?0:g.v*.45
   if(p.wear>=100||p.damage[0]>=100){h.failed=true;g.v=0}
   sound(p,'metal')
 }
 function factors(p){
   const h=p.g.danger,a=p.damage,d=p.g.d-p.leg*320
   return {power:(h.r===4&&d>120&&d<210?.67:1)*(1-.005*a[0])*(p.energy>0?1:.65),brake:(h.r===2||h.r===1?.8:1)*(1-.004*a[1]),
     max:(22-.05*a[2]-.025*a[5])*(a[3]>=80?.74:1)}
 }
 function horn(p){
   const h=p.g.danger,d=p.g.d-p.leg*320
   if(!h.herdDone&&d>=115&&d<h.herd-5&&!h.escaped){h.escaped=true;sound(p,'herd')}
 }
 function tick(p,dt,award){
   const g=p.g,h=g.danger,d=g.d-320*g.lap
   h.age+=dt;h.hit=Math.max(0,h.hit-dt*.74);h.cooling-=dt
   p.energy=clip(p.energy-g.v*(.085+.00009*g.v*g.v)*dt);h.energy=p.energy
   const reward=(n,text)=>{p.score+=n;p.missions++;h.message=text+' +'+n;h.until=h.age+1.5;sound(p,'safe')}
   if(!h.started&&d>=32){h.started=true;sound(p,h.rocks.length?'stone':h.storm?'storm':'wood')}
   if(h.started&&!h.passed){
     h.fall+=dt
     for(const b of h.rocks){
       b.vy-=9.81*dt;b.y+=b.vy*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.roll-=b.vx*dt/b.r
       const floor=b.r+Math.max(0,-b.x-4)*.48
       if(b.y<floor){b.y=floor;b.vy=Math.abs(b.vy)*.29;b.vx*=Math.exp(-dt*.7)}
       // The ballast shoulder catches debris before the relief track.
       if(b.x>1.1){b.x=1.1;b.vx*=-.09}
       if(!b.hit&&h.fall<5.8){
         // Sphere vs the locomotive and carriage boxes, with track curvature spacing.
         for(let i=0;i<2+g.gold;i++){
           const z=p.track?p.track.along(g.d,-7.62*i,g.branch)-g.lap*320:d-7.62*i
           const side=g.branch&&z>=40&&z<=120?6*Math.sin((z-40)*Math.PI/80)**2:0
           const dx=Math.max(0,Math.abs(b.x-side)-1.33),dy=Math.max(0,Math.abs(b.y-1.95)-1.75),dz=Math.max(0,Math.abs(b.z-z)-3.35)
           if(dx*dx+dy*dy+dz*dz<=b.r*b.r){
             b.hit=true;b.vx=-3;b.vy=3;h.crash=true;impact(p,b.r**3,i>0);break
           }
         }
       }
     }
     if(!h.rocks.length&&g.branch===h.blockedRight&&d>=76&&h.fall<5.8&&!h.crash){h.crash=true;impact(p,1,false)}
     if(d>100||h.fall>=5.8){
       h.passed=true
       if(!h.crash)reward(award,'Geçit güvenli')
     }
   }
   if(d>104&&!h.collected){
     h.collected=true
     if(!h.crash&&p.damage[3]<80){p.bonus++;p.energy=clip(p.energy+25);repair(p,12);sound(p,'safe')}
   }
   if(d>=115&&!h.warned){h.warned=true;sound(p,'herd')}
   if(!h.herdDone){
     const gap=h.herd-d
     if(gap<70&&gap>6&&g.v<.5)h.escaped=true
     if(h.escaped||h.stumble){h.flee+=dt;h.herdX+=dt*(h.stumble?3:8)}
     else h.herdX=Math.min(0,-5+Math.max(0,d-120)*.13)
     if(gap<6&&!h.escaped&&!h.stumble){
       h.stumble=true;impact(p,.9,false,true)
     }
     if(h.herdX>=6||gap<0){
       h.herdDone=true
       if(h.escaped&&!h.stumble)reward(award,'Sürü güvende')
     }
   }
   if(d>220&&!h.signal){
     h.signal=true
     if(g.v*3.6<=h.target)reward(award,h.variant?'Yokuş kontrolü':'Sinyal geçişi')
     else{impact(p,.28,false);h.message='Hız sınırı aşıldı'}
   }
 }
 function hint(p){
   const g=p.g,h=g.danger,d=g.d-320*g.lap
   if(h.until>h.age)return h.message
   if(!h.passed){
     const safe=h.blockedRight?'Sol':'Sağ'
     return h.kind+' · '+(g.branch!==h.blockedRight?safe+' hat güvenli':d<39?safe+' raya geç veya frenle':'Frenle ve geçidin açılmasını bekle')
   }
   if(!h.herdDone&&d>=115)return h.escaped?'Sürü çekiliyor':h.species.toLocaleUpperCase('tr')+' · Korna çal veya dur'
   if(!h.signal&&d>155)return (h.variant?'Dik yokuş':'Sarı sinyal')+' · '+Math.ceil(220-d)+' m · En fazla '+h.target+' km/sa'
   return ''
 }
 return {start,repair,impact,horn,tick,hint,factors,parts}
})()
