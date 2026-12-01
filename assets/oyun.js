// Sprachbrücke website – the game page (6.1). The rules are the extension's (assets/sb-game.js), the
// questions come from assets/oyun-lib.js. Nothing is sent anywhere: the best scores stay in this browser
// and a challenge link only carries score, mode and level (in the "#…" part, which no server sees).
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const G = window.SBGame;
  const O = window.SBOyun;
  const DATA = window.SBGameData;
  const SECONDS = 60;
  const HOW = {
    artikel: 'İsmin artikelini seç: der, die ya da das.',
    hilfsverb: 'Fiilin geçmiş zamanı (Perfekt) hat ile mi, ist ile mi kurulur?',
    plural: 'İsmin doğru çoğulunu seç.',
    cekim: 'Fiilin doğru çekimini seç: ich, du, er/sie/es, wir, ihr, sie/Sie.',
    cumle: 'Türkçesine bakarak Almanca cümleyi kur: kelimelere sırayla dokun. İlk kelime yerinde. 10 cümle, süre yok; hatasız cümle 10, hatalı cümle 5 puan.',
    dinle: 'Duyduğun kelimenin doğru yazılışını seç. 🔊 ya da Boşluk tuşu tekrar okutur.',
  };
  // 6.2: the device's German voice for "Dinle ve seç" (and 🔊 at the end of a sentence)
  // the device's own voice first: it speaks on the device; an online voice (Google) gets the text
  const germanVoice = () => {
    try { const de = speechSynthesis.getVoices().filter((v) => /^de/i.test(v.lang || '')); return de.find((v) => v.localService) || de[0] || null; } catch (e) { return null; }
  };
  function speak(text, rate = 0.85) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.rate = rate;
      const v = germanVoice();
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* no speech here */ }
  }
  const state = { mode: 'artikel', level: 'A1', tense: 'pres', round: null, sround: null, used: new Set(), word: null, endsAt: 0, timer: 0, locked: false, challenge: null };

  const el = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
    return e;
  };

  // best scores in this browser only; a blocked storage just means no records
  const bestKey = () => `sb-oyun-${state.mode}-${state.level}${state.mode === 'cekim' && state.tense === 'past' ? '-past' : ''}`;
  const readBest = () => { try { return Number(localStorage.getItem(bestKey())) || 0; } catch (e) { return 0; } };
  const writeBest = (n) => { try { localStorage.setItem(bestKey(), String(n)); } catch (e) { /* private window */ } };

  function show(id) { for (const s of ['start', 'play', 'end']) $(s).hidden = s !== id; }

  function renderStart() {
    const modes = $('modes');
    modes.textContent = '';
    for (const [id, label] of Object.entries(O.MODES)) {
      modes.append(el('button', { class: 'mode-btn', type: 'button', 'aria-pressed': String(id === state.mode), onclick: () => { state.mode = id; renderStart(); } }, label));
    }
    $('level').value = state.level;
    $('tense').value = state.tense;
    $('tense-wrap').hidden = state.mode !== 'cekim';
    $('how').textContent = state.mode === 'cumle' ? HOW.cumle : `${HOW[state.mode]} 60 saniye; üst üste doğrular daha çok puan getirir (5'ten sonra ×1,5, 10'dan sonra ×2).`;
    const noVoice = state.mode === 'dinle' && !germanVoice();
    $('voice-note').hidden = !noVoice;
    $('go').disabled = noVoice;
    const best = readBest();
    $('best').textContent = best ? `Bu tarayıcıdaki en iyi puanın: ${best}` : '';
    const c = state.challenge;
    $('challenge').hidden = !c;
    if (c) $('challenge').textContent = `Arkadaşın ${O.modeLabel(c.mode, c.tense)} · ${c.level} oyununda ${c.points} puan yaptı. Geçebilir misin?`;
    show('start');
  }

  function start() {
    const pool = O.items(DATA, G, state.mode, state.level, state.tense, Math.random);
    if (!pool.length) return;
    if (state.mode === 'cumle') { startSentences(pool); return; }
    if (state.mode === 'dinle' && !germanVoice()) return;
    $('time').parentElement.hidden = false;
    $('sec').hidden = false;
    state.round = G.newRound(pool);
    state.round.mode = state.mode;
    state.endsAt = Date.now() + SECONDS * 1000;
    state.locked = false;
    clearInterval(state.timer);
    state.timer = setInterval(tick, 200);
    show('play');
    next();
  }

  function tick() {
    const left = Math.max(0, state.endsAt - Date.now());
    $('time').style.width = `${(left / (SECONDS * 1000)) * 100}%`;
    $('sec').textContent = `${Math.ceil(left / 1000)} sn`;
    if (!left) end();
  }

  const choicesOf = (w) => (w && w.choices) || G.ARTICLES;

  function next() {
    const r = state.round;
    const w = G.nextWord(r);
    state.word = w;
    $('score').textContent = `${r.score} puan`;
    $('combo').textContent = r.combo >= 2 ? `🔥 ${r.combo} seri` : '';
    $('word').className = 'play-word';
    $('word').textContent = '';
    if (state.round.mode === 'dinle') { // 6.2: the word is heard, not shown
      $('word').append(el('button', { class: 'btn ghost listen-btn', type: 'button', onclick: () => speak(w.say, 0.8) }, '🔊 Tekrar dinle'));
      $('tr').textContent = 'Duyduğun kelimeyi seç';
      setTimeout(() => { if (state.word === w) speak(w.say); }, 150);
    } else {
      $('word').textContent = w.choices ? w.prompt : w.noun;
      $('tr').textContent = w.tr || '';
    }
    $('fb').textContent = '';
    $('fb').className = 'play-fb';
    const btns = $('btns');
    btns.textContent = '';
    btns.className = `play-btns n${choicesOf(w).length} ${w.choices ? 'texty' : ''}`;
    choicesOf(w).forEach((c, i) => btns.append(el('button', {
      class: `play-btn ${w.choices ? '' : `art-${c}`}`, type: 'button', lang: 'de', 'data-choice': c, onclick: () => pick(c),
    }, c, el('small', null, String(i + 1)))));
  }

  function pick(choice) {
    if (!state.round || !state.word || state.locked || Date.now() >= state.endsAt) return;
    const res = G.answer(state.round, state.word, choice);
    for (const b of $('btns').children) {
      if (b.dataset.choice === res.correct) b.classList.add('right');
      else if (b.dataset.choice === choice) b.classList.add('wrong');
    }
    const fb = $('fb');
    state.locked = true;
    const heard = state.word.info ? `${state.word.info} — ${state.word.tr}` : ''; // 6.2: the meaning after the answer
    if (res.ok) {
      fb.textContent = heard ? `+${res.points} · ${heard}` : `+${res.points}`;
      fb.className = 'play-fb ok';
      setTimeout(() => { state.locked = false; if (state.round) next(); }, heard ? 900 : 280);
    } else if (heard) {
      fb.textContent = `${res.correct} · ${heard}`;
      fb.className = 'play-fb bad';
      setTimeout(() => { state.locked = false; if (state.round) next(); }, 1800);
    } else {
      fb.textContent = state.word.choices ? `${state.word.prompt} → ${res.correct}` : `${res.correct} ${state.word.noun}`;
      fb.className = 'play-fb bad';
      setTimeout(() => { state.locked = false; if (state.round) next(); }, 1300);
    }
  }

  // ───── 6.2: "Cümleyi kur": tap the words in order, 10 sentences, no timer ─────
  function startSentences(items) {
    clearInterval(state.timer);
    state.round = null;
    state.sround = G.sentenceRound(items, Math.random, 10);
    state.used = new Set();
    state.locked = false;
    $('time').parentElement.hidden = true;
    $('sec').hidden = true;
    show('play');
    renderSentence();
  }

  function renderSentence(done) {
    const r = state.sround;
    const it = done ? done.item : r.items[r.idx];
    $('score').textContent = `${r.score} puan`;
    $('combo').textContent = `${Math.min(r.idx + (done ? 0 : 1), r.items.length)} / ${r.items.length}`;
    $('tr').textContent = it.tr;
    const line = $('word');
    line.className = `play-word sentence${done ? ' done' : ''}`;
    line.textContent = '';
    const shown = done ? it.words : it.words.slice(0, r.pos);
    shown.forEach((w, i) => line.append(el('span', { class: i === 0 ? 'sw first' : 'sw' }, w)));
    for (let k = done ? it.words.length : r.pos; k < it.words.length; k++) line.append(el('span', { class: 'sw gap' }, '___'));
    line.append(el('span', { class: 'send' }, it.end));
    const btns = $('btns');
    btns.textContent = '';
    btns.className = 'play-btns tiles';
    if (!done) {
      it.tiles.filter((t) => !state.used.has(t)).forEach((t, i) => btns.append(el('button', {
        class: 'play-btn', type: 'button', lang: 'de', onclick: (ev) => tap(t, ev.currentTarget),
      }, t.w, el('small', null, String(i + 1)))));
    }
    $('fb').textContent = done ? `✓ +${done.points}` : '';
    $('fb').className = `play-fb${done ? ' ok' : ''}`;
  }

  function tap(t, btn) {
    const r = state.sround;
    if (!r || r.done || state.locked) return;
    const it = r.items[r.idx];
    const res = G.tapWord(r, t.w);
    if (!res) return;
    if (!res.ok) {
      btn.classList.remove('shake');
      void btn.offsetWidth;
      btn.classList.add('shake');
      $('fb').textContent = '✗ Bu kelime şimdi değil';
      $('fb').className = 'play-fb bad';
      return;
    }
    state.used.add(t);
    if (!res.complete) { renderSentence(); return; }
    state.locked = true;
    renderSentence({ item: it, points: res.points });
    speak(it.say, 0.9);
    setTimeout(() => {
      state.locked = false;
      state.used = new Set();
      if (res.done) end(); else renderSentence();
    }, 2000);
  }

  function end() {
    clearInterval(state.timer);
    if (state.sround) { // 6.2: the sentence round
      const r = state.sround;
      state.sround = null;
      const total = r.right + r.wrong;
      state.round = { sentenceSummary: { score: r.score, right: r.right, wrong: r.wrong, accuracy: total ? Math.round((r.right / total) * 100) : 0, bestCombo: 0, mistakes: r.mistakes } };
    }
    if (!state.round) return;
    const sentences = !!state.round.sentenceSummary;
    const s = sentences ? state.round.sentenceSummary : G.summary(state.round);
    state.round = null;
    const best = readBest();
    if (s.score > best) writeBest(s.score);
    $('end-title').textContent = s.score > best && s.score > 0 ? `🏆 Yeni rekor: ${s.score} puan!` : `${s.score} puan`;
    $('end-line').textContent = sentences ? `${s.right} cümle hatasız · ${s.wrong} cümle hatalı · %${s.accuracy} hatasız`
      : `${s.right} doğru · ${s.wrong} yanlış · %${s.accuracy} isabet · en uzun seri ${s.bestCombo}`;
    const c = state.challenge;
    const same = c && c.mode === state.mode && c.level === state.level && (c.mode !== 'cekim' || c.tense === state.tense);
    $('beat').hidden = !same;
    if (same) $('beat').textContent = s.score > c.points ? `🎉 Arkadaşını geçtin: ${s.score} > ${c.points}` : s.score === c.points ? `Berabere: ${s.score}` : `Arkadaşın önde: ${c.points}. Bir daha dene!`;
    renderShare(s.score);
    const list = $('mistakes');
    list.textContent = '';
    for (const w of s.mistakes) {
      if (w.kind === 'sentence' || w.info) { // 6.2
        list.append(el('li', null, el('b', { lang: 'de' }, w.kind === 'sentence' ? w.say : w.info), w.tr ? ` — ${w.tr}` : ''));
        continue;
      }
      list.append(w.choices
        ? el('li', null, el('b', { lang: 'de' }, w.prompt), ' → ', el('span', { lang: 'de' }, w.correct), w.tr ? ` — ${w.tr}` : '')
        : el('li', null, el('b', { class: `art-${w.article}`, lang: 'de' }, w.article), ` ${w.noun}`, w.tr ? ` — ${w.tr}` : ''));
    }
    $('mistakes-box').hidden = !s.mistakes.length;
    show('end');
  }

  function renderShare(points) {
    const c = { mode: state.mode, level: state.level, points, tense: state.tense };
    const url = `${location.origin}${location.pathname}${O.challengeHash(c)}`;
    const text = O.shareText(c);
    const links = window.SBShare.links(url, text, 'Bana Almanca oyununda meydan okur musun?');
    const box = $('share');
    box.textContent = '';
    const a = (cls, href, label) => el('a', { class: `sh ${cls}`, href, target: '_blank', rel: 'noopener' }, label); // the home page's share look
    box.append(a('wa', links.whatsapp, 'WhatsApp'), a('tg', links.telegram, 'Telegram'), a('xx', links.x, 'X'), a('em', links.email, 'E-posta'));
    if (navigator.share) box.append(el('button', { class: 'sh native', type: 'button', onclick: () => navigator.share({ title: 'Sprachbrücke oyunu', text, url }).catch(() => {}) }, 'Paylaş…'));
    box.append(el('button', {
      class: 'sh native', type: 'button',
      onclick: async () => {
        let ok = false;
        try { await navigator.clipboard.writeText(`${text} ${url}`); ok = true; } catch (e) { ok = false; }
        $('copied').textContent = ok ? 'Kopyalandı. İstediğin yere yapıştırabilirsin.' : 'Kopyalanamadı; bağlantıyı adres çubuğundan alabilirsin.';
      },
    }, 'Kopyala'));
  }

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (state.sround && !state.locked) { // 6.2: the number of a tile
      const r = state.sround;
      const left = r.items[r.idx].tiles.filter((t) => !state.used.has(t));
      const n = Number(e.key) - 1;
      if (Number.isInteger(n) && n >= 0 && n < left.length) { e.preventDefault(); tap(left[n], $('btns').children[n]); }
      return;
    }
    if (!state.round) return;
    if (state.round.mode === 'dinle' && e.code === 'Space' && state.word) { e.preventDefault(); speak(state.word.say, 0.8); return; }
    const list = choicesOf(state.word);
    const i = Number(e.key) - 1;
    if (Number.isInteger(i) && i >= 0 && i < list.length) { e.preventDefault(); pick(list[i]); }
  });

  $('go').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('menu').addEventListener('click', renderStart);
  try { speechSynthesis.addEventListener('voiceschanged', () => { if (!state.round && !state.sround && !$('start').hidden) renderStart(); }); } catch (e) { /* no speech */ }
  $('level').addEventListener('change', () => { state.level = $('level').value; renderStart(); });
  $('tense').addEventListener('change', () => { state.tense = $('tense').value; renderStart(); });

  // a friend's challenge: the same mode and level, ready to start
  state.challenge = O.parseChallenge(location.hash);
  if (state.challenge) Object.assign(state, { mode: state.challenge.mode, level: state.challenge.level, tense: state.challenge.tense });
  renderStart();

  // the extension needs a computer: on a phone or tablet the button explains that (install section);
  // on a computer it downloads the newest zip when the version file says which one (6.1.1)
  const phone = window.matchMedia('(pointer: coarse), (max-width: 820px)').matches;
  if (phone) {
    $('dl').textContent = '💻 Bilgisayarına ücretsiz kur';
  } else {
    fetch('surum.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      const v = d && typeof d.latest === 'string' && /^\d+\.\d+\.\d+$/.test(d.latest) ? d.latest : '';
      if (v) $('dl').href = `https://github.com/gokhancakiroglu/sprachbruecke/releases/download/v${v}/Sprachbruecke-${v}.zip`;
    }).catch(() => { /* the link to the install section stays */ });
  }

  // a second challenge link opened in the same tab changes only the "#…" part (6.1.1)
  window.addEventListener('hashchange', () => {
    const c = O.parseChallenge(location.hash);
    if (!c || state.round) return;
    state.challenge = c;
    Object.assign(state, { mode: c.mode, level: c.level, tense: c.tense });
    renderStart();
  });
})();
