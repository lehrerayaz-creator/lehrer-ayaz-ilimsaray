# Ses kayıtlarının kaynakları ve lisansları

Oyundaki gerçek ses kayıtları Wikimedia Commons'tan alındı. Kayıtlar `testler/ses-hazirla.js` ile işlendi:
- kırpıldı ve tek kanala indirildi,
- yeniden örneklendi,
- ses yüksekliği dengelendi,
- başa ve sona kısa geçişler eklendi.

İşlenmiş dosyalar bu klasördedir. Oyunun internetsiz ve `file://` altında çalışması için aynı veriler `js/motor/ses-kayitlari.js` dosyasına da gömüldü.

| Oyundaki dosya | Kaynak kayıt | Yazar | Lisans | Değişiklik |
|---|---|---|---|---|
| `duduk-kisa.wav`, `duduk-uzun.wav` | [218318 splicesound referee-whistle-blow-gymnasium.wav](https://commons.wikimedia.org/wiki/File:218318_splicesound_referee-whistle-blow-gymnasium.wav) | SpliceSound | **CC0 1.0** (kamu malı) | Düdük anı kırpıldı (0,38 sn ve 0,51 sn), 22 050 Hz tek kanal |
| `top-vurus.wav`, `top-vurus-kisa.wav` | [Soccer kick effect.ogg](https://commons.wikimedia.org/wiki/File:Soccer_kick_effect.ogg) | Frogfriend99 | **CC BY-SA 3.0** (https://creativecommons.org/licenses/by-sa/3.0/) | Vuruş anı kırpıldı (0,32 sn ve pas için 0,17 sn), 22 050 Hz tek kanal. İşlenmiş dosyalar da CC BY-SA 3.0 lisanslıdır. |
| `tribun-gol.wav`, `tribun-gol-2.wav`, `tribun-gol-3.wav`, `tribun-ambiyans.wav` | [WWS FootballAustriavs.Sweden.ogg](https://commons.wikimedia.org/wiki/File:WWS_FootballAustriavs.Sweden.ogg) (Ernst Happel Stadyumu, Avusturya–İsveç maçında tribünden kayıt) | Work With Sounds / Torsten Nilsson | **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/) | Kayıttan birbiriyle çakışmayan en coşkulu üç 4,5 sn'lik bölüm (gol tezahüratı) ayrıldı. Ambiyans için kaydın en düzgün ve sakin 25 sn'lik bölümü (20,5–45,5 sn) seçildi; sonu başına 2,5 sn'lik eşit güçlü geçişle bindirilerek 22,5 sn'lik dikişsiz döngü yapıldı. 16 000 Hz tek kanal. |
| `tribun-ahh.wav` | [Ohhh ahhh.ogg](https://commons.wikimedia.org/wiki/File:Ohhh_ahhh.ogg) | starlite | **Kamu malı** (Commons'taki lisans bilgisi: Public domain) | İlk 3,2 sn, 16 000 Hz tek kanal. Yalnızca topun direğe çarptığında, kısık ve en az 12 sn arayla çalar. |
| `alkis.wav` | [Applause i.ogg](https://commons.wikimedia.org/wiki/File:Applause_i.ogg) | thore | **Kamu malı** (Commons'taki lisans bilgisi: Public domain) | Ortadaki 5 sn, 16 000 Hz tek kanal. Devre arasında çalar. |

## Ne zaman, nasıl çalar
- **Gol tezahüratı:** Yalnızca golde, bir kez çalar. Üç kayıttan biri seçilir; bir önceki golden farklı olanı tercih edilir. Önceki tribün tepkileri susar, tezahürat üst üste binmez.
- **Kurtarış:** Seyirci sesi çalmaz. Önceki sürümde her kurtarışta "ahh" bağırışı çalıyordu ve sık tekrar ediyordu.
- **Vuruş:** Şutta kısa (0,3 sn) vuruş kaydı çalar. Pas ve dokunuşta daha kısa (0,17 sn), yumuşatılmış ve kısık kayıt çalar.
- **Düdük:** Kısa ve kısık çalar. Devre sonu iki, maç sonu üç düdüktür.
- **Ambiyans:** Düşük sesli, uzak bir uğultudur: alçak geçiren süzgeçten geçen tek bir 22,5 sn'lik dikişsiz döngü. Yalnızca oyun akarken çalar.
  Önceki sürümde 10 sn'lik, sönen bir tezahürat parçası iki kopya hâlinde ve yavaş bir salınımla karıştırılıyordu. Her döngüde ses kabarıyor, sürekli tekrar eden bir "vaav" sesi duyuluyordu. Ölçüm (`testler/ciktilar/ses-cikis-olcumu.txt`): ~10 sn'lik tekrar benzerliği eski yöntemde 0,45, yeni yöntemde 0,16.
- **Susma:** Duraklatmada, soru ekranında, ana menüde ve sonuç ekranında tribün tepkileri ve ambiyans kısa bir geçişle durur. Yeniden başlatmada sesler çoğalmaz.

Efekt sesi (düdük, vuruş, soru tonları) ile tribün sesi (ambiyans, tezahürat, alkış) ayrı kanallardadır. Öğretmen ayarlarında ikisinin düzeyi ayrı ayrı ayarlanabilir.

## Sentezlenmiş sesler (gerçek kayıt değildir)
Uygun lisanslı ağ ve direk kaydı bulunamadı. Aşağıdaki sesler tarayıcının Web Audio özelliğiyle üretilir:
- **ağ hışırtısı:** gol anında
- **direk tınlaması**
- **soru tonları:** doğru ve yanlış cevap
- **menü tıklaması**
- **yedek düdük ve vuruş:** yalnızca kayıtlar çözülemezse çalar

Spiker sesi yoktur. Ücretli ses veya ses klonlama servisi kullanılmadı.
