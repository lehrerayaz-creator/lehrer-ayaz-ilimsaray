# Lisanslar ve atıflar

Oyunda kullanılan tüm dış veriler ve yazılımlar ücretsiz ve açık lisanslıdır. Ücretli API, abonelik veya anahtar kullanılmadı. Oyun çalışırken internete bağlanmaz.

## Harita ve arazi verisi

| Veri | Kaynak | Lisans | Oyundaki kullanım |
|------|--------|--------|-------------------|
| Kıyı çizgileri, yollar, bina tabanları ve katları, parklar, vapur hatları, tarihi yapı konumları | © OpenStreetMap katkıcıları — openstreetmap.org | Open Database License (ODbL) 1.0 | `harita/` altındaki türetilmiş veriler (bina karoları, yollar, vapur hatları, simge konumları) |
| Uydu görüntüsü (zemin dokusu) | Sentinel-2 cloudless 2016 — s2maps.eu, EOX IT Services GmbH (Copernicus Sentinel 2016 verisi içerir) | CC BY 4.0 | `harita/zemin/`, `harita/zemin_uzak`, `harita/zemin_dis` |
| Yükseklik (DEM) | AWS Terrain Tiles (Terrarium biçimi; SRTM/NASA, USGS, ETOPO1, GMTED ve diğer açık kaynaklardan derlenmiştir) | Kaynak verilerin açık lisansları; atıf: “AWS Terrain Tiles” | `harita/arazi_ic`, `harita/arazi_dis` |

Atıf metni oyunun yükleme ekranında ve ana menünün altında sürekli görünür; ayrıntılar menüdeki **© Lisanslar** penceresindedir.

**ODbL notu:** `harita/` klasöründeki türetilmiş veritabanları ODbL kapsamındadır; paylaşılırsa aynı lisansla paylaşılmalı ve OSM atfı korunmalıdır. Ham OSM ayıklamaları `ham_veri/osm/` içindedir, üretim betikleri `kaynak/araclar/osm_ayikla.py` ve `dunya.py`’dir.

## 3B modeller

| Model | Kaynak | Lisans |
|-------|--------|--------|
| Poyraz ve Lodos kartalları (`modeller/kartal_*.glb`) | Bu proje için Blender Python ile üretildi (`blender/kartal.py`) | Projeye aittir |
| 17 tarihi yapı ve köprü (`modeller/simge_*.glb`) | Bu proje için Blender Python ile parametrik olarak üretildi (`blender/simgeler.py`); ölçüler kamuya açık bilgilerden (yükseklik, açıklık, kule boyu vb.) | Projeye aittir |
| Şehir binaları, ağaçlar, araçlar, tekneler, kuşlar | Oyun içinde koddan üretilir | Projeye aittir |

Hiçbir hazır (üçüncü taraf) 3B model, doku paketi veya fotoğraf kullanılmadı. Türk bayrağı, Türk Bayrağı Kanunu’ndaki ölçülere göre koddan çizilir.

## Sesler ve müzik

Rüzgâr, dalga, şehir uğultusu, kanat, su sıçraması, çarpma, ödül sesleri ve müzik oyun içinde Web Audio API ile **sentezlenir** (kaynak/src/ses.ts).

v1.1'den itibaren aşağıdaki gerçek doğa/çevre kayıtları da kullanılır (Wikimedia Commons; dosyalar `sesler/` klasöründe, oyuna gömülü). Oyun içinde kesilerek, filtrelenerek ve konumlandırılarak çalınır (uyarlanmıştır):

| Dosya | Kayıt | Yazar | Lisans | Kaynak |
|---|---|---|---|---|
| kartal.mp3 | Yellowstone sound library – Bald Eagle – 003 | NPS & MSU Acoustic Atlas (Yellowstone Ulusal Parkı) | Kamu malı | https://commons.wikimedia.org/wiki/File:Yellowstone_sound_library_-_Bald_Eagle_-_003.mp3 |
| marti.mp3 | XC707075 – European Herring Gull – Larus argentatus | Sonothèque ADVL | CC0 | https://commons.wikimedia.org/wiki/File:XC707075_-_European_Herring_Gull_-_Larus_argentatus.mp3 |
| baykus.mp3 | Strix aluco – Tawny Owl XC86915 | Alexander Kurthy | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Strix_aluco_-_Tawny_Owl_XC86915.mp3 |
| vapur.ogg | Cruise ship Albatros ship horn | Tvabutzku1234 | CC0 | https://commons.wikimedia.org/wiki/File:Cruise_ship_Albatros_ship_horn.ogg |
| sis_duduk.ogg | Original foghorn at East Brother Island Lighthouse | Elwood P. Dowd | CC0 | https://commons.wikimedia.org/wiki/File:Original_foghorn_at_East_Brother_Island_Lighthouse.ogg |
| gok.ogg | Thunder and rain on a v… | ezwa | Kamu malı | https://commons.wikimedia.org/wiki/File:Thunder_and_rain_on_a_v.ogg |
| yagmur.ogg | Rain (1) | ezwa | Kamu malı | https://commons.wikimedia.org/wiki/File:Rain_(1).ogg |
| kabarcik.wav | Bubbles | Gloria Mcilwain | CC0 | https://commons.wikimedia.org/wiki/File:Bubbles.wav |

CC BY-SA 4.0 kaydın (baykuş) uyarlanmış hâli de aynı lisansla paylaşılır: https://creativecommons.org/licenses/by-sa/4.0/

## Yazılımlar

| Yazılım | Lisans | Not |
|---------|--------|-----|
| three.js r187 | MIT | Oyunun içine paketlidir (`oyun/oyun.js`) |
| Vite, TypeScript | MIT / Apache-2.0 | Yalnız geliştirmede (derleme) |
| puppeteer-core | Apache-2.0 | Yalnız otomatik testlerde |
| Blender 5.3 | GPL | Yalnız model üretiminde; Blender ile üretilen modeller GPL kapsamında değildir |
| Python kütüphaneleri (numpy, Pillow, shapely, osmium) | BSD / HPND / BSD / BSD | Yalnız veri hazırlamada |

## Yazı tipi

Arayüz, Windows’ta hazır bulunan “Segoe UI” (yoksa Arial) sistem yazı tipini kullanır; oyunla birlikte yazı tipi dosyası dağıtılmaz.

## Bina cepheleri, bayrak ve şehir ayrıntıları (v0.8)

Bina cephe atlası (`harita/cephe_atlas.png`, 64 cephe), çatı ayrıntıları, tramvay/otobüs/yat modelleri ve Türk bayrağı dokusu bu proje için **kodla üretilmiştir** (`kaynak/araclar/cephe_atlas.py`, `kaynak/src/dunya/sehirHayati.ts`); dışarıdan alınmış doku, fotoğraf veya lisanslı PBR malzeme kullanılmamıştır. Tramvay ve banliyö hatlarının güzergâhları OpenStreetMap verisidir (ODbL). Bayrak, Türk Bayrağı Kanunu'ndaki oranlarla çizilir.

## Dinî içerik

Sorular 4. sınıf DKAB 2. ünite “İslam’ı Tanıyalım” kazanımlarına (4.2.1–4.2.4) göre hazırlanmıştır. Peygamber ve sahabe tasviri yoktur; camiler ve kutsal mekânlar saygılı biçimde, üzerlerine konulamayacak şekilde ele alınmıştır.
