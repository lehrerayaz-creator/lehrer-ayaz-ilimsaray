/*
 * Girdi: klavye (iki oyuncu) ve dokunmatik sanal kontroller (Pointer Events, çoklu dokunma).
 * Kaynaklar: k1 (WASD F G H), k2 (yön tuşları K L J), kx (Boşluk/Enter: penaltı), t1, t2 (dokunmatik).
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  var KEYMAP = {
    KeyW: ['k1', 'up'], KeyS: ['k1', 'down'], KeyA: ['k1', 'left'], KeyD: ['k1', 'right'],
    KeyF: ['k1', 'pass'], KeyG: ['k1', 'shoot'], KeyH: ['k1', 'sprint'],
    ArrowUp: ['k2', 'up'], ArrowDown: ['k2', 'down'], ArrowLeft: ['k2', 'left'], ArrowRight: ['k2', 'right'],
    KeyK: ['k2', 'pass'], KeyL: ['k2', 'shoot'], KeyJ: ['k2', 'sprint'],
    Space: ['kx', 'shoot'], Enter: ['kx', 'shoot'], NumpadEnter: ['kx', 'shoot']
  };

  function blank() {
    return { up: false, down: false, left: false, right: false, x: 0, y: 0,
      pass: false, shoot: false, sprint: false, passDown: 0, shootDown: 0, shootUp: 0,
      shootT0: 0, shootT1: 0 };   // şut tuşunun gerçek basılma/bırakılma anı (ms)
  }

  var Input = {
    src: { k1: blank(), k2: blank(), kx: blank(), t1: blank(), t2: blank() },
    enabled: true,
    onCommand: null,     // function(code, event) -> true ise tuş tüketildi
    touchEl: null,
    layout: 'none',
    inited: false,
    pointers: {}
  };

  /* Olayın gerçekleştiği an (ms, performance.now saatiyle). Sayfa meşgulken olay geç işlense de basışın gerçek
     anını verir; zaman damgası yoksa ya da farklı saat kullanılıyorsa şimdiki zamana düşer. */
  function evTime(e) {
    var n = root.performance ? root.performance.now() : Date.now();
    var t = e && e.timeStamp;
    return (t > 0 && t <= n + 1 && n - t < 10000) ? t : n;
  }

  function isTyping(e) {
    var t = e.target;
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }

  Input.init = function () {
    if (this.inited) return;
    this.inited = true;
    var self = this;
    root.addEventListener('keydown', function (e) {
      if (isTyping(e)) return;
      if (self.onCommand && self.onCommand(e.code, e)) { e.preventDefault(); return; }
      var m = KEYMAP[e.code];
      if (!m) return;
      e.preventDefault();
      if (!self.enabled) return;
      var s = self.src[m[0]];
      if (!s[m[1]] && !e.repeat) {
        if (m[1] === 'pass') s.passDown++;
        if (m[1] === 'shoot') { s.shootDown++; s.shootT0 = evTime(e); s.shootT1 = 0; }
      }
      s[m[1]] = true;
    });
    root.addEventListener('keyup', function (e) {
      var m = KEYMAP[e.code];
      if (!m) return;
      var s = self.src[m[0]];
      if (m[1] === 'shoot' && s.shoot && self.enabled) { s.shootUp++; s.shootT1 = evTime(e); }
      s[m[1]] = false;
    });
  };

  Input.setEnabled = function (b) {
    this.enabled = !!b;
    this.clearAll();
  };

  /* Basılı tuşları ve dokunmaları temizler (odak kaybı, soru ekranı, yeniden başlatma) */
  Input.clearAll = function () {
    for (var k in this.src) if (this.src.hasOwnProperty(k)) this.src[k] = blank();
    if (this.touchEl) {
      var knobs = this.touchEl.querySelectorAll('.knob');
      for (var i = 0; i < knobs.length; i++) knobs[i].style.transform = 'translate(-50%,-50%)';
      var btns = this.touchEl.querySelectorAll('.tbtn.on');
      for (i = 0; i < btns.length; i++) btns[i].classList.remove('on');
      var joys = this.touchEl.querySelectorAll('.joy');
      for (i = 0; i < joys.length; i++) joys[i].style.left = joys[i].style.top = '';
    }
    this.pointers = {};
  };

  /* Verilen kaynakları birleştirir; tek seferlik basışları tüketir. */
  Input.read = function (list) {
    var out = { x: 0, y: 0, sprint: false, pass: false, shootDown: false, shootUp: false, shootHeld: false, shootHold: null, any: false };
    if (!this.enabled) return out;
    var tNow = (root.performance ? root.performance.now() : Date.now());
    for (var i = 0; i < list.length; i++) {
      var s = this.src[list[i]];
      if (!s) continue;
      var x = s.x + (s.right ? 1 : 0) - (s.left ? 1 : 0);
      var y = s.y + (s.down ? 1 : 0) - (s.up ? 1 : 0);
      out.x += x; out.y += y;
      out.sprint = out.sprint || s.sprint;
      out.shootHeld = out.shootHeld || s.shoot;
      if (s.passDown) { out.pass = true; s.passDown = 0; }
      if (s.shootDown) { out.shootDown = true; s.shootDown = 0; }
      // şut gücü için gerçek basılı tutma süresi (sn): kare hızından bağımsızdır
      if (s.shootT0 && (s.shoot || s.shootUp)) {
        var hold = ((s.shoot ? tNow : (s.shootT1 || tNow)) - s.shootT0) / 1000;
        out.shootHold = Math.max(out.shootHold || 0, hold);
      }
      if (s.shootUp) { out.shootUp = true; s.shootUp = 0; }
    }
    var m = Math.sqrt(out.x * out.x + out.y * out.y);
    if (m > 1) { out.x /= m; out.y /= m; }
    out.any = m > 0.15 || out.pass || out.shootDown;
    return out;
  };

  /* ---------------- dokunmatik ---------------- */
  Input.buildTouch = function (container, layout, colors, labels) {
    var sig = layout + '|' + JSON.stringify(colors || null) + '|' + JSON.stringify(labels || null);
    if (this.touchEl === container && this.layoutSig === sig) {
      this.clearAll();
      return;
    }
    this.layoutSig = sig;
    this.touchEl = container;
    this.layout = layout;
    container.innerHTML = '';
    container.className = 'touch layout-' + layout;
    this.clearAll();
    if (layout === 'none') return;
    var self = this;
    colors = colors || ['#ffe14d', '#5ce1ff'];
    labels = labels || ['', ''];
    function addCluster(srcName, side, color, label, compact) {
      var wrap = document.createElement('div');
      wrap.className = 'cluster ' + side + (compact ? ' compact' : '');
      wrap.style.setProperty('--tc', color);
      var zone = document.createElement('div');
      zone.className = 'joy-zone';
      var joy = document.createElement('div'); joy.className = 'joy';
      var knob = document.createElement('div'); knob.className = 'knob';
      joy.appendChild(knob); zone.appendChild(joy);
      if (label) { var lb = document.createElement('div'); lb.className = 'cluster-label'; lb.textContent = label; zone.appendChild(lb); }
      var btns = document.createElement('div'); btns.className = 'tbtns';
      [['shoot', 'ŞUT'], ['pass', 'PAS'], ['sprint', 'HIZ']].forEach(function (b) {
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'tbtn tbtn-' + b[0];
        el.textContent = b[1];
        el.setAttribute('aria-label', b[1]);
        self.bindButton(el, srcName, b[0]);
        btns.appendChild(el);
      });
      self.bindJoystick(zone, joy, knob, srcName);
      if (side === 'right') { wrap.appendChild(btns); wrap.appendChild(zone); }
      else { wrap.appendChild(zone); wrap.appendChild(btns); }
      container.appendChild(wrap);
    }
    if (layout === 'single') addCluster('t1', 'left', colors[0], labels[0], false);
    else if (layout === 'dual') { addCluster('t1', 'left', colors[0], labels[0], true); addCluster('t2', 'right', colors[1], labels[1], true); }
    else if (layout === 'penalty') {
      var pb = document.createElement('button');
      pb.type = 'button';
      pb.className = 'tbtn tbtn-big';
      pb.textContent = 'ŞUT!';
      this.bindButton(pb, 't1', 'shoot');
      container.appendChild(pb);
    }
  };

  Input.bindButton = function (el, srcName, key) {
    var self = this;
    function down(e) {
      e.preventDefault();
      if (DK.Sound) DK.Sound.unlock();
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* yok */ }
      if (!self.enabled) return;
      var s = self.src[srcName];
      if (!s[key]) { if (key === 'pass') s.passDown++; if (key === 'shoot') { s.shootDown++; s.shootT0 = evTime(e); s.shootT1 = 0; } }
      s[key] = true;
      el.classList.add('on');
    }
    function up(e) {
      e.preventDefault();
      var s = self.src[srcName];
      if (key === 'shoot' && s.shoot && self.enabled) { s.shootUp++; s.shootT1 = evTime(e); }
      s[key] = false;
      el.classList.remove('on');
    }
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', function (e) { if (self.src[srcName][key]) up(e); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  };

  Input.bindJoystick = function (zone, joy, knob, srcName) {
    var self = this, active = null, cx = 0, cy = 0, rad = 60;
    function setKnob(dx, dy) { knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))'; }
    zone.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (DK.Sound) DK.Sound.unlock();
      if (active !== null) return;
      active = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch (er) { /* yok */ }
      var zr = zone.getBoundingClientRect();
      var jr = joy.getBoundingClientRect();
      if (!zr.width || !jr.width) { active = null; return; }   // sayfadan ayrılmış öğe
      rad = jr.width * 0.42;
      // yüzen joystick: dokunulan yere taşınır
      var px = Math.max(jr.width / 2, Math.min(zr.width - jr.width / 2, e.clientX - zr.left));
      var py = Math.max(jr.height / 2, Math.min(zr.height - jr.height / 2, e.clientY - zr.top));
      joy.style.left = px + 'px'; joy.style.top = py + 'px';
      cx = zr.left + px; cy = zr.top + py;
      move(e);
    });
    function move(e) {
      if (e.pointerId !== active) return;
      e.preventDefault();
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > rad) { dx *= rad / d; dy *= rad / d; }
      setKnob(dx, dy);
      if (!self.enabled) return;
      var s = self.src[srcName];
      var nx = dx / rad, ny = dy / rad, m = Math.sqrt(nx * nx + ny * ny);
      if (!isFinite(m) || m < 0.18) { s.x = 0; s.y = 0; }
      else { s.x = nx; s.y = ny; }
    }
    function end(e) {
      if (e.pointerId !== active) return;
      active = null;
      setKnob(0, 0);
      joy.style.left = ''; joy.style.top = '';
      var s = self.src[srcName]; s.x = 0; s.y = 0;
    }
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  };

  DK.Input = Input;
})(window);
