# Oyunlarin bitis noktalarina Sampiyon cagrisini ekler. Tekrar calistirilirsa eklenmis olanlari atlar.
import glob, io, sys
H = 0
def ek(dosya, once, sonra, adet=1):
    """once metninin yerine sonra metnini koyar; once tam 'adet' kez bulunmali."""
    global H
    s = io.open(dosya, encoding='utf8', newline='').read()
    if sonra in s: print('zaten   ', dosya); return
    n = s.count(once)
    if n != adet: print('HATA', n, 'kez', dosya, once[:60]); H = 1; return
    io.open(dosya, 'w', encoding='utf8', newline='').write(s.replace(once, sonra)); print('eklendi ', dosya)
S = 'window.Sampiyon&&Sampiyon.'
B = S + 'bitir('

ek('bereket-bahcesi/index.html', ',this.cfg.mode===`macera`){let e=this.cfg.levelIndex??0,t=n.score>=v[3]',
   ',window.Sampiyon&&(()=>{let e=this.rigs.map(e=>this.scoreManager.get(e.cfg.id)),t=e=>({ham:e.score,dogru:e.correctAnswers,yanlis:e.wrongAnswers});this.cfg.mode===`takim`?Sampiyon.grup([{ad:`Kırmızı Takım`,puan:e[0].score},{ad:`Mavi Takım`,puan:e[1].score}]):Sampiyon.bitir(this.cfg.mode===`iki-kisi`&&e[1]?[t(e[0]),t(e[1])]:t(e[0]))})(),this.cfg.mode===`macera`){let e=this.cfg.levelIndex??0,t=n.score>=v[3]')
ek('bilge-balikci/index.html', "  $('endScreen').hidden=false;\n}", "  $('endScreen').hidden=false;\n  if(window.Sampiyon) G.mode==='team' ? Sampiyon.grup([{ad:'Mavi Takım',puan:G.teamScores[0]},{ad:'Turuncu Takım',puan:G.teamScores[1]}]) : Sampiyon.bitir({ham:Math.min(1000,G.mode==='timed'?G.score/1.5:G.score),dogru:correct,yanlis:QUESTIONS_PER_GAME-correct});\n}")
ek('bilge-kurbaga/index.html', 'const C=x.mod==="antrenman"||x.mod==="zaman",A=x.oyuncular[0],M=m[0];',
   'const C=x.mod==="antrenman"||x.mod==="zaman",A=x.oyuncular[0],M=m[0];window.Sampiyon&&(()=>{const o=p=>({ham:600*Math.min(1,p.konum/x.k.hedef)+400*p.dogru/Math.max(1,p.soruSayisi),dogru:p.dogru,yanlis:p.yanlis});x.mod==="duello"?Sampiyon.grup(x.oyuncular.map(p=>({ad:p.ad||p.isim,puan:o(p).ham,dogru:p.dogru,yanlis:p.yanlis}))):Sampiyon.bitir(o(A))})();')
ek('bilgi-arenasi/index.html', 'sonucGoster(){this.durum=`sonuc`,this.oyunArayuzu(!1);let e=this.mac,t=e.kazanan();',
   'sonucGoster(){this.durum=`sonuc`,this.oyunArayuzu(!1);let e=this.mac,t=e.kazanan();' + B + 'this.mod===`antrenman`?{ham:e.toplam(0)}:[{ham:e.toplam(0)},{ham:e.toplam(1)}]);')
