// Spacefast her yayında çalıştırır (sf.jsonc > build). Siteyi yayin/ klasörüne koyar; kaynak dosyalara dokunmaz.
// Çok sayıda <script>/<link> isteyen oyunlarda küçük dosyaları birleştirir ve adlarına içerik özeti ekler:
// ilk açılışta sunucuya az istek gider, güncelleme yayımlanınca ad değiştiği için eski kopya asla kullanılmaz.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const K=path.resolve(path.dirname(process.argv[1]),'..'),H=path.join(K,'yayin');
const OYUNLAR=['bilgi-futbolu','bilgi-ekspresi-3d'],BUYUK=1e6;
const ATLA=new Set(['.git','.github','arac','yayin','sunucu','node_modules','README.md','CLAUDE.md','PROJECT_STATUS.md','sp','spacepress.config.ts']);

fs.rmSync(H,{recursive:true,force:true});
(function kop(a,b){
  fs.mkdirSync(b,{recursive:true});
  for(const e of fs.readdirSync(a,{withFileTypes:true})){
    if(a===K&&ATLA.has(e.name))continue;
    const x=path.join(a,e.name),y=path.join(b,e.name);
    if(e.isDirectory())kop(x,y);else try{fs.linkSync(x,y);}catch{fs.copyFileSync(x,y);}
  }
})(K,H);

const yaz=(y,b)=>{fs.rmSync(y,{force:true});fs.writeFileSync(y,b);};   // bağlantılı kaynağı değiştirmemek için önce sil
const ozet=b=>{let n=0,h;do h=crypto.createHash('sha256').update(b).update(String(n++)).digest('hex').slice(0,16);while(!/\d/.test(h)||!/[a-f]/.test(h));return h;};
for(const o of OYUNLAR){
  const d=path.join(H,'oyunlar',o);let s=fs.readFileSync(path.join(d,'index.html'),'utf8');const biten=[];
  const oku=a=>{const y=path.join(d,a.split('?')[0]);biten.push(y);return fs.readFileSync(y,'utf8').replace(/^\uFEFF/,'');};
  const koy=(ad,b,u)=>{const f=`${ad}.${ozet(b)}.${u}`;fs.writeFileSync(path.join(d,f),b);return f;};
  let n=0;
  s=s.replace(/(?:<script src="(?!\.\.\/|https?:)[^"]+"><\/script>\s*){2,}/g,blok=>{
    const p=[];
    for(const[,a]of blok.matchAll(/src="([^"]+)"/g)){
      const t=oku(a),b=Buffer.byteLength(t)>BUYUK;
      if(b||!p.length||p.at(-1).b)p.push({b,t:[t]});else p.at(-1).t.push(t);
    }
    return p.map(x=>`<script src="${koy('paket'+n++,x.t.join('\n;\n'),'js')}"></script>\n`).join('');
  });
  s=s.replace(/(?:<link rel="stylesheet" href="(?!\.\.\/|https?:)[^"]+">\s*){2,}/g,blok=>{
    const c=[...blok.matchAll(/href="([^"]+)"/g)].map(([,a])=>oku(a).replace(/url\((['"]?)(?!data:|https?:|\/|#)([^'")]+)\1\)/g,(m,q,u)=>`url(${q}${path.posix.join(path.posix.dirname(a),u)}${q})`));
    if(c.some(x=>/@import/.test(x)))throw Error(o+': @import birleştirilemez');
    return `<link rel="stylesheet" href="${koy('stil',c.join('\n'),'css')}">\n`;
  });
  if(!n)throw Error(o+': birleştirilecek script bulunamadı');
  for(const y of biten)fs.rmSync(y,{force:true});
  yaz(path.join(d,'index.html'),s);
  console.log(o,n,'js paketi');
}
