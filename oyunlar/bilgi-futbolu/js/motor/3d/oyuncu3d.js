/*
 * DKAB360 Bilgi Futbolu — 3D futbolcu (iskeletli model, forma gölgelendiricisi, animasyon katmanları)
 *
 * Model: Microsoft Rocketbox kütüphanesinden iki gerçekçi futbolcu (MIT lisansı). 29.11.2026'dan beri Blender'da kurulur
 * (araclar/blender/betikler/futbolcu-kur.py, kaynak modeller/kaynak/blender/oyuncu-a|b.blend): özgün ağ ve ağırlıklar
 * kendi A duruşunda oyunun iskeletine (Quaternius UAL adları, 53 kemik) bağlanır; bekleme, yürüyüş, koşu ve sprint CMU
 * hareket yakalama kayıtlarından üretilip Blender IK kısıtlarıyla ayak basışı düzeltilerek anahtarlara işlenir (bake).
 * Parmakların gevşek kıvrımı düğümlerin varsayılan pozudur. Dünya hareketini yalnızca oyun motoru yürütür: kliplerde
 * ileri kök hareketi yoktur (yerinde döngüler), oynatma hızı yer hızına GLB'deki adım uzunluğuyla eşlenir.
 * Forma: dokudaki forma/şort/tozluk bölgeleri maske dokusuyla takım rengine boyanır (kumaş kırışıklığı korunur);
 * ten ve saç rengi de maskelerle değiştirilir. İki temel model × ten × saç × boy ile oyuncular çeşitlenir.
 *
 * Model uzayı: +Y yukarı, +Z ileri (yüz), +X modelin sol tarafı ("L" kemikleri). Boy 1,83 m.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};
  var T = root.THREE;
  if (!T) return;
  var F = DK.FIELD;

  var SKINS = ['#f1c9a5', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#d1a074', '#a8754f', '#e8b98f'];
  var HAIRS = ['#1b1410', '#2b1d14', '#3b2a1e', '#4a3423', '#0e0e0e', '#6b4a2b', '#2a2a2a', '#7a5a35'];
  DK.SKINS3D = SKINS; DK.HAIRS3D = HAIRS;

  /* Animasyonların doğal ilerleme mesafesi (metre/döngü). Ayak kaymasını önlemek için oynatma hızı
     oyuncunun gerçek hızına göre ayarlanır. Değerler testler/model-analiz.html ve ayak kayması testiyle ölçüldü. */
  /* Döngü başına yer adımı (m). Oyun içinde kilit kapalıyken yere değen parmağın dünya hızını en aza indiren değerler
     (2026-11-15, kalça düzeltmeli klipler; walk 1,3 / jog 5 / sprint 8 m/sn taraması). Eski değerler (0,9 / 4,26 / 3,02)
     ayak-kaymasi.html'in bilek ortalamasından geliyordu; parmağın yerde süpürülmesini göremiyordu ve sprintte basan parmak
     ~6,8 m/sn kayıyordu. */
  var STRIDE = { walk: 1.5, jog: 5.4, sprint: 5.5 };
  DK.STRIDE3D = STRIDE;

  var B = {   // kemik adları (three.js adlardaki noktaları siler)
    hips: 'DEF-hips', sp1: 'DEF-spine001', sp2: 'DEF-spine002', sp3: 'DEF-spine003', neck: 'DEF-neck', head: 'DEF-head',
    shL: 'DEF-shoulderL', uaL: 'DEF-upper_armL', faL: 'DEF-forearmL', hdL: 'DEF-handL',
    shR: 'DEF-shoulderR', uaR: 'DEF-upper_armR', faR: 'DEF-forearmR', hdR: 'DEF-handR',
    thL: 'DEF-thighL', snL: 'DEF-shinL', ftL: 'DEF-footL', toL: 'DEF-toeL',
    thR: 'DEF-thighR', snR: 'DEF-shinR', ftR: 'DEF-footR', toR: 'DEF-toeR'
  };
  /* Hareket yakalama vuruşları: klip süresi 0,6 sn, temas 0,2 sn'de (araclar/gercekci-model-hazirla.mjs) */
  var KICK_CLIPS = { Kick_Shot_R: 1, Kick_Shot_L: 1, Kick_Pass_R: 1, Kick_Pass_L: 1 };
  var KICK_CLIP_TC = 0.2;
  var CLIPS = { idle: 'Idle_Loop', walk: 'Walk_Loop', jog: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', crouch: 'Crouch_Idle_Loop',
    dance: 'Dance_Loop', fall: 'Death01', sit: 'Sitting_Idle_Loop', talk: 'Idle_Talking_Loop', hit: 'Hit_Chest' };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function angDiff(a, b) { var d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  /* El ve parmak köşe noktaları (kaleci eldiveni için): baskın kemik el/parmak ise 1 */
  function addHandAttr(mesh) {
    var g = mesh.geometry;
    if (g.attributes.aHand) return;
    var si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = mesh.skeleton.bones, n = si.count;
    var a = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var best = 0, bw = -1;
      for (var k = 0; k < 4; k++) { var w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      a[i] = /hand|f_|thumb/.test(bones[best].name) ? 1 : 0;
    }
    g.setAttribute('aHand', new T.BufferAttribute(a, 1));
  }

  /* ---------------- numara dokusu (0–9 rakamları) ---------------- */
  function makeDigitTexture() {
    var c = document.createElement('canvas'); c.width = 640; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 640, 128);
    g.font = '800 104px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var d = 0; d < 10; d++) {
      g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeText(String(d), d * 64 + 32, 68);
      g.fillStyle = '#fff'; g.fillText(String(d), d * 64 + 32, 68);
    }
    var t = new T.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true;
    return t;
  }

  /* Gövde: forma/şort/tozluk maskesi (R/G/B), ten (R) ve şerit (G) maskesi; numara bind duruşundaki konuma göre çizilir. */
  var BODY_FRAG = [
    '#ifdef USE_MAP',
    '  vec3 base = texture2D( map, vMapUv ).rgb;',
    '  vec4 mk = texture2D( uMask, vMapUv );',
    '  vec2 st = texture2D( uSkinMask, vMapUv ).rg;',
    '  float skm = st.r;',
    '  float ksum = mk.r + mk.g + mk.b, kw = clamp( ksum, 0.0, 1.0 );',
    '  vec3 shirt = uC[0];',
    '  if ( uStripe > 0.5 && mod( floor( ( vBP.x + 0.6 ) / 0.07 ), 2.0 ) > 0.5 ) shirt = uC[8];',
    '  if ( uNum.x > 0.5 && vBN.z < -0.2 && vBP.y > 1.06 && vBP.y < 1.37 && abs( vBP.x ) < 0.15 ) {',
    '    vec2 uv = vec2( ( 0.15 - vBP.x ) / 0.30, ( vBP.y - 1.06 ) / 0.31 );',
    '    float dg = uNum.y; vec2 du = vec2( ( uv.x - 0.25 ) / 0.5, uv.y );',
    '    if ( uNum.x > 1.5 ) { if ( uv.x < 0.5 ) { du = vec2( uv.x / 0.5, uv.y ); } else { du = vec2( ( uv.x - 0.5 ) / 0.5, uv.y ); dg = uNum.z; } }',
    '    if ( du.x > 0.04 && du.x < 0.96 && du.y > 0.03 && du.y < 0.97 ) { float a = texture2D( uNumTex, vec2( ( dg + du.x ) / 10.0, du.y ) ).a; shirt = mix( shirt, uNumCol, a ); }',
    '  }',
    '  vec3 kc = ( shirt * mk.r + uC[1] * mk.g + uC[2] * mk.b ) / max( ksum, 0.001 );',
    '  kc = mix( kc, uC[7], st.g );',
    '  float det = clamp( base.g / 0.578, 0.6, 1.3 );',
    '  vec3 c = mix( base, kc * det, kw );',
    '  c = mix( c, c * uSkinK, skm * ( 1.0 - kw ) );',
    '  float lb = dot( base, vec3( 0.2126, 0.7152, 0.0722 ) );',
    '  c = mix( c, uC[6] * ( 0.72 + 0.6 * lb ), vHand * uGlove );',
    '  diffuseColor.rgb *= c;',
    '#endif'
  ].join('\n');
  /* Baş: saç (R) ve ten (G) maskesi; saç rengi parlaklık korunarak değiştirilir */
  var HEAD_FRAG = [
    '#ifdef USE_MAP',
    '  vec4 tx = texture2D( map, vMapUv );',
    '  vec3 base = tx.rgb;',
    '  vec4 hm = HAIRMASK;',
    '  float lb = dot( base, vec3( 0.2126, 0.7152, 0.0722 ) );',
    '  vec3 c = mix( base, base * uSkinK, hm.g );',
    '  c = mix( c, uHair * clamp( lb / uHairLum, 0.0, 3.0 ), hm.r * uHairAmt );',
    '  diffuseColor *= vec4( c, tx.a );',
    '#endif'
  ].join('\n');

  function hook(m, uniforms, frag, key, vtx) {
    m.userData.u = uniforms;
    m.onBeforeCompile = function (sh) {
      var decl = '';
      for (var n in uniforms) {
        sh.uniforms[n] = uniforms[n];
        var v = uniforms[n].value;
        decl += 'uniform ' + (Array.isArray(v) ? 'vec3 ' + n + '[' + v.length + ']' : (v && v.isTexture) ? 'sampler2D ' + n : (v && (v.isColor || v.isVector3)) ? 'vec3 ' + n : 'float ' + n) + ';\n';
      }
      if (vtx) {
        sh.vertexShader = 'attribute float aHand;\nvarying float vHand;\nvarying vec3 vBP;\nvarying vec3 vBN;\n' +
          sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHand = aHand; vBP = position; vBN = normal;');
        decl += 'varying float vHand;\nvarying vec3 vBP;\nvarying vec3 vBN;\n';
      }
      sh.fragmentShader = decl + sh.fragmentShader.replace('#include <map_fragment>', frag);
    };
    m.customProgramCacheKey = function () { return key; };
    return m;
  }
  function makeBodyMaterial(base, numTex) {
    var m = new T.MeshStandardMaterial({ map: base.tex.govde, normalMap: base.tex.govdeNormal, roughness: 0.82, metalness: 0 });
    var cols = []; for (var i = 0; i < 10; i++) cols.push(new T.Color('#ffffff'));
    return hook(m, {
      uC: { value: cols }, uNum: { value: new T.Vector3(0, 0, 0) }, uNumCol: { value: new T.Color('#ffffff') },
      uNumTex: { value: numTex }, uGlove: { value: 0 }, uStripe: { value: 0 },
      uMask: { value: base.tex.govdeMaske }, uSkinMask: { value: base.tex.govdeTen }, uSkinK: { value: new T.Vector3(1, 1, 1) }
    }, BODY_FRAG, 'dkab-govde-2', true);
  }
  function makeHeadMaterial(base) {
    var m = new T.MeshStandardMaterial({ map: base.tex.bas, normalMap: base.tex.basNormal, roughness: 0.7, metalness: 0 });   // ten: plastik gibi parlamasın
    return hook(m, {
      uHeadMask: { value: base.tex.basMaske }, uSkinK: { value: new T.Vector3(1, 1, 1) },
      uHair: { value: new T.Color('#2b1d14') }, uHairLum: { value: base.hairLum }, uHairAmt: { value: 0 }
    }, HEAD_FRAG.replace('HAIRMASK', 'texture2D( uHeadMask, vMapUv )'), 'dkab-bas-2', false);
  }
  /* Saç kartları (yalnızca kıvırcık saçlı model): saydamlık eşiği, iki yüz */
  function makeHairMaterial(base) {
    var m = new T.MeshStandardMaterial({ map: base.tex.sac, roughness: 0.75, metalness: 0, alphaTest: 0.45, side: T.DoubleSide });
    return hook(m, {
      uSkinK: { value: new T.Vector3(1, 1, 1) },
      uHair: { value: new T.Color('#1b1410') }, uHairLum: { value: base.hairLum }, uHairAmt: { value: 0 }
    }, HEAD_FRAG.replace('HAIRMASK', 'vec4( 1.0, 0.0, 0.0, 1.0 )'), 'dkab-sac-2', false);
  }

  /* ---------------- IK yardımcıları ---------------- */
  var _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3(), _d = new T.Vector3(), _e = new T.Vector3();
  var _q1 = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion();
  var UP = new T.Vector3(0, 1, 0);

  /* Kemiği, çocuğunun dünya konumu hedef noktaya bakacak biçimde döndürür. */
  function aimBone(bone, childW, target) {
    var bp = bone.getWorldPosition(_a);
    var v1 = _b.copy(childW).sub(bp), v2 = _c.copy(target).sub(bp);
    if (v1.lengthSq() < 1e-8 || v2.lengthSq() < 1e-8) return;
    v1.normalize(); v2.normalize();
    _q1.setFromUnitVectors(v1, v2);
    bone.getWorldQuaternion(_q2).premultiply(_q1);
    bone.parent.getWorldQuaternion(_q3).invert();
    bone.quaternion.copy(_q3.multiply(_q2));
    bone.updateMatrixWorld(true);
  }
  function setWorldRot(bone, qWorld) {
    bone.parent.getWorldQuaternion(_q3).invert();
    bone.quaternion.copy(_q3).multiply(qWorld);
    bone.updateMatrixWorld(true);
  }

  /* İki kemikli IK: a (uyluk/üst kol) → b (baldır/ön kol) → c (ayak/el); w: karışım ağırlığı */
  var _A = new T.Vector3(), _Bp = new T.Vector3(), _C = new T.Vector3(), _K = new T.Vector3(), _P = new T.Vector3(), _dir = new T.Vector3();
  var _qa = new T.Quaternion(), _qb = new T.Quaternion();
  function ik2(a, b, c, target, poleW, w) {
    if (w <= 0.001) return;
    _qa.copy(a.quaternion); _qb.copy(b.quaternion);
    a.getWorldPosition(_A); b.getWorldPosition(_Bp); c.getWorldPosition(_C);
    var la = _A.distanceTo(_Bp), lb = _Bp.distanceTo(_C);
    _dir.copy(target).sub(_A);
    var dist = clamp(_dir.length(), Math.abs(la - lb) + 0.02, la + lb - 0.002);
    _dir.normalize();
    var cosA = clamp((la * la + dist * dist - lb * lb) / (2 * la * dist), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    _P.copy(poleW).sub(_A); _P.addScaledVector(_dir, -_P.dot(_dir));
    if (_P.lengthSq() < 1e-8) _P.set(0, 0, 1);
    _P.normalize();
    _K.copy(_A).addScaledVector(_dir, la * cosA).addScaledVector(_P, la * sinA);
    aimBone(a, _Bp, _K);
    c.getWorldPosition(_C);
    _e.copy(_A).addScaledVector(_dir, dist);
    aimBone(b, _C, _e);
    if (w < 0.999) {
      a.quaternion.copy(_qa.slerp(a.quaternion, w)); a.updateMatrixWorld(true);
      b.quaternion.copy(_qb.slerp(b.quaternion, w)); b.updateMatrixWorld(true);
    }
  }

  /* ---------------- fabrika: modeller ve dokular bir kez çözülür, oyuncular kopyalanır ----------------
     Geometri, dokular ve animasyon klipleri bütün kopyalarda ortaktır; her oyuncunun yalnızca kendi kemikleri ve
     renk değişkenleri (malzeme) vardır. */
  var LUMW = [0.2126, 0.7152, 0.0722];
  function RigFactory(onReady) {
    var self = this, D = DK.MODEL_OYUNCU;
    this.ready = false;
    this.numTex = makeDigitTexture();
    this.bases = []; this.n = 0; this.clips = {};
    var keys = ['a', 'b'], left = keys.length;
    var tl = new T.TextureLoader();
    this.textures = [this.numTex];
    keys.forEach(function (k, ki) {
      var e = D[k];
      function tex(name, srgb) {
        if (!e.doku[name]) return null;
        var t = tl.load(e.doku[name]);
        t.flipY = false; t.anisotropy = 4;   // Blender glTF dışa aktarımı: UV başlangıcı sol üst (glTF standardı)
        if (srgb) t.colorSpace = T.SRGBColorSpace;
        self.textures.push(t);
        return t;
      }
      var base = {
        key: k, info: e.bilgi,
        tex: { govde: tex('govde', true), govdeMaske: tex('govde-maske'), govdeTen: tex('govde-ten'), govdeNormal: tex('govde-normal'),
          bas: tex('bas', true), basMaske: tex('bas-maske'), basNormal: tex('bas-normal'), sac: tex('sac', true) }
      };
      var h = e.bilgi.sac; base.hairLum = Math.max(0.005, h[0] * LUMW[0] + h[1] * LUMW[1] + h[2] * LUMW[2]);
      self.bases[ki] = base;
      var bin = root.atob(e.glb), u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      new T.GLTFLoader().parse(u8.buffer, '', function (gl) {
        base.scene = gl.scene;
        var ud = gl.scene.userData || {};
        base.legK = ud.hipsY && ud.ualHipsY ? ud.hipsY / ud.ualHipsY : 1;
        // döngü başına adım uzunluğu (m): Blender'da basan ayağın klipteki geri kayma hızından ölçülür (futbolcu-kur.py)
        base.stride = ud.dkab_adim && ud.dkab_adim.jog ? ud.dkab_adim : STRIDE;
        gl.scene.traverse(function (o) { if (o.isSkinnedMesh && /body/.test(o.name)) addHandAttr(o); });
        // kliplerdeki kalça konumu, yeni iskeletin bacak boyuna ölçeklenir (ayak zemine tam basar)
        gl.animations.forEach(function (a) {
          // (hareket yakalama klipleri bu iskelete göre üretildiği için ölçeklenmez)
          if (!/^Kick_/.test(a.name)) a.tracks.forEach(function (tr) { if (/hips\.position$/.test(tr.name)) for (var j = 0; j < tr.values.length; j++) tr.values[j] *= base.legK; });
          self.clips[a.name] = a;
        });
        // (29.11.2026) Eski yükleme anı ayak–zemin düzeltmesi (bekleme döngüsündeki parmak yüksekliğine göre bütün
        // döngülerde kalçayı indirme) kaldırıldı: ayaklar Blender'da IK ile zemine oturtulup anahtarlara işleniyor;
        // düzeltme ikinci kez uygulanınca kalça 1,2 cm iniyor, parmak zemine giriyordu.
        base.footDrop = 0;
        if (--left === 0) { self.legK = self.bases[0].legK; self.ready = true; if (onReady) onReady(self); }
      }, function (err) { self.error = String(err && err.message || err); if (root.console) console.error('Model yüklenemedi', err); });
    });
  }
  /* variant: 0 kısa saçlı model, 1 kıvırcık saçlı model; verilmezse sırayla */
  RigFactory.prototype.create = function (variant) {
    var v = variant == null ? (this.n++ % this.bases.length) : variant;
    return new Rig(this, this.bases[v]);
  };

  /* ---------------- tek futbolcu ---------------- */
  function Rig(fac, base) {
    var self = this;
    this.fac = fac; this.base = base;
    this.inner = T.SkeletonUtils.clone(base.scene);
    this.obj = new T.Group();             // yön, sıçrama ve uzanma dönüşleri bu grupta
    this.obj.add(this.inner);
    this.mat = makeBodyMaterial(base, fac.numTex);
    this.matHead = makeHeadMaterial(base);
    this.matHair = base.tex.sac ? makeHairMaterial(base) : null;
    this.meshes = [];
    this.inner.traverse(function (o) {
      if (!o.isSkinnedMesh) return;
      o.material = /head/.test(o.name) ? self.matHead : (/opacity/.test(o.name) ? self.matHair : self.mat);
      o.castShadow = !/opacity/.test(o.name); o.receiveShadow = true; o.frustumCulled = false;
      self.meshes.push(o);
    });
    this.b = {};
    for (var k in B) this.b[k] = this.inner.getObjectByName(B[k]);
    this.inner.updateMatrixWorld(true);
    // bind duruşundaki dünya dönüşleri (ayak ve el yönlendirmesi için)
    this.bindQ = {};
    var keys = ['ftL', 'ftR', 'hdL', 'hdR', 'head', 'hips'];
    for (var i = 0; i < keys.length; i++) this.bindQ[keys[i]] = this.b[keys[i]].getWorldQuaternion(new T.Quaternion());
    this.hipsBindY = this.b.hips.getWorldPosition(new T.Vector3()).y;
    this.inner.updateMatrixWorld(true);
    this.restToeY = this.b.toL.getWorldPosition(new T.Vector3()).y;   // bağlama duruşunda parmak eklemi yüksekliği
    this.groundFix = 0;
    this.mixer = new T.AnimationMixer(this.inner);
    this.act = {};
    for (var n in CLIPS) {
      var clip = fac.clips[CLIPS[n]];
      if (!clip) continue;
      var a = this.mixer.clipAction(clip);
      a.play(); a.setEffectiveWeight(0); a.enabled = true;
      this.act[n] = a;
    }
    // hareket yakalama vuruş klipleri (CMU): sağ/sol ayak × şut/pas
    this.kickAct = {};
    for (var kn in KICK_CLIPS) {
      var kc = fac.clips[kn];
      if (!kc) continue;
      var ka = this.mixer.clipAction(kc); ka.play(); ka.setEffectiveWeight(0); ka.enabled = true;
      this.kickAct[kn] = ka;
    }
    this.kickFoot = {};
    this.yaw = 0; this.spd = 0; this.phase = 0; this.idleT = Math.random() * 3; this.t = 0;
    this.roll = 0; this.lift = 0; this.lean = 0; this.prevYaw = 0;
    this.kickSide = -1; this.lastKick = -1; this.ballAtKick = new T.Vector3();
    this.fallW = 0; this.getUp = 0; this.oneT = 0;
    this.scale = 1;
    this.visible = true;
  }
  DK.Rig3D = Rig; DK.RigFactory3D = RigFactory;

  /* Doğrusal renk oranı: hedef ten / dokudaki ortalama ten */
  var _col = new T.Color();
  function ratio(hex, ref, out) {
    _col.set(hex);
    // renk oranının yarısı parlaklık oranından gelir: dokudaki doğal ton korunur, ten aşırı sarı/kırmızı olmaz
    var lr = (_col.r * LUMW[0] + _col.g * LUMW[1] + _col.b * LUMW[2]) / (ref[0] * LUMW[0] + ref[1] * LUMW[1] + ref[2] * LUMW[2]);
    return out.set(clamp(lerp(lr, _col.r / ref[0], 0.5), 0.2, 2.2), clamp(lerp(lr, _col.g / ref[1], 0.5), 0.2, 2.2), clamp(lerp(lr, _col.b / ref[2], 0.5), 0.2, 2.6));
  }

  /* Forma: kit = { shirt, shorts, socks, trim, numColor, skin, hair, glove, stripe, shirt2 } (krampon dokudan gelir) */
  Rig.prototype.setKit = function (kit, num, gk) {
    var u = this.mat.userData.u, C = u.uC.value;
    C[0].set(kit.shirt); C[1].set(kit.shorts); C[2].set(kit.socks || kit.shirt); C[3].set(kit.boot || '#16181c');
    C[4].set(kit.skin || SKINS[0]); C[5].set(kit.hair || HAIRS[0]); C[6].set(kit.glove || '#f2f2f2'); C[7].set(kit.trim || '#222');
    C[8].set(kit.shirt2 || kit.trim || kit.shirt); C[9].set(kit.bootAccent || '#e0e0e0');
    u.uGlove.value = gk ? 1 : 0;
    u.uStripe.value = kit.stripe ? 1 : 0;
    u.uNumCol.value.set(kit.numColor || '#fff');
    if (num == null) u.uNum.value.set(0, 0, 0);
    else if (num < 10) u.uNum.value.set(1, num, 0);
    else u.uNum.value.set(2, Math.floor(num / 10) % 10, num % 10);
    var info = this.base.info;
    if (kit.skin) ratio(kit.skin, info.ten, u.uSkinK.value); else u.uSkinK.value.set(1, 1, 1);
    var hu = this.matHead.userData.u;
    hu.uSkinK.value.copy(u.uSkinK.value);
    var hairs = [hu]; if (this.matHair) hairs.push(this.matHair.userData.u);
    for (var i = 0; i < hairs.length; i++) { hairs[i].uHair.value.set(kit.hair || HAIRS[0]); hairs[i].uHairAmt.value = kit.hair ? 0.8 : 0; }
  };

  Rig.prototype.setVisible = function (v) { if (this.visible !== v) { this.visible = v; this.obj.visible = v; } };

  /* Yerel (model) uzayındaki noktayı dünya uzayına çevirir */
  Rig.prototype.lw = function (x, y, z, out) { return this.inner.localToWorld(out.set(x, y, z)); };

  /* ------------ ana güncelleme ------------
     s: { x, z (three dünya), yaw (radyan, +Z ileri), speed, sprint, dt, mode, ... } */
  Rig.prototype.locomotion = function (dt, speed, sprint) {
    this.spd += (speed - this.spd) * Math.min(1, dt * 9);
    var s = this.spd;
    var wI = 1 - sstep(0.15, 0.9, s);
    var wW = sstep(0.15, 0.9, s) * (1 - sstep(1.9, 3.4, s));
    var wJ = sstep(1.9, 3.4, s) * (1 - sstep(sprint ? 6.2 : 7.6, sprint ? 7.6 : 9.0, s));
    var wS = sstep(sprint ? 6.2 : 7.6, sprint ? 7.6 : 9.0, s);
    // Döngü ağırlıklarına zamana bağlı geçiş (29.11.2026, tur 2): hızlı frenlemede yumuşatılmış hız koşu→yürüyüş bandını
    // 3–4 karede geçiyordu; koşu salınımında ~33 cm yukarıdaki ayak aynı evredeki yürüyüş pozuna ~50 ms'de iniyordu.
    // Ağırlıklar hedefe ~0,12 sn zaman sabitiyle gider (toplam 1 korunur). wlS = null: geçiş durumu sıfırlanır.
    var tw = [wI, wW, wJ, wS], ws = this.wlS;
    if (!ws || !(dt > 0)) ws = this.wlS = tw.slice();
    else {
      var kk = 1 - Math.exp(-dt / 0.12), tot = 0, j;
      for (j = 0; j < 4; j++) { ws[j] += (tw[j] - ws[j]) * kk; tot += ws[j]; }
      for (j = 0; j < 4; j++) ws[j] /= tot || 1;
    }
    wI = ws[0]; wW = ws[1]; wJ = ws[2]; wS = ws[3];
    var sum = wW + wJ + wS;
    var SD = this.base.stride || STRIDE;
    var stride = sum > 0.001 ? (wW * SD.walk + wJ * SD.jog + wS * SD.sprint) / sum : SD.walk;
    stride *= this.scale * (this.fac.legK || 1);
    // ivmelenmede adım evresi gerçek yer hızıyla ilerler (yumuşatılmış hız ~1,9 m/sn geride kalıyor, basan ayak kilitten
    // koparak kayıyordu); yavaşlamada yumuşatılmış hız kullanılır (adım ortasında donup kalçanın sıçramaması için).
    this.phase = (this.phase + dt * Math.max(speed, s, 0) / stride) % 1;
    this.idleT += dt;
    return [wI, wW, wJ, wS];
  };

  /* Hareket ağırlıklarını ve özel döngüleri karıştırıcıya uygular (ağırlıkların toplamı 1) */
  /* Mikser güncellemesi. three.js PropertyMixer bir kemiğe değeri yalnızca karışım sonucu önceki güncellemeden farklıysa
     yazar. Döngü kliplerinde değişmeyen izler (ör. spine001 sabit) ya da donuk karelerde aynı kalan değerler bu yüzden
     yeniden yazılmaz ve oyun katmanlarının (gövde burulması, bakış, IK) her karede eklediği dönüş birikirdi (ölçülen:
     maç boyunca spine001'de ~32° burulma, aynı koşu karesinde göğüs→baş 20° → 11°). Her güncellemeden önce kemikler
     son mikser sonucuna geri yüklenir; böylece katmanlar her karede temiz klip duruşunun üstüne uygulanır. */
  Rig.prototype.mixUpdate = function () {
    var bs = this.allBones, sn = this.mixSnap, i;
    if (!bs) { bs = this.allBones = []; this.inner.traverse(function (o) { if (o.isBone) bs.push(o); }); }
    if (sn) for (i = 0; i < bs.length; i++) { bs[i].quaternion.copy(sn[i * 2]); bs[i].position.copy(sn[i * 2 + 1]); }
    this.mixer.update(0);
    if (!sn) { sn = this.mixSnap = []; for (i = 0; i < bs.length; i++) sn.push(new T.Quaternion(), new T.Vector3()); }
    for (i = 0; i < bs.length; i++) { sn[i * 2].copy(bs[i].quaternion); sn[i * 2 + 1].copy(bs[i].position); }
  };
  Rig.prototype.applyMix = function (wl, extra) {
    var a = this.act, ph = this.phase, other = 0, k;
    extra = extra || {};
    for (k in extra) other += extra[k];
    other = Math.min(1, other);
    var f = 1 - other;
    a.idle.setEffectiveWeight(wl[0] * f); a.idle.time = this.idleT % a.idle.getClip().duration;
    a.walk.setEffectiveWeight(wl[1] * f); a.walk.time = ph * a.walk.getClip().duration;
    a.jog.setEffectiveWeight(wl[2] * f); a.jog.time = ph * a.jog.getClip().duration;
    a.sprint.setEffectiveWeight(wl[3] * f); a.sprint.time = ph * a.sprint.getClip().duration;
    for (k in this.kickAct) this.kickAct[k].setEffectiveWeight(0);
    var names = ['crouch', 'dance', 'fall', 'sit', 'talk', 'hit'];
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      if (!a[n]) continue;
      var w = extra[n] || 0;
      a[n].setEffectiveWeight(w);
      if (w > 0 && extra[n + 'T'] != null) a[n].time = Math.min(a[n].getClip().duration - 0.001, extra[n + 'T']);
      else if (w > 0) a[n].time = this.idleT % a[n].getClip().duration;
    }
    this.mixUpdate();
    // zemine gömülme önleme: döngüde en alçak parmak eklemi bağlama yüksekliğinin altına inerse model o kadar yükselir
    if (other < 0.5) {
      this.inner.updateMatrixWorld(true);
      var yl = this.inner.worldToLocal(this.b.toL.getWorldPosition(_gf)).y, yr = this.inner.worldToLocal(this.b.toR.getWorldPosition(_gf)).y;
      this.groundFix = Math.max(0, this.restToeY - Math.min(yl, yr) - 0.002);
    } else this.groundFix = 0;
  };
  var _gf = new T.Vector3();

  /* Grup dönüşümü: konum, yön, uzanma (yan yatma) ve yükselme */
  var _qy = new T.Quaternion(), _qr = new T.Quaternion(), _pv = new T.Vector3();
  var ZAX = new T.Vector3(0, 0, 1);
  Rig.prototype.place = function (x, z, yaw, roll, lift, pivotY) {
    _qy.setFromAxisAngle(UP, yaw);
    _qr.setFromAxisAngle(ZAX, roll || 0);
    this.obj.quaternion.copy(_qy).multiply(_qr);
    var py = pivotY || 0.92;
    _pv.set(0, py, 0).applyQuaternion(this.obj.quaternion);
    this.obj.position.set(x, (lift || 0) + (this.groundFix || 0) * this.scale + py - _pv.y, z);
    this.obj.position.x -= _pv.x; this.obj.position.z -= _pv.z;   // dönüş merkezi kalça yüksekliğinde
    this.obj.scale.setScalar(this.scale);
    this.obj.updateMatrixWorld(true);
  };

  /* ---------- işlemsel katmanlar ---------- */
  var _t1 = new T.Vector3(), _t2 = new T.Vector3(), _t3 = new T.Vector3(), _pole = new T.Vector3();

  Rig.prototype.legIK = function (side, lx, ly, lz, w, footPitch) {
    var b = this.b, th = side > 0 ? b.thL : b.thR, sn = side > 0 ? b.snL : b.snR, ft = side > 0 ? b.ftL : b.ftR;
    this.lw(lx, ly, lz, _t1);
    this.lw(side * 0.1, 0.5, 0.7, _pole);           // diz öne doğru bükülür
    ik2(th, sn, ft, _t1, _pole, w);
    // ayak yönü: bind duruşu + istenen eğim (pozitif: parmak ucu aşağı)
    if (footPitch != null && w > 0.01) {
      _q1.setFromAxisAngle(_t2.set(1, 0, 0), footPitch);
      this.inner.getWorldQuaternion(_q2).multiply(_q1).multiply(this.bindQ[side > 0 ? 'ftL' : 'ftR']);
      ft.getWorldQuaternion(_q3);
      _q3.slerp(_q2, w);
      setWorldRot(ft, _q3.clone());
    }
  };
  Rig.prototype.armIK = function (side, lx, ly, lz, w, elbowBack) {
    var b = this.b, ua = side > 0 ? b.uaL : b.uaR, fa = side > 0 ? b.faL : b.faR, hd = side > 0 ? b.hdL : b.hdR;
    this.lw(lx, ly, lz, _t1);
    this.lw(side * 0.55, 1.0, elbowBack == null ? -0.5 : elbowBack, _pole);   // dirsek geriye/aşağı
    ik2(ua, fa, hd, _t1, _pole, w);
  };
  /* Dünya hedefine kol */
  Rig.prototype.armIKWorld = function (side, target, w) {
    var b = this.b, ua = side > 0 ? b.uaL : b.uaR, fa = side > 0 ? b.faL : b.faR, hd = side > 0 ? b.hdL : b.hdR;
    this.lw(side * 0.6, 0.9, -0.4, _pole);
    ik2(ua, fa, hd, target, _pole, w);
  };
  Rig.prototype.footLocal = function (side, out) {
    var ft = side > 0 ? this.b.ftL : this.b.ftR;
    ft.getWorldPosition(out);
    return this.inner.worldToLocal(out);
  };
  /* Kalça yüksekliği geçişi (15.11.2026). Klip ağırlıkları hızla değişirken (ör. koşudan duruşa) kalçanın klipteki
     yüksekliği ~0,25 sn'lik geçişle izlenir; ağırlıklar sabitken yumuşatma kapanır, koşudaki adım salınımı aynen kalır.
     Ölçülen sorun: koşudan 0,15 sn'de duran oyuncuda kalça ~70 ms'de ~10 cm yükseliyordu. Yerdeki ayağı footLock tutar. */
  var _hw = new T.Vector3(), _hu = new T.Vector3(), _h0 = new T.Vector3();
  Rig.prototype.hipsSmooth = function (dt, wl) {
    var h = this.b.hips; this.inner.updateMatrixWorld(true);
    var y = this.inner.worldToLocal(h.getWorldPosition(_hw)).y, pv = this.hsW;
    var dw = 0; if (pv && dt > 0) { for (var i = 0; i < 4; i++) dw += Math.abs(wl[i] - pv[i]); dw /= dt; }
    this.hsW = wl.slice();
    this.hsTr = Math.max((this.hsTr || 0) * Math.exp(-(dt || 0) / 0.35), Math.min(1, dw / 2.5));
    if (this.hsY == null || this.hsTr < 0.01) { this.hsY = y; return; }
    if (dt > 0) this.hsY += (y - this.hsY) * Math.min(1, dt / (0.016 + 0.32 * this.hsTr));
    var c = this.hsY - y; if (Math.abs(c) < 0.0005) return;
    this.lw(0, 1, 0, _hu).sub(this.lw(0, 0, 0, _h0));   // iç yerel yukarı birim, dünya uzayında
    h.getWorldPosition(_hw).addScaledVector(_hu, c);
    h.position.copy(h.parent.worldToLocal(_hw)); h.updateMatrixWorld(true);
  };
  /* Destek ayağı sabitleme (15.11.2026). Klipte parmak yere değdiği anda (y < 3 cm) o noktanın dünya konumu kilitlenir;
     basış boyunca bacak iki eklemli IK ile ayağı bu noktada tutar (ayağın yönü klipten). Parmak kalkınca ya da kilit ile
     klip arasındaki fark 35 cm'yi aşınca kilit 80 ms'de bırakılır. Koşuda, yavaşlamada, duruşta ve dönüşte ayak kayması
     giderilir. on = 0: kilit bırakılır (vuruş, düşme, taç vb.). Kemikler her karede mixUpdate ile klibe döndüğü için birikmez. */
  var _fq = new T.Quaternion(), _ft = new T.Vector3(), _fa = new T.Vector3(), _fd = new T.Vector3(), _fp = new T.Vector3();
  Rig.prototype.footLock = function (dt, on) {
    var st = this.fls || (this.fls = [{ lock: null, w: 0 }, { lock: null, w: 0 }]);
    this.inner.updateMatrixWorld(true);
    var z0 = (this.restToeY || 0) * this.scale;   // zemindeki parmak ekleminin dünya yüksekliği
    for (var i = 0; i < 2; i++) {
      var side = i ? -1 : 1, f = st[i], b = this.b, toe = side > 0 ? b.toL : b.toR, ft = side > 0 ? b.ftL : b.ftR;
      if (on < 0) { f.lock = null; f.w = 0; f.rel = false; continue; }   // vuruş: kilit hemen bırakılır (vuruş katmanı bacağı yönetir)
      toe.getWorldPosition(_ft);
      // Basış = parmak alçakta VE klipteki ayak yere göre neredeyse duruyor (29.11.2026, tur 2). Yalnız yükseklik ölçütü,
      // yürüyüşte salınımdaki ayağın adım ortasında yere 2–3 cm yaklaştığı karede kilit kurup 4–7 m/sn ile koparıyordu.
      var cv = f.pt && dt > 0 ? Math.hypot(_ft.x - f.pt.x, _ft.z - f.pt.z) / dt : 0;
      f.pt = (f.pt || new T.Vector3()).copy(_ft);
      // Klipteki parmak zemin seviyesindeyse (bağlama yüksekliği + 6 mm) ya da altına itiliyorsa (kalça yumuşatması, ağırlık
      // geçişi) ayak hızına bakılmaksızın basıştır (tur 3): yoksa ayak duruşta 1–2,6 m/sn ile zeminde süzülürdü.
      var contact = on && _ft.y < 0.03 && (cv < 1.0 + 0.5 * (this.spd || 0) || _ft.y < z0 + 0.006);
      // Bırakma: klipteki ayak kalkınca ya da kilitten 35 cm uzaklaşınca. Ayak o anda klipteki yerinden 10 cm'den uzaksa
      // bırakılıp sürüklenmez, adım atar (zorla; tur 3). Adım sürerken (f.st) kilit bırakılmaz; adım kilidi klipteki ayağa taşır.
      var dl0 = f.lock ? Math.hypot(_ft.x - f.lock.x, _ft.z - f.lock.z) : 0, zorla = false;
      if (f.lock && !on) f.rel = true;
      else if (f.lock && f.st == null && (_ft.y > 0.05 || dl0 > 0.35)) {
        if (on > 0 && !f.rel && f.w >= 1 && dl0 > 0.10) zorla = true; else f.rel = true;
      }
      if (contact && (!f.lock || f.rel && f.w < 0.05)) {
        f.lock = (f.lock || new T.Vector3()).copy(_ft); f.rel = false;
        // kilit yüksekliği zemine (parmağın bağlama yüksekliği) iner (tur 2): kilit, kurulduğu andaki yüksekliğin altına
        // inmeye izin vermediği için geçişte 2–3 cm'de kilitlenen ayak beklemede sürekli havada kalıyordu
        // alt sınır da zemin (tur 3): sprintten ani duruşta kalça yumuşatması kalçayı indirirken kilitsiz ayak 1,3 cm
        // zemine giriyor, kilit o derinlikte kurulup duruş boyunca kalıyordu
        f.lock.y = clamp(f.lock.y, z0, z0 + 0.004);
        // Kilit temas karesinde hemen tam ağırlık alır (tur 3): kilit noktası o karede klipteki parmakla aynıdır ve IK
        // klipteki diz düzleminde çalıştığı için sıçrama olmaz. Önceki 0,05 sn'lik giriş, dönüşte gövdeyle birlikte
        // dönen klip ayağını (~1 m/sn) yarı yarıya izletip basan parmağı 0,4 m/sn kaydırıyordu.
        f.w = 1;
      }
      // basış sürerken klipteki parmak kilitten alçağa inerse kilit de iner (zeminin altına değil): erken kurulan kilit
      // ayağı birkaç mm havada tutmasın
      if (f.lock && !f.rel && _ft.y < f.lock.y) f.lock.y = Math.max(z0, _ft.y);
      if (f.lock && !f.rel) f.w = Math.min(1, f.w + dt / 0.05); else f.w = Math.max(0, f.w - dt / 0.08);
      if (f.w <= 0.001) { if (f.rel) f.lock = null; f.st = null; if (on > 0) this.toeFloor(side, z0); continue; }
      // Toparlanma adımı (29.11.2026, tur 2): durduktan sonra kilit, arkada kalan ayağı 35 cm'ye kadar uzakta tutuyor,
      // oyuncu adım açıklığında donmuş gibi bekliyordu. Hız ~0, bekleme ağırlığı yüksek ve kilit klipteki ayaktan 10 cm'den
      // uzaksa kilit noktası 0,28 sn'de kısa bir kaldırma yayıyla (en çok 7 cm) klipteki yerine taşınır; aynı anda tek ayak.
      // Kalkış adımı (tur 3): hareket halindeyken (ör. duruştan koşuya kalkış) kilit klipteki ayaktan 22 cm uzaklaşırsa aynı
      // adım 0,16 sn'de atılır. Önceden kilit 35 cm'de bırakılıp ayak 0,08 sn'de zemin boyunca klipteki yerine
      // sürükleniyordu (ölçülen 12–16 m/sn, parmak 2 cm zemine giriyordu; 2. tur ve öncesinde de vardı).
      var lift = 0, dl = Math.hypot(_ft.x - f.lock.x, _ft.z - f.lock.z), mv = (this.spd || 0) >= 0.5;
      if (f.st == null && on > 0 && !f.rel && f.w >= 1 && (zorla || !(st[1 - i].st != null) &&
          (mv ? dl > 0.22 : this.wlS && this.wlS[0] > 0.5 && dl > 0.10))) {
        f.st = 0; f.sd = mv ? 0.16 : 0.28; f.s0 = (f.s0 || new T.Vector3()).copy(f.lock);
      }
      if (f.st != null) {
        if (!(on > 0) || f.rel) f.st = null;
        else {
          f.st = Math.min(1, f.st + dt / (f.sd || 0.28));
          var u = sstep(0, 1, f.st);
          f.lock.x = lerp(f.s0.x, _ft.x, u); f.lock.z = lerp(f.s0.z, _ft.z, u);
          lift = 0.07 * Math.sin(Math.PI * f.st);
          if (f.st >= 1) f.st = null;
        }
      }
      // ayak bileği hedefi: klipteki bilek + (kilit − klipteki parmak); yükseklik kilitten aşağı inmez
      _fd.set(f.lock.x - _ft.x, Math.max(0, f.lock.y - _ft.y) + lift, f.lock.z - _ft.z);
      // Geçiş konumda yapılır (tur 3): hedef = klipteki bilek + ağırlık × fark, IK tam ağırlıkla. Eski yöntem (IK sonucu
      // ile klip arasında eklem dönüşü karışımı) kilit bırakılırken bileği iki uç konumun altına indirip parmağı ~1 cm
      // zemine sokuyordu (yürümeye başlarken, ani duruşta). Diz düzlemi klipteki dizden alınır (sabit kutup ileri eğilim
      // olarak az eklenir); böylece hedef klipteki bilekse IK klip duruşunu değiştirmez.
      _fd.multiplyScalar(f.w);
      this.legToAnkle(side, ft.getWorldPosition(_fa).add(_fd));
      if (on > 0) this.toeFloor(side, z0);
    }
  };
  /* Bacağı bilek hedefine götürür; ayağın dünya yönü korunur. Diz düzlemi klipteki dizden alınır (sabit kutup 5 cm ileri
     eğilim olarak eklenir): hedef klipteki bilekse duruş değişmez. */
  Rig.prototype.legToAnkle = function (side, target) {
    var b = this.b, ft = side > 0 ? b.ftL : b.ftR, kn = side > 0 ? b.snL : b.snR;
    ft.getWorldQuaternion(_fq);
    this.lw(side * 0.1, 0.5, 0.7, _fp).sub(this.lw(side * 0.1, 0.5, 0, _t2)).normalize();
    kn.getWorldPosition(_t2); _fp.multiplyScalar(0.05).add(_t2);
    ik2(side > 0 ? b.thL : b.thR, kn, ft, target, _fp, 1);
    ft.quaternion.copy(ft.parent.getWorldQuaternion(_q3).invert().multiply(_fq)); ft.updateMatrixWorld(true);
  };
  /* Zemin koruması (tur 3): parmak eklemi zeminin altındaysa bilek o kadar yükseltilir (kilitli ya da serbest ayak).
     Ölçülen: kalça yumuşatması ve geçişlerde parmak 1–1,3 cm zemine giriyordu. */
  var _tf = new T.Vector3();
  Rig.prototype.toeFloor = function (side, z0) {
    var b = this.b, gz = z0 - (side > 0 ? b.toL : b.toR).getWorldPosition(_tf).y;
    if (gz > 0.0005) { (side > 0 ? b.ftL : b.ftR).getWorldPosition(_tf); _tf.y += gz; this.legToAnkle(side, _tf); }
  };
  /* Kalçayı yerel Y ekseninde indirir (çömelme), ayaklar yerinde kalır */
  /* wide: ayakların en az bu kadar (m) yana açılması (kaleci hazır duruşu; dar bekleme duruşunda dizler içe kapanmasın) */
  Rig.prototype.lowerHips = function (dy, wide) {
    if (Math.abs(dy) < 0.002) return;
    var fl = this.footLocal(1, new T.Vector3()), fr = this.footLocal(-1, new T.Vector3());
    var h = this.b.hips;
    h.getWorldPosition(_t3);
    this.lw(0, 0, 0, _t2); var o = _t2.clone();
    this.lw(0, -dy, 0, _t2); _t2.sub(o);            // yerel aşağı yön, dünya uzayında
    _t3.add(_t2);
    h.parent.worldToLocal(_t3);
    h.position.copy(_t3);
    h.updateMatrixWorld(true);
    if (wide) { var k = clamp(dy / 0.17, 0, 1); fl.x = lerp(fl.x, Math.max(fl.x, wide), k); fr.x = lerp(fr.x, Math.min(fr.x, -wide), k); }
    this.legIK(1, fl.x, Math.max(fl.y, 0.1), fl.z, 1);
    this.legIK(-1, fr.x, Math.max(fr.y, 0.1), fr.z, 1);
  };
  /* Omurgaya ek eğilme (öne + / geriye −) ve yana yatma */
  Rig.prototype.bendSpine = function (pitch, rollS) {
    if (Math.abs(pitch) < 0.001 && Math.abs(rollS || 0) < 0.001) return;
    var bones = [this.b.sp1, this.b.sp2, this.b.sp3];
    this.inner.getWorldQuaternion(_q2);
    var ax = _t1.set(1, 0, 0).applyQuaternion(_q2), az = _t2.set(0, 0, 1).applyQuaternion(_q2);
    for (var i = 0; i < 3; i++) {
      var bn = bones[i];
      _q1.setFromAxisAngle(ax, pitch / 3);
      if (rollS) _q3.setFromAxisAngle(az, rollS / 3), _q1.multiply(_q3);
      bn.getWorldQuaternion(_qa).premultiply(_q1);
      setWorldRot(bn, _qa);
    }
  };
  /* Gövde burulması: dönüşte omuzlar dönüş yönüne önden gider (omurga boyunca dağıtılır) */
  Rig.prototype.twistSpine = function (yaw) {
    if (Math.abs(yaw) < 0.002) return;
    var bones = [this.b.sp1, this.b.sp2, this.b.sp3];
    this.inner.getWorldQuaternion(_q2);
    var up = _t1.set(0, 1, 0).applyQuaternion(_q2);
    for (var i = 0; i < 3; i++) {
      _q1.setFromAxisAngle(up, yaw * [0.25, 0.35, 0.4][i]);
      bones[i].getWorldQuaternion(_qa).premultiply(_q1);
      setWorldRot(bones[i], _qa);
    }
  };
  /* Baş ve bakış: hedefe (topa) döner. Boyun %30, baş %70.
     Eğim sınırlıdır ve zamanla yumuşatılır (kare hızından bağımsız): baş sürekli yere kilitlenmez.
     opts.glance: 0..1 (top sürerken topa kısa bakış payı); opts.dt: süre (0 ise donuk). */
  Rig.prototype.lookAt = function (target, w, opts) {
    opts = opts || {};
    if (!target || w <= 0) { this.lkY = 0; this.lkP = 0; return; }
    var loc = this.inner.worldToLocal(_t1.copy(target));
    var yawT = clamp(Math.atan2(loc.x, loc.z), -1.0, 1.0);
    var hd = Math.hypot(loc.x, loc.z);
    var pitchBall = Math.atan2(1.6 - loc.y, Math.max(1.2, hd));          // topa doğru gereken aşağı bakış
    var g = opts.glance == null ? 0.5 : opts.glance;
    // ileriye (ufka yakın) bakış ile topa bakış arasında; en çok 0,23 rad (13°) aşağı, 0,1 rad yukarı
    var pitchT = clamp(lerp(0.04, pitchBall, g), -0.1, 0.22);
    var k = opts.dt == null ? 1 : Math.min(1, opts.dt * 7);
    if (this.lkY == null) { this.lkY = yawT; this.lkP = pitchT; }
    if (opts.dt !== 0) { this.lkY += (yawT - this.lkY) * k; this.lkP += (pitchT - this.lkP) * k; }
    var yaw = this.lkY * w, pitch = this.lkP * w;
    this.inner.getWorldQuaternion(_q2);
    var up = _t2.set(0, 1, 0).applyQuaternion(_q2);
    var parts = [[this.b.neck, 0.3], [this.b.head, 0.7]];
    for (var i = 0; i < 2; i++) {
      var bn = parts[i][0], kk = parts[i][1];
      _q1.setFromAxisAngle(up, yaw * kk);
      var side = _t3.set(1, 0, 0).applyQuaternion(_q2).applyQuaternion(_q1);
      _qa.setFromAxisAngle(side, pitch * kk);
      _q1.premultiply(_qa);
      bn.getWorldQuaternion(_qb).premultiply(_q1);
      setWorldRot(bn, _qb);
    }
  };

  /* Bütün vücudun ayak noktası etrafında öne (+) / arkaya (−) eğilmesi (hızlanma, frenleme, sprint).
     Omurga bükülmez; gövde ve bacaklar birlikte eğilir, ayaklar yerinde kalır. place() çağrısından sonra kullanılır. */
  var _pp = new T.Vector3(), _qp = new T.Quaternion(), _ax = new T.Vector3();
  Rig.prototype.leanBody = function (ang) {
    if (Math.abs(ang) < 0.002) return;
    var o = this.obj;
    _ax.set(1, 0, 0).applyQuaternion(_qy.setFromAxisAngle(UP, this.yaw));
    _qp.setFromAxisAngle(_ax, ang);
    _pp.set(o.position.x, 0, o.position.z);
    o.position.sub(_pp).applyQuaternion(_qp).add(_pp);
    o.quaternion.premultiply(_qp);
    o.updateMatrixWorld(true);
  };

  /* ---------- vuruş: geri salınım → temas → takip ----------
     tau: 0..1 (temas TC'de), side: vuran bacak (+1 sol, −1 sağ), ball: topun yerel konumu, kind: shot/pass/lob */
  var TC = 0.45;
  DK.KICK_TC = TC;
  function key(ks, t) {
    if (t <= ks[0][0]) return ks[0][1];
    for (var i = 1; i < ks.length; i++) {
      if (t <= ks[i][0]) {
        var a = ks[i - 1], b = ks[i], u = sstep(a[0], b[0], t);
        return [lerp(a[1][0], b[1][0], u), lerp(a[1][1], b[1][1], u), lerp(a[1][2], b[1][2], u), lerp(a[1][3] || 0, b[1][3] || 0, u)];
      }
    }
    return ks[ks.length - 1][1];
  }
  /* Vuruş: CMU hareket yakalama klibi oynatılır, temas anı motorun topu bıraktığı ana (TC) hizalanır.
     IK yalnızca düzeltme yapar: temas çevresinde vuran ayak, kayıttaki konumundan gerçek topun arkasına kaydırılır. */
  var _kf = new T.Vector3(), _kt = new T.Vector3();
  Rig.prototype.kickFootAtContact = function (name, side) {
    var key = name;
    if (this.kickFoot[key]) return this.kickFoot[key];
    // bir kez: klibi temas anında tek başına değerlendir, ayağın model uzayındaki konumunu sakla
    var saved = [], k;
    for (k in this.act) { saved.push([this.act[k], this.act[k].getEffectiveWeight(), this.act[k].time]); this.act[k].setEffectiveWeight(0); }
    for (k in this.kickAct) this.kickAct[k].setEffectiveWeight(0);
    var a = this.kickAct[name]; a.setEffectiveWeight(1); a.time = KICK_CLIP_TC;
    var oq = this.obj.quaternion.clone(), op = this.obj.position.clone(), os = this.obj.scale.clone();
    this.obj.position.set(0, 0, 0); this.obj.quaternion.identity(); this.obj.scale.setScalar(1); this.obj.updateMatrixWorld(true);
    this.mixUpdate(); this.inner.updateMatrixWorld(true);
    var res = this.footLocal(side, new T.Vector3());
    a.setEffectiveWeight(0);
    saved.forEach(function (s) { s[0].setEffectiveWeight(s[1]); s[0].time = s[2]; });
    this.obj.position.copy(op); this.obj.quaternion.copy(oq); this.obj.scale.copy(os); this.obj.updateMatrixWorld(true);
    this.mixUpdate();
    return (this.kickFoot[key] = res);
  };
  Rig.prototype.kickLayer = function (tau, side, ball, kind, w) {
    if (w <= 0.001) return;
    var name = (kind === 'shot' ? 'Kick_Shot' : 'Kick_Pass') + (side > 0 ? '_L' : '_R');
    var a = this.kickAct && this.kickAct[name];
    if (!a) return this.kickLayerIK(tau, side, ball, kind, w);
    var foot0 = this.kickFootAtContact(name, side);
    var dur = a.getClip().duration;
    var ct = tau < TC ? (tau / TC) * KICK_CLIP_TC : KICK_CLIP_TC + (tau - TC) / (1 - TC) * (dur - KICK_CLIP_TC);
    for (var k in this.act) this.act[k].setEffectiveWeight(this.act[k].getEffectiveWeight() * (1 - w));
    a.setEffectiveWeight(w); a.time = Math.min(dur - 0.001, ct);
    this.mixUpdate();
    this.inner.updateMatrixWorld(true);
    // gövde hizalama: kayıttaki vuran ayak temas anında topun arkasına gelecek biçimde bütün model kaydırılır
    // (destek ayağı topun yanında kalır; yalnızca bacağı uzatmak topa basma ya da gerilme yaratırdı)
    var sdx = clamp(ball.x - foot0.x, -0.3, 0.3), sdz = clamp(ball.z - 0.16 - foot0.z, -0.3, 0.3);
    _kt.set(sdx * w, 0, sdz * w).multiplyScalar(this.obj.scale.x).applyQuaternion(this.obj.quaternion);
    this.obj.position.add(_kt); this.obj.updateMatrixWorld(true);
    var lx = ball.x - sdx * w, lz = ball.z - sdz * w;   // kaydırma sonrası topun model uzayındaki konumu
    // temas düzeltmesi: ayak bileği topun arkasında ve top yüksekliğinde olsun (en çok 35 cm kaydırma)
    var bell = sstep(TC - 0.3, TC, tau) * (1 - sstep(TC, TC + 0.3, tau));
    if (bell > 0.01) {
      _kt.set(clamp(lx, -0.4, 0.4) + side * 0.02, Math.max(0.09, ball.y - F.ballR + 0.1), clamp(lz, 0.15, 0.9) - 0.16).sub(foot0);
      if (_kt.length() > 0.35) _kt.setLength(0.35);
      var cur = this.footLocal(side, _kf);
      cur.addScaledVector(_kt, bell);
      cur.y = Math.max(0.08, cur.y);
      this.legIK(side, cur.x, cur.y, cur.z, w * bell);
    }
  };
  /* Not (29.11.2026): eski omuz düzeltici eklemi (DEF-omuzDuz, Rig.shoulderFix) ve parmak kıvrımı katmanı (curlFingers)
     kaldırıldı. Omuz tümseğinin asıl nedeni T duruşu bağlamasıydı; model artık kendi A duruşunda bağlanır. Parmak
     kıvrımı GLB düğümlerinin varsayılan pozudur; oyunda ikinci kez uygulanmaz. */
  /* Eski IK vuruşu (klip yoksa yedek) */
  Rig.prototype.kickLayerIK = function (tau, side, ball, kind, w) {
    if (w <= 0.001) return;
    var r = F.ballR, bf = clamp(ball.z, 0.15, 0.9), bs = clamp(ball.x, -0.35, 0.35);
    var shot = kind === 'shot', lob = kind === 'lob';
    var up = shot ? 0.8 : (lob ? 0.62 : 0.4);
    var kf = [
      [0.00, [side * 0.11, 0.14, 0.05, 0.0]],
      [0.24, [side * 0.12, shot ? 0.5 : 0.38, bf - (shot ? 0.68 : 0.5), 0.9]],                 // geri salınım, topuk kalçaya
      [TC, [bs + side * 0.03, r + 0.04, bf - 0.12, shot ? 0.75 : 0.35]],                       // temas: ayak bileği topun arkasında
      [0.74, [bs - side * 0.04, up, bf + (shot ? 0.62 : 0.42), shot ? 0.5 : 0.2]],             // takip
      [1.00, [side * 0.1, 0.2, bf + 0.25, 0.0]]
    ];
    var k = key(kf, tau);
    // destek ayağı topun yanına basar
    var sw = sstep(0.05, 0.28, tau) * (1 - sstep(0.88, 1, tau));
    this.legIK(-side, bs - side * 0.24, 0.1, bf - 0.1, w * sw, 0.0);
    this.legIK(side, k[0], k[1], k[2], w, k[3]);
    // denge: karşı kol açılır, aynı taraf kol geride
    var aw = w * sstep(0.1, 0.35, tau) * (1 - sstep(0.85, 1, tau));
    this.armIK(-side, -side * 0.62, 1.22, 0.12, aw * 0.85);
    this.armIK(side, side * 0.38, 0.98, -0.22, aw * 0.6);
    this.bendSpine((shot ? -0.12 : -0.04) * aw, side * 0.08 * aw);
  };

  /* ---------- kaleci ---------- */
  Rig.prototype.keeperReady = function (w) {
    if (w <= 0.001) return;
    this.lowerHips(0.17 * w, 0.17);
    this.armIK(1, 0.32, 1.0, 0.42, w * 0.9, -0.2);
    this.armIK(-1, -0.32, 1.0, 0.42, w * 0.9, -0.2);
    this.bendSpine(0.22 * w, 0);
  };
  /* Uzanma: gövde grubu yan yatar (place ile), burada kollar baş üstüne, bacaklar gergin */
  Rig.prototype.diveLimbs = function (w, reach) {
    if (w <= 0.001) return;
    this.armIK(1, 0.22, 2.05, 0.22 + reach * 0.1, w, 0.1);
    this.armIK(-1, -0.22, 2.05, 0.22 + reach * 0.1, w, 0.1);
    this.legIK(1, 0.16, 0.08, -0.05, w * 0.8, 0.5);
    this.legIK(-1, -0.12, 0.1, 0.12, w * 0.8, 0.5);
  };
  /* Topu tutma: eller topun iki yanında */
  Rig.prototype.holdBall = function (ballW, w) {
    if (w <= 0.001) return;
    var loc = this.inner.worldToLocal(_t1.copy(ballW));
    var tl = this.lw(loc.x + 0.12, loc.y, loc.z - 0.04, new T.Vector3());
    var tr = this.lw(loc.x - 0.12, loc.y, loc.z - 0.04, new T.Vector3());
    this.armIKWorld(1, tl, w); this.armIKWorld(-1, tr, w);
  };
  /* Kollar havada (sevinç) / taç atışı */
  Rig.prototype.armsUp = function (w, spread) {
    if (w <= 0.001) return;
    var s = spread == null ? 0.42 : spread;
    this.armIK(1, s, 2.02, 0.05, w, -0.1);
    this.armIK(-1, -s, 2.02, 0.05, w, -0.1);
  };
  /* Taç atışı: tau 0–0.15 top başın üstünde ve biraz arkasında (bekleme), 0.15–TC öne savurma,
     TC'de (motorda topun ellerden çıktığı an) top alnın önünde ve baş hizasında, sonra kollar takip eder. */
  Rig.prototype.throwIn = function (tau, w) {
    if (w <= 0.001) return;
    var z = lerp(-0.28, 0.5, sstep(0.15, 0.62, tau)), y = lerp(2.08, 1.72, sstep(0.18, 0.75, tau));
    this.armIK(1, 0.13, y, z, w, -0.4);
    this.armIK(-1, -0.13, y, z, w, -0.4);
    this.bendSpine(lerp(-0.22, 0.24, sstep(0.12, 0.6, tau)) * w, 0);
  };

  DK.ik3d = { aimBone: aimBone, ik2: ik2, clamp: clamp, lerp: lerp, sstep: sstep, angDiff: angDiff };
})(window);
