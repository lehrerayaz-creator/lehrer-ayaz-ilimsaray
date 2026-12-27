# 3D model, hareket ve kütüphane lisansları

## Futbolcu modelleri: `modeller/oyuncu-a.glb`, `modeller/oyuncu-b.glb`, `modeller/dokular/`
- **Kaynak:** Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox
  - `Assets/Avatars/Professions/Sports_Male_02` (kısa saçlı futbolcu, dokular `m301_*`) → `oyuncu-a`
  - `Assets/Avatars/Professions/Sports_Male_03` (kıvırcık saçlı futbolcu, saç kartları dahil, dokular `m300_*`) → `oyuncu-b`
- **Lisans:** **MIT**. Telif: Copyright (c) 2020 Microsoft. Lisans metninin tamamı aşağıdadır (MIT, telif bildirimi ve izin metninin kopyalarla birlikte verilmesini ister).
- **İçerik:** gerçekçi insan anatomisi, yüz (göz, kaş, burun, ağız, kulak), saç, eller ve parmaklar; forma, şort, tozluk ve krampon modelin parçasıdır. İskeletli (3ds Max Biped, 80 kemik).
- **Yapılan değişiklikler** (`araclar/gercekci-model-hazirla.mjs`, `araclar/doku-hazirla.mjs`):
  - Model, oyunun iskeletine (aşağıda Quaternius UAL) yeniden bağlandı: kollar ve bacaklar T duruşuna çevrildi, köşe noktaları bu duruşta yeniden hesaplandı, deri ağırlıkları karşılık gelen kemiklere aktarıldı (53 kemik). Yüz kemikleri başa bağlandı.
  - Parmaklar düzleştirildi (dosyada bükük ve sert ağırlıklı oldukları için boğumlarda kırık görünüyorlardı); doğal kıvrım oyunda verilir. El normal vektörleri yumuşatıldı.
  - Dokular 2048'den 1024 (renk) ve 512 (normal, maske) piksele küçültüldü, JPEG/PNG yapıldı.
  - Formadaki **marka, sponsor ve numara yazıları silindi** (“ROCKETBOX”, kurgusal sponsor logosu, arma, “18” numarası): forma, şort ve tozluk bölgeleri gri kumaş ayrıntısına çevrilir ve oyunda takım rengine boyanır.
  - Kullanılmayan “specular” dokuları ve yüz ifadesi (blendshape) dosyaları pakete alınmadı.
- Modeller kurgusaldır; gerçek bir futbolcuya veya kulübe benzetilmedi.

## İskelet ve döngü animasyonları (modelin içinde)
- **Kaynak:** Quaternius, *Universal Animation Library* (Standard), https://opengameart.org/content/universal-animation-library
- **Lisans:** **CC0 1.0** (kamu malı), https://creativecommons.org/publicdomain/zero/1.0/
- Kullanılan: 53 kemikli iskelet ve 15 döngü (bekleme, yürüme, koşu, sprint, çömelme, oturma, konuşma, düşme, sevinç dansı vb.). Eski Quaternius manken ağı (yüzsüz) pakette artık yoktur; yalnızca `_ARSIV` yedeğinde durur.

## Vuruş hareket kayıtları (modelin içinde: `Kick_Shot_R/L`, `Kick_Pass_R/L`)
- **Kaynak:** CMU Graphics Lab Motion Capture Database, http://mocap.cs.cmu.edu (denek 11, kayıt 11_01 “kick soccer ball” → şut; denek 10, kayıt 10_01 “kick soccer ball” → pas). Ham dosyalar: `modeller/kaynak/cmu/`.
- **Kullanım koşulu:** Sitenin ana sayfasında “This dataset of motions is free for all uses.” yazmaktadır. Teşekkür: *The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.*
- **Yapılan değişiklikler** (`araclar/mocap.mjs`): temas anından 0,2 sn önce başlayıp 0,4 sn sonra biten bölüm kesildi; dinlenme duruşu farkı giderilerek oyunun iskeletine aktarıldı; sol ayak vuruşları aynalanarak üretildi; ileri kök hareketi atıldı (oyuncunun konumunu oyun motoru yürütür).

