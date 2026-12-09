/*
 * Демо-анимации упражнений (canvas, вид сбоку).
 * Заменяют видео, пока тренер не загрузил свои ролики. Каждое упражнение — две ключевые позы,
 * между которыми фигура плавно движется в заданном темпе; подсвечены работающие мышцы.
 *
 * Использование: вставьте FC.anim.html('squat') в разметку, затем вызовите FC.anim.hydrate(root).
 */
window.FC = window.FC || {};

FC.anim = (function () {
  /* Позы: координаты суставов в условных единицах, пол — y = 180. Суффикс 2 — дальняя от зрителя конечность. */
  const LIB = {
    squat: {
      label: 'Приседание', hl: ['thigh', 'glute'], t: [1.4, 0.3, 0.9, 0.5],
      phases: ['Вниз · вдох', 'Вверх · выдох'],
      frames: [
        { head: [152, 26], neck: [151, 42], elbow: [179, 44], wrist: [205, 44], hip: [150, 94], knee: [151, 138], ankle: [150, 180], toe: [166, 180] },
        { head: [176, 97], neck: [167, 110], elbow: [195, 110], wrist: [221, 110], hip: [134, 150], knee: [177, 148], ankle: [150, 180], toe: [166, 180] }
      ]
    },
    rdl: {
      label: 'Наклон / румынская тяга', hl: ['thigh', 'glute'], prop: 'barbell', t: [1.6, 0.2, 1.0, 0.5],
      phases: ['Таз назад · вдох', 'Таз вперёд · выдох'],
      frames: [
        { head: [152, 26], neck: [151, 42], elbow: [152, 70], wrist: [153, 96], hip: [150, 94], knee: [152, 138], ankle: [150, 180], toe: [166, 180] },
        { head: [197, 80], neck: [182, 84], elbow: [182, 112], wrist: [182, 138], hip: [132, 98], knee: [156, 139], ankle: [150, 180], toe: [166, 180] }
      ]
    },
    lunge: {
      label: 'Выпад / сплит-присед', hl: ['thigh', 'glute'], t: [1.2, 0.3, 0.9, 0.5],
      phases: ['Вниз · вдох', 'Вверх · выдох'],
      frames: [
        { head: [142, 32], neck: [141, 48], elbow: [126, 72], wrist: [138, 96], hip: [140, 100], knee: [163, 140], ankle: [176, 180], toe: [192, 180], knee2: [113, 133], ankle2: [92, 170], toe2: [80, 180] },
        { head: [139, 66], neck: [138, 82], elbow: [123, 106], wrist: [135, 130], hip: [136, 134], knee: [176, 138], ankle: [176, 180], toe: [192, 180], knee2: [128, 176], ankle2: [90, 168], toe2: [80, 180] }
      ]
    },
    bridge: {
      label: 'Ягодичный мост', hl: ['thigh', 'glute'], t: [1.0, 1.5, 1.2, 0.4],
      phases: ['Таз вверх · выдох', 'Опускаем · вдох', 'Пауза · сжать ягодицы'],
      frames: [
        { head: [63, 168], neck: [80, 170], elbow: [104, 176], wrist: [128, 177], hip: [130, 172], knee: [160, 140], ankle: [184, 176], toe: [200, 180] },
        { head: [63, 168], neck: [80, 170], elbow: [104, 176], wrist: [128, 177], hip: [124, 146], knee: [165, 134], ankle: [184, 176], toe: [200, 180] }
      ]
    },
    pushup: {
      label: 'Отжимание', hl: ['upper', 'torso'], t: [1.2, 0.2, 0.8, 0.4],
      phases: ['Вниз · вдох', 'Вверх · выдох'],
      frames: [
        { toe: [60, 180], ankle: [66, 174], knee: [107, 159], hip: [149, 144], neck: [200, 126], head: [215, 120], elbow: [200, 153], wrist: [200, 180] },
        { toe: [60, 180], ankle: [66, 174], knee: [108, 170], hip: [151, 166], neck: [203, 162], head: [218, 156], elbow: [180, 160], wrist: [200, 180] }
      ]
    },
    row: {
      label: 'Тяга в наклоне', hl: ['upper', 'torso'], prop: 'dumbbell', t: [0.9, 0.8, 1.4, 0.3],
      phases: ['Тяга · выдох', 'Опускаем · вдох', 'Свести лопатки'],
      frames: [
        { head: [199, 73], neck: [185, 80], elbow: [185, 108], wrist: [185, 134], hip: [138, 102], knee: [157, 140], ankle: [150, 180], toe: [166, 180] },
        { head: [199, 73], neck: [185, 80], elbow: [162, 94], wrist: [164, 120], hip: [138, 102], knee: [157, 140], ankle: [150, 180], toe: [166, 180] }
      ]
    },
    press: {
      label: 'Жим над головой', hl: ['upper'], prop: 'dumbbell', t: [0.9, 0.3, 1.4, 0.4],
      phases: ['Жим · выдох', 'Опускаем · вдох'],
      frames: [
        { head: [152, 26], neck: [151, 42], elbow: [162, 64], wrist: [158, 38], hip: [150, 94], knee: [151, 138], ankle: [150, 180], toe: [166, 180] },
        { head: [152, 26], neck: [151, 42], elbow: [158, 16], wrist: [158, -10], hip: [150, 94], knee: [151, 138], ankle: [150, 180], toe: [166, 180] }
      ]
    },
    plank: {
      label: 'Планка', hl: ['torso'], t: [1.6, 0.4, 1.6, 0.4],
      phases: ['Вдох · держим линию', 'Выдох · пресс напряжён', 'Держим', 'Держим'],
      frames: [
        { toe: [60, 180], ankle: [66, 174], knee: [107, 167], hip: [151, 159], neck: [202, 150], head: [217, 145], elbow: [202, 178], wrist: [228, 178] },
        { toe: [60, 180], ankle: [66, 174], knee: [107, 166], hip: [151, 156], neck: [202, 149], head: [217, 144], elbow: [202, 178], wrist: [228, 178] }
      ]
    }
  };

  const FLOOR = 180;
  const FAR = { knee2: 'knee', ankle2: 'ankle', toe2: 'toe', elbow2: 'elbow', wrist2: 'wrist' };
  Object.values(LIB).forEach((a) => {
    a.frames = a.frames.map((f) => {
      const g = Object.assign({}, f);
      Object.keys(FAR).forEach((k) => { if (!g[k]) g[k] = [f[FAR[k]][0] - 5, f[FAR[k]][1] - 1]; });
      return g;
    });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = FLOOR;
    a.frames.forEach((f) => Object.entries(f).forEach(([k, [x, y]]) => {
      const r = k === 'head' ? 12 : (a.prop === 'barbell' && k === 'wrist' ? 18 : (a.prop && k === 'wrist' ? 9 : 5));
      x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + 2);
    }));
    a.bb = { x0, x1, y0, y1 };
  });

  const list = Object.entries(LIB).map(([key, a]) => ({ key, label: a.label }));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function sample(a, time) {
    const [d1, h1, d2, h2] = a.t;
    let x = time % (d1 + h1 + d2 + h2);
    if (x < d1) return { k: ease(x / d1), ph: a.phases[0] };
    x -= d1;
    if (x < h1) return { k: 1, ph: a.phases[2] || a.phases[0] };
    x -= h1;
    if (x < d2) return { k: 1 - ease(x / d2), ph: a.phases[1] };
    return { k: 0, ph: a.phases[3] || 'Исходное положение' };
  }

  function lerp(A, B, k) {
    const out = {};
    Object.keys(A).forEach((j) => { out[j] = [A[j][0] + (B[j][0] - A[j][0]) * k, A[j][1] + (B[j][1] - A[j][1]) * k]; });
    return out;
  }

  /* ---------- плеер ---------- */
  const players = [];
  let raf = null;
  let last = 0;
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => { const p = players.find((x) => x.el === en.target); if (p) { p.visible = en.isIntersecting; p.dirty = true; } });
    kick();
  }) : null;
  const ro = 'ResizeObserver' in window ? new ResizeObserver((entries) => {
    entries.forEach((en) => { const p = players.find((x) => x.el === en.target); if (p) p.dirty = true; });
    kick();
  }) : null;

  function html(key, opts) {
    opts = opts || {};
    const a = LIB[key] || LIB.squat;
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return '<div class="player ' + (opts.cls || '') + '" data-anim="' + (LIB[key] ? key : 'squat') + '" role="img" aria-label="' + esc('Анимация техники: ' + a.label) + '">' +
      '<canvas></canvas>' +
      '<span class="pl-phase"></span>' +
      '<span hidden class="c-fig"></span><span hidden class="c-fig2"></span><span hidden class="c-hl"></span><span hidden class="c-floor"></span><span hidden class="c-edge"></span><span hidden class="c-prop"></span>' +
      '<div class="pl-ctrl">' +
      '<button type="button" class="pl-btn" aria-label="Пауза">' + FC.icons.icon('pause') + '</button>' +
      '<button type="button" class="pl-speed" aria-label="Скорость воспроизведения">1×</button>' +
      '<span class="pl-tag">' + esc(opts.tag || 'Демо-анимация') + '</span>' +
      '</div></div>';
  }

  function hydrate(root) {
    (root || document).querySelectorAll('.player[data-anim]:not([data-ready])').forEach((el) => {
      el.dataset.ready = '1';
      const a = LIB[el.dataset.anim] || LIB.squat;
      const p = {
        el, a, canvas: el.querySelector('canvas'), phaseEl: el.querySelector('.pl-phase'),
        btn: el.querySelector('.pl-btn'), speedBtn: el.querySelector('.pl-speed'),
        time: reduce ? a.t[0] + 0.01 : 0, playing: !reduce, speed: 1, visible: !io, dirty: true, colorsAt: 0, colors: null, phase: ''
      };
      p.btn.addEventListener('click', () => { p.playing = !p.playing; syncBtn(p); kick(); });
      p.speedBtn.addEventListener('click', () => { p.speed = p.speed === 1 ? 0.5 : 1; p.speedBtn.textContent = p.speed === 1 ? '1×' : '0,5×'; });
      syncBtn(p);
      players.push(p);
      if (io) io.observe(el);
      if (ro) ro.observe(el);
    });
    kick();
  }

  function syncBtn(p) {
    p.btn.innerHTML = FC.icons.icon(p.playing ? 'pause' : 'play');
    p.btn.setAttribute('aria-label', p.playing ? 'Пауза' : 'Воспроизвести');
  }

  function kick() {
    if (!raf && players.length) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    for (let i = players.length - 1; i >= 0; i--) {
      const p = players[i];
      if (!p.el.isConnected) { if (io) io.unobserve(p.el); if (ro) ro.unobserve(p.el); players.splice(i, 1); continue; }
      if (!p.visible) continue;
      if (p.playing) p.time += dt * p.speed;
      if (p.playing || p.dirty) { draw(p); p.dirty = false; }
    }
    const active = players.some((p) => p.visible && (p.playing || p.dirty));
    raf = active ? requestAnimationFrame(loop) : null;
  }

  function readColors(p) {
    const get = (c) => getComputedStyle(p.el.querySelector('.' + c)).color;
    p.colors = { fig: get('c-fig'), fig2: get('c-fig2'), hl: get('c-hl'), floor: get('c-floor'), edge: get('c-edge'), prop: get('c-prop') };
    p.colorsAt = performance.now();
  }

  function draw(p) {
    const cv = p.canvas;
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    if (!p.colors || performance.now() - p.colorsAt > 1500) readColors(p);
    const C = p.colors;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const a = p.a, bb = a.bb;
    const padTop = 42, padBottom = Math.max(56, H * 0.17), padX = 18;
    // единый масштаб «по росту стоящего человека», чтобы лёжа фигура не раздувалась на весь кадр
    const s = Math.min((W - padX * 2) / (bb.x1 - bb.x0), (H - padTop - padBottom) / (bb.y1 - bb.y0), (H - padTop - padBottom) / 175);
    const ox = (W - (bb.x1 - bb.x0) * s) / 2 - bb.x0 * s;
    const oy = (H - padBottom) - FLOOR * s;
    const X = (pt) => ox + pt[0] * s;
    const Y = (pt) => oy + pt[1] * s;

    const { k, ph } = sample(a, p.time);
    if (ph !== p.phase) { p.phase = ph; p.phaseEl.textContent = ph; }
    const f = lerp(a.frames[0], a.frames[1], k);

    // пол
    const fy = oy + FLOOR * s;
    ctx.fillStyle = C.floor;
    ctx.fillRect(0, fy, W, H - fy);
    ctx.fillStyle = C.edge;
    ctx.fillRect(0, fy, W, Math.max(1, s * 1.2));
    // тень
    const xs = ['toe', 'ankle', 'hip', 'neck', 'toe2'].map((j) => X(f[j]));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, rx = (Math.max(...xs) - Math.min(...xs)) / 2 + 10 * s;
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    ctx.beginPath(); ctx.ellipse(cx, fy + 3 * s, rx, 4 * s, 0, 0, Math.PI * 2); ctx.fill();

    const seg = (j1, j2, w, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = w * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(X(f[j1]), Y(f[j1])); ctx.lineTo(X(f[j2]), Y(f[j2])); ctx.stroke();
    };
    const hl = (name) => a.hl.includes(name);

    // дальние конечности
    seg('hip', 'knee2', 8, C.fig2); seg('knee2', 'ankle2', 7, C.fig2); seg('ankle2', 'toe2', 5.5, C.fig2);
    seg('neck', 'elbow2', 6.5, C.fig2); seg('elbow2', 'wrist2', 6, C.fig2);

    // снаряд
    if (a.prop === 'barbell') {
      const w = f.wrist;
      ctx.fillStyle = C.prop; ctx.beginPath(); ctx.arc(X(w), Y(w), 17 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.arc(X(w), Y(w), 13 * s, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#d5dae4'; ctx.beginPath(); ctx.arc(X(w), Y(w), 4.5 * s, 0, Math.PI * 2); ctx.fill();
    }
    if (a.prop === 'dumbbell') {
      const w = f.wrist, w2 = f.wrist2;
      [w2, w].forEach((pt, i) => {
        ctx.fillStyle = i ? C.fig : C.fig2;
        ctx.beginPath(); ctx.arc(X(pt), Y(pt), 8 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = C.prop; ctx.beginPath(); ctx.arc(X(pt), Y(pt), 6 * s, 0, Math.PI * 2); ctx.fill();
      });
    }

    // ближняя нога, корпус
    seg('hip', 'knee', 8.5, hl('thigh') ? C.hl : C.fig);
    seg('knee', 'ankle', 7.5, C.fig);
    seg('ankle', 'toe', 6, C.fig);
    seg('hip', 'neck', 10.5, C.fig);
    if (hl('torso')) seg('hip', 'neck', 5, C.hl);
    if (hl('glute')) { ctx.fillStyle = C.hl; ctx.beginPath(); ctx.arc(X(f.hip), Y(f.hip), 6.5 * s, 0, Math.PI * 2); ctx.fill(); }
    // голова
    ctx.fillStyle = C.fig;
    ctx.beginPath(); ctx.arc(X(f.head), Y(f.head), 11 * s, 0, Math.PI * 2); ctx.fill();
    seg('neck', 'head', 5, C.fig);
    // ближняя рука
    seg('neck', 'elbow', 7, hl('upper') ? C.hl : C.fig);
    seg('elbow', 'wrist', 6.5, C.fig);
    if (a.prop === 'dumbbell') {
      const w = f.wrist;
      ctx.fillStyle = C.prop; ctx.beginPath(); ctx.arc(X(w), Y(w), 4 * s, 0, Math.PI * 2); ctx.fill();
    }
    // суставы
    ctx.fillStyle = C.fig;
    (hl('glute') ? ['knee', 'elbow'] : ['knee', 'hip', 'elbow']).forEach((j) => { ctx.beginPath(); ctx.arc(X(f[j]), Y(f[j]), 3.6 * s, 0, Math.PI * 2); ctx.fill(); });
  }

  return { html, hydrate, list, has: (k) => !!LIB[k], label: (k) => (LIB[k] || {}).label || k };
})();
