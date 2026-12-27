// One reusable set of meshes per viewport. No new GPU buffers on leg changes.
DE.hazardView=(T,scene,library,x)=>{
 const root=new T.Group();scene.add(root)
 const material=c=>new T.MeshStandardMaterial({color:c,roughness:.86})
 function put(geometry,mat,parent=root){
   const m=new T.Mesh(geometry,mat);parent.add(m);return m
 }
 const stones=Array.from({length:3},(_,i)=>{
   const geo=new T.IcosahedronGeometry(1,2),v=geo.attributes.position
   for(let j=0;j<v.count;j++){
     const a=v.getX(j),b=v.getY(j),c=v.getZ(j),k=1+.13*Math.sin(5*a+3*c+i)*Math.cos(4*b-c)
     v.setXYZ(j,a*k,b*k,c*k)
   }
   geo.computeVertexNormals()
   return put(geo,material(0x655749))
 })
 const trunk=put(new T.CylinderGeometry(.24,.46,7,10),material(0x633825));trunk.rotation.z=1.4
 const flood=put(new T.BoxGeometry(4,.38,11),new T.MeshStandardMaterial({color:0x337a9c,roughness:.15,transparent:true,opacity:.8}))
 const repair=put(new T.OctahedronGeometry(.8),new T.MeshBasicMaterial({color:0x48ffbf}))
 const herd=new T.Group();root.add(herd)
 const cache={}
 const smokeGeo=new T.IcosahedronGeometry(1,1)
 const smoke=Array.from({length:8},()=>put(smokeGeo,new T.MeshBasicMaterial({color:0x313538,transparent:true,depthWrite:false})))
 const sparkMat=new T.MeshBasicMaterial({color:0xffc34b}),sparkGeo=new T.BoxGeometry(.038,.19,.04)
 const sparks=Array.from({length:22},()=>put(sparkGeo,sparkMat))
 const plates=[0,1].map(()=>{
   const o=new T.Group();root.add(o)
   const dent=put(new T.DodecahedronGeometry(1),material(0x463c36),o)
   dent.position.set(.45,3.61,.4);dent.scale.set(.58,.105,.71)
   const crackMat=new T.LineBasicMaterial({color:0xeaf6ff})
   for(let s of [-1,1]){
     const pts=[]
     for(let j=0;j<8;j++){
       const a=j*2.4
       pts.push(new T.Vector3(1.49*s,2.46,0),new T.Vector3(1.49*s,2.46+.41*Math.cos(a),.61*Math.sin(a)))
     }
     o.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),crackMat))
   }
   return o
 })
 // Keep the shared Blender buffers intact. Deform only the active body mesh.
 const shells=[]
 function deform(car,index,value){
   let saved=shells[index]
   if(saved?.car!==car){
     if(saved)for(const item of saved.items){item.m.geometry=item.source;item.changed?.dispose()}
     saved=shells[index]={car,level:0,items:[]}
     car.getObjectByName('Body')?.traverse(m=>{
       if(m.isMesh&&m.geometry.attributes.position.count>20)saved.items.push({m,source:m.geometry,changed:null})
     })
   }
   if(saved.level===value)return
   saved.level=value
   for(const item of saved.items){
     const {source,m}=item
     if(!item.changed)item.changed=source.clone()
     m.geometry=item.changed
     const v=source.attributes.position,out=m.geometry.attributes.position
     const box=new T.Box3().setFromBufferAttribute(v),span=box.getSize(new T.Vector3())
     for(let j=0;j<v.count;j++){
       const px=v.getX(j),py=v.getY(j),pz=v.getZ(j)
       const depth=Math.max(0,1-(pz-box.min.z)/Math.max(.1,span.z)*2)
       const crush=value*.004*(index?Math.max(0,1-Math.abs(pz)*.38):depth)
       out.setXYZ(j,px*(1-.26*crush),py-crush*Math.max(0,py-2)*.35,pz+(index?0:crush))
     }
     out.needsUpdate=true
   }
 }
 let prev
 return function(g,train,low){
   const h=g.danger
   root.visible=!!h
   if(!h){if(prev)for(let i=0;i<2;i++)deform(train[i],i,0);prev=null;return}
   const t=h.age,base=g.lap*320,d=g.d-base
   if(h!==prev){
     prev=h;herd.clear()
     if(!cache[h.species])cache[h.species]=Array.from({length:4},(_,i)=>{
       const o=library[h.species].clone()
       o.scale.setScalar(i===3?.9:1.22)
       o.traverse(m=>{if(m.isMesh)m.castShadow=!low})
       o.limbs=['head','leg0','leg1','leg2','leg3'].map(k=>o.getObjectByName(k))
       return o
     })
     herd.add(...cache[h.species])
   }
   stones.forEach((o,i)=>{
     const b=h.rocks[i]
     o.visible=!!b&&h.started&&!h.passed
     if(!o.visible)return
     o.material.color.setHex(h.r===2?0xd9f0ff:0x655749)
     o.position.set(x(base+b.z)+b.x,b.y+.1,-base-b.z)
     o.scale.setScalar(b.r);o.rotation.set(.24*b.roll,i,b.roll)
   })
   trunk.visible=h.r===3&&!h.passed;flood.visible=h.r===1&&!h.passed
   trunk.position.set(x(base+80,h.blockedRight),.72,-base-80);flood.position.set(x(base+80),.31+.08*Math.sin(t*6),-base-80)
   repair.visible=!h.crash&&!h.collected&&h.damage[3]<80
   repair.position.set(x(base+105,g.branch),2.2+.3*Math.sin(t*4),-base-105);repair.rotation.y=t*2
   herd.visible=d>105&&d<h.herd+22&&h.herdX<15
   if(herd.visible)herd.children.forEach((o,i)=>{
     const z=base+h.herd+i*1.85
     const phase=t*(h.flee?14:6)+i*2,walking=d>=120&&(h.herdX<0||h.flee)
     o.position.set(x(z)+h.herdX+(i%2?1.3:-1.2),.13+(walking?.08*Math.abs(Math.cos(phase)):0),-z)
     o.rotation.z=h.stumble&&i===0?-.35*Math.sin(Math.min(Math.PI,h.flee*7)):0
     o.limbs.forEach((m,j)=>{if(m)m.rotation.z=j?(walking?.49*Math.sin(phase+(j===1||j===4?0:Math.PI)):0):walking?.06*Math.sin(phase):-.46+.34*Math.cos(t*2+i)})
   })
   plates.forEach((o,i)=>{
     deform(train[i],i,h.damage[i?3:5]);o.visible=h.damage[i?3:5]>14
     if(o.visible){
       o.position.copy(train[i].position);o.quaternion.copy(train[i].quaternion)
       o.children[0].material.color.setHex(h.damage[i?3:5]>=80?0x260e08:0x6f5440)
     }
   })
   const car=train[h.wagon?1:0]
   sparks.forEach((o,i)=>{
     o.visible=h.hit>.28&&(!low||i<10)
     if(!o.visible)return
     const a=1-h.hit
     o.position.copy(car.position)
     o.position.x+=Math.sin(i*4)*(1.6+3*a);o.position.z+=Math.cos(i*2)*4*a
     o.position.y+=2.4+5*a-10*a*a+.7*Math.sin(i*6)
     o.rotation.z=i+t*5
   })
   smoke.forEach((o,i)=>{
     o.visible=(h.hit>0||h.damage[0]>32||h.damage[3]>=80)&&(!low||i<4)
     if(!o.visible)return
     const a=(t*.62+i*.39)%1
     o.position.copy((h.hit?car:train[h.damage[3]>=80?1:0]).position)
     o.position.y+=3.8+3*a;o.position.z+=a*(1+g.v*.22);o.position.x+=Math.sin(i*3+a)*.6
     o.material.opacity=.6*(1-a);o.scale.setScalar(.31+a*.95)
   })
 }
}
