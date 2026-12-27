DE.teamKeys=function(input,up){
 const defaults=['KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','ControlRight']
 const ids=['gas','brake','left','right','horn','panic']
 let codes=defaults.slice(),waiting=-1
 try{
  const v=JSON.parse(localStorage.astraCodes)
  if(Array.isArray(v)&&v.length===12&&new Set(v).size===12&&v.every(c=>typeof c==='string'))codes=v
 }catch{}
 const dialog=document.createElement('dialog')
 dialog.id='trainKeys'
 document.body.append(dialog)
 const show=c=>c.replace(/^Key/,'').replace('Arrow','').replace('ShiftLeft','Sol Shift').replace('ControlRight','Sağ Ctrl')
 function paint(){
  dialog.innerHTML='<h2>Ortak klavye</h2><p>Bir tuşu seçip yenisine basın. Esc ile iptal edin. Aynı anda algılanmayan tuşları değiştirin.</p><div><b>Kontrol</b><b>Kırmızı</b><b>Mavi</b></div>'
  const grid=dialog.querySelector('div')
  ;['Gaz','Fren','Sol ray','Sağ ray','Korna','Acil fren'].forEach((label,j)=>{
   const l=document.createElement('span');l.textContent=label;grid.append(l)
   for(const k of [j,j+6]){
    const b=document.createElement('button')
    b.textContent=k===waiting?'Tuşa basın':show(codes[k]);b.onclick=()=>{waiting=k;paint()}
    grid.append(b)
   }
  })
  for(const t of ['Varsayılanlar','Kapat']){
   const b=document.createElement('button');b.textContent=t
   b.onclick=()=>{waiting=-1;if(t==='Kapat')dialog.close();else{codes=defaults.slice();save()}}
   dialog.append(b)
  }
 }
 function save(){localStorage.astraCodes=JSON.stringify(codes);paint()}
 document.getElementById('keySetup').onclick=()=>{waiting=-1;paint();dialog.showModal()}
 addEventListener('keydown',ev=>{
  const c=ev.code
  if(dialog.open){
   if(waiting<0)return
   ev.preventDefault();ev.stopImmediatePropagation()
   if(ev.repeat)return
   if(c==='Escape'){waiting=-1;paint();return}
   if(!c||ev.altKey||ev.metaKey||['Tab','AltLeft','AltRight','MetaLeft','MetaRight'].includes(c)||codes.includes(c)&&codes[waiting]!==c){
    dialog.querySelector('p').textContent='Bu tuş kullanılıyor veya ayrılmış. Başka bir tuş seçin.';return
   }
   codes[waiting]=c;waiting=-1;save();return
  }
  const i=codes.indexOf(c)
  if(i<0||ev.altKey||ev.metaKey||/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName))return
  if(input(i<6?0:1,ids[i%6],c,ev.repeat)){ev.preventDefault();ev.stopImmediatePropagation()}
 },true)
 addEventListener('keyup',ev=>up(ev.code),true)
 return i=>codes.slice(i*6,i*6+6).map(show)
}
