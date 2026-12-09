/*
 * Общие помощники интерфейса: экранирование, даты, модальные окна, уведомления, вывод видео.
 */
window.FC = window.FC || {};

FC.ui = (function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, c) => FC.icons.icon(n, c);
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parseISO(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function fmtDay(iso) {
    const d = parseISO(iso);
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function fmtTime(ts) {
    const d = new Date(ts);
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((start - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (diffDays <= 0) return 'сегодня, ' + hm;
    if (diffDays === 1) return 'вчера, ' + hm;
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + hm;
  }
  function plural(n, forms) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }
  const num = (n, d) => (n == null || n === '' || isNaN(n)) ? '—' : Number(n).toLocaleString('ru-RU', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const money = (n) => Number(n || 0).toLocaleString('ru-RU') + ' ' + FC.config.currency;
  const initials = (name) => String(name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const firstName = (name) => String(name || '').split(/\s+/)[0];
  const avatar = (u, cls) => '<span class="ava ' + (cls || '') + '" style="background:' + esc(u ? u.color : '#888') + '">' + esc(initials(u ? u.name : '?')) + '</span>';
  const lines = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);

  /** Мини-markdown: «## » — заголовок, «- » — пункт списка, остальное — абзацы */
  function md(text) {
    let out = '', inList = false;
    lines(text).forEach((ln) => {
      if (ln.startsWith('- ')) {
        if (!inList) { out += '<ul>'; inList = true; }
        out += '<li>' + esc(ln.slice(2)) + '</li>';
        return;
      }
      if (inList) { out += '</ul>'; inList = false; }
      out += ln.startsWith('## ') ? '<h2>' + esc(ln.slice(3)) + '</h2>' : '<p>' + esc(ln) + '</p>';
    });
    if (inList) out += '</ul>';
    return out;
  }

  /* ---------- уведомления и окна ---------- */
  function toast(msg) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function modal(title, body, opts) {
    opts = opts || {};
    const root = document.getElementById('modal-root');
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = '<div class="modal ' + (opts.narrow ? 'narrow' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="modal-head"><h2>' + esc(title) + '</h2><button type="button" class="icon-btn" data-close aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' + body + '</div></div>';
    const prevFocus = document.activeElement;
    function close() {
      wrap.remove();
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    root.appendChild(wrap);
    const first = wrap.querySelector('.modal-body input, .modal-body textarea, .modal-body button') || wrap.querySelector('[data-close]');
    if (first) first.focus();
    return { el: wrap.querySelector('.modal'), body: wrap.querySelector('.modal-body'), close };
  }

  /** Замена confirm(): возвращает Promise<boolean> */
  function ask(text, okLabel) {
    return new Promise((resolve) => {
      let answered = false;
      const m = modal('Подтвердите действие', '<p>' + esc(text) + '</p><div class="row" style="margin-top:20px;justify-content:flex-end">' +
        '<button type="button" class="btn ghost" data-no>Отмена</button><button type="button" class="btn" data-yes>' + esc(okLabel || 'Да') + '</button></div>',
        { narrow: true, onClose: () => { if (!answered) resolve(false); } });
      m.body.querySelector('[data-yes]').addEventListener('click', () => { answered = true; resolve(true); m.close(); });
      m.body.querySelector('[data-no]').addEventListener('click', () => { answered = true; resolve(false); m.close(); });
    });
  }

  /* ---------- видео ---------- */
  function parseVideoUrl(url) {
    url = String(url || '').trim();
    let m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
    if (m) return { kind: 'youtube', id: m[1] };
    m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return { kind: 'vimeo', id: m[1] };
    if (/^https?:\/\//.test(url)) return { kind: 'file', url };
    return null;
  }

  /**
   * HTML для видео упражнения или подхода.
   * source: {type:'demo', anim} | {type:'url', url} | {type:'local', key}
   */
  function media(source, opts) {
    opts = opts || {};
    if (!source) return '<div class="video-box"><div class="video-missing">Видео не добавлено</div></div>';
    if (source.type === 'demo') return FC.anim.html(source.anim, { tag: opts.tag, cls: opts.cls });
    if (source.type === 'local') {
      if (!source.key) return '<div class="video-box"><div class="video-missing">Файл ещё не выбран</div></div>';
      return '<div class="video-box ' + (opts.tall ? 'tall' : '') + '" data-local="' + esc(source.key) + '"><div class="video-missing">Загружаем видео…</div></div>';
    }
    if (source.type === 'url') {
      if (!source.url) return '<div class="video-box"><div class="video-missing">Вставьте ссылку на видео</div></div>';
      const v = parseVideoUrl(source.url);
      if (!v) return '<div class="video-box"><div class="video-missing">Неверная ссылка на видео</div></div>';
      const link = '<a class="media-link" href="' + esc(source.url) + '" target="_blank" rel="noopener">Открыть видео в новой вкладке</a>';
      if (v.kind === 'youtube') return '<div class="video-box"><iframe src="https://www.youtube-nocookie.com/embed/' + esc(v.id) + '?rel=0" title="Видео упражнения" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>' + link;
      if (v.kind === 'vimeo') return '<div class="video-box"><iframe src="https://player.vimeo.com/video/' + esc(v.id) + '" title="Видео упражнения" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>' + link;
      return '<div class="video-box"><video src="' + esc(v.url) + '" controls playsinline preload="metadata"></video></div>' + link;
    }
    return '';
  }

  /** Оживляет анимации и подгружает локальные видео внутри root */
  function hydrate(root) {
    FC.anim.hydrate(root);
    (root || document).querySelectorAll('[data-local]:not([data-ready])').forEach(async (box) => {
      box.dataset.ready = '1';
      const url = await FC.media.url(box.dataset.local);
      box.innerHTML = url
        ? '<video src="' + url + '" controls playsinline preload="metadata"></video>'
        : '<div class="video-missing">Видео хранится в другом браузере.<br>В демо-режиме файлы не покидают устройство, где их загрузили.</div>';
    });
  }

  function fileSize(bytes) {
    if (!bytes) return '';
    return bytes > 1048576 ? num(bytes / 1048576, 1) + ' МБ' : num(bytes / 1024) + ' КБ';
  }

  return { esc, icon, todayISO, parseISO, fmtDay, fmtTime, plural, num, money, initials, firstName, avatar, lines, md, toast, modal, ask, parseVideoUrl, media, hydrate, fileSize };
})();
