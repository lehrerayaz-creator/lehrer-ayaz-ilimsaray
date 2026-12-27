// Görev düzeyi 1 hatırlama, 2 anlamlandırma, 3 örnek duruma uygulama.
// Hedefler yerel eğitim etiketleridir, resmî kod değildir.
DE.duelPairs=[
 [0,3,'İş ve şükür ifadeleri',1],[1,2,'Dilek ve beğeni ifadeleri',2],
 [4,5,'Allah’ı anma ve af dileme',2],[7,8,'Selamlaşma',1],
 [10,11,'Zor durumda iyi dilek',2],[12,13,'Günlük hayatta dua',2],
 [20,21,'Özel durumlarda iyi dilek',2],[22,23,'Kutlama ve iyi dilek',1],
 [16,17,'Dilek ifadelerinin anlamı',1],[18,19,'Dini ifadelerin anlamı',1],
 [125,126,'Duruma uygun dini söz',3],
 [26,31,'Namaz öncesi temizlik',1],[32,42,'Abdestte su ve çevre',1],
 [33,34,'Beden ve çevre temizliği',2],[27,38,'Kişisel temizlik alışkanlıkları',1],
 [35,37,'Maddi ve manevi temizlik',2],[36,30,'Çevre temizliği',1],
 [43,45,'Ortak alanları temiz tutma',2],[39,47,'Hastalıktan korunma',2],
 [46,49,'Gündelik hijyen',1],[25,48,'Temizlik ve sağlık',1],
 [127,128,'Temizlik davranışını yorumlama',3],
 [50,54,'Hamd ve şükür kavramı',1],[52,62,'Nimet kavramı',1],
 [53,58,'Nimetlere karşı sorumluluk',2],[55,56,'Şükrün ifade biçimleri',2],
 [57,70,'Davranışla şükür',2],[51,68,'Sözle şükür',1],
 [65,66,'Nimetler karşısında tutum',1],[67,72,'İnsana teşekkür',2],
 [64,73,'Gündelik şükür',2],[71,69,'Şükrün anlamı',1],
 [129,130,'Şükrü davranışa aktarma',3],
 [75,76,'Helal ve haram kavramları',1],[78,90,'Yiyecek ve içecek hükümleri',1],
 [77,82,'İsrafı tanıma',2],[79,88,'Yeme alışkanlıkları',2],
 [83,84,'Sofra adabı',1],[85,86,'Vücudun besin gereksinimleri',1],
 [87,99,'Sağlıklı yiyecek seçimi',2],[92,98,'Ölçülü tüketim',2],
 [89,91,'Yiyecek alırken izin',2],[95,96,'Sağlığı koruma',2],
 [131,132,'Bilinçli tüketim kararı',3],
 [100,101,'Dua ve ibadet ilişkisi',1],[102,114,'Duanın başlangıcı ve sonu',1],
 [103,104,'Duanın ifadesini tanıma',2],[105,106,'Duanın ifadesini tanıma',2],
 [108,111,'Dua ifadelerini açıklama',2],[109,110,'Dua ifadelerini açıklama',2],
 [116,117,'Duanın kavramlarını bilme',1],[115,119,'Duanın ana düşüncesi',2],
 [118,120,'Duanın son bölümünü açıklama',2],[123,124,'Duanın kelimeleri',1],
 [133,134,'Duanın anlamını yorumlama',3]
]
DE.matchDuel=(pool,size,count)=>{
 const norm=t=>t.toLocaleLowerCase('tr').replace(/[^\p{L}\d]/gu,'')
 const byText=new Map(pool.map(q=>[norm(q.soru),q])),seen=new Set(),topics=new Map()
 if(size===1)return DE.Oyun.karistir([...byText.values()]).slice(0,count).map(q=>[q])
 for(const [i,j,goal,level] of DE.duelPairs){
   const base=[DE_SORULAR[i],DE_SORULAR[j]]
   if(base.some(q=>!q))continue
   const pair=base.map(q=>byText.get(norm(q.soru)))
   if(pair.some((q,k)=>!q||q.konu!==base[k].konu||q.cevap!==base[k].cevap||seen.has(norm(q.soru))))continue
   if(pair[0].konu!==pair[1].konu||pair[0].yanlislar.length!==pair[1].yanlislar.length)continue
   const topic=pair[0].konu
   if(!topics.has(topic))topics.set(topic,[])
   pair.forEach(q=>seen.add(norm(q.soru)))
   topics.get(topic).push(pair.map(q=>({...q,goal,level})))
 }
 const shuffle=DE.Oyun.karistir,out=[],bins=shuffle([...topics.values()].map(x=>shuffle(x)))
 const load=[0,0],length=q=>[q.soru,q.cevap,...q.yanlislar].join('').length
 while(bins.length&&out.length<count){
   const bin=bins.shift(),pair=shuffle(bin.pop())
   if((load[0]-load[1])*(length(pair[0])-length(pair[1]))>0)pair.reverse()
   pair.forEach((q,i)=>load[i]+=length(q))
   out.push(pair)
   if(bin.length)bins.push(bin)
 }
 return out
}