## Blender ile yeniden kurulum (29.11.2026)
- **Araç:** Blender 4.5.17 LTS (GPL; yalnızca geliştirme aracı, oyuna dahil değildir). Resmî kaynaktan indirildi: https://download.blender.org/release/Blender4.5/blender-4.5.17-windows-x64.zip (SHA-256 282b9bfc14065d6341c0d70d83992f80bde09d99e0099bff260c94bbec93803d), `araclar/blender/program/` altına açıldı. Blender'ın ürettiği dosyalar (.blend, .glb) Blender lisansına tabi değildir; içerdikleri varlıkların kendi lisansları geçerlidir.
- **Özgün Rocketbox dosyaları:** `modeller/kaynak/rocketbox/Sports_Male_02.fbx`, `Sports_Male_03.fbx` (GitHub microsoft/Microsoft-Rocketbox, MIT; lisans metni bu dosyanın sonundadır). Ağ ve deri ağırlıkları değiştirilmeden, modelin kendi A duruşunda oyunun iskeletine bağlandı (önceki sürüm T duruşuna çevirip bağlıyordu).
- **Kaynak sahneler:** `modeller/kaynak/blender/oyuncu-a.blend`, `oyuncu-b.blend` (oyun iskeleti, bağlanmış ağ, bütün klipler; özgün FBX gizli "kaynak_rocketbox_fbx" koleksiyonunda). Düzenleme betikleri: `araclar/blender/betikler/` (futbolcu-kur.py, cmu_hareket.py, incele.py, montaj.py, glb-karsilastir.js). Kurulum girdisi olan eski GLB'ler: `modeller/kaynak/eski-glb/` (iskelet adları/eklem konumları ve vuruş, düşme, oturma vb. klipler buradan alınır). Oyunun dokuları: `modeller/dokular/` (.blend doku bağlamaz; oyun malzemeleri kodla kurulur).
- **Döngü hareketleri (CMU, “free for all uses”):** yürüyüş 16_15, koşu 16_46, sprint 16_46'nın uzun adımlı sürümü (salınım genliği büyütüldü), bekleme 16_33'ün son karesindeki duruş + kodla eklenen küçük döngüsel hareketler (ağırlık aktarımı, nefes, baş). Ham dosyalar `modeller/kaynak/cmu/` (16.asf ve denenen diğer kayıtlar: 02_03, 09_xx, 35_xx, 77_02). Quaternius bekleme/yürüme/koşu/sprint döngüleri artık kullanılmıyor; çömelme, oturma, konuşma, düşme, sevinç ve darbe döngüleri Quaternius (CC0) olarak kaldı.

## three.js — `vendor/three-paket.min.js`
- **Sürüm:** three.js r170 (npm `three@0.170.0`). `GLTFLoader` ve `SkeletonUtils` ile birlikte esbuild kullanılarak tek, klasik bir betik dosyasına paketlendi (`araclar/entry.js`).
- **Lisans:** MIT — `vendor/three-LICENSE.txt`

## Dosyaların oyuna gömülmesi
`js/motor/model-verisi.js`, `modeller/` klasöründeki GLB ve dokuların base64 kopyasıdır (`araclar/veri-yaz.mjs`). Böylece oyun yerel sunucu gerekmeden `file://` altında açılır.

---

### Microsoft Rocketbox — MIT Lisansı
```
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Seyirciler — `js/motor/3d/seyirci3d.js`
- Bu projede kodla üretilmiştir (beden geometrisi, koltuklar ve 32 kurgusal yüz dokusu çalışma anında çizilir). Dışarıdan model, doku, fotoğraf ya da gerçek kişiye ait görüntü kullanılmamıştır. Üçüncü taraf lisansı gerektirmez.

## Kol düzeltmesi — `araclar/kol-duzelt.mjs`
- Quaternius UAL döngü kliplerindeki kol duruşu derleme sırasında değiştirildi (CC0 içerik; değişiklik serbesttir). Hedef değerler CMU koşu kayıtlarından (09_01–07, 35_17–22) ölçüldü; bu kayıtlar pakete eklenmedi.

## Seyirci modelleri — `js/motor/seyirci-verisi.js` (15.11.2026)
- **Kaynak:** Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox — `Assets/Avatars/Adults/`: Male_Adult_02, Male_Adult_04, Male_Adult_06, Male_Adult_12, Male_Adult_13, Male_Adult_20, Female_Adult_06, Female_Adult_10 (FBX ve renk/saydamlık dokuları).
- **Lisans:** MIT, Copyright (c) 2020 Microsoft (lisans metni yukarıda).
- **Değişiklikler** (`araclar/seyirci-model-hazirla.mjs`): oturur poza getirildi, deri CPU'da pişirildi, meshoptimizer (MIT) ile iki ayrıntı seviyesine sadeleştirildi, dokular 512/256 piksele küçültülüp tek atlasta birleştirildi; normal ve parlaklık dokuları kullanılmadı.
- Orta/uzak tribünlerin sade bedenleri ve yüz dokusu bu projede kodla üretilmiştir.
