DE.hatlar=[
 {ad:'Çamlıdere',engel:'Kaya',model:'granit',zemin:0x8dbb53,su:0x239ca9,limit:50,gorev:'Tünelde korna çal',odul:'Dağ yankısı'},
 {ad:'Fenerburnu',engel:'Sandık',model:'sandik',zemin:0xefd294,su:0x0aaabf,limit:55,gorev:'Deniz fenerine korna ile selam ver',odul:'Kaptanın selamı'},
 {ad:'Kar Zirvesi',engel:'Kar yığını',model:'kar',zemin:0xe5f5ff,su:0x82c3de,limit:40,gorev:'Karlı geçitte 52 km/sa altında kal',odul:'Buz ustası'},
 {ad:'Başakova',engel:'Saman balyası',model:'saman',zemin:0xc7bc5c,su:0x408e80,limit:45,gorev:'Değirmeni geçerken korna çal',odul:'Hasat selamı'},
 {ad:'Balon Vadisi',engel:'Variller',model:'varil',zemin:0xe7ad76,su:0x589b9a,limit:50,gorev:'Balonları dış kameradan izle',odul:'Gökyüzü kâşifi'}
]
DE.dunya3 = async function(canvas,shared) {
 const T=THREE, V=T.Vector3, pi=Math.PI, L=320
 const renderer=shared?.renderer||new T.WebGLRenderer({canvas,antialias:DE.Ayarlar.ayar.kalite!=='dusuk',powerPreference:'high-performance'})
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(53,16/9,.12,185)
 const sun=new T.DirectionalLight(0xffedc4,2.15), sky=new T.HemisphereLight(0xe5f7ff,0xb7aa7e,1.85)
 // Daylight reflection probe shared by all of the renderer's scenes.
 if(!shared){
   const pixels=new Uint8Array(256*128*4)
   for(let y=0;y<128;y++)for(let x=0;x<256;x++){
     const h=y/127, i=(y*256+x)*4
     const c=new T.Color(h<.48?0x5c5846:0xece5cf)
     if(h>.48)c.lerp(new T.Color(0x609ddd),(h-.48)*1.9)
     const l=.82+.16*Math.cos(x*.049)
     pixels.set([c.r*l*255,c.g*l*255,c.b*l*255,255],i)
   }
   const env=new T.DataTexture(pixels,256,128)
   env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
   renderer.userDataSky=env
 }
 scene.environment=renderer.userDataSky
 sun.position.set(24,40,-15);scene.add(sun,sky)
 scene.add(sun.target)
 renderer.shadowMap.type=T.PCFSoftShadowMap
 Object.assign(sun.shadow.camera,{left:-34,right:34,top:36,bottom:-36,near:2,far:123})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.045;sun.shadow.bias=-.00035
 sun.castShadow=true
 scene.background=new T.Color(0x88dffa);scene.fog=new T.Fog(scene.background,58,155)
 const library=shared?.library||{}, loader=new T.GLTFLoader()
 // Bake the palette into vertices, keeping functional parts separately addressable.
 const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.11})
 const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.64,roughness:.36})
 function batchParts(root,id){
   for(const group of root.children){
     const bits=group.children.filter(o=>o.isMesh&&!o.material.map&&!/^(Brake|Lamp|Livery|Oak)/.test(o.material.name))
     if(bits.length<2)continue
     const pos=[],normal=[],rgb=[],index=[]
     for(const m of bits){
       const geom=m.geometry,offset=pos.length/3
       const {position,normal:n}=geom.attributes
       for(let i=0;i<position.count;i++){
         pos.push(position.getX(i),position.getY(i),position.getZ(i))
         normal.push(n.getX(i),n.getY(i),n.getZ(i))
         m.material.color.toArray(rgb,rgb.length)
       }
       for(let i=0;i<(geom.index?.count??position.count);i++)index.push(offset+(geom.index?geom.index.getX(i):i))
       group.remove(m)
     }
     const geom=new T.BufferGeometry()
     for(const [id,data] of Object.entries({position:pos,normal,color:rgb}))geom.setAttribute(id,new T.Float32BufferAttribute(data,3))
     geom.setIndex(index);group.add(new T.Mesh(geom,/^(buhar|acik|safir|vagon|altin|yuk|yolcu|travers|tabliye|hizli)$/.test(id)?steel:enamel))
   }
 }
 if(!shared)await Promise.all(Object.entries(DE.models).map(async ([id,s])=>{
   library[id]=(await loader.parseAsync(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,'')).scene
   batchParts(library[id],id)
   library[id].updateMatrixWorld()
 }))
 DE.models=null
 const box=new T.BoxGeometry(), rock=new T.IcosahedronGeometry(1), cone=new T.ConeGeometry(1,1,9)
 // Periodic noise in several octaves, generated once, no image downloads.
 function grain(repeat,water=false){
   let seed=492,random=()=>((seed=seed*16807%2147483647)/2147483647)
   const n=256,values=new Float32Array(n*n),data=new Uint8Array(n*n*4)
   for(const size of [4,8,16,32,64,128,256]){
     const grid=Float32Array.from({length:size*size},()=>random()-.5)
     const at=(i,j)=>grid[(i%size)+(j%size)*size]
     for(let j=0;j<n;j++)for(let i=0;i<n;i++){
       const u=i*size/n,v=j*size/n,x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y
       values[j*n+i]+=((at(x,y)*(1-a)+at(x+1,y)*a)*(1-b)+(at(x,y+1)*(1-a)+at(x+1,y+1)*a)*b)*(size===256?69:36)
     }
   }
   for(let i=0;i<n*n;i++){
     const c=Math.min(255,Math.max(5,189+values[i]*(water?.82:1.15)))
     data.set([c,Math.min(255,c+6),Math.min(255,c+(water?19:0)),255],4*i)
   }
   const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping
   t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter
   t.repeat.set(...repeat);t.anisotropy=2;t.needsUpdate=true;return t
 }
 const wear=grain([1.7,3.8])
 if(!shared)for(const root of Object.values(library)){
   root.traverse(o=>{
     if(!o.isMesh)return
     const m=o.material
     if(m.map&&/^(Canvas|Fabric)/.test(m.name)){
       if(m.name.startsWith('Fabric'))m.color.setRGB(1.9,2.05,2.12);m.map.anisotropy=4;m.bumpMap=m.map;m.bumpScale=.022;m.roughness=.84
     }
     if(m.name.startsWith('Oak')&&o.geometry.attributes.uv){
       m.map=wear;m.bumpMap=wear;m.bumpScale=.065;m.roughness=.85;m.metalness=0
     }
     if(m.name.startsWith('Livery')){m.roughness=.36;m.metalness=.37}
   })
 }
 const meadow=new T.MeshStandardMaterial({color:0x8dbb53,map:grain([15,20])})
 const ballast=new T.MeshStandardMaterial({color:0x766b5f,map:grain([1,.42])})
 const river=new T.MeshStandardMaterial({color:0x239ca9,map:grain([4,6],true),roughness:.28})
 for(const [mat,depth] of [[river,.21],[meadow,.14],[ballast,.26]]){
   mat.bumpMap=mat.map;mat.bumpScale=depth;mat.roughnessMap=mat.map
 }
 river.metalness=.28;river.bumpScale=.082
 const waveTime={value:0}
 river.onBeforeCompile=shader=>{
   shader.uniforms.waveTime=waveTime
   shader.fragmentShader='uniform float waveTime;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec2 p=vMapUv*vec2(26.,61.);
     vec2 swell=texture2D(map,vMapUv.yx*.24+vec2(.019,-.022)*waveTime).rg;
     p+=swell*7.+vec2(sin(p.y*.23),sin(p.x*.34));
     float wave=sin(p.y+sin(p.x*.63+waveTime)+waveTime*1.4)+.45*sin(2.25*p.x-.76*p.y-waveTime);
     normal=normalize(normal+.042*vec3(wave,.3*wave,cos(p.x+waveTime)));
     float foam=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.75,.82),foam*.25);
   `)
 }
 const patch=new T.BufferGeometry(),blade=[],shades=[]
 for(let j=0;j<38;j++){
   const a=j*2.39996,w=.012+(j%4)*.005,h=.13+(j%7)*.044,r=.09*Math.sqrt(j)
   const x=r*Math.cos(a),z=r*Math.sin(a),u=Math.sin(a)*w,v=Math.cos(a)*w
   blade.push(x-u,0,z-v,x+u,0,z+v,x+.08,h,z+.057)
   shades.push(.067,.075,.026,.082,.1,.034,.22+j%4*.038,.31,.105)
 }
 patch.setAttribute('position',new T.Float32BufferAttribute(blade,3))
 patch.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 patch.computeVertexNormals()
 const herbs=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 meadow.roughness=.96
 const granite=enamel.clone(),stoneMap=grain([1,1])
 granite.map=granite.bumpMap=stoneMap;granite.bumpScale=.24;granite.roughness=.96
 if(!shared)for(const id of ['zirve','granit']){
   library[id].traverse(o=>{
     if(!o.isMesh)return
     const pos=o.geometry.attributes.position,uv=[]
     for(let i=0;i<pos.count;i++)uv.push(pos.getX(i)+pos.getZ(i)*.53,pos.getY(i))
     o.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.material=granite
   })
 }
 const dome=new T.Mesh(new T.SphereGeometry(125,32,18),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:scene.fog.color},top:{value:new T.Color()}},
   vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
   fragmentShader:'uniform vec3 top,horizon; varying float h;void main(){gl_FragColor=vec4(mix(horizon,top,smoothstep(-.08,.56,h)),1.);\n#include <colorspace_fragment>\n}'
 }))
 dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome)
 const groundPlanes=[]
 const shorePlanes=[]
 for(const [z,len] of [[72,145],[253,133]]){
   const ground=new T.PlaneGeometry(112,len)
   ground.rotateX(-pi/2)
   ground.translate(0,-.275,-z)
   // ground instances are attached below
   groundPlanes.push(ground)
   const shore=new T.PlaneGeometry(112,len,1,72)
   shore.rotateX(-pi/2);shore.translate(0,-.275,-z)
   const pos=shore.attributes.position
   for(let i=0;i<pos.count;i+=2){
     const t=pos.getZ(i)*pi/160
     pos.setX(i,-23+2.8*Math.sin(7*t)+1.3*Math.sin(13*t))
   }
   shorePlanes.push(shore)
 }
 const paints=new Map()
 function mesh(shape,color,lit=true){
   if(!paints.has(color))paints.set(color,new (lit?T.MeshStandardMaterial:T.MeshBasicMaterial)({color}))
   return new T.Mesh(shape,paints.get(color))
 }
 const mod=d=>(d%L+L)%L
 let region=0,route=DE.hatlar[0]
 function x(d,side=false){
   const p=mod(d)
   const t=p*pi/160
   let offset
   switch(region){
     case 1:offset=9*Math.sin(t)+2.8*Math.sin(3*t);break
     case 2:offset=-7*Math.sin(3*t)+2.6*Math.sin(t);break
     case 3:offset=6*Math.sin(t)-4*Math.sin(2*t);break
     case 4:offset=6*Math.sin(2*t)+3.1*Math.sin(4*t);break
     default:offset=10*Math.sin(2*t)
   }
   return offset+(side&&p>=40&&p<=120?6*Math.sin((p-40)*pi/80)**2:0)
 }
 const angle=(d,s)=>-Math.atan((x(d+.25,s)-x(d-.25,s))*2)
 // Convert longitudinal coordinates to arc length for wheel roll and coupler spacing.
 const measure=()=>[false,true].map(side=>{
   const arc=[0]
   for(let i=1;i<=4*L;i++)arc.push(arc[i-1]+Math.hypot(.25,x(i/4,side)-x((i-1)/4,side)))
   return arc
 })
 let tracks=measure()
 function distance(z,side){
   const a=tracks[+!!side],u=4*mod(z),i=Math.floor(u)
   return Math.floor(z/L)*a.at(-1)+a[i]+(u-i)*(a[i+1]-a[i])
 }
 function along(z,meters,side){
   let p=z+meters
   const goal=distance(z,side)+meters
   for(let i=0;i<3;i++)p+=(goal-distance(p,side))*Math.cos(angle(p,side))
   return p
 }
 function place(o,d,s,h=.07){
   o.position.set(x(d,s),h,-d);o.rotation.y=angle(d,s)
 }
 let seed=821
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const dummy=new T.Object3D(),matrix=new T.Matrix4()
 // Use the existing low-poly trees beyond the foreground, with shared geometry.
 const treeLod=new Map()
 for(const [near,far] of [['ladin','cam'],['cinar','mese']]){
   const geometry=id=>library[id].getObjectByProperty('isMesh',true).geometry
   treeLod.set(geometry(near),geometry(far))
 }
 // Static terrain spans 80 m. Smaller tree batches allow earlier culling.
 const plain=new T.MeshStandardMaterial({roughness:.88})
 const fine=new Set([0xffe65b,0xfffaf1,0x609847,0x839884])
 function landscape(){
 const sea=region===1,ice=region===2,farm=region===3,desert=region===4
 seed=821+region*1234
 meadow.color.setHex([0x79894d,0x969658,0xd5dedd,0xb7a45e,0xbb8550][region]);river.color.setHex(sea?0x0e7490:0x235869)
 const tile=new T.Group()
 for(const geo of sea?shorePlanes:groundPlanes){
   const o=new T.Mesh(geo,meadow);o.receiveShadow=true;tile.add(o)
 }
 const localMaterials=new Map()
 function colored(mat,color){
   const key=mat.uuid+color
   if(!localMaterials.has(key)){
     const variant=mat.clone();variant.color.setHex(color)
     variant.userData.regional=true;localMaterials.set(key,variant)
   }
   return localMaterials.get(key)
 }
 for(let base=0;base<L;base+=80){
   const batch=new Map()
   function push(g,m,mat){
     const tint=m.isMeshStandardMaterial&&!m.vertexColors&&!m.name&&!m.map
     const detail=tint&&fine.has(m.color.getHex())
     const key=g.uuid+(tint?'paint':m.uuid)+detail+(treeLod.has(g)?Math.floor(-mat.elements[14]/32):'')
     if(!batch.has(key))batch.set(key,{g,m:tint?plain:m,poses:[],colors:[],detail})
     const b=batch.get(key);b.poses.push(mat.clone())
     if(tint)b.colors.push(m.color)
   }
   function model(id,a,b,c,yaw=0,k=1,z=k,height=k){
     if(freight && !['travers','tabliye'].includes(id) && a>x(c)-2)return
     // Keep scenery outside both envelopes, even where the bypass curves outward.
     if(['kar','ladin','palmiye','cinar','baca','dag_evi','granit'].includes(id)&&b<2){
       const clearance=3.3+k*({kar:2,ladin:1.45,palmiye:3,cinar:2.7,baca:5,dag_evi:4,granit:1.6}[id])
       if(a>0)a=Math.max(a,x(c,true)+clearance)
       else a=Math.min(a,x(c,false)-clearance)
     }
     if(id==='ladin'&&Math.abs(a)>28&&(!freight||lightMode)){id='cam';height*=1.25}
     if(lightMode&&id==='travers')id='ray'
     if(lightMode&&id==='tonoz'&&c%10!==0)return
     if(lightMode&&id==='ladin'&&Math.abs(a)>19){id='cam';height*=1.25}
     // Keep the garage camera, award and platform approaches clear of scenery.
     if(['ladin','palmiye','cinar','baca','dag_evi','granit'].includes(id)){
       if(c>=13&&c<39&&a>0&&a<25)a=27+(c%5)
       if(c>=272&&a<0&&a>-34)a=-36-(c%3)
     }
     dummy.position.set(a,b,-c);dummy.scale.set(k,height,z);dummy.rotation.set(0,yaw,0);dummy.updateMatrix()
     const obj=library[id]
     obj.traverse(o=>{
       if(!o.isMesh)return
       let mat=o.material
       if(id==='gar')mat=colored(mat,[0xffffff,0x8ae5ff,0xeee6d4,0xffdf93,0xffb380][region])
       if(id==='granit'&&desert)mat=colored(mat,0xff9752)
       push(o.geometry,mat,matrix.multiplyMatrices(dummy.matrix,o.matrixWorld))
     })
   }
   function part(shape,color,a,b,c,w,h,l,yaw=0,roll=0,pitch=0){
     if(freight&&b>.8&&a>x(c)+2)return
     dummy.position.set(a,b,-c);dummy.scale.set(w,h,l);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.updateMatrix()
     push(shape,color===0x189eb5?river:color===0xaa947c?ballast:mesh(shape,color,color!==0xffdf85).material,dummy.matrix)
   }
   const block=(...args)=>part(box,...args)
   if(base===0&&sea){
     block(0x189eb5,-68,-2,159.5,110,.4,320)
     for(let z=0;z<L;z+=2){
       const t=-z*pi/160,u=-23+2.8*Math.sin(7*t)+1.3*Math.sin(13*t)
       if(z<145||z>=187){
         block(0xba9b70,u+.32,-1.31,z,5.9,1.35,2.5,0,-.24)
         if(z%4===0){
           model('granit',u-1,-1.19,z,z,1.08+.46*Math.cos(z),1.65,1.32+.34*Math.sin(z))
           if(z%12===0)model('palmiye',u+2.4,-.34,z,z,.65+.18*Math.cos(z))
         }
         part(rock,0xdaeee1,u-2.6,-1.79,z,1.42,.086,1.75)
         part(rock,0xc5ece3,u-1,-1.79,z,1.2,.13,1.62)
       }
     }
     model('fener',-17,-.3,114,0,freight?.84:1.42)
     model('fener',-18,-.3,43,0,.76)
   }
   if(base===80&&farm){
     model('degirmen',-17,-.3,97)
     model('degirmen',19,-.3,128,pi)
   }
   for(let d=base;d<base+80;d++){
     const bridge=d>=145&&d<187
     if(!lightMode&&!ice&&!desert&&!bridge){
       for(let j=0;j<11;j++){
         const a=x(d)+(j%2?1:-1)*(2.94+((j*7.94+d*1.71)%9))
         if(a>x(d)&&a<x(d,true)+2.5)continue
         dummy.position.set(a,-.284,-d-.45*Math.cos(j*4+d))
         dummy.scale.set(1.1,.72+.4*Math.sin(j+d),1.1)
         dummy.rotation.set(0,j*d,0);dummy.updateMatrix();push(patch,herbs,dummy.matrix)
       }
     }
     if(bridge){
       if(d===145){
         block(0x189eb5,0,-2,165.5,135,.4,42)
         for(const z of [144.4,186.6])block(0x837b63,sea?17:0,-1.08,z,sea?76:112,1.6,.28)
       }
       const bank=rand()*54-27
       if(d%2===0)for(const z of [144,187]){
         model('granit',bank,-1.63,z,d,2+Math.sin(d),2.84,1.54)
         model('granit',bank,-.55,z,d,1.74,1.59,.52)
       }
     }
     for(const line of d>=40&&d<120?[false,true]:[false]){
       const y=angle(d,line),a=x(d,line),len=1.04/Math.cos(y)
       model('travers',a,0,d,y,1,len)
       if(bridge&&d%3===0&&(region===0||ice))model('tabliye',a,0,d,y,1,len)
       if(!bridge&&!ice&&!desert&&d%4===0&&(!line&&d<37||d>124&&d<210||d>268)){
         for(const side of [-1,1])for(let j=0;j<3;j++){
           const w=.53+.31*Math.sin(13*d+j*41+side)
           const edge=a+side*(4.3+j*.76+Math.sin(7*d+side))
           if(w>.72)model('granit',edge,-.42,d+j*.86,d,w*.65,w*.81,w*.39)
         }
       }
       block(bridge?0x595761:0xaa947c,a,-.32,d,4.3,.31,len,y)
       if(bridge)for(const s of [-1,1]){
         if(d%6===0){
           block(0x605849,a+s*1.58,-1.52,d,1.27,2.66,1.59,y)
           block(0x817866,a+s*1.58,-.47,d,1.6,.4,1.92,y)
         }
         if(d%3===0)block(0x513e35,a+s*2.27,-.81,d,.22,3.5,.16,y,0,d%2?.99:-.99)
         block([0xaa4936,0xe7f4f8,0x474d56,0x864633,0xcf7d42][region],a+s*2.26,.79,d,.16,.16,len,y)
         if(d%2===0)block(0x845140,a+s*2.26,.25,d,.16,1.1,.16)
         if(d%6===0)block(0x594950,a+s*1.6,-1,d,.6,2,.6)
         if(d%3===0&&sea){
           const rise=1.4+5*Math.abs(Math.cos((d-147)*pi/36))
           block(0xe9f3ff,a+s*2.46,rise/2,d,.12,rise,.12)
           block(0x35758b,a+s*2.46,rise,d,.28,.2,3.5,y)
         }else if(d%3===0&&!farm&&!desert){
           block(0x953c2f,a+s*2.42,1.85,d,.23,4.27,.23,y)
           block(0x723a2d,a+s*2.42,3.94,d,.24,.25,len*3.08,y)
           block(0xbc4827,a+s*2.42,2.4,d,.16,Math.hypot(3.1,3*len),.16,y,0,(d%2?1:-1)*Math.atan(3*len/3.1))
         }
       }
     }
     if([26,128,278,302].includes(d))model('sinyal',x(d)+(d===128?3.1:-3.1),-.24,d,angle(d))
     if(ice&&d%9===0&&(!bridge||d%18===0)){
       for(let s of [-1,1])model('kar',s*14.2,0,d,d,1.8,3)
     }
     if(desert&&!bridge&&d%9===0){
       for(let s of [-1,1])model('baca',s*(20+rand()*13),-.35,d,rand()*6,.66+rand()*.75)
     }
     if(!freight&&(d===214||d===262))model('kemer',x(d),-.14,d,angle(d))
     if(!freight&&d>=215&&d<=261){
       if(d%5===0)model('tonoz',x(d),0,d,angle(d),1,1.1)
       block(0x393b42,x(d),-.32,d,8,.17,1.18)
       block(0x354153,x(d),6,d,10,1.6,1.32)
       for(let s of [-1,1]){
         block(0x455364,x(d)+s*4,2.4,d,1.4,6,1.32)
         if(d%5===0)block(0xffdf85,x(d)+s*3.24,3.6,d,.18,.3,.78)
       }
       if(d%4===0){
         const h=5+rand()*5
         model('granit',x(d),12.7,d,0,7.2,6)
         for(let s of [-1,1])model('granit',x(d)+13*s,2,d,0,6.35,6)
       }
     }
     if(d%4===0)for(let s of [-1,1]){
       const a=s*(62+rand()*14),h=24+rand()*16
       if(sea&&s<0)continue
       if(d%24===0&&!desert){
         model('zirve',a,-4,d,d,h,h*1.18,h*(ice?1.16:sea||farm?.41:.64))
         model('granit',s*49,-2,d,d,8.5,11,5)
       }
       if(bridge||desert)continue
       if(farm&&d>58&&d<138)continue
       if(sea||ice){
         if(d%8===0&&!(s<0&&d>=280)&&!(s>0&&d<=24)){
           model(ice?'ladin':'palmiye',s*(16+rand()*4),-.32,d,d,ice?1.4:1.1)
         }
         continue
       }
       if(d>=280||d<25||d>=60&&d<110){
         const setback=s<0&&d>=280?36:s>0&&d<=24?26:15.5
         if(d%8===0)model('cinar',s*(setback+rand()*2),-.34,d,rand()*6,.72+rand()*.42)
         continue
       }
       for(let j=0;j<3;j++){
         const u=s*(16+rand()*21)
         model(j===0&&d%12===0?'cinar':'ladin',u,-.35,d+rand()*4,rand()*6,.64+rand()*1.16)
       }
     }
     if(!bridge&&!ice&&!sea&&d%2===0&&!(farm&&d>58&&d<138)){
       let u=(rand()<.5?1:-1)*(15+rand()*24)
       if(d%6===0)model('granit',u,-.23,d,d,.47+rand()*.88)
       for(let j=0;j<4;j++)part(rock,j%2?0xffe65b:0xfffaf1,u+2+rand(),-.12,d+rand(),.12,.22,.12)
     }
   }
   if(base===160&&!sea&&!farm&&!desert){
     for(let k=0;k<16;k++){
       const z=145+k*2.75
       model('granit',-36+Math.sin(k)*3,-1.25,z,k,4.4,4.5,2.2+2*Math.cos(k*.72))
       if(k%3===0)model('ladin',-41,0,z,k,1.22)
     }
     // The river widens into a sheltered basin on the right bank.
     for(let j=0;j<22;j++){
       const t=pi*(j/21-.5)
       part(rock,0x485c52,24+21*Math.cos(t),-1.4,166+19*Math.sin(t),4,2.5+Math.sin(j),4.2)
     }
   }
   if(base===0||base===240){
     for(let j=0;j<(ice||desert?3:9);j++){
       let a=(j%2?1:-1)*(19+rand()*14),d=base+6+j*8
       if(d<40&&a>0)a+=12
       if(d>=272&&a<0)a-=14
       if(sea&&a<0)continue
       if(ice){model('dag_evi',a,-.3,d,0,.72);continue}
       block(j%3?0xffdda0:0xf9f1ce,a,1.6,d,6,3.8,5)
       for(let s of [-1,1]){
         block(j%2?0xb74a32:0x356879,a,4.23,d+s*1.4,3.5,.34,7,pi/2,-s*.52)
         block(0x804b32,a+s*3.02,.89,d,.14,2.4,1.24)
         for(let z of [-1.8,1.8]){
           block(0x3f6273,a+s*3.02,1.88,d+z,.14,1.48,1.2)
           block(0xffdf85,a+s*3.1,1.9,d+z,.12,1.2,.84)
           block(0x804b32,a+s*3.18,1.91,d+z,.08,.1,.86)
         }
       }
       block(0x834633,a+1,4.7,d,.8,2,.8)
     }
     if(base){
       model('gar',x(310)+(freight?-9:7.7),-.19,310,angle(310))
       model(['kule','fener','dag_evi','degirmen','baca'][region],x(310)+14,-.29,312,angle(310),ice?1.32:1)
       if(region)model(['kule','palmiye','ladin','saman','baca'][region],x(310)+10,farm?.94:-.24,296,0,1.17)
     }
   }
   if(base===80&&(farm||region===0)){
     if(farm){
       for(let j=0;j<20;j++){
         block(j%2?0xf4bf37:0xd69821,25+j,0,90,.92,1.12,53)
         if(j%3===0)model('saman',-(15+j),.8,72+j,0,1.04)
       }
     }
     for(let j=0;j<15;j++){
       let a=farm?18+rand()*5.8:18+rand()*12,d=82+rand()*23
       part(rock,0xfff8df,a,.63,d,1,.73,.68)
       part(rock,0x493933,a-.86,.73,d,.4,.42,.42)
       for(let u of [-.56,.56])for(let v of [-.32,.32])block(0x493933,a+u,.13,d+v,.16,.82,.15)
     }
     for(let j=0;j<16;j++)block(0xa77145,farm?16.5:14,.43,76+j*2,.2,1.4,.2)
     block(0xe4b679,farm?16.5:14,.68,91,.14,.17,31)
     for(let j=0;j<8;j++)block(0xe9bb43,-29+j*1.2,0,91,1,.9,30)
   }
   for(const {g,m,poses,colors,detail} of batch.values()){
     const o=new T.InstancedMesh(g,m,poses.length)
     o.userData.detail=detail
     colors.forEach((c,i)=>o.setColorAt(i,c))
     o.userData.shadow=g!==patch&&!detail&&g!==cone&&g!==rock&&m!==river&&m!==ballast
     o.castShadow=o.userData.shadow; o.receiveShadow=!detail
     poses.forEach((p,i)=>o.setMatrixAt(i,p));tile.add(o)
   }
 }
 const copies=[tile,tile.clone(),tile.clone()]
 for(const copy of copies)for(const obj of copy.children){
   obj.matrixAutoUpdate=false
   if(treeLod.has(obj.geometry)){
     obj.nearTree=obj.geometry
     obj.farTree=treeLod.get(obj.geometry)
     obj.computeBoundingSphere()
   }
 }
 return copies
 }
 let tiles=[],moving=[],obstacle,lightMode
 const sign=document.createElement('canvas')
 sign.width=512;sign.height=104
 const signContext=sign.getContext('2d'),signTexture=new T.CanvasTexture(sign)
 signTexture.colorSpace=T.SRGBColorSpace
 const placard=new T.Mesh(new T.PlaneGeometry(5.3,1.07),new T.MeshBasicMaterial({map:signTexture}))
 scene.add(placard)
 let freight=false
 function setRoute(index,air=false){
   const low=DE.Ayarlar.ayar.kalite==='dusuk'
   if(air===freight&&tiles.length&&region===index&&lightMode===low)return
   freight=air;lightMode=low
   const retired=new Set()
   for(const tile of tiles)tile.traverse(o=>{
     if(o.isInstancedMesh)o.dispose()
     if(o.original?.userData.regional||o.material?.userData.regional)retired.add(o.original||o.material)
   })
   for(const mat of retired){cheap.get(mat)?.dispose();mat.dispose()}
   for(const o of [...tiles,...moving,obstacle])if(o)scene.remove(o)
   region=index;route=DE.hatlar[index];tracks=measure();tiles=landscape()
   signContext.fillStyle='#10364c';signContext.fillRect(0,0,512,104)
   signContext.strokeStyle='#edcc75';signContext.lineWidth=6;signContext.strokeRect(5,5,502,94)
   signContext.textAlign='center';signContext.fillStyle='#fff6de'
   signContext.font='bold 53px Segoe UI, sans-serif'
   signContext.fillText(route.ad.toLocaleUpperCase('tr'),256,71,478)
   signTexture.needsUpdate=true
   obstacle=library[route.model].clone()
   if(!region)obstacle.scale.set(1.55,1.45,1.28)
   moving=[]
   const prop=(id,a,b,c,k=1)=>{
     const o=library[id].clone();o.scale.setScalar(k);o.position.set(a,b,-c)
     o.userData={id,a,b,c};moving.push(o)
   }
   if(region===3){
     prop('kanat',-14.38,8,97);prop('kanat',16.38,8,128);prop('kanat',x(310)+11.45,8,312)
   }
   if(region===4)for(let j=0;j<17;j++)prop('balon',(j%2?1:-1)*(11+rand()*31),10+rand()*14,j*19,.59+rand()*.68)
   if(region===1)prop('balon',-44,15,115,.8)
   scene.add(...tiles,...moving,obstacle)
   quality=null;cam=-1
 }
 const clouds=Array.from({length:24},(_,i)=>{
   const o=mesh(rock,0xfffafa);o.scale.set(8,2+rand()*2,4);o.position.set(rand()*90-45,25+rand()*12,-i*14);scene.add(o);return o
 })
 const shape=new T.Shape()
 for(let i=0;i<10;i++){
   const a=i*pi/5,r=i%2?.47:1
   shape[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))
 }
 const star=mesh(new T.ExtrudeGeometry(shape,{depth:.21,bevelSize:.06,bevelThickness:.04,bevelSegments:1}),0xffcf10,false)
 scene.add(star)
 const haze=document.createElement('canvas');haze.width=haze.height=64
 const hc=haze.getContext('2d'),gradient=hc.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.5,'#ffffffb0');gradient.addColorStop(1,'#ffffff00')
 hc.fillStyle=gradient;hc.fillRect(0,0,64,64)
 const puff=new T.CanvasTexture(haze)
 const smoke=Array.from({length:14},()=>{
   const o=new T.Sprite(new T.SpriteMaterial({map:puff,color:0xfffaf0,depthWrite:false}))
   scene.add(o);return o
 })
 const ripples=new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0xb2efeb,opacity:.68,transparent:true,depthWrite:false}),100)
 ripples.frustumCulled=false;scene.add(ripples)
 const glimmer=new T.PointLight(0xffc17a,0,11,1.6)
 scene.add(glimmer)
 // One draw for the flock, with articulated wings. Snow is restricted to the pass.
 const wings=new T.InstancedMesh(box,new T.MeshLambertMaterial({color:0x344358}),18)
 const flakes=new T.InstancedMesh(new T.OctahedronGeometry(.056),new T.MeshBasicMaterial({color:0xffffff}),380)
 wings.frustumCulled=flakes.frustumCulled=false
 scene.add(wings,flakes)
 const sparks=Array.from({length:26},(_,i)=>{
   let o=mesh(new T.OctahedronGeometry(.16),i%2?0xffef80:0xffb221,false);scene.add(o);return o
 })
 const shadowGeometry=new T.PlaneGeometry(3.05,7.1)
 const shadowPaint=new T.MeshBasicMaterial({transparent:true,opacity:.26,color:0x281900,depthWrite:false})
 const cheap=new WeakMap()
 function simplify(root,low){
   root.traverse(m=>{
     if(!m.isMesh)return
     if(!m.original)m.original=m.material
     const mat=m.original
     if(!mat.isMeshStandardMaterial)return
     if(!cheap.has(mat))cheap.set(mat,new T.MeshLambertMaterial({color:mat.color,emissive:mat.emissive,map:mat.map,vertexColors:mat.vertexColors}))
     m.material=low?cheap.get(mat):mat
   })
 }
 const link=new T.CylinderGeometry(.092,.092,1,8),up=new V(0,1,0)
 let train=[],key='',cam=-1,focus=new V(),time=0,quality,prevD=0,roll=0
 function assemble(id,count,color,load){
   train.forEach(o=>scene.remove(o,o.link))
   train=[]
   for(let j=0;j<2+count+(load?1:0);j++){
     const o=library[j===0?id:freight?'acik':load||j===1?'vagon':'altin'].clone()
     const shadow=new T.Mesh(shadowGeometry,shadowPaint)
     shadow.position.y=.015;shadow.rotation.x=-pi/2;o.add(shadow)
     o.pistons=[];o.wheels=[];o.rods=[];o.brakes=[]
     o.traverse(m=>{
       if(m.isMesh&&m.material!==shadowPaint)m.castShadow=m.receiveShadow=true
       if(m.name.startsWith('Piston'))o.pistons.push([m,m.position.z]);if(m.name.startsWith('Wheel'))o.wheels.push(m)
       if(m.isMesh&&j<2&&color&&m.material.name.startsWith('Livery'))m.material=paint(color)
       if(m.isMesh&&m.material.name.startsWith('Brake'))o.brakes.push(m)
     })
     if(!j&&['buhar','safir'].includes(id))for(let s of [-1,1]){
       const r=mesh(box,0x9fa6a9);r.scale.set(.09,.14,4.75);r.position.x=s*1.29;o.add(r);o.rods.push(r)
     }
     o.link=mesh(link,0x453f37);o.link.visible=j>0
     simplify(o,quality==='dusuk')
     train.push(o);scene.add(o,o.link)
   }
 }
 function paint(c){return paints.get(c)||mesh(box,c).material}
 const brakeOn=mesh(box,0xff2411,false).material,brakeOff=paint(0x7f1917)
 const lampSignal=new T.Mesh(new T.SphereGeometry(.32,12,8),new T.MeshBasicMaterial())
 scene.add(lampSignal)
 let orbit=0,elevation=6,drag=null
 if(!shared){
 canvas.style.touchAction='none'
 canvas.onpointerdown=e=>{
   if(DE.Astra?.state().g.cam!==2||DE.Astra?.state().g.air)return
   canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]
 }
 canvas.onpointermove=e=>{
   if(!drag)return
   orbit+=(e.clientX-drag[0])*.006
   elevation=Math.max(2.2,Math.min(14,elevation+(e.clientY-drag[1])*.035))
   drag=[e.clientX,e.clientY]
 }
 canvas.onlostpointercapture=()=>drag=null
 }
 let dangerView
 function frame(g,dt,side=-1,compact=false){
   setRoute(g.route||0,!!g.air);placard.visible=!g.air
   time+=dt
   const d=g.d,s=g.branch,id=g.id,q=DE.Ayarlar.ayar.kalite||'orta'
   const width=q==='dusuk'?(compact?640:800):q==='yuksek'?1920:g.air?1152:1280
   if(canvas.width!==width)renderer.setSize(width,width*9/16,false)
   if(q!==quality){
     quality=q;scene.fog.near=q==='dusuk'?32:40;scene.fog.far=q==='dusuk'?78:155;camera.far=scene.fog.far+4;camera.updateProjectionMatrix()
     simplify(scene,q==='dusuk')
     renderer.shadowMap.enabled=q!=='dusuk'
     tiles.forEach(t=>t.children.forEach(o=>{if(o.userData.detail)o.visible=q!=='dusuk';if(o.isInstancedMesh)o.castShadow=o.userData.shadow&&(!g.air||q==='yuksek');if(o.geometry===patch)o.count=q==='orta'?Math.ceil(o.instanceMatrix.count*.45):o.instanceMatrix.count}))
   }
   const split=side>=0,w=canvas.width/(split?2:1),h=canvas.height
   const far=q==='dusuk'?(compact?65:78):split&&q==='orta'?115:155
   if(scene.fog.far!==far){scene.fog.far=far;camera.far=far+4;camera.updateProjectionMatrix()}
   renderer.setScissorTest(split)
   renderer.setViewport(split?side*w:0,0,w,h)
   if(split)renderer.setScissor(side*w,0,w,h)
   renderer.shadowMap.enabled=q!=='dusuk'&&(!split||q==='yuksek')
   const fov=split?63-8*Math.max(0,(mod(d)-276)/34)*(mod(d)<311?1:0):53
   if(camera.aspect!==w/h||camera.fov!==fov){camera.aspect=w/h;camera.fov=fov;camera.updateProjectionMatrix()}
   let k=id+freight+g.gold+g.color+g.load
   if(k!==key){assemble(id,g.gold,g.color,g.load);key=k}
   const rain=g.weather==='rain'||g.danger?.r===1
   scene.fog.near=g.danger?.storm?18:g.air?(region===1?48:30):q==='dusuk'?34:58
   scene.fog.far=g.danger?.storm?74:q==='dusuk'?78:g.air?134:155
   lampSignal.visible=!!g.pro&&mod(d)<135
   lampSignal.position.set(x(128)+3.1,3.96,-g.lap*320-128)
   lampSignal.material.color.setHex(g.signal?0xff2411:0x48ffa0)
   const night=g.menu?0:g.air?.045+.09*Math.sin(mod(d)*pi/L):g.weather==='night'?.95:[.08,.01,.16,.33,.46][region]+.46*Math.max(0,Math.min(1,(d-g.lap*L+10)/L))
   sun.target.position.set(x(d,s),0,-d+(g.air?14:0))
   sun.position.copy(sun.target.position).add(new V(30,42,-28))
   sun.color.setHex(0xfff1dd).lerp(new T.Color(0xffaa6c),Math.sin(night*pi))
   scene.background.setHex(0x90b6cd).lerp(new T.Color(0xf2c699),Math.sin(night*pi)).lerp(new T.Color(0x17284e),night**2)
   scene.fog.color.copy(scene.background).lerp(new T.Color(0xfff2d6),.48*(1-night))
   dome.material.uniforms.top.value.setHex(0x3486cf).lerp(new T.Color(0x091637),night)
   if(rain){
     scene.fog.color.setHex(0x899aa3);scene.background.setHex(0x84939f)
     dome.material.uniforms.top.value.setHex(0x4c6174)
   }
   waveTime.value=time;river.map.offset.set(time*.008,time*.012)
   scene.environmentIntensity=.58-.44*night;sky.intensity=1.13-.7*night;sun.intensity=rain?.86:2.51-1.94*night
   const start=Math.floor(d/L)*L
   placard.position.set(x(310)+7.7,3.56,-start-310+(mod(d)<140?L:0))
   placard.rotation.y=angle(310)
   placard.translateZ(9.42)
   const birds=mod(d)>36&&mod(d)<181
   wings.visible=!g.air&&birds&&region!==2
   if(wings.visible){
     for(let i=0;i<9;i++)for(const sign of [-1,1]){
       const t=time*5+i*.73
       dummy.position.set(14*Math.sin(time*.28)+i*1.31-6+sign*.49,9+Math.sin(i)*1.65+.21*Math.sin(t),-start-142-i*2.35)
       dummy.rotation.set(0,.34,sign*(.27+.54*Math.sin(t)))
       dummy.scale.set(1.31,.088,.31)
       dummy.updateMatrix();wings.setMatrixAt(i*2+(sign+1)/2,dummy.matrix)
     }
     wings.instanceMatrix.needsUpdate=true
   }
   flakes.visible=(rain||region===2)&&!(mod(d)>205&&mod(d)<274)
   if(flakes.visible){
     for(let i=0;i<flakes.count;i++){
       matrix.makeTranslation(16*Math.sin(i*13.32)+2*Math.sin(time+i),14-(i*3.29+time*(rain?13:2.25))%14,-d+13-(i*7.29)%53)
       if(rain)matrix.scale(new V(.34,4,.34))
       flakes.setMatrixAt(i,matrix)
     }
     flakes.instanceMatrix.needsUpdate=true
   }
   for(const o of moving){
     const {id,a,b,c}=o.userData
     o.position.z=-start-c+(c-mod(d)>175?L:mod(d)-c>175?-L:0)
     if(id==='kanat')o.rotation.x=time*1.31
     else{o.position.x=a+3*Math.cos(time*.23+c);o.position.y=b+1.8*Math.sin(time*.55+c)}
   }
   ripples.visible=mod(d)>40&&mod(d)<232
   if(ripples.visible){
     for(let i=0;i<ripples.count;i++){
       const t=time*1.75+i*2.23
       dummy.position.set(36*Math.sin(i*25)+.74*Math.sin(t),-1.78,-start-146-(i*13.41)%39)
       dummy.scale.set(1.34+.93*Math.cos(t),.012,.076)
       dummy.rotation.set(0,.067*Math.sin(t),0);dummy.updateMatrix()
       ripples.setMatrixAt(i,dummy.matrix)
     }
     ripples.instanceMatrix.needsUpdate=true
   }
   tiles.forEach((o,i)=>{
     o.position.z=-start+(1-i)*L
     o.visible=-o.position.z<=d+camera.far+35&&-o.position.z+L>=d-48
     if(!o.visible)return
     for(const t of o.children)if(t.nearTree){
       const depth=-o.position.z-t.boundingSphere.center.z-d
       const threshold=q==='yuksek'?78:q==='dusuk'?32:52
       const distant=freight&&q!=='yuksek'?Math.hypot(t.boundingSphere.center.x-camera.position.x,depth+14)>threshold-7:split&&depth>threshold+(t.geometry===t.farTree?-3:3)
       t.geometry=distant?t.farTree:t.nearTree
       t.castShadow=!distant&&(!freight||q==='yuksek')
     }
   })
   clouds.forEach((o,i)=>{o.position.x+=dt*.72;if(o.position.x>55)o.position.x=-55;o.position.z=-d-mod(i*14-d+80)+80})
   place(obstacle,g.lap*L+80,false,1);obstacle.visible=!g.danger&&!g.cleared
   place(star,g.lap*L+91,!g.danger?.blockedRight,1.9+.27*Math.sin(time*3));star.rotation.y=time*2;star.visible=!g.picked&&!g.danger?.crash
   const delta=cam<0?0:d-prevD
   roll+=distance(d,s)-distance(d-delta,s)
   train.forEach((o,i)=>{
     const p=along(d,-i*7.62,s)
     place(o,p,s)
     const front=along(p,2.12,s),rear=along(p,-2.35,s)
     o.position.x=(x(front,s)+x(rear,s))*.5+.115*Math.sin(-o.rotation.y)
     o.rotation.y=-Math.atan2(x(front,s)-x(rear,s),front-rear)
     o.rotation.z=g.danger?((i&&g.danger.damage[3]>=80?.055:0)+g.danger.hit*.033*Math.sin(time*26+i)):0
     o.wheels.forEach(w=>w.rotation.x=-roll/w.position.y)
     o.rods.forEach(r=>{r.position.y=.59+.29*Math.cos(roll/.59);r.position.z=.12-.29*Math.sin(roll/.59)})
     o.pistons.forEach(([m,z])=>m.position.z=z-.29*Math.sin(roll/.59))
     o.brakes.forEach(m=>m.material=g.braking?brakeOn:brakeOff)
     if(i){
       const a=o.localToWorld(new V(0,.83,-3.33)),b=train[i-1].localToWorld(new V(0,.83,3.33))
       o.link.position.lerpVectors(a,b,.5);o.link.scale.y=a.distanceTo(b);o.link.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
     }
   })
   sparks.forEach((o,i)=>{
     o.visible=!!g.celebrate
     if(o.visible){
       o.position.copy(train.at(-1).position).add(new V(2.2*Math.sin(i*13),1+(time*3+i*.7)%5,4*Math.cos(i*13)))
       o.scale.setScalar(.6+.5*Math.sin(time*8+i))
     }
   })
   const smoking=(id==='buhar'||id==='safir')&&g.cam!==1&&(g.air||!(mod(d)>205&&mod(d)<274))
   smoke.forEach((o,i)=>{
     o.visible=smoking
     if(!smoking)return
     const t=(time*.68+i/smoke.length)%1
     o.position.copy(train[0].localToWorld(new V(.31*Math.sin(t*7),4+t*3.75,-2.32+t*(2+g.v*.52))))
     o.scale.setScalar(.53+3.3*t);o.material.opacity=.74*(1-t)
   })
   const tunnel=!g.air&&mod(d)>205&&mod(d)<274
   glimmer.intensity=q==='dusuk'?0:tunnel?19:night*17
   glimmer.position.set(x(d+5,s),2.4,-d-5)
   let eye=new V(),target=new V(),mode=g.menu?3:g.cam
   if(g.air){
     g.air.view(eye,target,train)
   }else if(g.celebrate){
     const tail=along(d,-7.62*(g.gold+1),s)
     eye.set(x(tail,s)-17,9,-tail-3);target.set(x(tail+5,s),1.2,-tail-5)
   }else if(mode===3){
     eye.set(x(d)+9,4.75,-d-9);target.set(x(d)+3,1.55,-d+3.3)
   }else if(mode===1||tunnel){
     eye.set(x(d+4.3,s),3.1,-d-4.3);target.set(x(d+14,s),1.35,-d-14)
   }else if(mode===2){
     eye.set(x(d,s)-13*Math.cos(orbit)+8*Math.sin(orbit),elevation,-d-8*Math.cos(orbit)-13*Math.sin(orbit));target.set(x(d-3,s),1.5,-d+3)
   }else{
     const trail=along(d,-16,s)
     eye.set(x(trail,s)-(split?2.1:4.1),9.35+g.v*.024,-trail);target.set(x(d+4,s),1.6,-d-4)
   }
   if(g.danger){
     if(!dangerView)dangerView=DE.hazardView(T,scene,library,x)
     eye.y+=g.danger.hit*.21*Math.sin(time*29)
     if(!tunnel&&mode===0){
       const gap=g.danger.herd-mod(d)
       const approach=Math.max(0,1-Math.abs(gap-13)/26)
       eye.z+=g.v*.10
       eye.y+=approach*2.6
       target.y+=approach*1.45
       eye.x+=approach*4.5
     }
   }
   if(dangerView)dangerView(g,train,q==='dusuk')
   // Smooth the camera relative to the moving locomotive, independent of frame rate.
   camera.position.z-=delta;focus.z-=delta;prevD=d
   const blend=cam<0||Math.abs(delta)>18?1:1-Math.exp(-dt*(tunnel||mode===1?8:4.5))
   camera.position.lerp(eye,blend);focus.lerp(target,blend);camera.lookAt(focus);if(mode===1)camera.rotateZ(.018*(angle(d+5)-angle(d-5))*g.v);cam=mode
   train.forEach((o,i)=>{
     const local=o.worldToLocal(camera.position.clone())
     o.visible=!(Math.abs(local.x)<1.7&&Math.abs(local.z)<4.1&&local.y<4.3)&&!(!i&&(tunnel||mode===1)&&!g.celebrate)
   })
   dome.position.copy(camera.position);camera.updateMatrixWorld();g.air?.project(camera)
   renderer.render(scene,camera)
 }
 return {scene,x,camera,renderer,library,frame,along,distance,setRoute,reset(){cam=-1;orbit=0;elevation=6},train:()=>train,stats:renderer.info}
}
