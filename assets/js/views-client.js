/*
 * Кабинет клиента: главная, тренировки (с видео подхода и комментариями), питание, прогресс, статьи,
 * закрытые разделы. Каждая страница — функция, возвращающая { html, mount(root) }.
 * Общие части (переписка, видео подхода, график) лежат в FC.parts и используются и в кабинете тренера.
 */
window.FC = window.FC || {};
FC.views = FC.views || {};
FC.parts = FC.parts || {};

(function () {
  const { esc, icon, avatar, fmtTime, fmtDay, num, money, plural, md, toast, modal, ask, media, hydrate, fileSize, firstName, todayISO } = FC.ui;
  const store = FC.store;
  const S = () => FC.app.S;

  /* =====================================================================
   * Общие части
   * ===================================================================== */

  function statusBadge(sub, forCoach) {
    if (sub.status === 'new') return forCoach ? '<span class="badge red">Нужен ответ</span>' : '<span class="badge yellow">Ждёт ответа тренера</span>';
    return forCoach ? '<span class="badge green">Отвечено</span>' : '<span class="badge green">Тренер ответил</span>';
  }

  function subMedia(sub) {
    if (sub.videoKey) return media({ type: 'local', key: sub.videoKey }, { tall: true });
    if (sub.demoAnim) return FC.anim.html(sub.demoAnim, { tag: 'Демо-запись', cls: 'rec' });
    return '<div class="video-box"><div class="video-missing">Видео не найдено</div></div>';
  }

  function thread(sub, viewer) {
    if (!sub) {
      return '<div class="thread"><h4>Комментарии</h4><p class="no-msgs">Загрузи видео подхода — тренер посмотрит технику и ответит здесь. Ты тоже можешь задать вопрос под видео.</p></div>';
    }
    const cs = store.comments(sub.id);
    const msgs = cs.map((c) => {
      const a = store.user(c.authorId);
      const mine = c.authorId === viewer.id;
      const isCoach = a && a.role === 'coach';
      return '<div class="msg ' + (mine ? 'mine ' : '') + (isCoach ? 'coach' : '') + '">' + avatar(a, 'sm') +
        '<div><div class="who">' + esc(mine ? 'Вы' : (a ? a.name : 'Удалённый пользователь')) +
        (isCoach && !mine ? ' <span class="badge blue">Тренер</span>' : '') +
        ' <span>' + esc(fmtTime(c.createdAt)) + '</span></div><div class="bubble">' + esc(c.text) + '</div></div></div>';
    }).join('');
    const ph = viewer.role === 'coach' ? 'Ответ клиенту…' : 'Написать тренеру…';
    return '<div class="thread"><div class="spread"><h4 style="margin:0">Комментарии</h4>' + (cs.length ? '<span class="small muted">' + cs.length + ' ' + plural(cs.length, ['сообщение', 'сообщения', 'сообщений']) + '</span>' : '') + '</div>' +
      (cs.length ? '<div class="msgs">' + msgs + '</div>' : '<p class="no-msgs">' + (viewer.role === 'coach' ? 'Сообщений пока нет. Напишите, что получилось хорошо и что поправить.' : 'Тренер ещё не ответил. Обычно ответ приходит в течение дня.') + '</p>') +
      '<form class="compose" data-compose="' + esc(sub.id) + '"><textarea class="input" id="cmt-' + esc(sub.id) + '" data-text rows="1" placeholder="' + ph + '" aria-label="Комментарий"></textarea>' +
      '<button class="btn blue" aria-label="Отправить комментарий">' + icon('send') + '</button></form>' +
      '<p class="small muted">Ctrl + Enter — отправить</p></div>';
  }

  /** Отправка комментариев внутри root; onPosted вызывается после добавления */
  function bindThread(root, viewer, onPosted) {
    root.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-compose]');
      if (!form) return;
      e.preventDefault();
      const ta = form.querySelector('[data-text]');
      const text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      store.addComment(form.dataset.compose, viewer.id, text);
      onPosted(form.dataset.compose);
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.matches('form[data-compose] textarea')) {
        e.preventDefault();
        e.target.form.requestSubmit();
      }
    });
  }

  function scrollThreads(root) {
    root.querySelectorAll('.msgs').forEach((m) => { m.scrollTop = m.scrollHeight; });
  }

  function contactModal() {
    const c = FC.config.contacts;
    modal('Связаться с тренером', '<div class="stack">' +
      '<p>Напишите тренеру удобным способом — он ответит и поможет с оплатой или вопросами по программе.</p>' +
      '<div class="card soft stack-sm"><div><span class="muted small">Telegram</span><br><b>' + esc(c.telegram) + '</b></div>' +
      '<div><span class="muted small">Почта</span><br><b>' + esc(c.email) + '</b></div></div>' +
      '<button type="button" class="btn ghost" data-copy>' + icon('copy') + 'Скопировать контакты</button></div>', { narrow: true })
      .body.querySelector('[data-copy]').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText('Telegram: ' + c.telegram + '\nПочта: ' + c.email); toast('Контакты скопированы'); }
        catch (e) { toast('Не удалось скопировать — выделите текст вручную'); }
      });
  }

  /* ---------- график прогресса ---------- */
  const METRICS = { weight: { label: 'Вес', unit: 'кг' }, waist: { label: 'Талия', unit: 'см' }, hips: { label: 'Бёдра', unit: 'см' } };

  function drawProgress(svg, rows, metric) {
    const draw = () => {
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H) return;
      const pts = rows.filter((r) => r[metric] != null && r[metric] !== '').map((r) => ({ t: FC.ui.parseISO(r.date).getTime(), v: +r[metric], date: r.date }));
      const unit = METRICS[metric].unit;
      if (pts.length < 2) {
        svg.innerHTML = '<text x="' + W / 2 + '" y="' + H / 2 + '" text-anchor="middle">Добавь хотя бы две записи, чтобы увидеть график</text>';
        return;
      }
      const narrow = W < 520;
      const m = { l: 44, r: narrow ? 56 : 70, t: 30, b: 34 };
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
      const lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
      // «круглый» шаг сетки: 0,5 / 1 / 2 / 5 / 10…
      const raw = Math.max(0.5, (hi - lo) / 4);
      const mag = Math.pow(10, Math.floor(Math.log10(raw)));
      const step = [1, 2, 5, 10].map((k) => k * mag).find((k) => k >= raw);
      const v0 = Math.floor(lo / step - 0.5) * step, v1 = Math.ceil(hi / step + 0.5) * step;
      const x = (t) => m.l + (t - t0) / Math.max(1, t1 - t0) * (W - m.l - m.r);
      const y = (v) => m.t + (1 - (v - v0) / (v1 - v0)) * (H - m.t - m.b);
      let g = '';
      for (let v = v0; v <= v1 + step / 2; v += step) {
        g += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)" stroke-width="1"/>' +
          '<text x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + num(v, step < 1 ? 1 : 0) + '</text>';
      }
      const path = pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
      const area = path + ' L' + x(t1) + ' ' + (H - m.b) + ' L' + x(t0) + ' ' + (H - m.b) + ' Z';
      const xstep = narrow ? Math.ceil(pts.length / 3) : Math.ceil(pts.length / 6);
      const xl = pts.map((p, i) => (i % xstep === 0 || i === pts.length - 1) && !(i !== pts.length - 1 && pts.length - 1 - i < xstep / 2)
        ? '<text x="' + x(p.t) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(fmtDay(p.date)) + '</text>' : '').join('');
      const last = pts[pts.length - 1], first = pts[0];
      svg.innerHTML = g +
        '<path d="' + area + '" fill="var(--blue)" fill-opacity=".1"/>' +
        '<path d="' + path + '" fill="none" stroke="var(--blue)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
        pts.map((p) => '<circle cx="' + x(p.t) + '" cy="' + y(p.v) + '" r="4" fill="var(--card)" stroke="var(--blue)" stroke-width="2"/>').join('') +
        '<circle cx="' + x(last.t) + '" cy="' + y(last.v) + '" r="7" fill="var(--red)"/>' +
        '<text x="' + (x(last.t) + 12) + '" y="' + (y(last.v) + 5) + '" style="font-weight:700;fill:var(--ink)">' + num(last.v, 1) + ' ' + unit + '</text>' +
        '<text x="' + x(first.t) + '" y="' + (y(first.v) - 12) + '" text-anchor="start">' + num(first.v, 1) + '</text>' + xl;
    };
    if (svg._ro) svg._ro.disconnect();
    const progressRO = new ResizeObserver(draw);
    progressRO.observe(svg);
    svg._ro = progressRO;
    draw();
  }

  function kpis(rows) {
    if (!rows.length) return '';
    const first = rows[0], last = rows[rows.length - 1];
    const k = (key) => {
      const withV = rows.filter((r) => r[key] != null && r[key] !== '');
      if (!withV.length) return '';
      const a = withV[0][key], b = withV[withV.length - 1][key];
      const d = +(b - a).toFixed(1);
      const cls = d < 0 ? 'down' : d > 0 ? 'up' : '';
      return '<div class="kpi"><small>' + METRICS[key].label + '</small><b>' + num(b, 1) + ' <span class="small muted">' + METRICS[key].unit + '</span></b>' +
        '<div class="d ' + cls + '">' + (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d), 1) + ' ' + METRICS[key].unit + ' с начала</div></div>';
    };
    return '<div class="kpis">' + k('weight') + k('waist') + k('hips') +
      '<div class="kpi"><small>Записей</small><b>' + rows.length + '</b><div class="d muted">с ' + esc(fmtDay(first.date)) + ' по ' + esc(fmtDay(last.date)) + '</div></div></div>';
  }

  Object.assign(FC.parts, { statusBadge, subMedia, thread, bindThread, scrollThreads, contactModal, drawProgress, kpis, METRICS });

  /* =====================================================================
   * Главная клиента
   * ===================================================================== */

  function nextWorkout(user) {
    const secs = store.sections().filter((s) => s.type === 'program' && store.hasAccess(user.id, s.id));
    for (const s of secs) {
      const plan = store.assignedPlan(user.id, s.id);
      if (plan && plan.days.length) {
        const day = plan.days.find((d) => !store.dayProgress(user.id, plan, d).complete) || null;
        return { sec: s, plan, day };
      }
    }
    return null;
  }

  function todayBlock(user) {
    const nw = nextWorkout(user);
    if (!nw) return '';
    const { sec, plan, day } = nw;
    const week = '<div class="week">' + plan.days.map((d, i) => {
      const done = store.dayProgress(user.id, plan, d).complete;
      return '<span class="' + (done ? 'done' : '') + '">' + (done ? icon('check') : '') + 'День ' + (i + 1) + '</span>';
    }).join('') + '</div>';
    if (!day) {
      const ex0 = plan.days[0].exercises[0];
      return '<section class="today">' + (ex0 ? media(ex0.video, { tag: ex0.name }) : '<div></div>') +
        '<div class="today-body"><span class="kicker">' + esc(sec.title) + ' · ' + esc(plan.title) + '</span><h2>Все тренировки недели выполнены</h2>' + week +
        '<p>Отличная работа! Когда начнёшь новую неделю, отметки обнулятся, а видео и комментарии сохранятся.</p>' +
        '<button type="button" class="btn" data-reset-week="' + esc(plan.id) + '">' + icon('refresh') + 'Начать новую неделю</button></div></section>';
    }
    const idx = plan.days.indexOf(day);
    const ex0 = day.exercises.find((e) => !store.isDone(user.id, plan.id, e.id)) || day.exercises[0];
    return '<section class="today">' + (ex0 ? media(ex0.video, { tag: ex0.name }) : '<div></div>') +
      '<div class="today-body"><span class="kicker">Следующая тренировка · день ' + (idx + 1) + ' из ' + plan.days.length + '</span>' +
      '<h2>' + esc(day.title) + '</h2>' +
      '<ul class="today-list">' + day.exercises.map((e) => '<li><span>' + (store.isDone(user.id, plan.id, e.id) ? '✓ ' : '') + esc(e.name) + '</span><span>' + esc(e.sets) + ' × ' + esc(e.reps) + '</span></li>').join('') + '</ul>' +
      week +
      '<button type="button" class="btn" data-open-day="' + esc(day.id) + '" data-plan="' + esc(plan.id) + '" data-sec="' + esc(sec.id) + '">' + icon('play') + 'Открыть тренировку</button></div></section>';
  }

  function tileMeta(user, s) {
    if (s.type === 'program') {
      const p = store.assignedPlan(user.id, s.id);
      if (!p) return '<span class="badge">План готовится</span>';
      const n = p.days.reduce((a, d) => a + d.exercises.length, 0);
      return '<span class="badge">' + p.days.length + ' ' + plural(p.days.length, ['день', 'дня', 'дней']) + '</span><span class="badge">' + n + ' ' + plural(n, ['упражнение', 'упражнения', 'упражнений']) + '</span>';
    }
    if (s.type === 'nutrition') {
      const p = store.assignedPlan(user.id, s.id);
      return p ? '<span class="badge">' + num(p.targets.kcal) + ' ккал в день</span>' : '<span class="badge">Рацион готовится</span>';
    }
    if (s.type === 'progress') {
      const rows = store.progress(user.id).filter((r) => r.weight != null);
      if (rows.length < 2) return '<span class="badge">Добавь первые замеры</span>';
      const d = +(rows[rows.length - 1].weight - rows[0].weight).toFixed(1);
      return '<span class="badge blue">' + (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d), 1) + ' кг с начала</span>';
    }
    return '<span class="badge">Материалы тренера</span>';
  }

  FC.views.home = function (user) {
    const coach = store.coach();
    const secs = store.sections();
    const mine = secs.filter((s) => store.hasAccess(user.id, s.id));
    const other = secs.filter((s) => !store.hasAccess(user.id, s.id));
    const replies = store.unreadReplies(user.id);

    const feed = replies.length ? '<section><div class="sec-title"><h2>Новые ответы тренера</h2><span class="badge red">' + replies.length + '</span></div><div class="feed">' +
      replies.map((r) => '<a href="#workouts" data-goto-sub="' + esc(r.sub.id) + '">' + avatar(store.user(r.comment.authorId)) +
        '<span><b>' + esc(r.sub.exerciseName) + '</b><span class="muted">' + esc(r.comment.text) + '</span></span><span class="small muted nowrap">' + esc(fmtTime(r.comment.createdAt)) + '</span></a>').join('') +
      '</div></section>' : '';

    const tile = (s, locked) => '<a class="tile ' + (locked ? 'locked' : '') + '" href="#' + esc(s.id) + '">' + FC.icons.sectionPlate(s, locked) +
      '<div><h3>' + esc(s.title) + '</h3><p>' + esc(s.short) + '</p><div class="meta">' +
      (locked ? '<span class="badge">' + money(s.price) + ' / мес</span>' + (store.requestFor(user.id, s.id) ? '<span class="badge yellow">Запрос отправлен</span>' : '') : tileMeta(user, s)) +
      '</div></div></a>';

    const html =
      '<div class="hello"><div><h1>Привет, ' + esc(firstName(user.name)) + '!</h1><p>Цель: ' + esc(user.goal || 'не указана') + '</p></div>' +
      '<div class="coach-chip">' + avatar(coach, 'sm') + '<span>Твой тренер<br><b>' + esc(coach.name) + '</b></span></div></div>' +
      '<div class="stack-lg">' + todayBlock(user) + feed +
      '<section><div class="sec-title"><h2>Мои разделы</h2><span class="muted small">Открыто ' + mine.length + ' из ' + secs.length + '</span></div>' +
      (mine.length ? '<div class="tiles">' + mine.map((s) => tile(s, false)).join('') + '</div>' : '<div class="empty">Пока нет открытых разделов. Выбери, что подключить, ниже.</div>') + '</section>' +
      (other.length ? '<section><div class="sec-title"><h2>Можно подключить</h2><span class="muted small">Цены — пример для демо</span></div><div class="tiles">' + other.map((s) => tile(s, true)).join('') + '</div></section>' : '') +
      '</div>';

    return {
      html,
      mount(root) {
        root.addEventListener('click', async (e) => {
          const open = e.target.closest('[data-open-day]');
          if (open) { S().day[open.dataset.plan] = open.dataset.openDay; FC.app.go(open.dataset.sec); return; }
          const rw = e.target.closest('[data-reset-week]');
          if (rw) { store.resetWeek(user.id, rw.dataset.resetWeek); toast('Новая неделя началась'); FC.app.render(); return; }
          const gs = e.target.closest('[data-goto-sub]');
          if (gs) {
            e.preventDefault();
            const sub = store.submission(gs.dataset.gotoSub);
            const plan = store.plan(sub.planId);
            S().day[sub.planId] = sub.dayId;
            S().selSub[sub.exerciseId] = sub.id;
            S().focusEx = sub.exerciseId;
            FC.app.go(plan ? plan.section : 'workouts');
          }
        });
      }
    };
  };

  /* =====================================================================
   * Тренировки (и любой раздел типа «программа»)
   * ===================================================================== */

  function dropZone() {
    return '<label class="drop">' + icon('upload') + '<b>Перетащи видео сюда или выбери файл</b>' +
      '<small>MP4, MOV, WEBM · до ' + FC.config.maxVideoMb + ' МБ<br>Снимай сбоку, чтобы было видно всё тело</small>' +
      '<input type="file" accept="video/*" data-up></label>';
  }

  function mySetHTML(user, plan, day, ex) {
    const subs = store.submissionsFor(user.id, plan.id, ex.id);
    const pend = S().pending[ex.id];
    const sel = subs.find((s) => s.id === S().selSub[ex.id]) || subs[0] || null;
    let left;
    if (pend) {
      left = '<h4>Новое видео подхода</h4><div class="pending"><div class="video-box tall"><video src="' + pend.url + '" controls playsinline preload="metadata"></video></div>' +
        '<div class="sub-meta">' + esc(pend.file.name) + ' · ' + fileSize(pend.file.size) + '</div>' +
        '<label class="field"><span>Комментарий к подходу</span><textarea data-note id="note-' + esc(ex.id) + '" placeholder="Вес, повторения, ощущения">' + esc(pend.note || '') + '</textarea></label>' +
        '<div class="row"><button type="button" class="btn" data-send>' + icon('send') + 'Отправить тренеру</button><button type="button" class="btn ghost" data-cancel>Отмена</button></div></div>';
    } else if (sel) {
      const isLast = sel === subs[0];
      left = '<h4>' + (isLast ? 'Мой последний подход' : 'Подход: ' + esc(fmtTime(sel.createdAt))) + '</h4>' + subMedia(sel) +
        '<div class="sub-meta"><span>' + esc(fmtTime(sel.createdAt)) + '</span>' + statusBadge(sel) + '</div>' +
        (sel.note ? '<p class="small" style="margin-top:8px">' + esc(sel.note) + '</p>' : '') +
        '<div class="row" style="margin-top:12px"><label class="btn line sm">' + icon('upload') + 'Загрузить новое видео<input type="file" accept="video/*" data-up hidden></label>' +
        '<button type="button" class="btn ghost sm" data-del-sub="' + esc(sel.id) + '">' + icon('trash') + 'Удалить</button></div>' +
        (subs.length > 1 ? '<details class="history"' + (isLast ? '' : ' open') + '><summary>Все подходы (' + subs.length + ')</summary><div class="history-list">' +
          subs.map((s) => '<button type="button" data-sel-sub="' + esc(s.id) + '" aria-current="' + (s === sel) + '"><span>' + esc(fmtTime(s.createdAt)) + '</span>' + statusBadge(s) + '</button>').join('') +
          '</div></details>' : '');
      store.markSeen(user.id, sel.id);
    } else {
      left = '<h4>Видео моего подхода</h4>' + dropZone();
    }
    return '<div>' + left + '</div>' + thread(pend ? null : sel, user);
  }

  function exCard(user, plan, day, ex, i) {
    const done = store.isDone(user.id, plan.id, ex.id);
    const meta = [['Подходы', ex.sets], ['Повторения', ex.reps], ['Отдых', ex.rest], ['Темп', ex.tempo]]
      .map(([l, v]) => '<div><small>' + l + '</small><b>' + esc(v || '—') + '</b></div>').join('');
    const load = ex.load && ex.load.trim() !== '—' ? ex.load : '';
    return '<article class="ex" id="ex-' + esc(ex.id) + '" data-ex="' + esc(ex.id) + '">' +
      '<div class="ex-top">' +
      '<div class="ex-head">' +
      '<div class="spread"><span class="ex-num">Упражнение ' + (i + 1) + ' из ' + day.exercises.length + '</span>' +
      '<label class="ex-done"><input type="checkbox" id="done-' + esc(ex.id) + '" data-done="' + esc(ex.id) + '"' + (done ? ' checked' : '') + '> Выполнено</label></div>' +
      '<div><h3>' + esc(ex.name) + '</h3>' + (ex.muscles ? '<p class="ex-muscles">' + esc(ex.muscles) + '</p>' : '') + '</div>' +
      '<div class="ex-meta">' + meta + '</div>' +
      (load ? '<p class="small"><b>Рабочий вес:</b> ' + esc(load) + '</p>' : '') +
      '</div>' +
      '<div class="ex-media">' + media(ex.video, { tag: ex.video && ex.video.type === 'demo' ? 'Демо-анимация' : '' }) + '</div>' +
      '<div class="ex-body">' +
      (ex.technique && ex.technique.length ? '<div class="stack-sm"><h4 style="margin:0">Техника выполнения</h4><ol class="steps">' + ex.technique.map((t) => '<li><span>' + esc(t) + '</span></li>').join('') + '</ol></div>' : '') +
      (ex.mistakes && ex.mistakes.length ? '<div class="stack-sm"><h4 style="margin:0">Частые ошибки</h4><ul class="mistakes">' +
        ex.mistakes.map((m) => '<li>' + icon('xcircle') + '<span>' + esc(m) + '</span></li>').join('') + '</ul></div>' : '') +
      (ex.tip ? '<div class="tip"><b>Совет тренера.</b> ' + esc(ex.tip) + '</div>' : '') +
      '</div></div>' +
      '<div class="myset" data-myset data-plan="' + esc(plan.id) + '" data-dayid="' + esc(day.id) + '" data-exid="' + esc(ex.id) + '">' + mySetHTML(user, plan, day, ex) + '</div>' +
      '</article>';
  }

  FC.views.program = function (user, sec) {
    const plan = store.assignedPlan(user.id, sec.id);
    if (!plan || !plan.days.length) {
      return { html: '<div class="page-head"><div><h1>' + esc(sec.title) + '</h1><p>' + esc(sec.short) + '</p></div></div>' +
        '<div class="empty">Тренер ещё готовит для тебя план. Как только он его назначит, план появится здесь.</div>' };
    }
    const day = plan.days.find((d) => d.id === S().day[plan.id]) || plan.days.find((d) => !store.dayProgress(user.id, plan, d).complete) || plan.days[0];
    let total = 0, doneN = 0;
    plan.days.forEach((d) => { const p = store.dayProgress(user.id, plan, d); total += p.total; doneN += p.done; });

    const tabs = plan.days.map((d, i) => {
      const p = store.dayProgress(user.id, plan, d);
      return '<button type="button" class="day-tab" role="tab" aria-selected="' + (d === day) + '" data-day="' + esc(d.id) + '">' +
        '<span>День ' + (i + 1) + (p.complete ? ' · готово' : '') + '</span><b>' + esc(d.title) + '</b>' +
        '<div class="bar"><i style="width:' + (p.total ? Math.round(p.done / p.total * 100) : 0) + '%"></i></div></button>';
    }).join('');

    const html =
      '<div class="plan-head"><div><span class="badge" style="margin-bottom:10px">' + esc(sec.title) + '</span><h1>' + esc(plan.title) + '</h1>' +
      (plan.description ? '<p class="muted" style="margin-top:8px;max-width:64ch">' + esc(plan.description) + '</p>' : '') + '</div>' +
      '<div class="row"><span class="badge yellow">Выполнено ' + doneN + ' из ' + total + '</span>' +
      '<button type="button" class="btn line sm" data-reset>' + icon('refresh') + 'Новая неделя</button></div></div>' +
      '<div class="days" role="tablist" aria-label="Дни плана">' + tabs + '</div>' +
      (day.note ? '<div class="day-note">' + icon('info') + '<div>' + esc(day.note) + '</div></div>' : '') +
      '<p class="muted small" style="margin:-4px 0 16px">Темп «3-1-1» — секунды на опускание, паузу и подъём.</p>' +
      (day.exercises.length ? day.exercises.map((ex, i) => exCard(user, plan, day, ex, i)).join('') : '<div class="empty">В этом дне пока нет упражнений.</div>');

    return {
      html,
      mount(root) {
        const rerenderSet = (exId) => {
          const box = root.querySelector('[data-myset][data-exid="' + CSS.escape(exId) + '"]');
          if (!box) return;
          const ex = day.exercises.find((e) => e.id === exId);
          box.innerHTML = mySetHTML(user, plan, day, ex);
          hydrate(box);
          scrollThreads(box);
        };
        const exOf = (el) => el.closest('[data-myset]').dataset.exid;

        function takeFile(file, exId) {
          if (!file) return;
          const okType = (file.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(file.name);
          if (!okType) { toast('Это не видеофайл. Подойдут MP4, MOV или WEBM.'); return; }
          if (file.size > FC.config.maxVideoMb * 1048576) { toast('Файл больше ' + FC.config.maxVideoMb + ' МБ — обрежь видео до одного подхода.'); return; }
          const old = S().pending[exId];
          if (old) URL.revokeObjectURL(old.url);
          S().pending[exId] = { file, url: URL.createObjectURL(file), note: '' };
          rerenderSet(exId);
        }

        root.addEventListener('click', async (e) => {
          const t = e.target;
          const dayBtn = t.closest('.day-tab[data-day]');
          if (dayBtn) { S().day[plan.id] = dayBtn.dataset.day; FC.app.render({ keepScroll: true }); return; }
          if (t.closest('[data-reset]')) {
            if (await ask('Сбросить отметки «Выполнено» во всех днях плана? Видео и комментарии останутся.', 'Сбросить')) {
              store.resetWeek(user.id, plan.id); toast('Новая неделя началась'); FC.app.render({ keepScroll: true });
            }
            return;
          }
          const send = t.closest('[data-send]');
          if (send) {
            const exId = exOf(send);
            const pend = S().pending[exId];
            const ex = day.exercises.find((x) => x.id === exId);
            send.disabled = true;
            send.textContent = 'Сохраняем…';
            const key = await FC.media.put(pend.file);
            const sub = store.addSubmission({ userId: user.id, planId: plan.id, dayId: day.id, exerciseId: ex.id, exerciseName: ex.name, videoKey: key, fileName: pend.file.name, size: pend.file.size, note: (pend.note || '').trim() });
            URL.revokeObjectURL(pend.url);
            delete S().pending[exId];
            S().selSub[exId] = sub.id;
            rerenderSet(exId);
            toast('Видео отправлено тренеру');
            return;
          }
          const cancel = t.closest('[data-cancel]');
          if (cancel) {
            const exId = exOf(cancel);
            URL.revokeObjectURL(S().pending[exId].url);
            delete S().pending[exId];
            rerenderSet(exId);
            return;
          }
          const selBtn = t.closest('[data-sel-sub]');
          if (selBtn) { const exId = exOf(selBtn); S().selSub[exId] = selBtn.dataset.selSub; rerenderSet(exId); return; }
          const del = t.closest('[data-del-sub]');
          if (del) {
            const exId = exOf(del);
            if (await ask('Удалить это видео вместе с комментариями?', 'Удалить')) {
              await store.deleteSubmission(del.dataset.delSub);
              delete S().selSub[exId];
              rerenderSet(exId);
              toast('Видео удалено');
            }
          }
        });

        root.addEventListener('change', (e) => {
          const t = e.target;
          if (t.matches('[data-done]')) {
            store.setDone(user.id, plan.id, t.dataset.done, t.checked);
            const p = store.dayProgress(user.id, plan, day);
            if (t.checked && p.complete) toast('Тренировка выполнена! Так держать');
            FC.app.render({ keepScroll: true });
            return;
          }
          if (t.matches('[data-up]')) takeFile(t.files[0], exOf(t));
        });

        root.addEventListener('input', (e) => {
          if (e.target.matches('[data-note]')) {
            const p = S().pending[exOf(e.target)];
            if (p) p.note = e.target.value;
          }
        });

        root.addEventListener('dragover', (e) => { const d = e.target.closest('.drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
        root.addEventListener('dragleave', (e) => { const d = e.target.closest('.drop'); if (d) d.classList.remove('over'); });
        root.addEventListener('drop', (e) => {
          const d = e.target.closest('.drop');
          if (!d) return;
          e.preventDefault();
          d.classList.remove('over');
          takeFile(e.dataTransfer.files[0], exOf(d));
        });

        bindThread(root, user, (subId) => {
          const sub = store.submission(subId);
          rerenderSet(sub.exerciseId);
          toast('Комментарий отправлен');
        });

        scrollThreads(root);
        if (S().focusEx) {
          const el = root.querySelector('#ex-' + CSS.escape(S().focusEx) + ' [data-myset]');
          S().focusEx = null;
          if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
        }
      }
    };
  };

  /* =====================================================================
   * Питание
   * ===================================================================== */

  const dayTotals = (day) => day.meals.reduce((a, m) => ({ kcal: a.kcal + (+m.kcal || 0), p: a.p + (+m.p || 0), f: a.f + (+m.f || 0), c: a.c + (+m.c || 0) }), { kcal: 0, p: 0, f: 0, c: 0 });
  FC.parts.dayTotals = dayTotals;

  FC.views.nutrition = function (user, sec) {
    const plan = store.assignedPlan(user.id, sec.id);
    if (!plan) {
      return { html: '<div class="page-head"><div><h1>' + esc(sec.title) + '</h1><p>' + esc(sec.short) + '</p></div></div><div class="empty">Тренер ещё составляет твой рацион.</div>' };
    }
    const day = plan.days.find((d) => d.id === S().nutDay[plan.id]) || plan.days[0];
    const tot = day ? dayTotals(day) : { kcal: 0, p: 0, f: 0, c: 0 };
    const T = plan.targets;
    const macro = (label, v, t, unit, color) => {
      const pct = t ? Math.round(v / t * 100) : 0;
      return '<div class="macro"><small>' + label + '</small><b>' + num(v) + ' <span class="small muted">' + unit + '</span></b>' +
        '<div class="meter"><i style="width:' + Math.min(100, pct) + '%;background:' + color + '"></i></div>' +
        '<div class="of">цель ' + num(t) + ' ' + unit + ' · ' + pct + '%</div></div>';
    };
    const html =
      '<div class="page-head"><div><span class="badge" style="margin-bottom:10px">' + esc(sec.title) + '</span><h1>' + esc(plan.title) + '</h1>' +
      '<p>Суммы за день считаются автоматически по приёмам пищи.</p></div>' +
      '<div class="seg" role="tablist">' + plan.days.map((d) => '<button type="button" data-nday="' + esc(d.id) + '" aria-pressed="' + (d === day) + '">' + esc(d.title) + '</button>').join('') + '</div></div>' +
      '<div class="macro-row" style="margin-bottom:22px">' +
      macro('Калории', tot.kcal, T.kcal, 'ккал', 'var(--red)') + macro('Белки', tot.p, T.p, 'г', 'var(--blue)') +
      macro('Жиры', tot.f, T.f, 'г', 'var(--yellow)') + macro('Углеводы', tot.c, T.c, 'г', 'var(--green)') + '</div>' +
      '<div class="nut-grid"><section><div class="sec-title"><h2>' + esc(day ? day.title : '') + '</h2><span class="muted small">' + (day ? day.meals.length : 0) + ' ' + plural(day ? day.meals.length : 0, ['приём', 'приёма', 'приёмов']) + ' пищи</span></div>' +
      '<div class="meals">' + (day ? day.meals.map((m) => '<div class="meal"><time>' + esc(m.time) + '</time><div><h3>' + esc(m.title) + '</h3>' +
        (m.items && m.items.length ? '<ul>' + m.items.map((it) => '<li>' + esc(it) + '</li>').join('') + '</ul>' : '') + '</div>' +
        '<div class="kc"><b>' + num(m.kcal) + '</b><small>ккал</small><br><small>Б ' + num(m.p) + ' · Ж ' + num(m.f) + ' · У ' + num(m.c) + '</small></div></div>').join('') : '') + '</div></section>' +
      '<aside class="stack"><div class="card"><h2 style="margin-bottom:12px">Принципы</h2><ul class="principles">' + (plan.principles || []).map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul></div>' +
      '<div class="card soft"><h3>Вода</h3><p style="margin-top:4px"><b class="price">' + esc(plan.water || '—') + '</b> <span class="muted">в день, плюс 0,5 л на тренировку</span></p></div>' +
      '<div class="card soft"><h3>Вопрос по питанию?</h3><p class="muted small" style="margin:4px 0 12px">Замены продуктов и непереносимость обсуждай с тренером.</p><button type="button" class="btn ghost sm" data-contact>' + icon('chat') + 'Написать тренеру</button></div></aside></div>';
    return {
      html,
      mount(root) {
        root.addEventListener('click', (e) => {
          const b = e.target.closest('[data-nday]');
          if (b) { S().nutDay[plan.id] = b.dataset.nday; FC.app.render({ keepScroll: true }); }
          if (e.target.closest('[data-contact]')) contactModal();
        });
      }
    };
  };

  /* =====================================================================
   * Прогресс
   * ===================================================================== */

  FC.views.progress = function (user, sec) {
    const rows = store.progress(user.id);
    const metric = S().metric || 'weight';
    const html =
      '<div class="page-head"><div><span class="badge" style="margin-bottom:10px">' + esc(sec.title) + '</span><h1>Мой прогресс</h1><p>Вес и замеры раз в неделю. Тренер видит эти данные и корректирует план.</p></div></div>' +
      kpis(rows) +
      '<div class="prog-grid"><div class="card"><div class="spread" style="margin-bottom:8px"><h2>Динамика</h2><div class="seg">' +
      Object.entries(FC.parts.METRICS).map(([k, m]) => '<button type="button" data-metric="' + k + '" aria-pressed="' + (k === metric) + '">' + m.label + '</button>').join('') +
      '</div></div><div class="fig"><svg data-chart></svg></div></div>' +
      '<form class="card stack" data-prog-form><h2>Новая запись</h2>' +
      '<label class="field"><span>Дата</span><input type="date" id="pf-date" value="' + todayISO() + '" required></label>' +
      '<div class="f2"><label class="field"><span>Вес, кг</span><input id="pf-weight" type="number" inputmode="decimal" step="0.1" min="20" max="400" placeholder="65,0"></label>' +
      '<label class="field"><span>Талия, см</span><input id="pf-waist" type="number" inputmode="decimal" step="0.5" min="30" max="250" placeholder="74"></label></div>' +
      '<label class="field"><span>Бёдра, см</span><input id="pf-hips" type="number" inputmode="decimal" step="0.5" min="30" max="250" placeholder="98"></label>' +
      '<button class="btn">' + icon('check') + 'Сохранить запись</button>' +
      '<p class="small muted">Взвешивайся утром натощак. Запись с той же датой обновится.</p></form></div>' +
      '<section style="margin-top:26px"><div class="sec-title"><h2>Все записи</h2></div>' +
      (rows.length ? '<div class="card scroll" style="padding:8px 12px"><table class="t"><thead><tr><th>Дата</th><th class="num">Вес, кг</th><th class="num">Изменение</th><th class="num">Талия, см</th><th class="num">Бёдра, см</th><th></th></tr></thead><tbody>' +
        rows.slice().reverse().map((r, i, arr) => {
          const prev = arr[i + 1];
          const d = prev && r.weight != null && prev.weight != null ? +(r.weight - prev.weight).toFixed(1) : null;
          return '<tr><td class="nowrap">' + esc(fmtDay(r.date)) + '</td><td class="num">' + num(r.weight, 1) + '</td>' +
            '<td class="num" style="color:' + (d < 0 ? 'var(--green)' : d > 0 ? 'var(--red)' : 'var(--muted)') + '">' + (d == null ? '—' : (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d), 1)) + '</td>' +
            '<td class="num">' + num(r.waist, 1) + '</td><td class="num">' + num(r.hips, 1) + '</td>' +
            '<td class="num"><button type="button" class="icon-btn danger" data-del-pr="' + esc(r.id) + '" aria-label="Удалить запись">' + icon('trash') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">Записей пока нет. Добавь первую — и здесь появится история.</div>') +
      '</section>';
    return {
      html,
      mount(root) {
        drawProgress(root.querySelector('[data-chart]'), rows, metric);
        root.addEventListener('click', async (e) => {
          const mb = e.target.closest('[data-metric]');
          if (mb) {
            S().metric = mb.dataset.metric;
            root.querySelectorAll('[data-metric]').forEach((b) => b.setAttribute('aria-pressed', b === mb));
            drawProgress(root.querySelector('[data-chart]'), rows, S().metric);
            return;
          }
          const del = e.target.closest('[data-del-pr]');
          if (del && await ask('Удалить эту запись?', 'Удалить')) { store.removeProgress(user.id, del.dataset.delPr); FC.app.render({ keepScroll: true }); }
        });
        root.querySelector('[data-prog-form]').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = (id) => { const v = root.querySelector('#' + id).value.replace(',', '.'); return v === '' ? null : +v; };
          const entry = { date: root.querySelector('#pf-date').value, weight: val('pf-weight'), waist: val('pf-waist'), hips: val('pf-hips') };
          if (!entry.date) { toast('Укажи дату'); return; }
          if (entry.weight == null && entry.waist == null && entry.hips == null) { toast('Заполни хотя бы одно значение'); return; }
          store.addProgress(user.id, entry);
          toast('Запись сохранена');
          FC.app.render({ keepScroll: true });
        });
      }
    };
  };

  /* =====================================================================
   * Статья, закрытый раздел, диспетчер
   * ===================================================================== */

  FC.views.article = function (user, sec) {
    const c = FC.config.contacts;
    const html = '<div class="page-head"><div><span class="badge" style="margin-bottom:10px">Материалы тренера</span><h1>' + esc(sec.title) + '</h1><p>' + esc(sec.short) + '</p></div>' +
      '<div style="width:96px">' + FC.icons.sectionPlate(sec) + '</div></div>' +
      '<div class="article">' + (md(store.article(sec.id)) || '<p class="muted">Тренер ещё не добавил материалы.</p>') +
      '<div class="card soft" style="margin-top:12px"><h3>Остались вопросы?</h3><p class="muted" style="margin-top:4px">Telegram: <b>' + esc(c.telegram) + '</b> · почта: <b>' + esc(c.email) + '</b></p></div></div>';
    return { html };
  };

  FC.views.locked = function (user, sec) {
    const req = store.requestFor(user.id, sec.id);
    const html =
      '<div class="locked-hero">' + FC.icons.sectionPlate(sec) +
      '<div><span class="badge">' + icon('lock') + 'Раздел не подключён</span><h1 style="margin-top:12px">' + esc(sec.title) + '</h1>' +
      '<p class="muted" style="margin-top:8px">' + esc(sec.short) + '</p>' +
      '<ul>' + (sec.features || []).map((f) => '<li>' + esc(f) + '</li>').join('') + '</ul>' +
      '<div class="row" style="margin-top:22px"><span class="price">' + money(sec.price) + '<span class="small muted"> / мес</span></span>' +
      (req ? '<button type="button" class="btn" disabled>' + icon('check') + 'Запрос отправлен</button>' : '<button type="button" class="btn" data-request>Запросить доступ</button>') +
      '<button type="button" class="btn ghost" data-contact>' + icon('chat') + 'Написать тренеру</button></div>' +
      '<p class="small muted" style="margin-top:12px">' + (req
        ? 'Тренер получил запрос и свяжется с тобой, чтобы обсудить оплату. После оплаты раздел откроется сам.'
        : 'Оплата — напрямую тренеру. После оплаты он откроет доступ, и раздел появится в меню. Цена — пример для демо.') + '</p>' +
      '</div></div>';
    return {
      html,
      mount(root) {
        root.addEventListener('click', (e) => {
          if (e.target.closest('[data-request]')) { store.addRequest(user.id, sec.id); toast('Запрос отправлен тренеру'); FC.app.render({ keepScroll: true }); }
          if (e.target.closest('[data-contact]')) contactModal();
        });
      }
    };
  };

  FC.views.section = function (user, sec) {
    if (!store.hasAccess(user.id, sec.id)) return FC.views.locked(user, sec);
    const v = { program: FC.views.program, nutrition: FC.views.nutrition, progress: FC.views.progress, article: FC.views.article }[sec.type];
    return (v || FC.views.article)(user, sec);
  };
})();
