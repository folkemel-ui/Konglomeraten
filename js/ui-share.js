// Del dynastiet: tegner et kort (bilde) med familiens historie og nøkkeltall, og deler det
// med nettleserens deling, laster det ned eller kopierer teksten.
var UIShare = (function () {
  // Lenke til spillet (bare når det kjører fra nettet, ikke fra en fil).
  function gameLink() {
    return /^https?:/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname)
      ? location.origin + location.pathname : '';
  }

  function palette() {
    var css = getComputedStyle(document.documentElement);
    function v(n) { return css.getPropertyValue(n).trim(); }
    return { bg: v('--bg'), panel: v('--panel'), panel2: v('--panel-2'), border: v('--border'), text: v('--text'),
      muted: v('--muted'), accent: v('--accent'), good: v('--good') };
  }

  // Tegner kortet på et lerret (1200 x 630, passer for deling).
  function draw(state) {
    var c = Score.card(state), col = palette();
    var W = 1200, H = 630;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    ctx.fillStyle = col.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = col.panel;
    roundRect(ctx, 32, 32, W - 64, H - 64, 24); ctx.fill();
    ctx.fillStyle = col.accent; ctx.fillRect(32, 32, W - 64, 8);

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col.muted; ctx.font = '600 22px ' + font;
    ctx.fillText('KONGLOMERAT · DYNASTI', 72, 96);
    ctx.fillStyle = col.text; ctx.font = '700 56px ' + font;
    ctx.fillText(c.title, 72, 160);
    ctx.fillStyle = col.muted; ctx.font = '400 26px ' + font;
    ctx.fillText(fit(ctx, c.subtitle, 680), 72, 200);

    // Nøkkeltall i to kolonner til venstre
    c.stats.forEach(function (s, i) {
      var x = 72 + (i % 2) * 330, y = 270 + Math.floor(i / 2) * 100;
      ctx.fillStyle = col.muted; ctx.font = '600 20px ' + font;
      ctx.fillText(s.label.toUpperCase(), x, y);
      ctx.fillStyle = i === 0 ? col.accent : col.text; ctx.font = '700 40px ' + font;
      ctx.fillText(s.value, x, y + 46);
    });

    // Generasjonene til høyre
    var gx = 760;
    ctx.fillStyle = col.panel2; roundRect(ctx, gx - 24, 236, 1168 - 72 - gx + 24 + 24, 330, 16); ctx.fill();
    ctx.fillStyle = col.muted; ctx.font = '600 20px ' + font;
    ctx.fillText('GENERASJONER', gx, 276);
    c.generations.forEach(function (g, i) {
      var y = 320 + i * 52;
      ctx.fillStyle = col.accent; ctx.font = '700 24px ' + font;
      ctx.fillText(g.generation + '.', gx, y);
      ctx.fillStyle = col.text; ctx.font = '600 24px ' + font;
      ctx.fillText(fit(ctx, g.name, 300), gx + 40, y);
      ctx.fillStyle = col.muted; ctx.font = '400 18px ' + font;
      ctx.fillText(fit(ctx, g.text, 300), gx + 40, y + 22);
    });

    ctx.fillStyle = col.muted; ctx.font = '400 20px ' + font;
    ctx.fillText(c.achievements + (gameLink() ? '  ·  ' + gameLink().replace(/^https?:\/\//, '') : ''), 72, H - 64);
    return canvas;
  }

  function fit(ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    while (text.length > 3 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text + '…';
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fileName(state) {
    return 'dynasti-' + Score.card(state).title.toLowerCase().replace(/[^a-z0-9æøå]+/g, '-') + '.png';
  }

  // Åpner en liten dialog med forhåndsvisning og knapper.
  function open(state) {
    var h = UIKit.h;
    var canvas = draw(state);
    var overlay = h('div', { class: 'overlay', id: 'share-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Del dynastiet' });
    var img = h('img', { class: 'share-preview', alt: Score.cardText(state, '').split('\n').slice(0, 2).join(' – '), src: canvas.toDataURL('image/png') });
    var status = h('p', { class: 'hint', role: 'status' });
    var shareBtn = h('button', { class: 'primary', text: 'Del' });
    var dlBtn = h('button', { text: 'Last ned bilde' });
    var copyBtn = h('button', { text: 'Kopier som tekst' });
    var closeBtn = h('button', { class: 'secondary', text: 'Lukk' });
    var canShare = !!(navigator.share && navigator.canShare);
    if (!canShare) shareBtn.hidden = true;
    overlay.appendChild(h('div', { class: 'dialog share' }, [
      h('h2', { text: 'Del dynastiet' }), img,
      h('div', { class: 'buttons' }, [shareBtn, dlBtn, copyBtn, closeBtn]), status
    ]));
    document.body.appendChild(overlay);
    function close() { overlay.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    closeBtn.addEventListener('click', close);
    dlBtn.addEventListener('click', function () {
      var a = h('a', { href: canvas.toDataURL('image/png'), download: fileName(state) });
      document.body.appendChild(a); a.click(); a.remove();
      status.textContent = 'Bildet er lastet ned.';
    });
    copyBtn.addEventListener('click', function () {
      var text = Score.cardText(state, gameLink());
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { status.textContent = 'Teksten er kopiert.'; },
          function () { status.textContent = 'Kunne ikke kopiere.'; });
      } else status.textContent = 'Nettleseren kan ikke kopiere automatisk.';
    });
    shareBtn.addEventListener('click', function () {
      canvas.toBlob(function (blob) {
        var file = new File([blob], fileName(state), { type: 'image/png' });
        var data = { title: Score.card(state).title + ' – Konglomerat', text: Score.cardText(state, gameLink()) };
        if (navigator.canShare({ files: [file] })) data.files = [file];
        navigator.share(data).then(function () { status.textContent = 'Delt!'; }, function () { /* avbrutt */ });
      });
    });
    closeBtn.focus({ preventScroll: true });
    return overlay;
  }

  return { open: open, draw: draw, gameLink: gameLink };
})();
