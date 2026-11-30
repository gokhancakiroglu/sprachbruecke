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
  };
  const state = { mode: 'artikel', level: 'A1', tense: 'pres', round: null, word: null, endsAt: 0, timer: 0, locked: false, challenge: null };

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
    $('how').textContent = `${HOW[state.mode]} 60 saniye; üst üste doğrular daha çok puan getirir (5'ten sonra ×1,5, 10'dan sonra ×2).`;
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
    state.round = G.newRound(pool);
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
    $('word').textContent = w.choices ? w.prompt : w.noun;
    $('tr').textContent = w.tr || '';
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
    if (res.ok) {
      fb.textContent = `+${res.points}`;
      fb.className = 'play-fb ok';
      setTimeout(() => { state.locked = false; if (state.round) next(); }, 280);
    } else {
      fb.textContent = state.word.choices ? `${state.word.prompt} → ${res.correct}` : `${res.correct} ${state.word.noun}`;
      fb.className = 'play-fb bad';
      setTimeout(() => { state.locked = false; if (state.round) next(); }, 1300);
    }
  }

  function end() {
    clearInterval(state.timer);
    if (!state.round) return;
    const s = G.summary(state.round);
    state.round = null;
    const best = readBest();
    if (s.score > best) writeBest(s.score);
    $('end-title').textContent = s.score > best && s.score > 0 ? `🏆 Yeni rekor: ${s.score} puan!` : `${s.score} puan`;
    $('end-line').textContent = `${s.right} doğru · ${s.wrong} yanlış · %${s.accuracy} isabet · en uzun seri ${s.bestCombo}`;
    const c = state.challenge;
    const same = c && c.mode === state.mode && c.level === state.level && (c.mode !== 'cekim' || c.tense === state.tense);
    $('beat').hidden = !same;
    if (same) $('beat').textContent = s.score > c.points ? `🎉 Arkadaşını geçtin: ${s.score} > ${c.points}` : s.score === c.points ? `Berabere: ${s.score}` : `Arkadaşın önde: ${c.points}. Bir daha dene!`;
    renderShare(s.score);
    const list = $('mistakes');
    list.textContent = '';
    for (const w of s.mistakes) {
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
    if (!state.round || e.ctrlKey || e.metaKey || e.altKey) return;
    const list = choicesOf(state.word);
    const i = Number(e.key) - 1;
    if (Number.isInteger(i) && i >= 0 && i < list.length) { e.preventDefault(); pick(list[i]); }
  });

  $('go').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('menu').addEventListener('click', renderStart);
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
