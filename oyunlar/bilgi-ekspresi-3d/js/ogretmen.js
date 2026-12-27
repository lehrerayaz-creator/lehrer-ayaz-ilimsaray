/* =========================================================================
   DİN EKSPRESİ — Öğretmen paneli: ayarlar ve soru düzenleyici
   ========================================================================= */
(function () {
  'use strict';
  const DE = window.DE, A = DE.Ayarlar, ayar = A.ayar, Ses = DE.Ses;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, s) => DE.Oyun && DE.Oyun.toast(m, s);
  const panel = $('ogretmen');
  const TAKIM_RENK = ['#c8372d', '#2a62b8', '#2f8f4e', '#e0a91b'];

  function ac() { Ses.baslat(); Ses.tik(); panel.hidden = false; if ($('ogSorular').hidden) ayarlariCiz(); else sorulariCiz(); }
  function kapat() { Ses.tik(); panel.hidden = true; DE.Oyun && DE.Oyun.cipCiz(); }
  $('ogKapat').onclick = kapat;
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) kapat(); });
  document.querySelectorAll('.og-sekme').forEach(b => b.onclick = () => {
    Ses.tik(); document.querySelectorAll('.og-sekme').forEach(x => x.classList.toggle('secili', x === b));
    $('ogAyarlar').hidden = b.dataset.sekme !== 'ayarlar'; $('ogSorular').hidden = b.dataset.sekme !== 'sorular';
    if (b.dataset.sekme === 'sorular') sorulariCiz(); else ayarlariCiz();
  });

  /* ---------- Ayarlar ---------- */
  const kaydet = () => A.kaydet();
  function alan(kap, etiket, aciklama, kontrol) {
    const d = document.createElement('div'); d.className = 'og-alan';
    d.innerHTML = `<label>${esc(etiket)}${aciklama ? `<small>${esc(aciklama)}</small>` : ''}</label>`;
    const s = document.createElement('div'); s.className = 'yan'; s.appendChild(kontrol); d.appendChild(s); kap.appendChild(d);
  }
  /* adimlar: izin verilen değerler listesi; bicim: ekranda gösterim */
  function sayici(anahtar, adimlar, bicim, id) {
    const d = document.createElement('div'); d.className = 'sayici'; if (id) d.id = id;
    d.innerHTML = '<button aria-label="Azalt">−</button><b></b><button aria-label="Artır">+</button>';
    const [e, b, a] = d.children;
    const idx = () => { let i = adimlar.indexOf(ayar[anahtar]); if (i < 0) { i = adimlar.findIndex(v => v >= ayar[anahtar]); if (i < 0) i = adimlar.length - 1; } return i; };
    const yaz = () => b.textContent = bicim ? bicim(ayar[anahtar]) : ayar[anahtar];
    e.onclick = () => { Ses.tik(); ayar[anahtar] = adimlar[Math.max(0, idx() - 1)]; kaydet(); yaz(); };
    a.onclick = () => { Ses.tik(); ayar[anahtar] = adimlar[Math.min(adimlar.length - 1, idx() + 1)]; kaydet(); yaz(); };
    yaz(); return d;
  }
  const aralik = (a, b, s) => { const r = []; for (let v = a; v <= b + 1e-9; v += s) r.push(Math.round(v * 100) / 100); return r; };
  function anahtar(al, ver) {
    const b = document.createElement('button'); b.className = 'anahtar'; b.setAttribute('role', 'switch');
    const yaz = () => { b.classList.toggle('acik', al()); b.setAttribute('aria-checked', String(al())); };
    b.onclick = () => { ver(!al()); yaz(); }; yaz(); return b;
  }
  function secim(id, secenekler, al, ver) {
    const s = document.createElement('select'); s.id = id;
    secenekler.forEach(([v, ad]) => { const o = document.createElement('option'); o.value = v; o.textContent = ad; s.appendChild(o); });
    s.value = al(); s.onchange = () => { ver(s.value); kaydet(); }; return s;
  }
  function ayarlariCiz() {
    const k = $('ogAyarlar'); k.innerHTML = '';
    const pick=(key,label,opts,def,note='Tren Düellosu')=>alan(k,label,note,secim(key,opts,()=>ayar[key]??def,v=>ayar[key]=typeof def==='number'?+v:v))
    pick('duelMode','Tren Düellosu', [['split','Eş zamanlı · Bölünmüş ekran'],['relay','İki kişi · Sıralı'],['single','Tek kişi'],['classic','Sıralı Sefer']],'split','İki Takımlı Yarış her zaman eş zamanlıdır. Bu seçim ek düğmeyi değiştirir.')
    pick('duelN','Oyuncu başına soru',[3,5,8,10].map(n=>[n,n]),3)
    for(const [key,label,val] of [['Correct','Doğru cevap',100],['Star','Yıldız',20],['Task','Başarılı görev',50],['Wrong','Yanlış cevap',0]]){
      pick('duel'+key,label+' puanı',[0,5,10,15,20,25,30,40,50,60,75,80,100,125,150,200].map(x=>[x,'+'+x]),val,key==='Task'?'Köprü, güvenli duruş ve tünel':'Tren Düellosu')
    }
    pick('duelRounds','Parkur uzunluğu',[1,2,3].map(n=>[n,320*n+' m / soru']),1)
    pick('duelLimit','Oyuncu başına süre',[120,180,300,600,900,1800].map(n=>[n,n/60+' dakika']),300)
    pick('duelDNF','İkisi de bitiremezse',[['none','Kazanan yok'],['score','Puana göre']],'none','Bitiren oyuncu her zaman öncelikli')
    alan(k,'Başlangıç güzergâhı','İkinci tren sonraki hatta başlar',secim('duelHat',DE.hatlar.map((r,i)=>[i,r.ad]),()=>ayar.ilkHat??0,v=>ayar.ilkHat=+v))
    for(const [kodu,ad] of Object.entries({master:'Genel',motor:'Motor',rail:'Ray',horn:'Korna',brake:'Fren',ambient:'Çevre',music:'Müzik',ui:'Efekt'})){
      const slider=document.createElement('input');slider.type='range';slider.value=Ses.opt[kodu];slider.setAttribute('aria-label',ad)
      slider.oninput=()=>Ses.volume(kodu,+slider.value)
      alan(k,ad+' düzeyi','Tüm oyunlar',slider)
    }
    alan(k, '3D grafik kalitesi', 'Düşük 800 · Orta 1280 · Yüksek 1920 piksel', secim('kalite', [['dusuk','Düşük'],['orta','Orta'],['yuksek','Yüksek']],()=>ayar.kalite,v=>ayar.kalite=v));
    alan(k, 'Otomatik sürüş', 'Yeni yolculuklar için', anahtar(()=>ayar.otomatik,v=>{ayar.otomatik=v;kaydet()}));
    const reset=document.createElement('button');reset.className='dugme tehlike';reset.textContent='Sıfırla';
    reset.onclick=()=>{if(confirm('Toplam doğru sayısı ve ödül treni sıfırlansın mı?')){ayar.toplam=0;ayar.arac=0;kaydet();ayarlariCiz()}};
    alan(k,'3D ilerleme',ayar.toplam+' doğru',reset);
    alan(k, '3D zeplin ünitesi', 'İkinci ünite düzenlemeleri yalnızca 3D zeplin oyununda kullanılır',secim('airGrade',[['1','Günlük Hayat ve Din'],['2','İslam’ı Tanıyalım']],()=>ayar.airGrade||'1',v=>ayar.airGrade=v));
    alan(k, '1. ünite konusu', 'Sorular bu konudan gelir', secim('ogKonu', [['hepsi', 'Bütün konular'], ...Object.entries(A.KONULAR)], () => ayar.konu, v => ayar.konu = v));
    alan(k, 'Soru sayısı', 'Tek oyunculu macera ve öğrenme modu', sayici('soruSayisi', aralik(3, 40, 1), null, 'ogSoruSayisi'));
    alan(k, 'Takım başına soru', 'Düello ve turnuva', sayici('takimSoru', aralik(2, 15, 1)));
    alan(k, 'Turnuvadaki takım sayısı', '', sayici('takimSayisi', [2, 3, 4], v => v + ' takım', 'ogTakimSayisi'));
    alan(k, 'Zorluk', 'Kolay: yavaş zeplin · Zor: hızlı zeplin ve tren', secim('ogZorluk', Object.entries(A.ZORLUK).map(([v, z]) => [v, z.ad]), () => ayar.zorluk, v => ayar.zorluk = v));
    alan(k, '3D yük düşüşü', 'Yükün havada kalma süresi', secim('airGravity', [['easy','Kısa'],['normal','Normal'],['hard','Uzun']], () => ayar.airGravity||'normal', v => ayar.airGravity=v));
    alan(k, '3D hedef süresi', 'Cevap seçildikten sonra', sayici('airTime', [0,15,30,45,60], v => v ? v+' sn' : 'Süresiz', 'airTime'));
    alan(k, 'Zeplin hızı', 'Zorluğun üzerine çarpan', sayici('zeplinHiz', aralik(.5, 2, .25), v => '×' + v, 'ogZeplinHiz'));
    alan(k, 'Tren hızı', 'Zorluğun üzerine çarpan', sayici('trenHiz', aralik(.5, 2, .25), v => '×' + v, 'ogTrenHiz'));
    alan(k, 'Soru başına süre', 'Öğrenme modunda süre yoktur', sayici('sure', [0, 15, 20, 30, 45, 60, 90, 120, 180], v => v ? v + ' sn' : 'Yok', 'ogSure'));
    alan(k, 'Zamana karşı yarış süresi', 'İstasyon geçişlerinde süre durur', sayici('yarisSure', aralik(60, 600, 30), v => v + ' sn'));
    alan(k, 'Ses efektleri', '', anahtar(() => ayar.efekt, v => { ayar.efekt = v; kaydet(); Ses.efektAyarla(v); DE.Oyun.sesIkonlari(); }));
    alan(k, 'Müzik', '', anahtar(() => ayar.muzik, v => { ayar.muzik = v; kaydet(); Ses.muzikAyarla(v); DE.Oyun.sesIkonlari(); }));
    const isim = document.createElement('div'); isim.className = 'og-isimler';
    for (let i = 0; i < 4; i++) {
      const l = document.createElement('label'); l.innerHTML = `<i style="background:${TAKIM_RENK[i]}"></i><input type="text" maxlength="20" id="ogTakim${i}">`;
      const inp = l.querySelector('input'); inp.value = ayar.takimIsimleri[i];
      inp.oninput = () => { ayar.takimIsimleri[i] = inp.value.trim() || A.VARSAYILAN.takimIsimleri[i]; kaydet(); };
      isim.appendChild(l);
    }
    alan(k, 'Takım isimleri', 'Düelloda ilk iki takım yarışır', isim);
    const not = document.createElement('div'); not.className = 'og-not';
    not.textContent = 'Ayarlar bu bilgisayarda tarayıcıya kaydedilir. Ses ve müzik hemen uygulanır; diğer ayarlar bir sonraki oyunda geçerli olur. Panel açıkken oyun duraklar.';
    k.appendChild(not);
    const sat = document.createElement('div'); sat.className = 'og-dugmeler'; sat.style.marginTop = '14px';
    const b = document.createElement('button'); b.className = 'dugme ikincil'; b.textContent = 'Varsayılan ayarlara dön';
    b.onclick = () => onaySatir(sat, 'Bütün ayarlar varsayılana dönsün mü?', () => { A.sifirla(); Ses.efektAyarla(ayar.efekt); Ses.muzikAyarla(ayar.muzik); DE.Oyun.sesIkonlari(); ayarlariCiz(); toast('Ayarlar varsayılana döndü.'); });
    sat.appendChild(b); k.appendChild(sat);
  }
  function onaySatir(kap, metin, evet) {
    const eski = [...kap.children];
    kap.innerHTML = `<span style="font:800 21px var(--govde);align-self:center">${esc(metin)}</span>`;
    const e = document.createElement('button'); e.className = 'mini evet'; e.textContent = 'Evet';
    const h = document.createElement('button'); h.className = 'mini'; h.textContent = 'Vazgeç';
    const geri = () => { kap.innerHTML = ''; eski.forEach(x => kap.appendChild(x)); };
    e.onclick = () => { Ses.tik(); evet(); geri(); }; h.onclick = () => { Ses.tik(); geri(); };
    kap.appendChild(e); kap.appendChild(h);
  }

  /* ---------- Sorular ---------- */
  let bank=A;
  const S = { filtre: 'hepsi', ara: '', duzenle: null };
  function sorulariCiz() {
    const k = $('ogSorular'); k.innerHTML = '';
    const select=secim('editBank',[['1','1. ünite · Günlük Hayat ve Din'],['2','2. ünite · 3D zeplin']],()=>bank===A?'1':'2',v=>{
      bank=v==='1'?A:DE.airBank();S.filtre='hepsi';S.duzenle=null;S.ara='';sorulariCiz()
    })
    select.style.cssText='font:inherit;padding:10px;border-radius:12px'
    k.append(select)
    const ust = document.createElement('div'); ust.className = 'og-dugmeler';
    const dug = (m, c, fn, id) => { const b = document.createElement('button'); b.className = 'dugme ' + c; b.textContent = m; if (id) b.id = id; b.onclick = () => { Ses.tik(); fn(); }; ust.appendChild(b); };
    dug('Yeni soru ekle', 'birincil', () => { S.duzenle = -1; sorulariCiz(); }, 'ogYeni');
    dug('JSON olarak dışa aktar', 'ikincil', disaAktar, 'ogDisa');
    dug('JSON içe aktar (ekle)', 'ikincil', () => iceAktar(false), 'ogIceEkle');
    dug('JSON içe aktar (değiştir)', 'ikincil', () => iceAktar(true), 'ogIceDegis');
    dug('Varsayılan sorular', 'ikincil', () => onaySatir(ust, 'Kendi soru değişiklikleriniz silinip varsayılan sorular yüklensin mi?', () => { bank.varsayilanSorular(); S.duzenle = null; setTimeout(sorulariCiz); toast('Varsayılan sorular yüklendi.'); }));
    k.appendChild(ust);
    const dosya = document.createElement('input'); dosya.type = 'file'; dosya.accept = '.json,application/json'; dosya.hidden = true; dosya.id = 'ogDosya'; k.appendChild(dosya);
    if (S.duzenle !== null) k.appendChild(form(S.duzenle));
    const f = document.createElement('div'); f.className = 'og-filtre';
    f.innerHTML = '<input type="text" id="ogAra" placeholder="Soru ya da cevap ara…"><select id="ogFiltre"></select>';
    const fs = f.querySelector('select');
    [['hepsi', 'Bütün konular'], ...Object.entries(bank.KONULAR)].forEach(([v, ad]) => { const o = document.createElement('option'); o.value = v; o.textContent = ad; fs.appendChild(o); });
    fs.value = S.filtre; const ara = f.querySelector('input'); ara.value = S.ara;
    fs.onchange = () => { S.filtre = fs.value; liste(); }; ara.oninput = () => { S.ara = ara.value; liste(); };
    k.appendChild(f);
    const sayi = document.createElement('div'); sayi.className = 'og-sayi'; sayi.id = 'ogSayi'; k.appendChild(sayi);
    const l = document.createElement('div'); l.id = 'ogListe'; k.appendChild(l);
    liste();
  }
  function liste() {
    const l = $('ogListe'); if (!l) return; l.innerHTML = '';
    const tum = bank.sorular(), ara = S.ara.toLocaleLowerCase('tr');
    const gor = tum.map((q, i) => ({ q, i })).filter(({ q }) => (S.filtre === 'hepsi' || q.konu === S.filtre) && (!ara || (q.soru + ' ' + q.cevap + ' ' + q.yanlislar.join(' ')).toLocaleLowerCase('tr').includes(ara)));
    $('ogSayi').textContent = `Toplam ${tum.length} soru · ` + Object.entries(bank.KONULAR).map(([k, ad]) => `${ad}: ${tum.filter(q => q.konu === k).length}`).join(' · ') + ` · Gösterilen: ${gor.length}`;
    for (const { q, i } of gor) {
      const d = document.createElement('div'); d.className = 'soru-satir';
      d.innerHTML = `<span class="kat">${esc(bank.KONULAR[q.konu])}</span><div class="metin">${esc(q.soru)}<div class="cevap">Doğru yük: ${esc(q.cevap)}</div></div><div class="islem" style="display:flex;gap:6px"></div>`;
      const is = d.querySelector('.islem');
      const du = document.createElement('button'); du.className = 'mini'; du.textContent = 'Düzenle'; du.onclick = () => { Ses.tik(); S.duzenle = i; sorulariCiz(); $('ogSorular').scrollTop = 0; };
      const si = document.createElement('button'); si.className = 'mini sil'; si.textContent = 'Sil';
      si.onclick = () => { Ses.tik(); is.innerHTML = ''; const e = document.createElement('button'); e.className = 'mini evet'; e.textContent = 'Evet, sil'; e.onclick = () => { bank.soruSil(i); S.duzenle = null; liste(); toast('Soru silindi.'); }; const h = document.createElement('button'); h.className = 'mini'; h.textContent = 'Vazgeç'; h.onclick = liste; is.appendChild(e); is.appendChild(h); };
      is.appendChild(du); is.appendChild(si); l.appendChild(d);
    }
  }
  function form(i) {
    const q = i >= 0 ? bank.sorular()[i] : { konu: S.filtre === 'hepsi' ? Object.keys(bank.KONULAR)[0] : S.filtre, soru: '', cevap: '', yanlislar: ['', '', ''], aciklama: '' };
    const f = document.createElement('div'); f.className = 'form'; f.id = 'ogForm';
    f.innerHTML = `<span class="k">${i >= 0 ? 'Soruyu düzenle' : 'Yeni soru'}</span>
      <select id="fKonu"></select>
      <textarea id="fSoru" maxlength="140" placeholder="Vagonda yazacak soru ya da durum (en çok 140 karakter)"></textarea>
      <input type="text" id="fCevap" maxlength="${bank===A?34:52}" placeholder="Doğru yük (kısa cevap)">
      <div class="iki"><input type="text" id="fY0" maxlength="${bank===A?34:52}" placeholder="Yanlış yük 1"><input type="text" id="fY1" maxlength="${bank===A?34:52}" placeholder="Yanlış yük 2"></div>
      <input type="text" id="fY2" maxlength="${bank===A?34:52}" placeholder="Yanlış yük 3">
      <textarea id="fAciklama" placeholder="Kısa açıklama (doğru eşleşmeden sonra gösterilir)"></textarea>
      <div class="hata" id="fHata"></div>
      <div class="og-dugmeler"><button class="dugme birincil" id="fKaydet">Kaydet</button><button class="dugme ikincil" id="fIptal">Vazgeç</button></div>`;
    const ks = f.querySelector('#fKonu'); Object.entries(bank.KONULAR).forEach(([v, ad]) => { const o = document.createElement('option'); o.value = v; o.textContent = ad; ks.appendChild(o); });
    ks.value = q.konu; f.querySelector('#fSoru').value = q.soru; f.querySelector('#fCevap').value = q.cevap; f.querySelector('#fAciklama').value = q.aciklama || '';
    q.yanlislar.forEach((y, j) => f.querySelector('#fY' + j).value = y);
    f.querySelector('#fIptal').onclick = () => { Ses.tik(); S.duzenle = null; sorulariCiz(); };
    f.querySelector('#fKaydet').onclick = () => {
      const yeni = { konu: ks.value, soru: f.querySelector('#fSoru').value, cevap: f.querySelector('#fCevap').value, yanlislar: [0, 1, 2].map(j => f.querySelector('#fY' + j).value), aciklama: f.querySelector('#fAciklama').value };
      if (!bank.soruDogrula(yeni)) { f.querySelector('#fHata').textContent = 'Soru, doğru yük ve birbirinden farklı üç yanlış yük gerekli. Yükler en çok 34 karakter olabilir.'; return; }
      if (i >= 0 ? bank.soruGuncelle(i, yeni) : bank.soruEkle(yeni)) { Ses.tik(); S.duzenle = null; sorulariCiz(); toast(i >= 0 ? 'Soru güncellendi.' : 'Soru eklendi.'); }
    };
    return f;
  }
  function disaAktar() {
    try {
      const url = URL.createObjectURL(new Blob([bank.disaAktarMetni()], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = bank===A?'din-ekspresi-sorular.json':'zeplin-unite2.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000); toast('Sorular "din-ekspresi-sorular.json" olarak indirildi.');
    } catch (e) { toast('Dışa aktarma bu tarayıcıda yapılamadı.'); }
  }
  function iceAktar(degistir) {
    const d = $('ogDosya'); d.value = '';
    d.onchange = () => {
      const fl = d.files && d.files[0]; if (!fl) return;
      const r = new FileReader();
      r.onload = () => {
        let v; try { v = JSON.parse(r.result); } catch (e) { toast('Dosya okunamadı: geçerli bir JSON dosyası seçin.', 4); return; }
        const s = bank.iceAktar(v, degistir);
        if (!s.tamam) { toast(s.hata || 'Geçerli soru bulunamadı.', 4); return; }
        toast(`${s.tamam} soru ${degistir ? 'yüklendi' : 'eklendi'}${s.hatali ? `, ${s.hatali} hatalı kayıt atlandı` : ''}.`, 4); sorulariCiz();
      };
      r.readAsText(fl, 'utf-8');
    };
    d.click();
  }
  DE.Ogretmen = { ac, kapat };
})();
