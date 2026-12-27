/* =========================================================================
   DİN EKSPRESİ — Ayarlar ve soru havuzu (tarayıcının yerel deposunda)
   ========================================================================= */
(function () {
  'use strict';
  const DE = window.DE = window.DE || {};
  const ANAHTAR_AYAR = 'dinEkspresi.ayarlar.v1', ANAHTAR_SORU = 'dinEkspresi.sorular.v1';
  const KONULAR = window.DE_KONULAR;
  const VARSAYILAN = {
    airTime: 30, airGravity:"normal", konu: 'hepsi',
    kalite: 'orta', arac: 0, toplam: 0, otomatik: true,
    soruSayisi: 10,       // tek oyunculu macera ve öğrenme modu
    takimSoru: 4,         // takım modlarında her takıma düşen soru
    takimSayisi: 3,       // turnuva
    zeplinHiz: 1,         // çarpan
    trenHiz: 1,           // çarpan
    sure: 45,             // soru başına süre (0 = süre yok)
    yarisSure: 120,       // zamana karşı yarışın toplam süresi
    zorluk: 'orta',
    efekt: true,
    muzik: true,
    takimIsimleri: ['Kırmızı Takım', 'Mavi Takım', 'Yeşil Takım', 'Sarı Takım']
  };
  const ZORLUK = {
    kolay: { ad: 'Kolay', zeplin: 55, tren: 90 },
    orta: { ad: 'Orta', zeplin: 90, tren: 130 },
    zor: { ad: 'Zor', zeplin: 140, tren: 185 }
  };
  function oku(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function yaz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function sil(k) { try { localStorage.removeItem(k); } catch (e) { } }
  const kopya = o => JSON.parse(JSON.stringify(o));

  const ayar = Object.assign(kopya(VARSAYILAN), oku(ANAHTAR_AYAR) || {});
  ayar.takimIsimleri = (ayar.takimIsimleri || []).concat(VARSAYILAN.takimIsimleri).slice(0, 4);
  function sinirla() {
    const n = (v, a, b, d) => { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : d; };
    const r = (v, a, b, d) => { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
    ayar.soruSayisi = n(ayar.soruSayisi, 3, 40, 10);
    ayar.takimSoru = n(ayar.takimSoru, 2, 15, 4);
    ayar.takimSayisi = n(ayar.takimSayisi, 2, 4, 3);
    ayar.zeplinHiz = Math.round(r(ayar.zeplinHiz, .5, 2, 1) * 4) / 4;
    ayar.trenHiz = Math.round(r(ayar.trenHiz, .5, 2, 1) * 4) / 4;
    ayar.sure = ayar.sure === 0 ? 0 : n(ayar.sure, 15, 180, 45);
    ayar.yarisSure = n(ayar.yarisSure, 60, 600, 120);
    if (!ZORLUK[ayar.zorluk]) ayar.zorluk = 'orta';
    if (ayar.konu !== 'hepsi' && !KONULAR[ayar.konu]) ayar.konu = 'hepsi';
  }
  sinirla();

  function bank(ANAHTAR_SORU, KONULAR, original) {
  function soruDogrula(q) {
    if (!q || typeof q !== 'object') return null;
    const soru = String(q.soru || '').trim(), cevap = String(q.cevap || '').trim();
    const y = Array.isArray(q.yanlislar) ? q.yanlislar.map(s => String(s == null ? '' : s).trim()).filter(Boolean) : [];
    if (!soru || !cevap || y.length !== 3 || new Set([cevap, ...y]).size !== 4) return null;
    if ([cevap, ...y].some(s => s.length > (original===window.DE_SORULAR?34:52))) return null;
    return { konu: Object.hasOwn(KONULAR,q.konu) ? q.konu : Object.keys(KONULAR)[0], soru: soru.slice(0, 140), cevap, yanlislar: y, aciklama: String(q.aciklama || '').trim() };
  }
  let sorular = (oku(ANAHTAR_SORU) || kopya(original)).map(soruDogrula).filter(Boolean);
  // Replace only exact copies of retired defaults in pre-upgrade local banks.
  if(original===window.DE_SORULAR && window.DE_U1_OLD){
    const retired=new Map(window.DE_U1_OLD.map(([i,q])=>[JSON.stringify(soruDogrula(q)),original[i]]))
    sorular=sorular.map(q=>kopya(retired.get(JSON.stringify(q))||q))
  }
  if (!sorular.length) sorular = kopya(original);

  return {
    KONULAR, ZORLUK, VARSAYILAN, ayar,
    kaydet() { sinirla(); return yaz(ANAHTAR_AYAR, ayar); },
    sifirla() { Object.keys(ayar).forEach(k => delete ayar[k]); Object.assign(ayar, kopya(VARSAYILAN)); sil(ANAHTAR_AYAR); },
    sorular: () => sorular,
    sorulariKaydet() { return yaz(ANAHTAR_SORU, sorular); },
    soruEkle(q) { const v = soruDogrula(q); if (!v) return false; sorular.push(v); this.sorulariKaydet(); return true; },
    soruGuncelle(i, q) { const v = soruDogrula(q); if (!v || !sorular[i]) return false; sorular[i] = v; this.sorulariKaydet(); return true; },
    soruSil(i) { sorular.splice(i, 1); this.sorulariKaydet(); },
    varsayilanSorular() { sorular = kopya(original); sil(ANAHTAR_SORU); },
    iceAktar(veri, degistir) {
      const dizi = Array.isArray(veri) ? veri : (veri && Array.isArray(veri.sorular) ? veri.sorular : null);
      if (!dizi) return { tamam: 0, hatali: 0, hata: 'Dosyada soru listesi bulunamadı.' };
      const iyi = dizi.map(soruDogrula).filter(Boolean);
      if (!iyi.length) return { tamam: 0, hatali: dizi.length, hata: 'Geçerli soru bulunamadı.' };
      if (degistir) sorular = iyi; else sorular.push(...iyi);
      this.sorulariKaydet();
      return { tamam: iyi.length, hatali: dizi.length - iyi.length };
    },
    disaAktarMetni: () => JSON.stringify(sorular, null, 2),
    soruDogrula
  };
  }
  DE.Ayarlar=bank(ANAHTAR_SORU,KONULAR,window.DE_SORULAR)
  let second
  DE.airBank=()=>second??=bank('astra.unit2.air.v1',Object.fromEntries(DE.unit2.map(q=>[q.konu,q.konu])),DE.unit2)
})();
