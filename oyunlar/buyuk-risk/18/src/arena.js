import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const stage=document.getElementById('sahne'),canvas=document.getElementById('arena');
function fallback(err){
 stage.classList.remove('uc');
 canvas.hidden=true;
 document.getElementById('mod').textContent='2D · WebGL kullanılamıyor';
 console.warn(err);
}
async function launch(){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 function fit(){
  const k=Math.min(1,Math.max(.6,Math.min(innerWidth/1920,innerHeight/1080)));
  renderer.setSize(Math.round(1920*k),Math.round(1080*k),false);
 }
 fit();window.addEventListener('resize',fit);
 renderer.autoClear=false;
 const loader=new GLTFLoader(),models={};
 await Promise.all(Object.entries(window.GLB).map(async ([id,s])=>{
  const data=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  models[id]=(await loader.parseAsync(data.buffer,'')).scene;
 }));
 const arena=new T.Scene(),board=new T.Scene(),cam=new T.PerspectiveCamera(45,16/9,.1,100);
 const shade=new T.Mesh(new T.PlaneGeometry(1920,1080),new T.MeshBasicMaterial({color:0x020919,transparent:true,opacity:.74,depthWrite:false}));
 shade.position.set(960,540,-100);
 const veil=new T.Scene();veil.add(shade);
 const ortho=new T.OrthographicCamera(0,1920,1080,0,.1,3000);
 ortho.position.z=1500;
 for(const sc of [arena,board]){
  sc.add(new T.HemisphereLight(0xdbf8ff,0x7185c2,1.65));
  const key=new T.DirectionalLight(0xffefcc,2.4);
  key.position.set(-3,6,6);sc.add(key);
 }
 arena.add(models.arena);
 const backdrop=new T.Group();board.add(backdrop);
 const halo=new T.PointLight(0x42baff,215,30);
 halo.position.set(0,4,2);arena.add(halo);
 const rim=new T.PointLight(0xff427a,235,28);
 arena.add(rim);
 const glow=new T.Group();arena.add(glow);
 for(const side of [-1,1]){
  const mesh=new T.Mesh(new T.ConeGeometry(1.25,12,24,1,true),
   new T.MeshBasicMaterial({color:side===1?0x8f4fff:0x34dfff,transparent:true,
   opacity:.075,depthWrite:false,blending:T.AdditiveBlending}));
  mesh.position.set(side*9,5,-1);mesh.rotation.z=-side*.28;glow.add(mesh);
 }
 const stars=[];
 for(let i=0;i<650;i++) stars.push(Math.random()*40-20,Math.random()*18,Math.random()*14-15);
 const particles=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({color:0xfde2ad,size:.051}));
 arena.add(particles);
 const seal=models.nisan.clone();board.add(seal);
 seal.position.set(960,866,20);seal.scale.setScalar(106);
 let mode='',start=0,last=-100,focus=null,tiles=[],dirty=true;
 function layout(){
  backdrop.traverse(o=>{if(o.userData.own)o.material.dispose()});
  backdrop.clear();tiles=[];
  if(mode!=='pano')return;
  const base=stage.getBoundingClientRect(),scale=base.width/1920;
  for(const el of document.querySelectorAll('#pano > *,#skorbord .takim')){
   const team=el.classList.contains('takim'),head=el.classList.contains('pk');
   const r=el.getBoundingClientRect(),w=r.width/scale,h=r.height/scale;
   const x=(r.left-base.left)/scale,y=1080-(r.top-base.top)/scale-h/2;
   const obj=models[head?'baslik':'kutu'].clone();
   obj.position.set(x+w/2,y-1,0);obj.scale.set((w-1)/4,(h-1)/1.5,86);
   const dim=el.matches('.bitti,.kapali,.silik');
   if(dim||team){
    obj.traverse(o=>{if(!o.isMesh)return;
     const m=o.material=o.material.clone();o.userData.own=true;
     if(team&&m.name.startsWith('Işık')){
      m.color.set(el.style.getPropertyValue('--c'));m.emissive.copy(m.color);m.emissiveIntensity=.8;
     }
     if(dim){m.color.multiplyScalar(.23);m.emissiveIntensity*=.18;}
    });
   }
   backdrop.add(obj);
   if(team){
    const badge=models.nisan.clone();badge.position.set(x+17,y,31);badge.scale.setScalar(Math.min(20,h*.36));backdrop.add(badge);
   }else tiles.push({obj,el,head});
  }
 }
 function refresh(){
  const next=document.querySelector('.ekran.aktif')?.id.slice(2);
  if(mode!==next){mode=next;start=performance.now();stage.dataset.mode=mode;}
  dirty=true;
 }
 const observer=new MutationObserver(refresh);
 for(const e of document.querySelectorAll('.ekran')) observer.observe(e,{attributes:true,attributeFilter:['class']});
 for(const id of ['pano','skorbord'])observer.observe(document.getElementById(id),{childList:true});
 stage.addEventListener('pointerover',e=>{focus=e.target.closest('.kutu:not(:disabled)')});
 stage.addEventListener('pointerleave',()=>focus=null);
 window.addEventListener('resize',refresh);
 const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
 function frame(t){
  if(mode!=='ana'&&mode!=='pano'||document.hidden)return;
  if(!dirty&&t-last<(mode==='ana'||t-start<800||document.querySelector('.kutu.acilan')?32:100))return;
  last=t;
  if(dirty){layout();dirty=false;}
  const a=reduce?0:t*.00042;
  const progress=reduce?0:Math.max(0,1-(t-start)/850)**3;
  cam.position.set(.84*Math.sin(a),5.6+.8*progress,18.7+Math.cos(a)*.38+progress*2.6);cam.lookAt(0,4.6,0);
  rim.position.set(8*Math.sin(a),4,2);
  halo.position.x=-rim.position.x;
  glow.rotation.y=.15*Math.sin(1.5*a);
  particles.rotation.y=a*.13;
  seal.visible=mode==='ana';seal.rotation.y=.42*Math.sin(2*a);
  seal.rotation.z=.07*Math.cos(a);
  for(const {obj,el,head} of tiles){
   const active=el.classList.contains('acilan');
   const intro=reduce?0:Math.max(0,1-(t-start)/(380+obj.position.x*.11+(1080-obj.position.y)*.13))**2;
   obj.rotation.x=intro*1.13+(head?-.07:-.105);
   obj.position.z=active?38:0;
   obj.rotation.y=active ? .32*Math.sin(16*a) : focus===el ? .12 : (960-obj.position.x)*.000082;
  }
  renderer.clear();renderer.render(arena,cam);renderer.clearDepth();
  if(mode==='pano')renderer.render(veil,ortho);
  renderer.render(board,ortho);
 }
 canvas.addEventListener('webglcontextlost',()=>fallback('WebGL bağlantısı kesildi'));
 stage.classList.add('uc');refresh();frame(performance.now());
 renderer.setAnimationLoop(frame);
}
launch().catch(fallback);
