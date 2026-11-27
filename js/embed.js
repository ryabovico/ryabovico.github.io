/*
  embed.js — встраивание видео с разных площадок по обычной ссылке.

  Поддерживается:
    YouTube      youtube.com/watch?v=…, youtu.be/…, /shorts/…, /live/…, /embed/…
    Vimeo        vimeo.com/123, vimeo.com/123/abcdef (приватная ссылка с хэшем),
                 vimeo.com/channels/x/123, player.vimeo.com/video/123?h=…
    Rutube       rutube.ru/video/<id>/, rutube.ru/play/embed/<id>, rutube.ru/shorts/<id>
    VK Видео     vk.com/video-123_456, vkvideo.ru/video-123_456, vk.com/...?z=video-123_456
    Kinescope    kinescope.io/<id>, kinescope.io/embed/<id>
    Google Drive drive.google.com/file/d/<id>/view
    Яндекс Диск  — только прямой файл не поддерживается Диском; используйте .mp4 ссылку
    Файлы        .mp4 .webm .mov .m3u8 (своя ссылка или файл из папки assets/)

  Использование:
    Embed.mount(element, url, { title, start, poster, autoplay })
    — показывает обложку с кнопкой ▶ (лёгкая «заглушка»), плеер грузится только по клику.
    Embed.parse(url) → { provider, id, src, thumb, ... } или null
    Embed.seek(element, seconds) — перезапустить плеер с нужной секунды (для глав)
*/
(function () {
  'use strict';

  // '1:35' | '01:02:03' | 95 | '95s' | '1m35s' → секунды
  function toSeconds(t) {
    if (t == null || t === '') return 0;
    if (typeof t === 'number') return Math.max(0, Math.floor(t));
    var s = String(t).trim();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    if (/^[\d:]+$/.test(s)) return s.split(':').reduce(function (a, p) { return a * 60 + (parseInt(p, 10) || 0); }, 0);
    var m = s.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
    return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
  }

  function fmt(sec) {
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return (h ? h + ':' + pad(m) : m) + ':' + pad(s);
  }

  function safeURL(raw) {
    try { return new URL(String(raw).trim(), location.href); } catch (e) { return null; }
  }

  function parse(raw) {
    if (!raw) return null;
    var u = safeURL(raw);
    if (!u || !/^https?:$/.test(u.protocol)) return null;
    var host = u.hostname.replace(/^(www\.|m\.)/, '');
    var path = u.pathname;
    var q = u.searchParams;
    var m;
    var start = toSeconds(q.get('t') || q.get('start') || (u.hash.match(/t=([\dhms:]+)/) || [])[1]);

    // YouTube
    if (host === 'youtu.be' || /(^|\.)youtube(-nocookie)?\.com$/.test(host)) {
      var id = host === 'youtu.be' ? path.slice(1).split('/')[0]
        : q.get('v') || ((m = path.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,})/)) && m[1]);
      if (!id) return null;
      return {
        provider: 'youtube', id: id, start: start, vertical: /^\/shorts\//.test(path),
        thumb: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
        src: function (o) {
          var p = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1' });
          if (o.autoplay) p.set('autoplay', '1');
          if (o.start) p.set('start', o.start);
          return 'https://www.youtube-nocookie.com/embed/' + id + '?' + p;
        }
      };
    }

    // Vimeo
    if (/(^|\.)vimeo\.com$/.test(host)) {
      m = path.match(/\/(?:video\/)?(\d{5,})(?:\/([\da-f]{6,}))?/);
      if (!m) return null;
      var vid = m[1], hash = m[2] || q.get('h') || '';
      return {
        provider: 'vimeo', id: vid, start: start,
        thumb: 'https://vumbnail.com/' + vid + '.jpg',
        src: function (o) {
          var p = new URLSearchParams({ dnt: '1', title: '0', byline: '0', portrait: '0', color: (window.SITE && SITE.accent || '#f8dc3d').replace('#', '') });
          if (hash) p.set('h', hash);
          if (o.autoplay) p.set('autoplay', '1');
          return 'https://player.vimeo.com/video/' + vid + '?' + p + (o.start ? '#t=' + o.start + 's' : '');
        }
      };
    }

    // Rutube
    if (/(^|\.)rutube\.ru$/.test(host)) {
      m = path.match(/\/(?:video|play\/embed|shorts|video\/private)\/([\da-f]{32})/i);
      if (!m) return null;
      var rid = m[1], pk = q.get('p') || '';
      return {
        provider: 'rutube', id: rid, start: start,
        thumb: 'https://rutube.ru/api/video/' + rid + '/thumbnail/?redirect=1',
        src: function (o) {
          var p = new URLSearchParams();
          if (pk) p.set('p', pk);
          if (o.start) p.set('t', o.start);
          if (o.autoplay) p.set('autoplay', '1');
          return 'https://rutube.ru/play/embed/' + rid + (p.toString() ? '?' + p : '');
        }
      };
    }

    // VK Видео
    if (/(^|\.)(vk\.com|vkvideo\.ru|vk\.ru)$/.test(host)) {
      var key = (path + ' ' + (q.get('z') || '')).match(/video(-?\d+)_(\d+)/);
      if (!key && path.indexOf('video_ext.php') > -1) key = [null, q.get('oid'), q.get('id')];
      if (!key || !key[1]) return null;
      var vkHash = q.get('hash') || '';
      return {
        provider: 'vk', id: key[1] + '_' + key[2], start: start,
        thumb: '',
        src: function (o) {
          var p = new URLSearchParams({ oid: key[1], id: key[2], hd: '2' });
          if (vkHash) p.set('hash', vkHash);
          if (o.autoplay) p.set('autoplay', '1');
          if (o.start) p.set('t', (o.start >= 3600 ? Math.floor(o.start / 3600) + 'h' : '') + Math.floor(o.start % 3600 / 60) + 'm' + (o.start % 60) + 's');
          return 'https://vkvideo.ru/video_ext.php?' + p;
        }
      };
    }

    // Kinescope
    if (/(^|\.)kinescope\.io$/.test(host)) {
      m = path.match(/^\/(?:embed\/)?([\w-]{6,})/);
      if (!m) return null;
      return {
        provider: 'kinescope', id: m[1], start: start, thumb: '',
        src: function (o) {
          var p = new URLSearchParams();
          if (o.autoplay) p.set('autoplay', '1');
          if (o.start) p.set('t', o.start);
          return 'https://kinescope.io/embed/' + m[1] + (p.toString() ? '?' + p : '');
        }
      };
    }

    // Google Drive (у файла должен быть доступ «всем, у кого есть ссылка»)
    if (host === 'drive.google.com') {
      m = path.match(/\/file\/d\/([\w-]+)/);
      var gid = m ? m[1] : q.get('id');
      if (!gid) return null;
      return {
        provider: 'gdrive', id: gid, start: 0, thumb: '',
        src: function () { return 'https://drive.google.com/file/d/' + gid + '/preview'; }
      };
    }

    // Прямой файл
    if (/\.(mp4|webm|mov|m4v|m3u8)$/i.test(path)) {
      return { provider: 'file', id: u.href, start: start, thumb: '', hls: /\.m3u8$/i.test(path), src: function () { return u.href; } };
    }
    return null;
  }

  var ICON_PLAY = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
  var NAMES = { youtube: 'YouTube', vimeo: 'Vimeo', rutube: 'Rutube', vk: 'VK Видео', kinescope: 'Kinescope', gdrive: 'Google Drive', file: 'видео' };

  function play(box, info, opts) {
    box.innerHTML = '';
    if (info.provider === 'file') {
      var v = document.createElement('video');
      v.controls = true; v.playsInline = true; v.preload = 'metadata';
      if (opts.poster) v.poster = opts.poster;
      if (opts.autoplay) v.autoplay = true;
      var url = info.src(opts) + (opts.start ? '#t=' + opts.start : '');
      if (info.hls && !v.canPlayType('application/vnd.apple.mpegurl')) {
        // HLS в Chrome/Firefox: подгружаем hls.js только когда нужно
        loadScript('https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js', function () {
          if (window.Hls && Hls.isSupported()) { var h = new Hls(); h.loadSource(info.src(opts)); h.attachMedia(v); }
        });
      } else {
        v.src = url;
      }
      box.appendChild(v);
      return;
    }
    var f = document.createElement('iframe');
    f.src = info.src(opts);
    f.title = opts.title || 'Видео';
    f.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write; screen-wake-lock';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.loading = 'lazy';
    box.appendChild(f);
  }

  function loadScript(src, cb) {
    var s = document.createElement('script'); s.src = src; s.onload = cb; document.head.appendChild(s);
  }

  function mount(box, url, opts) {
    opts = opts || {};
    box.classList.add('video');
    var info = parse(url);
    box._embed = { url: url, opts: opts, info: info };
    if (!info) {
      box.innerHTML = '<div class="video-empty">' + (url ? 'не удалось распознать ссылку на видео' : 'видео скоро появится') + '</div>';
      if (url && window.console) console.warn('[embed] неизвестная ссылка:', url);
      return null;
    }
    if (info.vertical) box.classList.add('video-vertical');
    opts.start = toSeconds(opts.start) || info.start || 0;
    var poster = opts.poster || info.thumb;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'video-facade';
    btn.setAttribute('aria-label', 'Смотреть: ' + (opts.title || 'видео'));
    if (poster) btn.style.backgroundImage = 'url("' + poster.replace(/"/g, '%22') + '")';
    btn.innerHTML = '<span class="video-play">' + ICON_PLAY + '</span>' +
      '<span class="video-meta"><span>' + (opts.label || '') + '</span><span>' + NAMES[info.provider] + (opts.start ? ' · с ' + fmt(opts.start) : '') + '</span></span>';
    btn.addEventListener('click', function () { play(box, info, Object.assign({}, opts, { autoplay: true })); });
    box.innerHTML = '';
    box.appendChild(btn);
    if (opts.autoload) play(box, info, opts);
    return info;
  }

  function seek(box, sec) {
    var e = box && box._embed;
    if (!e || !e.info) return;
    play(box, e.info, Object.assign({}, e.opts, { start: toSeconds(sec), autoplay: true }));
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  window.Embed = { parse: parse, mount: mount, seek: seek, toSeconds: toSeconds, fmt: fmt };
})();