ek('bilgi-ekspresi-3d/js/oyun.js', "    $('ekranSonuc').hidden = false;\n    dunya.konfetiYagdir(260);", "    $('ekranSonuc').hidden = false;\n    if (window.Sampiyon) tek ? Sampiyon.bitir({ ham: 1000 * t0.dogru / Math.max(10, G.soruNo), dogru: t0.dogru, yanlis: t0.yanlis }) : Sampiyon.grup(tak.map(t => ({ ad: t.ad, puan: t.puan, dogru: t.dogru, yanlis: t.yanlis })));\n    dunya.konfetiYagdir(260);")
ek('bilgi-futbolu/js/oyun.js', "  function showResults(app, r) {\n", "  function showResults(app, r) {\n    if (window.Sampiyon) {\n      var sn = [0, 1].map(function (t) { return { ad: r.names[t], ham: 600 * r.knowledge[t] / Math.max(3, r.asked[t]) + (r.winner === t ? 400 : r.winner < 0 ? 200 : 0), dogru: r.knowledge[t], yanlis: r.asked[t] - r.knowledge[t] }; });\n      if (r.mode === 'class') Sampiyon.grup(sn.map(function (s) { return { ad: s.ad, puan: s.ham, dogru: s.dogru, yanlis: s.yanlis }; })); else Sampiyon.bitir(r.mode === 'cpu' ? sn[0] : sn);\n    }\n")
K = 'bilgi-kulesi/oyun.js'
ek(K, 'this["sonuc"+t]=s,t<4)', 'this["sonuc"+t]=s,' + B + '{ham:400+150*s.ilkDogru,dogru:s.ilkDogru,yanlis:4-s.ilkDogru}),t<4)')
ek(K, 'this.ui.kaleSonuc(t);return}', B + '{ham:(t.kazanildi?400:0)+600*t.ilkDogru/Math.max(1,t.soru),dogru:t.ilkDogru,yanlis:t.soru-t.ilkDogru}),this.ui.kaleSonuc(t);return}')
ek(K, 'this.ui.ormanSonuc({...t,', B + '{ham:(t.tamam?400:0)+120*Math.min(5,(t.tamamlanan||[]).length)}),this.ui.ormanSonuc({...t,')
ek(K, 'ilkDogru:e.ilkDogru,dusme:t.dusme,tekrar:t.tekrar.slice()}})}sonucGoster(){this.durum="sonuc";', 'ilkDogru:e.ilkDogru,dusme:t.dusme,tekrar:t.tekrar.slice()}})}sonucGoster(){this.durum="sonuc";window.Sampiyon&&this.bolum<5&&Sampiyon.bitir(this._sonucVeri().map(a=>({ham:(a.sure==null?0:400)+150*a.ilkDogru,dogru:a.ilkDogru,yanlis:4-a.ilkDogru})));')
ek(K, 'this.sonuc=t,this.sonuclar[6]=t,', 'this.sonuc=t,this.sonuclar[6]=t,' + B + 't.map(s=>({ham:(s.kazanildi?400:0)+600*s.ilkDogru/Math.max(1,s.soru),dogru:s.ilkDogru,yanlis:s.soru-s.ilkDogru}))),')
ek('bilgi-zuma/index.html', 'finish(e){if(this.ended)return;this.ended=!0;', 'finish(e){if(this.ended)return;this.ended=!0;' + B + '{ham:(e?500+(this.stats.livesLost?0:200):0)+300*this.stats.correct/Math.max(3,this.stats.correct+this.stats.wrong),dogru:this.stats.correct,yanlis:this.stats.wrong});')
for f in sorted(glob.glob('buyuk-risk/*/index.html') + glob.glob('buyuk-risk-klasik/*/index.html')):
    f = f.replace('\\', '/')
    a = 'var s = siralama(), n = s.length, ust'
    ek(f, a, 'window.Sampiyon && Sampiyon.grup(OYUN.takimlar.map(function (t, i) { var d = t.ist || t; return { ad: tAd(i), puan: t.puan, dogru: d.dogru, yanlis: d.yanlis }; }));\n    ' + a)
ek('can-dostum-3d/assets/index-XP_VzwQN.js', 'award:function(e){let t=t3;', 'award:function(e){let t=t3;if(window.Sampiyon&&[`feed`,`water`,`pet`,`play`].includes(e)){let t=window.__bakim??={};t[e]=(t[e]||0)+1,Sampiyon.ara({ham:200*Object.keys(t).length+40*Math.min(5,t.play||0)})}')
ek('cuval-yarisi/index.html', "    sahne.kursuKur(sirali); sahne.konfeti(160);\n", "    sahne.kursuKur(sirali); sahne.konfeti(160);\n    if (window.Sampiyon) {\n      const sn = sirali.filter(r => !r.ai).sort((a, b) => a.no - b.no).map(r => ({ ad: r.ad, ham: 600 * r.dogru / Math.max(3, r.dogru + r.yanlis) + ([400, 250, 150][r.yer - 1] || 0), dogru: r.dogru, yanlis: r.yanlis }));\n      if (G.mod === 'tek' || G.mod === 'ikili') Sampiyon.bitir(sn.length > 1 ? sn : sn[0]); else Sampiyon.grup(sn.map(s => ({ ad: s.ad, puan: s.ham, dogru: s.dogru, yanlis: s.yanlis })));\n    }\n")
ek('din-kulturu-testi/index.html', "  const toplam = G.sorular.length, oran = G.dogru / toplam;\n", "  const toplam = G.sorular.length, oran = G.dogru / toplam;\n  if (window.Sampiyon) Sampiyon.bitir({ ham: 1000 * G.dogru / Math.max(10, toplam), dogru: G.dogru, yanlis: G.yanlislar.length, sure: G.gecen / 1000 });\n")
for f, t, y in (('ucak', 'TOPLAM_SORU', 'durum.yanlisSayisi'), ('araba-yarisi', 'TOPLAM_SORU', None), ('kelime-bulma', 'TOPLAM_KELIME', None)):
    a = '    el.sonucMetni.textContent = "Skorun: " + durum.skor + " / " + %s;' % t
    ek('dini-ifadeler/js/%s.js' % f, a, a + '\n    if (window.Sampiyon) Sampiyon.bitir({ ham: 1000 * durum.skor / %s, dogru: durum.skor, yanlis: %s });' % (t, y or t + ' - durum.skor'))
