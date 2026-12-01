// Sprachbrücke – the article game "der, die oder das?" (5.4). A noun and its Turkish meaning are
// shown; the learner picks the article. Right answers give 10 points, more in a series
// (×1.5 from 5 in a row, ×2 from 10); a wrong answer breaks the series and goes to the list of
// mistakes, which can be saved as cards. Words: the most common words up to a level (src/common.js),
// or the learner's own saved nouns. No browser dependencies; unit-tested in tests/game.test.js.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SBGame = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const ARTICLES = Object.freeze(['der', 'die', 'das']);
  const NOUN_RE = /^(der|die|das) (\p{Lu}[\p{L}\p{M}-]*)$/u;
  // nouns used only in the plural: "die" there is the plural article, not a gender
  const PLURAL_ONLY = new Set(['eltern', 'großeltern', 'geschwister', 'leute', 'ferien', 'kosten', 'überstunden',
    'kopfschmerzen', 'bauchschmerzen', 'schmerzen', 'möbel', 'lebensmittel', 'flitterwochen', 'pommes', 'spesen']);
  const LIMITS = { A1: 800, A2: 2000, B1: 4000, B2: 8000 }; // same bands as freq.js / packs.js
  // 5.9: rude words of the subtitle lists (die Scheiße, ficken …) never come up in a game
  const RUDE = new Set(['arsch', 'arschloch', 'scheiße', 'scheiß', 'scheißkerl', 'fick', 'ficken', 'gefickt', 'hure', 'hurensohn',
    'schlampe', 'wichser', 'wichsen', 'miststück', 'bastard', 'schwanz', 'titte', 'titten', 'fotze', 'nutte', 'pisser', 'pissen',
    'kacke', 'kacken', 'scheißen', 'vögeln', 'drecksau', 'mistkerl', 'arschlöcher', 'schwuchtel']);
  const rude = (word) => RUDE.has(String(word || '').toLocaleLowerCase('de'));

  // [{ de: "das Haus", tr }] → [{ noun: "Haus", article: "das", tr }]: one article only, no plurals
  function nouns(words) {
    const out = [];
    for (const w of Array.isArray(words) ? words : []) {
      const m = String((w && w.de) || '').match(NOUN_RE);
      if (!m || w.plural || PLURAL_ONLY.has(m[2].toLowerCase()) || rude(m[2])) continue;
      out.push({ noun: m[2], article: m[1], tr: String(w.tr || '') });
    }
    return out;
  }

  // the learner's saved words (sb_vocab) that are nouns with one article
  function nounsFromVocab(vocab) {
    return (Array.isArray(vocab) ? vocab : [])
      .filter((e) => e && ARTICLES.includes(e.article) && /^\p{Lu}/u.test(String(e.word || '')) && !PLURAL_ONLY.has(String(e.word).toLowerCase()) && !rude(e.word))
      .map((e) => ({ noun: e.word, article: e.article, tr: String(e.tr || '') }));
  }

  // the most common words up to a level (≈A1 = first 800 …); '' or C1 = all
  function levelPool(words, level) {
    const list = Array.isArray(words) ? words : [];
    return LIMITS[level] ? list.slice(0, LIMITS[level]) : list.slice();
  }

  function shuffled(n, rng) {
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rng() * (i + 1)));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function newRound(pool, rng = Math.random) {
    const list = Array.isArray(pool) ? pool : [];
    return { pool: list, rng, order: shuffled(list.length, rng), pos: 0, score: 0, combo: 0, bestCombo: 0, right: 0, wrong: 0, mistakes: [] };
  }

  // the next word; every word comes once before any comes again
  function nextWord(round) {
    if (!round.pool.length) return null;
    if (round.pos >= round.order.length) { round.order = shuffled(round.pool.length, round.rng); round.pos = 0; }
    return round.pool[round.order[round.pos++]];
  }

  // → { ok, points, correct }. word: a der/die/das noun ({ noun, article }) or a 5.9 item
  // ({ id, choices, correct }); the choice must be one of its choices.
  function answer(round, word, choice) {
    const choices = Array.isArray(word.choices) ? word.choices : ARTICLES;
    if (!choices.includes(choice)) throw new RangeError(`choice must be one of ${choices.join(', ')}`);
    const right = word.correct || word.article;
    const id = word.id || word.noun;
    if (choice === right) {
      const bonus = round.combo >= 10 ? 2 : round.combo >= 5 ? 1.5 : 1;
      const points = Math.round(10 * bonus);
      round.combo += 1;
      round.bestCombo = Math.max(round.bestCombo, round.combo);
      round.right += 1;
      round.score += points;
      return { ok: true, points, correct: right };
    }
    round.combo = 0;
    round.wrong += 1;
    if (!round.mistakes.some((m) => (m.id || m.noun) === id)) round.mistakes.push(word);
    return { ok: false, points: 0, correct: right };
  }

  function summary(round) {
    const total = round.right + round.wrong;
    return {
      score: round.score,
      right: round.right,
      wrong: round.wrong,
      accuracy: total ? Math.round((round.right / total) * 100) : 0,
      bestCombo: round.bestCombo,
      mistakes: round.mistakes.slice(),
    };
  }

  // best scores per word source ({ A1: 120, kelimelerim: 80 }); the old object is not changed
  function saveBest(best, key, score) {
    const old = best && typeof best === 'object' ? best : {};
    if (Number(old[key]) >= score) return { best: { ...old }, isNew: false };
    return { best: { ...old, [key]: score }, isNew: true };
  }

  // ───── 5.9: two more modes from src/wordforms.js ─────
  // Item: { id, prompt, tr, choices, correct, rank, save: { de, tr } }; tr comes from src/common.js by rank.
  const MODES = Object.freeze(['artikel', 'hilfsverb', 'plural', 'cekim', 'cumle', 'dinle']);
  const trOf = (words, rank) => String((Array.isArray(words) && words[rank] && words[rank].tr) || '');

  // "haben mi sein mi?": gehen → "hat gegangen" / "ist gegangen"
  function auxItems(verbs, words) {
    return (Array.isArray(verbs) ? verbs : []).filter((v) => v && (v.aux === 'haben' || v.aux === 'sein') && v.p2 && !rude(v.inf)).map((v) => {
      const tr = trOf(words, v.rank);
      return {
        id: v.inf, prompt: v.inf, tr, choices: [`hat ${v.p2}`, `ist ${v.p2}`], correct: `${v.aux === 'sein' ? 'ist' : 'hat'} ${v.p2}`,
        rank: v.rank, save: { de: v.inf, tr },
      };
    });
  }

  // the umlaut on the last a/o/u/au of a word (case kept): Haus → Häus, Apfel → Äpfel; '' when there is none
  const UMLAUT = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' };
  function umlaut(word) {
    const w = String(word || '');
    if (/chen$/.test(w)) return ''; // -chen words never change (das Häuschen → die Häuschen)
    const m = /(a|A)(u)(?!.*[aouAOU])|([aouAOU])(?!.*[aouAOU])/.exec(w);
    if (!m) return '';
    if (!m[1] && m[3].toLowerCase() === 'u' && /[eEäÄ]$/.test(w.slice(0, m.index))) return ''; // eu, äu: no umlaut
    if (m[1]) return w.slice(0, m.index) + UMLAUT[m[1]] + 'u' + w.slice(m.index + 2);
    return w.slice(0, m.index) + UMLAUT[m[3]] + w.slice(m.index + 1);
  }

  function shuffle(list, rng) {
    return shuffled(list.length, rng).map((i) => list[i]);
  }

  // "çoğulu ne?": the right plural and two wrong ones made by the usual plural rules; none of the wrong
  // ones is a real noun form (another noun's singular or plural, `forms`), except the word itself
  // unchanged. null when fewer than two wrong ones are left.
  function pluralChoices(noun, forms, rng = Math.random) {
    const sg = String(noun.sg || '');
    const pl = String(noun.pl || '');
    const known = forms instanceof Set ? forms : new Set(forms || []);
    const u = umlaut(sg);
    const ends = (x) => sg.endsWith(x);
    const weak = ends('e') || ends('el') || ends('er') || ends('en'); // these never add -e or -er
    const raw = [
      weak ? '' : `${sg}e`,
      ends('e') || ends('el') || ends('er') ? `${sg}n` : ends('en') ? '' : `${sg}en`,
      weak ? '' : `${sg}er`,
      u && !weak ? `${u}e` : '',
      u && !weak ? `${u}er` : '',
      u && weak && !ends('e') ? u : '',
      `${sg}s`,
      sg,
    ];
    const wrong = [];
    for (const c of raw) {
      if (!c || c === pl || wrong.includes(c)) continue;
      if (c !== sg && known.has(c)) continue;
      wrong.push(c);
    }
    if (wrong.length < 2) return null;
    const picked = shuffle(wrong, rng).slice(0, 2);
    return shuffle([pl, ...picked], rng).map((x) => `die ${x}`);
  }

  function pluralItems(nouns, words, forms, rng = Math.random) {
    const out = [];
    for (const n of Array.isArray(nouns) ? nouns : []) {
      if (!n || !ARTICLES.includes(n.article) || !n.sg || !n.pl || rude(n.sg)) continue;
      const choices = pluralChoices(n, forms, rng);
      if (!choices) continue;
      const id = `${n.article} ${n.sg}`;
      const tr = trOf(words, n.rank);
      out.push({ id, prompt: id, tr, choices, correct: `die ${n.pl}`, rank: n.rank, save: { de: id, tr } });
    }
    return out;
  }

  // the items up to a level by their rank in the most common words; '' or C1 = all
  function byRank(items, level) {
    const list = Array.isArray(items) ? items : [];
    return LIMITS[level] ? list.filter((x) => x.rank < LIMITS[level]) : list.slice();
  }

  // the items the learner has saved: verbs by their dictionary form, nouns with their article
  function inVocab(items, vocab) {
    const saved = new Set();
    for (const e of Array.isArray(vocab) ? vocab : []) {
      if (!e) continue;
      const base = String(e.lemma || e.word || '');
      saved.add(ARTICLES.includes(e.article) ? `${e.article} ${base}` : base);
    }
    // conjugation items ("sehen|du") match by their verb (6.0)
    return (Array.isArray(items) ? items : []).filter((x) => saved.has(x.id) || (x.save && saved.has(x.save.de)));
  }

  // 6.0/6.1: "Fiil çekimi". Wiktionary gives the present for ich / du / er and the past for ich; the other
  // persons follow the regular rules (tests/game.test.js checks them on ~30 verbs):
  //   present wir / sie = infinitive (sein: sind), ihr = stem + t or et (sein: seid);
  //   past: ich = er; ending in -e (machte, wurde): du +st, wir/sie +n, ihr +t; otherwise du +st (+est after
  //   s ß z x d t), wir/sie +en, ihr +t (+et after d t).
  // A separable particle ("stehe auf") stays at the end; a reflexive pronoun ("freue mich") follows the person.
  const PERSONS = [['ich', 'ich'], ['du', 'du'], ['er', 'er/sie/es'], ['wir', 'wir'], ['ihr', 'ihr'], ['sie', 'sie/Sie']];
  const KEYS = PERSONS.map(([k]) => k);
  const REFLEXIVE = { ich: 'mich', du: 'dich', er: 'sich', wir: 'uns', ihr: 'euch', sie: 'sich' };

  // "stehe auf" → { main: 'stehe', tail: 'auf', reflexive: false }; "freue mich" → reflexive
  function splitForm(form) {
    const [main, tail = ''] = String(form || '').split(' ');
    return { main, tail, reflexive: tail === 'mich' || tail === 'mir' };
  }
  const join = (main, tail, reflexive, key) => (reflexive ? `${main} ${REFLEXIVE[key]}` : tail ? `${main} ${tail}` : main);

  function ihrForm(base) {
    if (base === 'sein') return 'seid';
    const stem = base.endsWith('en') ? base.slice(0, -2) : base.slice(0, -1); // tun → tu, sammeln → sammel
    return /[dt]$|(?:[^lrmnhaeiouäöüy]|ch)[mn]$/.test(stem) ? `${stem}et` : `${stem}t`;
  }

  function conjugate(v) {
    const out = { pres: null, past: null };
    const inf = String((v && v.inf) || '');
    const pr = v && v.present;
    if (pr && pr.ich && pr.du && pr.er) {
      const ich = splitForm(pr.ich);
      // the infinitive without its separable particle ("aufstehen" → "stehen")
      let base = inf;
      if (ich.tail && !ich.reflexive) base = inf.startsWith(ich.tail) ? inf.slice(ich.tail.length) : '';
      if (base) {
        const wir = base === 'sein' ? 'sind' : base;
        out.pres = {
          ich: pr.ich, du: pr.du, er: pr.er,
          wir: join(wir, ich.tail, ich.reflexive, 'wir'),
          ihr: join(ihrForm(base), ich.tail, ich.reflexive, 'ihr'),
          sie: join(wir, ich.tail, ich.reflexive, 'sie'),
        };
      }
    }
    const past = v && v.past ? splitForm(v.past) : null;
    if (past && past.main) {
      const m = past.main;
      const weak = m.endsWith('e');
      const du = weak ? `${m}st` : /[sßzxdt]$/.test(m) ? `${m}est` : `${m}st`;
      const wir = weak ? `${m}n` : `${m}en`;
      const ihr = weak ? `${m}t` : /[dt]$/.test(m) ? `${m}et` : `${m}t`;
      const f = { ich: m, du, er: m, wir, ihr, sie: wir };
      out.past = Object.fromEntries(KEYS.map((k) => [k, join(f[k], past.tail, past.reflexive, k)]));
    }
    return out;
  }

  // tense: 'pres' (default) or 'past'. One person per verb and round (rng); the wrong choices are other
  // persons' forms of the same verb and tense (the infinitive fills in when they run short).
  function conjItems(verbs, words, rng = Math.random, tense = 'pres') {
    const out = [];
    for (const v of Array.isArray(verbs) ? verbs : []) {
      if (!v || rude(v.inf)) continue;
      const forms = conjugate(v)[tense === 'past' ? 'past' : 'pres'];
      if (!forms) continue;
      const [key, label] = PERSONS[Math.min(5, Math.floor(rng() * 6))];
      const right = forms[key];
      const others = shuffle([...new Set(KEYS.map((k) => forms[k]))].filter((x) => x !== right), rng);
      if (others.length < 2 && v.inf !== right && !others.includes(v.inf)) others.push(v.inf); // only when short
      if (others.length < 2) continue;
      const tr = trOf(words, v.rank);
      out.push({
        id: `${v.inf}|${key}${tense === 'past' ? '|past' : ''}`, prompt: `${label} ___ (${v.inf})`, tr,
        choices: shuffle([right, ...others.slice(0, 2)], rng), correct: right, rank: v.rank, save: { de: v.inf, tr }, say: `${key} ${right}`,
      });
    }
    return out;
  }

  // best scores per mode and word source; 5.8 kept one flat object for the article game
  function normalizeBest(best) {
    const b = best && typeof best === 'object' ? best : {};
    const out = { artikel: {}, hilfsverb: {}, plural: {}, cekim: {}, cumle: {}, dinle: {} };
    for (const [k, v] of Object.entries(b)) {
      if (Number.isFinite(v)) out.artikel[k] = v;
      else if (MODES.includes(k) && v && typeof v === 'object') Object.assign(out[k], v);
    }
    return out;
  }

  // ───── 6.2: "Cümleyi kur" ─────
  // A sentence of 4–9 plain words (a comma may follow a word) ending in . ! or ?; the first word stays in
  // place as a start and keeps only one right order where German allows two ("Morgen gehe ich" / "Ich gehe morgen").
  const SENTENCE_WORD = /^\p{L}+(-\p{L}+)?,?$/u;
  function splitSentence(de) {
    const m = /^(.*\S)\s*([.!?])$/.exec(String(de || '').trim());
    if (!m) return null;
    const words = m[1].split(/\s+/);
    if (words.length < 4 || words.length > 9 || !words.every((w) => SENTENCE_WORD.test(w))) return null;
    if (words.some((w) => rude(w.replace(/,$/, '')))) return null;
    return { words, end: m[2] };
  }

  // pairs: [{ rank, de, tr }] → items with the words after the first as shuffled tiles ({ w, i })
  function sentenceItems(pairs, rng = Math.random) {
    const out = [];
    for (const p of Array.isArray(pairs) ? pairs : []) {
      const sp = p && splitSentence(p.de);
      if (!sp) continue;
      const rest = sp.words.slice(1).map((w, k) => ({ w, i: k + 1 }));
      let tiles = shuffle(rest, rng);
      for (let k = 0; k < 5 && tiles.every((t, j) => t.w === rest[j].w); k++) tiles = shuffle(rest, rng);
      if (tiles.every((t, j) => t.w === rest[j].w)) tiles = rest.slice(1).concat(rest[0]); // never already in order
      out.push({ id: p.de, kind: 'sentence', tr: String(p.tr || ''), words: sp.words, end: sp.end, tiles, rank: Number(p.rank) || 0, say: p.de });
    }
    return out;
  }

  // a round of n sentences: tap the words in order; a sentence without a wrong tap is worth 10, else 5
  function sentenceRound(items, rng = Math.random, n = 10) {
    const list = Array.isArray(items) ? items : [];
    const picked = shuffle(list, rng).slice(0, n);
    return { items: picked, idx: 0, pos: 1, cur: 0, score: 0, right: 0, wrong: 0, errors: 0, mistakes: [], done: !picked.length };
  }

  // → null when the round is over; { ok:false } for a wrong word; { ok:true } or, at the sentence's end,
  // { ok:true, complete:true, points, done }. A word that appears twice is right wherever it is next.
  function tapWord(round, word) {
    if (!round || round.done) return null;
    const it = round.items[round.idx];
    if (word !== it.words[round.pos]) {
      round.cur += 1;
      round.errors += 1;
      return { ok: false, expected: it.words[round.pos] };
    }
    round.pos += 1;
    if (round.pos < it.words.length) return { ok: true };
    const points = round.cur ? 5 : 10;
    round.score += points;
    if (round.cur) { round.wrong += 1; round.mistakes.push(it); } else round.right += 1;
    round.idx += 1;
    round.pos = 1;
    round.cur = 0;
    round.done = round.idx >= round.items.length;
    return { ok: true, complete: true, points, done: round.done };
  }

  // the learner's saved video sentences that have a Turkish line (the "Kelimelerim" source)
  function sentencesFromVocab(vocab) {
    const seen = new Set();
    const out = [];
    for (const e of Array.isArray(vocab) ? vocab : []) {
      if (!e || !e.sentence || !e.sentenceTr) continue;
      let de = String(e.sentence).trim().replace(/\s+/g, ' ');
      if (!/[.!?]$/.test(de)) de += '.';
      if (seen.has(de) || !splitSentence(de)) continue;
      seen.add(de);
      out.push({ rank: 0, de, tr: String(e.sentenceTr).trim() });
    }
    return out;
  }

  // ───── 6.2: "Dinle ve seç" ─────
  // listen: [{ rank, near }] (src/listen.js); words: src/common.js WORDS. The word is said aloud; the choices
  // are the word and two of its look-alikes; info ("die Bank") and tr are shown after the answer.
  function listenItems(listen, words, rng = Math.random) {
    const out = [];
    for (const x of Array.isArray(listen) ? listen : []) {
      const w = Array.isArray(words) && words[x.rank];
      if (!w || !Array.isArray(x.near) || x.near.length < 2) continue;
      const m = /^(?:der|die|das) (\S+)$/.exec(w.de);
      const word = m ? m[1] : w.de;
      if (rude(word)) continue;
      const two = shuffle(x.near, rng).slice(0, 2);
      out.push({
        id: word, prompt: '🔊', say: word, info: w.de, tr: String(w.tr || ''), choices: shuffle([word, ...two], rng), correct: word,
        rank: x.rank, save: { de: w.de, tr: String(w.tr || '') },
      });
    }
    return out;
  }

  return {
    ARTICLES, MODES, sentenceItems, sentenceRound, tapWord, sentencesFromVocab, listenItems, nouns, nounsFromVocab, levelPool, newRound, nextWord, answer, summary, saveBest,
    auxItems, umlaut, pluralChoices, pluralItems, byRank, inVocab, normalizeBest, conjItems, conjugate, rude,
  };
});
