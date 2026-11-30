// Sprachbrücke website – "Tavsiye et": share links for the big apps. Each link carries the
// page address and a ready-made recommendation; everything is URL-encoded (Turkish letters, "&").
// No browser dependencies; unit-tested in tests/share.test.js.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.SBShare = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const enc = encodeURIComponent;

  // subject (6.1): the e-mail subject; the game page uses its own
  function links(url, text, subject) {
    const u = enc(url);
    const t = enc(text);
    return {
      whatsapp: `https://wa.me/?text=${enc(`${text} ${url}`)}`,
      telegram: `https://t.me/share/url?url=${u}&text=${t}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      x: `https://x.com/intent/post?text=${t}&url=${u}`,
      email: `mailto:?subject=${enc(subject || 'Almanca öğrenmek için ücretsiz bir eklenti: Sprachbrücke')}&body=${enc(`${text}\n\n${url}`)}`,
    };
  }

  return { links };
});