T = 'dkab-turbo-pro/index.html'
ek(T, 'let r=t.cfg.theme,i=t.cfg.aiRoster;if(n.tournament)', 'let r=t.cfg.theme,i=t.cfg.aiRoster;window.Sampiyon&&(()=>{let t=e.filter(e=>e.isHuman).sort((e,t)=>e.playerIndex-t.playerIndex).map(t=>({ad:t.name,ham:(e.length>1&&n.mode!==`antrenman`?[500,400,300,200][t.place-1]||100:100)+500*t.correct/Math.max(3,t.asked),dogru:t.correct,yanlis:t.asked-t.correct}));n.mode===`takim`?Sampiyon.grup(t.map(e=>({ad:e.ad,puan:e.ham,dogru:e.dogru,yanlis:e.yanlis}))):Sampiyon.bitir(t)})();if(n.tournament)')
ek(T, 'let t=e.teams.slice().sort((e,t)=>t.score-e.score);this.ceremony', 'let t=e.teams.slice().sort((e,t)=>t.score-e.score);' + S + 'grup(t.map(e=>({ad:e.name,puan:e.score,dogru:e.correct,yanlis:e.asked-e.correct})));this.ceremony')
ek('fikih-arenasi/index.html', " const g=current().game,levels=", " window.Sampiyon&&Sampiyon.grup(current().game.names.map((ad,i)=>({ad,puan:current().game.points[i]})))\n const g=current().game,levels=")
ek('fikih-yarismasi/index.html', '  $("kupa").innerHTML = KUPA_SVG;\n', '  $("kupa").innerHTML = KUPA_SVG;\n  if (window.Sampiyon) Sampiyon.grup(Y.gruplar.map(function(g, i){ var c = Y.gecmis.filter(function(x){ return x.grup === i; }); return { ad: g.ad, puan: g.puan, dogru: c.filter(function(x){ return x.puan > 0; }).length, yanlis: c.filter(function(x){ return x.puan <= 0; }).length }; }));\n')
ek('hadis-tamamlama/index.html', "  document.getElementById('finTotal').textContent=tot;", "  document.getElementById('finTotal').textContent=tot;\n  if(window.Sampiyon) Sampiyon.grup(gScores.map((p,i)=>({ad:gNames[i],puan:p})));")
ek('ilim-yolculugu/index.html', "  updateBest(score);", "  if (window.Sampiyon) Sampiyon.bitir({ ham: score, dogru: correctCnt });  updateBest(score);")
ek('ilim-yolculugu/index.html', '</head>', '<script defer src="../sampiyon.js"></script>\n</head>')
I = 'istanbul-kartallari-3d/oyun/oyun.js'
ek(I, 'this.menu.sonuc(r,e,n,', B + 't.length>1?t.map(e=>({ham:e.puan,dogru:e.dogru,yanlis:e.yanlis})):{ham:t[0].puan,dogru:t[0].dogru,yanlis:t[0].yanlis}),this.menu.sonuc(r,e,n,')
ek(I, 'this.menu.sonuc(this.modAd,n,r,', B + 'e.length>1?e.map(e=>({ham:e.puan,dogru:e.dogru,yanlis:e.yanlis})):{ham:e[0].puan,dogru:e[0].dogru,yanlis:e[0].yanlis}),this.menu.sonuc(this.modAd,n,r,')
ek('kelime-kasifleri/js/oyun.js', '  const [bir, iki] = tur.puanlar;\n', '  const [bir, iki] = tur.puanlar;\n  if (window.Sampiyon) {\n    const dogru = o => tur.kayitlar.filter((k, i) => k.dogru && (o < 0 || i % 2 === o)).length, n = tur.gorevler.length;\n    Sampiyon.bitir(yaris ? [0, 1].map(o => ({ ham: 1000 * tur.puanlar[o] / Math.max(6, n), dogru: dogru(o), yanlis: Math.round(n / 2) - dogru(o) })) :\n      { ham: 1000 * dogru(-1) / Math.max(5, n), dogru: dogru(-1), yanlis: n - dogru(-1) });\n  }\n')
ek('pervane-son-hat/index.html', " let diff=players[0].stats.score-(players[1]?.stats.score||0)", " if(window.Sampiyon){const sn=players.map(p=>({ham:p.stats.score,dogru:p.stats.right,yanlis:p.stats.answers-p.stats.right}));Sampiyon.bitir(mode==1?sn[0]:sn)}\n let diff=players[0].stats.score-(players[1]?.stats.score||0)")
# Unity (Sehri Kurtar) ve Godot (Yengec): index.html icinde dosyaIzle ile kayit dosyasi izlenir; elle eklendi.
sys.exit(H)
