/*
 * Sesler
 * - Gerçek kayıtlar (ses/LISANSLAR.md): hakem düdüğü (CC0), top vuruşu (CC BY-SA 3.0),
 *   stadyum tribünü (CC BY 4.0). Kayıtlar js/motor/ses-kayitlari.js içine gömülüdür; file:// altında da çalışır.
 * - Sentezlenmiş sesler (Web Audio): ağ hışırtısı, direk tınlaması, soru cevabı tonları ve
 *   kayıt çözülemezse yedek düdük/vuruş. Bunlar gerçek kayıt değildir.
 * - Sesler ilk kullanıcı etkileşiminden sonra başlar. Tribün ambiyansı yalnızca oyun akarken, düşük seste çalar.
 * - Efektler (master) ve tribün (crowd kanalı) ayrı ses düzeyine sahiptir; tribün konuşmayı bastırmaz.
 * - Tezahürat yalnızca golde bir kez çalar (3 farklı kayıttan biri). Kurtarışta seyirci sesi yoktur; direkte
 *   seyrek ve kısık bir "ahh" tepkisi vardır.
 * - Ambiyans: 22,5 sn'lik dikişsiz tek döngü, alçak geçiren süzgeçle uzak ve düşük sesli bir uğultu.
 *   (Önceki sürümde 10 sn'lik, sönen bir tezahürat parçası iki kopya hâlinde ve salınımla döngüye alınmıştı;
 *   her döngüde kabaran "vaav" sesi bundan geliyordu.)
 * - Tribün kanalındaki bütün kaynaklar kayıt altında tutulur; duraklatmada, soru ekranında, ana menüde ve
 *   sonuç ekranında hush() ile susturulur. Yeniden başlatmada kaynaklar çoğalmaz.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  var Sound = {
    ctx: null, master: null, noise: null, buffers: {}, decoding: false,
    enabled: true, volume: 0.7, unlocked: false, available: true, last: {},
    amb: null, ambGain: null, ambWanted: false, crowd: null, ambVolume: 0.35, lastPick: {}, live: []
  };

  /* Ses motorunu askıda (suspended) kurar ve kayıtları çözer. AudioContext oluşturmak Windows/Android'de ana iş
     parçacığını ~0,4 sn durdurabiliyor; bu iş sayfa açılırken yapılır ki maçtaki ilk tuş/dokunuşta donma olmasın.
     Kullanıcı hareketi gelince unlock() yalnızca resume() çağırır. */
  Sound.prepare = function () {
    if (this.ctx || !this.available) return;
    this.unlock(true);
  };

  Sound.unlock = function (onlyPrepare) {
    if (!this.available) return;
    try {
      if (!this.ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) { this.available = false; return; }
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.crowd = this.ctx.createGain();
        this.crowd.connect(this.ctx.destination);
        this.applyVolume();
        var len = this.ctx.sampleRate * 2;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var d = this.noise.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.decodeRecordings();
      }
      if (onlyPrepare === true) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.unlocked = true;
    } catch (e) { this.available = false; }
  };

  Sound.decodeRecordings = function () {
    var rec = DK.SES_KAYITLARI, self = this;
    if (!rec || this.decoding) return;
    this.decoding = true;
    Object.keys(rec).forEach(function (name) {
      try {
        var b64 = rec[name].split(',')[1], bin = atob(b64), buf = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        var done = function (ab) { self.buffers[name] = ab; if (name === 'tribun-ambiyans' && self.ambWanted) self.ambience(true); };
        var p = self.ctx.decodeAudioData(buf.buffer, done, function () { /* yedek sentez kullanılır */ });
        if (p && p.catch) p.catch(function () { });
      } catch (e) { /* yedek sentez kullanılır */ }
    });
  };

  Sound.applyVolume = function () {
    if (this.master) this.master.gain.value = this.enabled ? this.volume * 0.9 : 0;
    if (this.crowd) this.crowd.gain.value = this.enabled ? this.ambVolume * 0.9 : 0;
  };
  Sound.setEnabled = function (b) { this.enabled = !!b; this.applyVolume(); };
  Sound.setVolume = function (v) { this.volume = Math.max(0, Math.min(1, v)); this.applyVolume(); };
  Sound.setAmbienceVolume = function (v) { this.ambVolume = Math.max(0, Math.min(1, v == null ? 0.5 : v)); this.applyVolume(); };
  /* Aynı kayıt üst üste gelmesin: listeden bir öncekinden farklı olanı seçer */
  Sound.pick = function (key, names) {
    var self = this, ok = names.filter(function (n) { return self.buffers[n]; });
    if (!ok.length) return null;
    var c = ok.filter(function (n) { return n !== self.lastPick[key]; });
    var list = c.length ? c : ok, n = list[Math.floor(Math.random() * list.length)];
    this.lastPick[key] = n;
    return n;
  };
  Sound.ready = function () { return this.ctx && this.unlocked && this.enabled && this.ctx.state === 'running'; };

  Sound.env = function (g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };
  Sound.noiseSrc = function () { var s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; return s; };
  Sound.throttle = function (name, gap) {
    var now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < gap) return false;
    this.last[name] = now; return true;
  };

  /* Kayıt çalar: gain, hız, gecikme, süre sınırı (yumuşak bitiş) */
  Sound.rec = function (name, gain, rate, delay, maxDur, bus, lowpass) {
    var buf = name && this.buffers[name];
    if (!buf) return false;
    var c = this.ctx, t = c.currentTime + (delay || 0);
    var src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; src.playbackRate.value = rate || 1;
    g.gain.value = gain == null ? 1 : gain;
    if (lowpass) { var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lowpass; src.connect(lp); lp.connect(g); }
    else src.connect(g);
    g.connect(bus || this.master);
    src.start(t);
    if (bus && bus === this.crowd) this.track(src, g);
    if (maxDur && maxDur < buf.duration) {
      g.gain.setValueAtTime(g.gain.value, t + maxDur - 0.25);
      g.gain.linearRampToValueAtTime(0.0001, t + maxDur);
      src.stop(t + maxDur + 0.05);
    }
    return true;
  };

  /* Tribün kaynaklarını izler; biten kaynak listeden düşer */
  Sound.track = function (src, g) {
    var live = this.live, item = { src: src, g: g };
    live.push(item);
    src.onended = function () { var i = live.indexOf(item); if (i >= 0) live.splice(i, 1); };
  };
  /* Maç sesini sustur: tribün tepkileri ve ambiyans kısa geçişle durur (duraklatma, soru, menü, sonuç) */
  Sound.hush = function () {
    if (!this.ctx) { this.ambWanted = false; return; }
    var t = this.ctx.currentTime;
    this.live.slice().forEach(function (it) {
      try { it.g.gain.cancelScheduledValues(t); it.g.gain.setValueAtTime(it.g.gain.value, t); it.g.gain.linearRampToValueAtTime(0.0001, t + 0.25); it.src.stop(t + 0.3); } catch (e) { /* zaten durmuş */ }
    });
    this.live.length = 0;
    this.ambience(false);
  };
  Sound.activeCount = function () { return this.live.length + (this.amb ? 1 : 0); };

  Sound.play = function (name, opt) {
    if (!this.ready()) return;
    opt = opt || {};
    try { if (this['s_' + name]) this['s_' + name](opt); } catch (e) { /* ses hatası oyunu durdurmaz */ }
  };

  /* ---------- düdük ---------- */
  Sound.s_whistle = function (opt) {
    if (!this.throttle('whistle', 0.25)) return;
    var len = opt.len || 'short';
    if (this.buffers['duduk-kisa']) {
      if (len === 'final') { this.rec('duduk-kisa', 0.42); this.rec('duduk-kisa', 0.42, 1, 0.42); this.rec('duduk-uzun', 0.45, 1, 0.84); }
      else if (len === 'long') { this.rec('duduk-kisa', 0.42); this.rec('duduk-uzun', 0.45, 1, 0.42); }
      else this.rec('duduk-kisa', 0.4);
      return;
    }
    this.synthWhistle(len);
  };
  Sound.synthWhistle = function (len) {
    var c = this.ctx, t = c.currentTime, self = this;
    var pattern = len === 'final' ? [[0, 0.32], [0.42, 0.32], [0.84, 0.9]] : len === 'long' ? [[0, 0.3], [0.4, 0.85]] : [[0, 0.32]];
    pattern.forEach(function (p) {
      var st = t + p[0], du = p[1];
      var o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = 2650; lfo.frequency.value = 38; lg.gain.value = 90;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.16, st + 0.02);
      g.gain.setValueAtTime(0.16, st + du - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, st + du);
      o.connect(g); g.connect(self.master);
      o.start(st); lfo.start(st); o.stop(st + du + 0.05); lfo.stop(st + du + 0.05);
    });
  };

  /* ---------- top vuruşu: kayıt; güce göre ses ve hız ---------- */
  Sound.s_kick = function (opt) {
    if (!this.throttle('kick', 0.06)) return;
    var p = opt.power == null ? 0.5 : opt.power;
    // güçlü vuruş: tam kayıt; pas ve dokunuş: kısa kayıt, yumuşak (alçak geçiren süzgeç); her vuruşta hafif ton farkı
    var jit = 0.97 + Math.random() * 0.06;
    if (opt.kind === 'shot' && this.rec('top-vurus', 0.3 + p * 0.4, (0.9 + (1 - p) * 0.2) * jit, 0, 0.3)) return;
    if (this.rec(this.buffers['top-vurus-kisa'] ? 'top-vurus-kisa' : 'top-vurus', 0.16 + p * 0.24, (0.97 + (1 - p) * 0.2) * jit, 0, 0.17, null, 1500 + p * 3000)) return;
    var c = this.ctx, t = c.currentTime;
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140 + p * 40, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(g, t, 0.004, 0.25 + p * 0.35, 0.14);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.16);
  };

  /* ---------- ağ hışırtısı (sentez) ---------- */
  Sound.s_net = function () {
    var c = this.ctx, t = c.currentTime;
    var n = this.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(700, t + 0.35); bp.Q.value = 0.9;
    this.env(g, t, 0.01, 0.18, 0.4);
    n.connect(bp); bp.connect(g); g.connect(this.master); n.start(t); n.stop(t + 0.45);
  };

  /* ---------- direk (sentez tınlama) + tribün ---------- */
  Sound.s_post = function () {
    if (!this.throttle('post', 0.3)) return;
    var c = this.ctx, t = c.currentTime, self = this;
    [523, 1307, 2210, 3170].forEach(function (f, i) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      self.env(g, t, 0.003, 0.16 / (i + 1), 0.7 - i * 0.12);
      o.connect(g); g.connect(self.master); o.start(t); o.stop(t + 0.75);
    });
    if (this.throttle('ahh', 12)) this.rec('tribun-ahh', 0.35, 1, 0.05, 1.8, this.crowd);
  };

  Sound.crowdSynth = function (dur, peak, freq) {
    var c = this.ctx, t = c.currentTime;
    var n = this.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = freq || 700; bp.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.35, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(this.crowd || this.master); n.start(t); n.stop(t + dur + 0.05);
    if (this.crowd) this.track(n, g);
    return true;
  };

  Sound.s_goal = function () {
    if (!this.throttle('goal', 4)) return;   // aynı gol için ikinci kez çalmaz
    this.s_net();
    // önceki tribün tepkileri susar, tezahürat tek başına çalar
    var t = this.ctx.currentTime;
    this.live.slice().forEach(function (it) { try { it.g.gain.setValueAtTime(it.g.gain.value, t); it.g.gain.linearRampToValueAtTime(0.0001, t + 0.15); it.src.stop(t + 0.2); } catch (e) { /* */ } });
    this.rec(this.pick('gol', ['tribun-gol', 'tribun-gol-2', 'tribun-gol-3']), 0.75, 1, 0, 4.2, this.crowd) || this.crowdSynth(2.5, 0.22, 900);
  };
  /* kurtarış: seyirci sesi çalınmaz (sık olduğu için tekrar eden bağırışa dönüşüyordu) */
  Sound.s_save = function () { };
  Sound.s_applause = function () { if (this.throttle('applause', 8)) this.rec('alkis', 0.45, 1, 0, 4.0, this.crowd); };

  /* ---------- tribün ambiyansı (düşük seste, yalnızca oyun akarken) ---------- */
  Sound.ambience = function (on) {
    this.ambWanted = !!on;
    if (!this.ctx || !this.unlocked) return;
    var c = this.ctx, t = c.currentTime;
    if (on && !this.amb && this.buffers['tribun-ambiyans']) {
      // tek kaynak, dikişsiz döngü, uzak tribün uğultusu: alçak geçiren süzgeç ve düşük kazanç
      var src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
      src.buffer = this.buffers['tribun-ambiyans']; src.loop = true;
      lp.type = 'lowpass'; lp.frequency.value = 1700; lp.Q.value = 0.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 1.5);
      src.connect(lp); lp.connect(g); g.connect(this.crowd || this.master);
      src.start(t, Math.random() * 10);
      this.amb = src; this.ambGain = g;
    } else if (!on && this.amb) {
      var gg = this.ambGain, s2 = this.amb;
      gg.gain.cancelScheduledValues(t); gg.gain.setValueAtTime(gg.gain.value, t); gg.gain.linearRampToValueAtTime(0.0001, t + 0.4);
      s2.stop(t + 0.45);
      this.amb = null; this.ambGain = null;
    }
  };

  /* ---------- arayüz tonları (sentez) ---------- */
  Sound.s_correct = function () {
    var c = this.ctx, t = c.currentTime, self = this;
    [[660, 0], [880, 0.12], [1046, 0.24]].forEach(function (n) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = n[0];
      self.env(g, t + n[1], 0.01, 0.16, 0.35);
      o.connect(g); g.connect(self.master); o.start(t + n[1]); o.stop(t + n[1] + 0.4);
    });
  };
  Sound.s_wrong = function () {
    var c = this.ctx, t = c.currentTime, self = this;
    [[330, 0], [262, 0.18]].forEach(function (n) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = n[0];
      self.env(g, t + n[1], 0.01, 0.14, 0.38);
      o.connect(g); g.connect(self.master); o.start(t + n[1]); o.stop(t + n[1] + 0.42);
    });
  };
  Sound.s_click = function () {
    if (!this.throttle('click', 0.05)) return;
    var c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = 900;
    this.env(g, t, 0.002, 0.06, 0.06);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.08);
  };

  DK.Sound = Sound;
})(window);
