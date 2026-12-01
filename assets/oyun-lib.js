// Sprachbrücke website – the game page (6.1): the friend's challenge link and the questions of a mode.
// Uses the extension's own game rules (assets/sb-game.js, a copy of src/game.js) and the word data
// (assets/oyun-veri.js). No browser dependencies; unit-tested in tests/oyun.test.js.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SBOyun = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const MODES = Object.freeze({ artikel: 'der, die, das', hilfsverb: 'haben mi sein mi?', plural: 'çoğulu ne?', cekim: 'fiil çekimi', cumle: 'cümleyi kur', dinle: 'dinle ve seç' });
  const LEVELS = Object.freeze({ A1: 800, A2: 2000 });
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // "#m=artikel&s=A1&p=180" (and "&t=past" for the past tense of the conjugation mode) → the challenge, or null
  function parseChallenge(hash) {
    const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
    const mode = q.get('m') || '';
    const level = q.get('s') || '';
    const points = q.get('p') || '';
    if (!has(MODES, mode) || !has(LEVELS, level) || !/^\d{1,4}$/.test(points)) return null;
    return { mode, level, points: Number(points), tense: mode === 'cekim' && q.get('t') === 'past' ? 'past' : 'pres' };
  }

  function challengeHash({ mode, level, points, tense }) {
    return `#m=${mode}&s=${level}&p=${points}${mode === 'cekim' && tense === 'past' ? '&t=past' : ''}`;
  }

  function modeLabel(mode, tense) {
    if (mode !== 'cekim') return MODES[mode] || '';
    return `${MODES.cekim}, ${tense === 'past' ? 'geçmiş zaman' : 'şimdiki zaman'}`;
  }

  function shareText({ mode, level, points, tense }) {
    return `Sprachbrücke'nin Almanca oyununda ${points} puan yaptım (${modeLabel(mode, tense)} · ${level}). Sen kaç yaparsın?`;
  }

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rng() * (i + 1)));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // the questions of a mode up to a level, made the same way as in the extension
  function items(data, G, mode, level, tense, rng = Math.random) {
    const limit = LEVELS[level] || LEVELS.A1;
    const words = [];
    const verbs = (data.verbs || []).map(([inf, aux, p2, rank, ich, du, er, past, tr]) => {
      words[rank] = { de: inf, tr };
      return { inf, aux, p2, rank, present: ich && du && er ? { ich, du, er } : null, past };
    });
    let list = [];
    if (mode === 'artikel') list = (data.nouns || []).map(([article, noun, tr, rank]) => ({ noun, article, tr, rank }));
    else if (mode === 'cumle') list = G.sentenceItems((data.sentences || []).map(([rank, de, tr]) => ({ rank, de, tr })), rng); // 6.2
    else if (mode === 'dinle') { // 6.2
      const lw = [];
      const listen = (data.listen || []).map(([rank, de, tr, near]) => { lw[rank] = { de, tr }; return { rank, near: String(near).split(',') }; });
      list = G.listenItems(listen, lw, rng);
    }
    else if (mode === 'hilfsverb') list = G.auxItems(verbs, words);
    else if (mode === 'cekim') list = G.conjItems(verbs, words, rng, tense === 'past' ? 'past' : 'pres');
    else if (mode === 'plural') {
      list = (data.plural || []).map(([article, sg, pl, rank, tr, wrong]) => {
        const id = `${article} ${sg}`;
        const two = shuffle(String(wrong).split(','), rng).slice(0, 2);
        return { id, prompt: id, tr, choices: shuffle([pl, ...two], rng).map((x) => `die ${x}`), correct: `die ${pl}`, rank, save: { de: id, tr } };
      });
    }
    return list.filter((x) => x.rank < limit);
  }

  return { MODES, LEVELS, parseChallenge, challengeHash, modeLabel, shareText, items };
});
