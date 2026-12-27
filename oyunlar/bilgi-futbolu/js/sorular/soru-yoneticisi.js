/*
 * Soru yöneticisi: maç içinde soru seçer, tekrar etmez, seçenekleri karıştırır,
 * doğru cevabın konumunu dengeli dağıtır ve istatistik tutar. DOM kullanmaz.
 */
(function (root) {
  'use strict';
  var DK = root.DK = root.DK || {};

  function QuizManager(bank, topics, rng) {
    this.bank = bank || DK.SORULAR;
    this.rng = rng || Math.random;
    this.reset(topics);
  }

  QuizManager.prototype.reset = function (topics) {
    var all = ['inanc', 'sartlar', 'kuran', 'amentu'];
    this.topics = (topics && topics.length) ? topics.slice() : all;
    this.used = {};
    this.posCounts = [0, 0, 0, 0];
    this.stats = {
      team: [{ asked: 0, correct: 0 }, { asked: 0, correct: 0 }],
      topic: {},
      wrong: []
    };
    var self = this;
    all.forEach(function (k) { self.stats.topic[k] = { asked: 0, correct: 0 }; });
  };

  QuizManager.prototype.pool = function () {
    var self = this;
    return this.bank.filter(function (q) {
      return self.topics.indexOf(q.konu) >= 0 && !self.used[q.id];
    });
  };

  QuizManager.prototype.remaining = function () { return this.pool().length; };

  /* Sıradaki soruyu hazırlar. Havuz yalnızca seçili konuların bütün soruları sorulduktan sonra
     yeniden doldurulur (uzun penaltı serileri için); yeni döngünün ilk sorusu bir önceki soru olamaz,
     böylece döngü sınırında aynı soru peş peşe gelmez ve her döngü bütün soruları bir kez içerir.
     Yalnızca seçili konularda hiç soru yoksa null döner. */
  QuizManager.prototype.next = function () {
    var pool = this.pool(), self = this;
    if (!pool.length) {
      this.bank.forEach(function (q) { if (self.topics.indexOf(q.konu) >= 0) delete self.used[q.id]; });
      this.cycles = (this.cycles || 0) + 1;
      pool = this.pool();
      if (!pool.length) return null;
    }
    if (pool.length > 1 && this.lastId) pool = pool.filter(function (q) { return q.id !== self.lastId; });
    var q = pool[Math.floor(this.rng() * pool.length)];
    this.used[q.id] = true;
    this.lastId = q.id;
    return this.prepare(q);
  };

  /* Seçenekleri karıştırır. Doğru cevap, şimdiye kadar en az kullanılan konuma yerleştirilir. */
  QuizManager.prototype.prepare = function (q) {
    var rng = this.rng;
    var min = Math.min.apply(null, this.posCounts);
    var slots = [];
    for (var i = 0; i < 4; i++) if (this.posCounts[i] === min) slots.push(i);
    var correctPos = slots[Math.floor(rng() * slots.length)];
    this.posCounts[correctPos]++;

    var wrongs = [];
    for (var j = 0; j < q.secenekler.length; j++) if (j !== q.dogru) wrongs.push(q.secenekler[j]);
    for (var k = wrongs.length - 1; k > 0; k--) {
      var r = Math.floor(rng() * (k + 1));
      var t = wrongs[k]; wrongs[k] = wrongs[r]; wrongs[r] = t;
    }
    var options = [];
    var w = 0;
    for (var p = 0; p < 4; p++) options.push(p === correctPos ? q.secenekler[q.dogru] : wrongs[w++]);
    return { q: q, options: options, correctIndex: correctPos, correctText: q.secenekler[q.dogru] };
  };

  /* chosen: seçilen dizin ya da süre dolduysa null */
  QuizManager.prototype.record = function (team, prepared, chosen) {
    var ok = chosen === prepared.correctIndex;
    var ts = this.stats.team[team];
    ts.asked++; if (ok) ts.correct++;
    var tp = this.stats.topic[prepared.q.konu];
    tp.asked++; if (ok) tp.correct++;
    if (!ok) {
      this.stats.wrong.push({
        team: team, id: prepared.q.id, konu: prepared.q.konu, soru: prepared.q.soru,
        verilen: chosen == null ? '(Süre doldu)' : prepared.options[chosen],
        dogru: prepared.correctText, aciklama: prepared.q.aciklama
      });
    }
    return ok;
  };

  DK.QuizManager = QuizManager;
})(typeof window !== 'undefined' ? window : globalThis);
