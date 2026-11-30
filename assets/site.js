// Sprachbrücke website: download / support / "already installed" (from surum.json and the
// extension), the self-playing scenes, "kendin dene" and "tavsiye et". No libraries, no
// requests to other sites.
/* global SBShare */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const PAGE = 'https://gokhancakiroglu.github.io/sprachbruecke/';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ───────── surum.json and the installed extension (unchanged from the old page) ─────────
  // Sprachbrücke's fixed id (manifest "key"); from 5.1 on it answers this site: installed version, open the update page
  const EXT_ID = 'pkgpdckcgcajebkfidjgajphanhgmalf';
  const RELEASES = 'https://github.com/gokhancakiroglu/sprachbruecke/releases';
  const ask = (msg) => new Promise((resolve) => {
    try {
      if (!(window.chrome && chrome.runtime && chrome.runtime.sendMessage)) { resolve(null); return; }
      chrome.runtime.sendMessage(EXT_ID, msg, (r) => { void chrome.runtime.lastError; resolve(r || null); });
    } catch (e) { resolve(null); }
  });
  const newer = (a, b) => {
    const x = String(a).split('.').map(Number);
    const y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };
  const file = fetch('surum.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  Promise.all([file, ask({ type: 'hello' })]).then(([d, me]) => {
    const ok = d && /^\d+(\.\d+){0,3}$/.test(d.latest || '') && /^https:\/\//.test(d.url || '');
    // the download buttons point at the newest version announced in surum.json, as a GitHub release
    // file (GitHub counts its downloads: istatistik.html). The one-click update keeps using d.url.
    if (ok) {
      $('ver').textContent = d.latest;
      const zip = `${RELEASES}/download/v${d.latest}/Sprachbruecke-${d.latest}.zip`;
      $('dl').href = zip;
      $('dl2').href = zip;
    }
    // "💛 Destek ol": only a known payment site, over https (same rule as the extension)
    try {
      const u = d && d.support && new URL(d.support.url);
      const known = u && u.protocol === 'https:' && (/^(www\.)?(ko-fi\.com|steadyhq\.com|patreon\.com|buymeacoffee\.com|paypal\.com|paypal\.me)$/.test(u.hostname)
        || (u.hostname === 'github.com' && /^\/sponsors\//.test(u.pathname)));
      if (known) {
        $('support-link').href = u.href;
        // 5.9: PayPal as a second button (paypal.me or paypal.com only, https; same rule as the extension)
        try {
          const pp = typeof d.support.paypal === 'string' && new URL(d.support.paypal.trim());
          if (pp && pp.protocol === 'https:' && /^(www\.)?(paypal\.com|paypal\.me)$/.test(pp.hostname)) {
            $('support-paypal').href = pp.href;
            $('support-paypal').hidden = false;
          }
        } catch (e) { /* no PayPal button */ }
        $('support-top').hidden = false;
        if (typeof d.support.text === 'string' && d.support.text.trim()) $('support-text').textContent = d.support.text.trim().slice(0, 120);
        $('destek').hidden = false;
        // 5.6: goal "Bu ayın hedefi: 20 destekçi · şu an 7" (same rules as the extension's notice.js)
        const g = d.support.goal;
        const whole = (n, min) => Number.isInteger(n) && n >= min && n <= 100000;
        if (g && whole(g.current, 0) && whole(g.target, 1)) {
          $('goal-fill').style.width = `${Math.min(100, Math.round((g.current / g.target) * 100))}%`;
          const extra = typeof g.text === 'string' && g.text.trim() ? ` · ${g.text.trim().slice(0, 80)}` : '';
          $('goal-text').textContent = `Bu ayın hedefi: ${g.target} destekçi · şu an ${g.current}${extra}`;
          $('goal').hidden = false;
        }
        // names (plain text) and, since 5.7, an optional Instagram handle shown as a link
        const handle = (v) => {
          let s = typeof v === 'string' ? v.trim() : '';
          const m = /^https:\/\/(?:www\.)?instagram\.com\/([^/?#]+)\/?(?:[?#].*)?$/i.exec(s);
          if (m) s = m[1];
          s = s.replace(/^@/, '');
          return /^[A-Za-z0-9._]{1,30}$/.test(s) ? s : '';
        };
        const people = [];
        for (const n of Array.isArray(d.support.thanks) ? d.support.thanks : []) {
          const e = typeof n === 'string' ? { name: n } : n && typeof n === 'object' ? n : {};
          const name = typeof e.name === 'string' ? e.name.trim().slice(0, 40) : '';
          if (name && !people.some((p) => p.name === name)) people.push({ name, ig: handle(e.instagram) });
          if (people.length === 200) break;
        }
        if (people.length) {
          const box = $('thanks-names');
          people.forEach((p, i) => {
            if (i) box.append(' · ');
            box.append(p.name);
            if (p.ig) {
              const a = Object.assign(document.createElement('a'), { href: `https://www.instagram.com/${p.ig}/`, target: '_blank', rel: 'noopener noreferrer', textContent: `@${p.ig}` });
              box.append(' ', a);
            }
          });
          $('thanks').hidden = false;
        }
      }
    } catch (e) { /* no support link */ }
    if (!me || !me.ok || !me.version) return; // not installed here, or older than 5.1
    $('installed').hidden = false;
    if (ok && newer(d.latest, me.version)) {
      $('inst-text').textContent = '';
      $('inst-text').append('Bu bilgisayarda Sprachbrücke ', Object.assign(document.createElement('b'), { textContent: me.version }),
        ' kurulu. Yeni sürüm ', Object.assign(document.createElement('b'), { textContent: d.latest }), ' hazır.');
      $('inst-update').hidden = false;
      $('inst-update').addEventListener('click', async () => {
        $('inst-update').disabled = true;
        const r = await ask({ type: 'openUpdate' });
        $('inst-msg').textContent = r && r.ok
          ? 'Eklentinin güncelleme sayfası yeni sekmede açıldı: orada "⟳ Tek tıkla güncelle"ye basın.'
          : 'Eklentiye ulaşılamadı. Sayfayı yenileyip yeniden deneyin ya da YouTube\'daki şeridi kullanın.';
        $('inst-update').disabled = false;
      });
    } else {
      $('inst-text').textContent = `✓ Bu bilgisayarda en yeni sürüm kurulu (${me.version}).`;
    }
  });

  // ───────── scenes: small scripted animations inside the "screens" ─────────
  // Each scene is a list of [wait ms, step(el)] that loops while the screen is on screen.
  // With "reduce motion" only the final frame is drawn.
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function moveCursor(screen, target, dx = 0.55, dy = 0.75) {
    const c = screen.querySelector('.cursor');
    if (!c || !target) return;
    const s = screen.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    c.style.left = `${t.left - s.left + t.width * dx}px`;
    c.style.top = `${t.top - s.top + t.height * dy}px`;
    c.classList.add('on');
  }
  function tap(screen) {
    const c = screen.querySelector('.cursor');
    if (!c) return;
    c.classList.remove('tap'); void c.offsetWidth; c.classList.add('tap');
  }
  const on = (el, sel, yes = true) => { const x = el.querySelector(sel); if (x) x.classList.toggle('on', yes); };

  const HERO_LINES = [
    { de: 'Guten Morgen! Wie geht es dir?', tr: 'Günaydın! Nasılsın?' },
    { de: 'Ich gehe jetzt zur [die]Arbeit.', tr: 'Şimdi işe gidiyorum.', target: 'Arbeit' },
    { de: 'Am Abend treffe ich [die]Freunde im [das]Café.', tr: 'Akşam arkadaşlarla kafede buluşuyorum.' },
  ];
  function renderLine(p, text) {
    p.textContent = '';
    text.split(' ').forEach((word, i) => {
      if (i) p.append(' ');
      const m = word.match(/^\[(der|die|das)\](.*)$/);
      if (m) {
        const dot = document.createElement('i');
        dot.className = `dot ${m[1]}`;
        p.append(dot);
        word = m[2];
      }
      const span = document.createElement('span');
      span.className = 'w';
      span.textContent = word;
      span.dataset.w = word.replace(/[.,!?]/g, '');
      p.append(span);
    });
  }

  const GAME_ROUNDS = [
    { mode: 'der, die, das', article: true, items: [['Bahnhof', 'der'], ['Tasche', 'die'], ['Fenster', 'das']] },
    { mode: 'haben mi sein mi?', items: [
      ['gehen', 'ist gegangen', ['hat gegangen', 'ist gegangen']],
      ['machen', 'hat gemacht', ['hat gemacht', 'ist gemacht']],
      ['bleiben', 'ist geblieben', ['hat geblieben', 'ist geblieben']]] },
    { mode: 'çoğulu ne?', items: [
      ['das Haus', 'die Häuser', ['die Hausen', 'die Häuser', 'die Hause']],
      ['der Vater', 'die Väter', ['die Väter', 'die Vaters', 'die Vatern']],
      ['das Kind', 'die Kinder', ['die Kinds', 'die Kinden', 'die Kinder']]] },
    { mode: 'fiil çekimi', items: [
      ['du ___ (sehen)', 'siehst', ['sehe', 'siehst', 'sieht']],
      ['er ___ (fahren)', 'fährt', ['fährt', 'fahre', 'fährst']],
      ['ich ___ (können)', 'kann', ['kannst', 'können', 'kann']]] },
  ];
  function setGameButtons(el, choices, article) {
    const box = el.querySelector('.game-btns');
    box.textContent = '';
    box.classList.toggle('wide', !article);
    for (const c of choices) {
      const b = document.createElement('span');
      b.className = 'g-btn';
      b.dataset.a = article ? c : 'x';
      b.dataset.c = c;
      b.textContent = c;
      box.append(b);
    }
  }

  const SCENES = {
    async hero(el, alive) {
      const de = el.querySelector('.sub-de');
      const tr = el.querySelector('.sub-tr');
      const bar = el.querySelector('.bar-fill');
      let p = 9;
      for (const line of HERO_LINES) {
        if (!alive()) return;
        renderLine(de, line.de);
        tr.textContent = line.tr;
        bar.style.setProperty('--p', `${(p += 3)}%`);
        if (line.target) {
          await sleep(1300); if (!alive()) return;
          const w = de.querySelector(`[data-w="${line.target}"]`);
          moveCursor(el, w);
          await sleep(1000); if (!alive()) return;
          on(el, '.badge'); w.classList.add('on');
          await sleep(700); if (!alive()) return;
          tap(el); on(el, '.pop');
          await sleep(3400); if (!alive()) return;
          on(el, '.pop', false); on(el, '.badge', false); w.classList.remove('on');
          el.querySelector('.cursor').classList.remove('on');
          await sleep(600);
        } else {
          await sleep(2600);
        }
      }
    },
    async pause(el, alive) {
      const sub = el.querySelector('.sub-de');
      moveCursor(el, sub, 0.15, -1.2);
      await sleep(1400); if (!alive()) return;
      moveCursor(el, sub, 0.5, 0.5);
      await sleep(900); if (!alive()) return;
      on(el, '.badge');
      await sleep(2600); if (!alive()) return;
      moveCursor(el, sub, 0.8, -1.6);
      await sleep(700);
      on(el, '.badge', false);
      await sleep(1400);
    },
    async popup(el, alive) {
      const hls = el.querySelectorAll('.hl');
      moveCursor(el, hls[0]);
      await sleep(1100); if (!alive()) return;
      tap(el); hls.forEach((h) => h.classList.add('on')); on(el, '.pop');
      await sleep(3600); if (!alive()) return;
      on(el, '.pop', false); hls.forEach((h) => h.classList.remove('on'));
      el.querySelector('.cursor').classList.remove('on');
      await sleep(1400);
    },
    async colors(el, alive) {
      const dots = el.querySelectorAll('.sub-de .dot');
      for (const d of dots) { if (!alive()) return; await sleep(700); d.classList.add('on'); }
      await sleep(3000); if (!alive()) return;
      dots.forEach((d) => d.classList.remove('on'));
      await sleep(800);
    },
    async save(el, alive) {
      const star = el.querySelector('.star');
      const count = el.querySelector('.counter b');
      on(el, '.pop');
      await sleep(1400); if (!alive()) return;
      star.classList.add('on'); star.textContent = '★ Kaydedildi';
      count.textContent = '16'; count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump');
      await sleep(2600); if (!alive()) return;
      on(el, '.pop', false);
      await sleep(700);
      star.classList.remove('on'); star.textContent = '☆ Kaydet'; count.textContent = '15';
      await sleep(900);
    },
    // 5.9: the three game modes one after another
    async game(el, alive) {
      for (const round of GAME_ROUNDS) {
        if (!alive()) return;
        el.querySelector('.g-mode').textContent = round.mode;
        el.querySelector('.g-blank').hidden = !round.article;
        let score = 30;
        let streak = 2;
        let time = 52;
        for (const [word, right, choices] of round.items) {
          if (!alive()) return;
          setGameButtons(el, choices || ['der', 'die', 'das'], round.article);
          el.querySelector('.g-noun').textContent = word;
          await sleep(round.article ? 1000 : 1500); if (!alive()) return;
          const b = [...el.querySelectorAll('.g-btn')].find((x) => x.dataset.c === right);
          b.classList.add('hit');
          score += streak >= 5 ? 15 : 10; streak += 1; time -= 3;
          el.querySelector('.g-score').textContent = String(score);
          el.querySelector('.g-streak').textContent = String(streak);
          el.querySelector('.g-time').textContent = `0:${String(time).padStart(2, '0')}`;
          await sleep(700);
        }
        await sleep(600);
      }
    },
    async dict(el, alive) {
      const typed = el.querySelector('.dict-typed');
      const text = 'Ich habe heute keine Lust.';
      typed.textContent = '';
      on(el, '.dict-ok', false);
      el.querySelector('.sub-de').classList.add('blur');
      await sleep(800);
      for (const ch of text) { if (!alive()) return; typed.textContent += ch; await sleep(85); }
      await sleep(400); if (!alive()) return;
      on(el, '.dict-ok');
      el.querySelector('.sub-de').classList.remove('blur');
      await sleep(2600);
    },
  };

  // The last frame of each scene, for "reduce motion".
  function still(el) {
    const kind = el.dataset.scene;
    if (kind === 'hero') { renderLine(el.querySelector('.sub-de'), HERO_LINES[1].de); el.querySelector('.sub-tr').textContent = HERO_LINES[1].tr; on(el, '.pop'); }
    if (kind === 'pause') on(el, '.badge');
    if (kind === 'popup') { on(el, '.pop'); el.querySelectorAll('.hl').forEach((h) => h.classList.add('on')); }
    if (kind === 'colors') el.querySelectorAll('.sub-de .dot').forEach((d) => d.classList.add('on'));
    if (kind === 'save') { on(el, '.pop'); const s = el.querySelector('.star'); s.classList.add('on'); s.textContent = '★ Kaydedildi'; el.querySelector('.counter b').textContent = '16'; }
    if (kind === 'dict') { el.querySelector('.dict-typed').textContent = 'Ich habe heute keine Lust.'; on(el, '.dict-ok'); el.querySelector('.sub-de').classList.remove('blur'); }
  }

  const screens = [...document.querySelectorAll('[data-scene]')];
  if (reduced || !('IntersectionObserver' in window)) {
    screens.forEach(still);
  } else {
    const running = new Map();
    const start = (el) => {
      if (running.get(el)) return;
      const token = {};
      running.set(el, token);
      const alive = () => running.get(el) === token;
      (async () => { while (alive()) { await SCENES[el.dataset.scene](el, alive); await sleep(300); } })();
    };
    const stop = (el) => running.set(el, null);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? start(e.target) : stop(e.target)));
    }, { threshold: 0.3 });
    screens.forEach((el) => io.observe(el));
    document.addEventListener('visibilitychange', () => { if (document.hidden) screens.forEach(stop); });
  }

  // ───────── "hepsi bir arada": the feature groups start closed on phones ─────────
  if (window.matchMedia('(max-width: 640px)').matches) {
    document.querySelectorAll('.fgroup[open]').forEach((d) => d.removeAttribute('open'));
  }

  // ───────── "kendin dene": the extension's word window on one sentence ─────────
  const AUF = { word: 'aufstehen', mean: 'kalkmak, ayağa kalkmak', note: 'Ayrılabilen fiil: cümlede "stehe … auf" olarak ikiye ayrılır. ≈A1', say: 'aufstehen', group: 'auf' };
  const TRY = [
    ['Ich', { word: 'ich', mean: 'ben', note: 'Şahıs zamiri. ≈A1', say: 'ich' }],
    ['stehe', AUF],
    ['um', { word: 'um', mean: '(saatte) -de/-da', note: '"um sieben Uhr" = saat yedide. ≈A1', say: 'um sieben Uhr' }],
    ['sieben', { word: 'sieben', mean: 'yedi', note: 'Sayı. ≈A1', say: 'sieben' }],
    ['Uhr', { word: 'die Uhr', art: 'die', mean: 'saat', note: 'çoğul: die Uhren · ≈A1', say: 'die Uhr' }],
    ['auf', AUF],
    ['und', { word: 'und', mean: 've', note: 'Bağlaç. ≈A1', say: 'und' }],
    ['gehe', { word: 'gehen', mean: 'gitmek', note: '"ich gehe" = gidiyorum. Perfekt: ist gegangen. ≈A1', say: 'gehen' }],
    ['zur', { word: 'zur = zu + der', mean: '-e, -a (bir yere)', note: '"zu" edatı + "der" (die Arbeit, Dativ) birleşir. ≈A1', say: 'zur Arbeit' }],
    ['Arbeit.', { word: 'die Arbeit', art: 'die', mean: 'iş', note: 'çoğul: die Arbeiten · ≈A1', say: 'die Arbeit' }],
  ];
  const tryDe = $('try-de');
  const pop = $('try-pop');
  let openBtn = null;
  let deVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    deVoice = speechSynthesis.getVoices().find((v) => /^de(-|_|$)/i.test(v.lang)) || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }

  function closePop() {
    pop.hidden = true;
    tryDe.querySelectorAll('.try-w').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (openBtn) openBtn.focus({ preventScroll: true });
    openBtn = null;
  }
  function openPop(btn, info) {
    tryDe.querySelectorAll('.try-w').forEach((b) => b.setAttribute('aria-expanded', String(b === btn || (info.group && b.dataset.group === info.group))));
    $('tp-word').textContent = '';
    if (info.art) { const d = document.createElement('i'); d.className = `dot ${info.art}`; $('tp-word').append(d); }
    $('tp-word').append(info.word);
    $('tp-mean').textContent = info.mean + ' ';
    const tag = document.createElement('span'); tag.className = 'pop-tag'; tag.textContent = 'bu cümlede';
    $('tp-mean').append(tag);
    $('tp-note').textContent = info.note;
    $('tp-say').hidden = !deVoice;
    $('tp-say').onclick = () => {
      const u = new SpeechSynthesisUtterance(info.say);
      u.lang = 'de-DE'; u.voice = deVoice; u.rate = 0.9;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    };
    pop.hidden = false;
    openBtn = btn;
  }
  TRY.forEach(([text, info], i) => {
    if (i) tryDe.append(' ');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'try-w';
    b.textContent = text;
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', 'try-pop');
    if (info.group) b.dataset.group = info.group;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!pop.hidden && openBtn === b) closePop(); else openPop(b, info);
    });
    tryDe.append(b);
  });
  pop.querySelector('.try-close').addEventListener('click', closePop);
  pop.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => { if (!pop.hidden) closePop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) closePop(); });

  // ───────── "tavsiye et" ─────────
  const MSG = 'Almanca öğrenenler için ücretsiz bir Chrome eklentisi: YouTube\'da Almanca altyazının altında Türkçesi, kelimeye tıklayınca anlamı ve kelime tekrarı.';
  $('share-msg').textContent = `"${MSG}"`;
  const links = SBShare.links(PAGE, MSG);
  document.querySelectorAll('#share-btns [data-k]').forEach((a) => { a.href = links[a.dataset.k]; });
  if (navigator.share) {
    $('share-native').hidden = false;
    $('share-native').addEventListener('click', () => navigator.share({ title: 'Sprachbrücke', text: MSG, url: PAGE }).catch(() => {}));
  }
  $('share-copy').addEventListener('click', async () => {
    const text = `${MSG} ${PAGE}`;
    let done = false;
    try { await navigator.clipboard.writeText(text); done = true; } catch (e) {
      const t = document.createElement('textarea');
      t.value = text; document.body.append(t); t.select();
      try { done = document.execCommand('copy'); } catch (e2) { done = false; }
      t.remove();
    }
    $('share-copied').textContent = done ? 'Kopyalandı. Şimdi istediğin yere yapıştırabilirsin.' : 'Kopyalanamadı; yukarıdaki metni seçip kopyalayın.';
  });
})();
