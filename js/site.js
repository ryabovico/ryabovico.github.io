/*
  site.js — общее для всех страниц: шапка, подвал, фон с шумом и глитчами,
  иконки соцсетей, карточки проектов.
*/
(function () {
  'use strict';
  var S = window.SITE || {};
  var P = window.PROJECTS || [];

  document.documentElement.style.setProperty('--accent', S.accent || '#f8dc3d');

  /* ── маленькие помощники ── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }

  var ICONS = {
    telegram: '<path d="M21.5 4.5L2.5 11.8l5.8 2.1 2.2 6.6 3.3-3.9 5.3 3.9 2.4-16z"/><path d="M8.3 13.9l9.4-6.4-7.2 8.6"/>',
    vimeo: '<path d="M3 8.6c1.4-1.1 2.6-2 3.4-1.4.9.7 1.5 8.3 3.3 8.3 1.6 0 4.6-5 5-7 .5-2.3-1.2-2.5-2.6-1.7 1-3.4 6.6-4 6.4.3-.2 3.8-6.2 11.3-9 11.3-2.7 0-3.5-9-4.8-9-.6 0-1.9 1-1.9 1"/>',
    kinopoisk: '<rect x="3.5" y="9.5" width="17" height="10" rx="1"/><path d="M3.5 9.5l1.2-4.6h15.6l-1.2 4.6M9 4.9L7.7 9.5M14.5 4.9l-1.3 4.6"/>',
    imdb: '<rect x="2.5" y="7" width="19" height="10" rx="2"/><path d="M6 10v4M8.5 14v-4l1.5 2.5 1.5-2.5v4M14 10v4h1a2 2 0 0 0 0-4h-1z"/>',
    youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><path d="M10 9l5 3-5 3z"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="M3.5 6.5l8.5 7 8.5-7"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  function icon(id, size) {
    return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + (ICONS[id] || ICONS.link) + '</svg>';
  }
  function socialsHTML() {
    return '<div class="icons">' + (S.socials || []).filter(function (s) { return s.url; }).map(function (s) {
      return '<a class="icon-btn" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="' + esc(s.label) + '" title="' + esc(s.label) + '">' + icon(s.id) + '</a>';
    }).join('') + '</div>';
  }

  var KINDS = { kino: 'Кино', doc: 'Документальное', travel: 'Тревел' };

  function tileHTML(p) {
    var cover = p.cover || (window.Embed && Embed.parse(p.video) || {}).thumb || '';
    return '<a class="tile" href="project.html?id=' + encodeURIComponent(p.id) + '">' +
      '<div class="tile-frame"' + (cover ? ' style="background-image:url(\'' + esc(cover) + '\')"' : '') + '>' +
        (p.credit ? '<span class="badge">в титрах</span>' : '') +
        (cover ? '' : '<span class="mono">кадр из проекта</span>') +
      '</div>' +
      '<div class="tile-row"><span class="tile-title">' + esc(p.title) + '</span><span class="mono">' + esc(p.year || '') + '</span></div>' +
      '<div class="mono">' + esc(KINDS[p.kind] || '') + ' · ' + esc(p.role || '') + '</div>' +
      (p.desc ? '<p class="tile-desc">' + esc(p.desc) + '</p>' : '') +
    '</a>';
  }

  /* ── шапка и подвал ── */
  function header() {
    var here = document.body.getAttribute('data-page');
    var links = [['projects', 'projects.html', 'Проекты'], ['about', 'about.html', 'Обо мне'], ['contacts', 'contacts.html', 'Контакты']];
    var el = $('#header');
    if (!el) return;
    el.className = 'wrap header';
    el.innerHTML = '<a class="logo" href="index.html">' + esc(S.name) + '</a>' +
      '<nav class="nav" aria-label="Разделы сайта">' + links.map(function (l) {
        return '<a href="' + l[1] + '"' + (here === l[0] ? ' aria-current="page"' : '') + '>' + l[2] + '</a>';
      }).join('') + '</nav>';
  }
  function footer() {
    var el = $('#footer');
    if (!el) return;
    el.className = 'wrap footer';
    el.innerHTML = '<span class="mono">© ' + new Date().getFullYear() + ' ' + esc(S.name) + '</span>' +
      '<a class="mono" href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a>';
  }

  /* ── фон: пиксельный шум + глитчи ── */
  function noise() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = document.createElement('canvas'), gv = document.createElement('canvas');
    cv.className = gv.className = 'fx';
    cv.setAttribute('aria-hidden', 'true'); gv.setAttribute('aria-hidden', 'true');
    var g = S.glitch == null ? 0.1 : S.glitch;
    cv.style.opacity = (0.03 + (S.noise == null ? 0.15 : S.noise) * 0.14).toFixed(3);
    gv.style.opacity = (0.1 + g * 0.25).toFixed(3);
    document.body.prepend(gv); document.body.prepend(cv);
    var PX = 3, last = 0, img = null, events = [], hold = 0;
    var ctx = cv.getContext('2d'), gx = gv.getContext('2d');
    function loop(t) {
      requestAnimationFrame(loop);
      if (document.hidden || t - last < 70) return;
      last = t;
      var w = Math.ceil(innerWidth / PX), h = Math.ceil(innerHeight / PX);
      if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = gv.width = w; cv.height = gv.height = h; img = null; }
      if (!img) img = ctx.createImageData(w, h);
      var d = img.data;
      for (var i = 0; i < d.length; i += 4) { var v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      ctx.putImageData(img, 0, 0);
      gx.clearRect(0, 0, w, h);
      if (hold > 0) hold--;
      else if (g > 0 && Math.random() < 0.02 + 0.12 * g) {
        events = [];
        var n = 1 + ((Math.random() * (1 + 3 * g)) | 0);
        for (var k = 0; k < n; k++) {
          var r = Math.random();
          if (r < 0.55) {
            var wid = (30 + Math.random() * w * 0.7) | 0;
            events.push({ t: 'tear', x: (Math.random() * (w - wid)) | 0, y: (Math.random() * h) | 0, wid: wid, bh: 1 + ((Math.random() * (4 + 14 * g)) | 0), dx: ((Math.random() * 80) - 40) | 0, line: Math.random() < 0.6 });
          } else if (r < 0.85) {
            var blocks = [], bx = (Math.random() * w) | 0, by = (Math.random() * h) | 0, cnt = 6 + ((Math.random() * 18) | 0);
            for (var j = 0; j < cnt; j++) {
              var s = 3 + ((Math.random() * 9) | 0), tone = (Math.random() * 255) | 0;
              blocks.push({ x: bx + (((Math.random() * 14) - 7) | 0) * s, y: by + (((Math.random() * 8) - 4) | 0) * s, s: s, c: 'rgb(' + tone + ',' + tone + ',' + tone + ')' });
            }
            events.push({ t: 'blocks', blocks: blocks });
          } else {
            events.push({ t: 'band', y: (Math.random() * h) | 0, bh: 10 + ((Math.random() * 40) | 0), dx: ((Math.random() * 120) - 60) | 0 });
          }
        }
        hold = 1 + ((Math.random() * 4) | 0);
      } else events = [];
      events.forEach(function (e) {
        if (e.t === 'tear') {
          gx.drawImage(cv, e.x, e.y, e.wid, e.bh, e.x + e.dx, e.y, e.wid, e.bh);
          if (e.line) { gx.fillStyle = 'rgba(255,255,255,0.6)'; gx.fillRect(e.x + e.dx, e.y, e.wid, 1); }
        } else if (e.t === 'blocks') {
          e.blocks.forEach(function (b) { gx.fillStyle = b.c; gx.fillRect(b.x, b.y, b.s, b.s); });
        } else {
          var bh = Math.min(e.bh, h - e.y);
          if (bh > 0) { gx.drawImage(cv, 0, e.y, w, bh, e.dx, e.y, w, bh); gx.fillStyle = 'rgba(255,255,255,0.06)'; gx.fillRect(0, e.y, w, bh); }
        }
      });
    }
    requestAnimationFrame(loop);
  }

  /* ── фильтр проектов ── */
  function filters(root, list, opts) {
    var defs = [['all', 'Все'], ['kino', 'Кино'], ['doc', 'Документальное'], ['travel', 'Тревел'], ['edit', 'Монтаж'], ['camera', 'Съёмка']];
    var bar = $(opts.bar), grid = $(opts.grid), count = $(opts.count);
    var cur = (location.hash.match(/f=(\w+)/) || [])[1] || 'all';
    function render() {
      var shown = list.filter(function (p) { return cur === 'all' || p.kind === cur || (p.roles || []).indexOf(cur) > -1; });
      bar.innerHTML = defs.map(function (d) {
        return '<button type="button" class="pill" data-f="' + d[0] + '" aria-pressed="' + (cur === d[0]) + '">' + d[1] + '</button>';
      }).join('');
      grid.innerHTML = shown.map(tileHTML).join('') || '<p class="muted">Пока пусто.</p>';
      if (count) count.textContent = shown.length + ' из ' + list.length;
    }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-f]');
      if (!b) return;
      cur = b.getAttribute('data-f');
      history.replaceState(null, '', cur === 'all' ? location.pathname : '#f=' + cur);
      render();
    });
    render();
  }

  window.Site = { esc: esc, icon: icon, socialsHTML: socialsHTML, tileHTML: tileHTML, filters: filters, KINDS: KINDS };

  header();
  footer();
  noise();
  if (S.name && !document.title) document.title = S.name;
})();
