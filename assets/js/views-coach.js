/*
 * Кабинет тренера: обзор и проверка видео, клиенты и доступы, редактор планов и рационов, разделы.
 */
window.FC = window.FC || {};
FC.views = FC.views || {};

(function () {
  const { esc, icon, avatar, fmtTime, fmtDay, num, money, plural, toast, modal, ask, media, hydrate, lines, firstName } = FC.ui;
  const store = FC.store;
  const S = () => FC.app.S;
  const P = FC.parts;

  const flashSaved = (root) => {
    const el = root.querySelector('[data-saved]');
    if (!el) return;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 1600);
  };

  /* =====================================================================
   * Проверка видео (модальное окно)
   * ===================================================================== */

  function openReview(subId) {
    const coach = store.coach();
    const first = store.submission(subId);
    if (!first) return;
    const client = store.user(first.userId);

    const body = () => {
      const sub = store.submission(subId);
      const plan = store.plan(sub.planId);
      const day = plan && plan.days.find((d) => d.id === sub.dayId);
      const ex = day && day.exercises.find((e) => e.id === sub.exerciseId);
      return '<div class="grid2"><div class="stack-sm">' + P.subMedia(sub) +
        '<div class="sub-meta"><span>' + esc(fmtTime(sub.createdAt)) + '</span>' + (sub.fileName ? '<span>' + esc(sub.fileName) + '</span>' : '') + P.statusBadge(sub, true) + '</div>' +
        (sub.note ? '<div class="card soft"><span class="small muted">Комментарий к подходу</span><p style="margin-top:4px">' + esc(sub.note) + '</p></div>' : '') +
        (ex ? '<details class="card"><summary style="cursor:pointer;font-weight:600">Задание из плана: ' + esc(ex.sets) + ' × ' + esc(ex.reps) + (ex.load ? ', ' + esc(ex.load) : '') + '</summary>' +
          '<p class="small muted" style="margin:8px 0">' + esc(plan.title) + ' · ' + esc(day.title) + '</p><ol class="steps">' + (ex.technique || []).map((t) => '<li><span>' + esc(t) + '</span></li>').join('') + '</ol></details>' : '') +
        '</div><div class="stack">' + P.thread(sub, coach) +
        '<div class="row">' + (sub.status === 'new'
          ? '<button type="button" class="btn line sm" data-mark="reviewed">' + icon('check') + 'Отметить проверенным без ответа</button>'
          : '<button type="button" class="btn line sm" data-mark="new">Вернуть в очередь</button>') + '</div></div></div>';
    };

    const m = modal(client.name + ' · ' + first.exerciseName, body());
    const refresh = () => {
      m.body.innerHTML = body();
      hydrate(m.body);
      P.scrollThreads(m.body);
      FC.app.render({ keepScroll: true });
    };
    hydrate(m.body);
    P.scrollThreads(m.body);
    P.bindThread(m.body, coach, () => { refresh(); toast('Ответ отправлен клиенту'); });
    m.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mark]');
      if (!b) return;
      store.setStatus(subId, b.dataset.mark);
      refresh();
      toast(b.dataset.mark === 'reviewed' ? 'Отмечено как проверенное' : 'Видео вернулось в очередь');
    });
  }

  function inboxItem(sub) {
    const client = store.user(sub.userId);
    const cs = store.comments(sub.id);
    const last = cs[cs.length - 1];
    const preview = last ? (last.authorId === 'coach' ? 'Вы: ' : firstName(client.name) + ': ') + last.text : (sub.note || 'Новое видео без комментария');
    return '<button type="button" class="inbox-item" data-review="' + esc(sub.id) + '">' + avatar(client) +
      '<span><b>' + esc(client.name) + ' · ' + esc(sub.exerciseName) + '</b><span class="muted">' + esc(preview) + '</span></span>' +
      '<span class="row" style="gap:8px"><span class="small muted nowrap">' + esc(fmtTime(store.lastActivity(sub))) + '</span>' + P.statusBadge(sub, true) + '</span></button>';
  }

  /* =====================================================================
   * Обзор
   * ===================================================================== */

  FC.views.coachHome = function (coach) {
    const inbox = store.inbox();
    const reqs = store.requests();
    const clients = store.clients();
    let subsTotal = 0;
    clients.forEach((u) => store.sections().forEach((s) => { if (store.hasAccess(u.id, s.id)) subsTotal += +s.price || 0; }));
    const answered = store.clients().flatMap((u) => store.submissionsOf(u.id)).filter((s) => s.status !== 'new')
      .sort((a, b) => store.lastActivity(b) - store.lastActivity(a)).slice(0, 4);

    const stat = (value, label, bg, ink) => '<div class="stat" style="background:' + bg + ';color:' + (ink || '#fff') + '"><b>' + value + '</b><span>' + label + '</span></div>';
    const html =
      '<div class="page-head"><div><h1>Добрый день, ' + esc(firstName(coach.name)) + '</h1><p>' +
      (inbox.length ? inbox.length + ' ' + plural(inbox.length, ['видео ждёт', 'видео ждут', 'видео ждут']) + ' вашего ответа' : 'Все видео разобраны') +
      (reqs.length ? ', ' + reqs.length + ' ' + plural(reqs.length, ['новый запрос', 'новых запроса', 'новых запросов']) + ' доступа.' : '.') + '</p></div>' +
      '<div class="actions"><a class="btn ghost" href="#plans">' + icon('clipboard') + 'Планы</a><a class="btn" href="#clients">' + icon('users') + 'Клиенты</a></div></div>' +
      '<div class="stats">' +
      stat(inbox.length, plural(inbox.length, ['видео ждёт ответа', 'видео ждут ответа', 'видео ждут ответа']), '#e2342a') +
      stat(reqs.length, plural(reqs.length, ['запрос доступа', 'запроса доступа', 'запросов доступа']), '#1c3fc6') +
      stat(clients.length, plural(clients.length, ['клиент', 'клиента', 'клиентов']), '#26292f') +
      stat(money(subsTotal), 'подписки в месяц по открытым разделам', '#ffbf1f', '#2a2200') + '</div>' +
      '<div class="coach-grid"><section><div class="sec-title"><h2>Видео на проверку</h2><span class="muted small">Сначала самые свежие</span></div>' +
      (inbox.length ? '<div class="inbox">' + inbox.map(inboxItem).join('') + '</div>' : '<div class="empty">Новых видео нет. Когда клиент загрузит подход, он появится здесь.</div>') +
      (answered.length ? '<div class="sec-title" style="margin-top:26px"><h2>Недавно отвеченные</h2></div><div class="inbox">' + answered.map(inboxItem).join('') + '</div>' : '') +
      '</section><section><div class="sec-title"><h2>Запросы доступа</h2></div>' +
      (reqs.length ? '<div class="stack-sm">' + reqs.map((r) => {
        const u = store.user(r.userId), s = store.section(r.sectionId);
        if (!u || !s) return '';
        return '<div class="req">' + avatar(u) + '<span><b>' + esc(u.name) + '</b><br><span class="small muted">хочет «' + esc(s.title) + '» · ' + esc(fmtTime(r.createdAt)) + '</span></span>' +
          '<span class="row" style="gap:6px"><button type="button" class="btn sm" data-grant="' + esc(r.id) + '">Открыть</button><button type="button" class="btn ghost sm" data-decline="' + esc(r.id) + '">Отклонить</button></span></div>';
      }).join('') + '</div>' : '<div class="empty">Новых запросов нет.</div>') +
      '<div class="card soft" style="margin-top:16px"><h3>Как работает доступ</h3><p class="small muted" style="margin-top:6px">Клиент видит все разделы, но открыть может только подключённые. Закрытый раздел показывает цену и кнопку «Запросить доступ». После оплаты нажмите «Открыть» — раздел сразу появится у клиента.</p></div>' +
      '</section></div>';

    return {
      html,
      mount(root) {
        root.addEventListener('click', (e) => {
          const r = e.target.closest('[data-review]');
          if (r) { openReview(r.dataset.review); return; }
          const g = e.target.closest('[data-grant]');
          if (g) { store.resolveRequest(g.dataset.grant, true); toast('Доступ открыт'); FC.app.render({ keepScroll: true }); return; }
          const d = e.target.closest('[data-decline]');
          if (d) { store.resolveRequest(d.dataset.decline, false); toast('Запрос отклонён'); FC.app.render({ keepScroll: true }); }
        });
      }
    };
  };

  /* =====================================================================
   * Клиенты: доступ, назначение планов, видео, прогресс
   * ===================================================================== */

  FC.views.coachClients = function (coach) {
    const clients = store.clients();
    const sel = clients.find((u) => u.id === S().selClient) || clients[0];

    const list = '<div class="stack-sm"><div class="list">' + clients.map((u) => {
      const n = store.sections().filter((s) => store.hasAccess(u.id, s.id)).length;
      const waiting = store.submissionsOf(u.id).filter((s) => s.status === 'new').length;
      return '<button type="button" data-sel-client="' + esc(u.id) + '" aria-current="' + (u === sel) + '">' + avatar(u, 'sm') +
        '<span style="flex:1">' + esc(u.name) + '<small>' + n + ' ' + plural(n, ['раздел', 'раздела', 'разделов']) + (waiting ? ' · ' + waiting + ' ждут ответа' : '') + '</small></span>' +
        (waiting ? '<span class="badge red">' + waiting + '</span>' : '') + '</button>';
    }).join('') + '</div><button type="button" class="btn line" data-add-client>' + icon('plus') + 'Добавить клиента</button></div>';

    let detail = '<div class="empty">Добавьте первого клиента.</div>';
    if (sel) {
      const assignable = store.sections().filter((s) => s.type === 'program' || s.type === 'nutrition');
      const subs = store.submissionsOf(sel.id);
      const rows = store.progress(sel.id);
      detail =
        '<div class="card"><div class="spread"><div class="row">' + avatar(sel) + '<div><h2>' + esc(sel.name) + '</h2><p class="muted small">' + esc(sel.goal || 'Цель не указана') + (sel.since ? ' · с ' + esc(fmtDay(sel.since)) : '') + '</p></div></div>' +
        '<button type="button" class="btn ghost sm" data-as-client="' + esc(sel.id) + '">' + icon('eye') + 'Открыть кабинет клиента</button></div></div>' +
        '<div class="grid2" style="margin-top:16px"><div class="card"><h3 style="margin-bottom:12px">Доступ к разделам</h3><div class="access">' +
        store.sections().map((s) => '<label>' + FC.icons.sectionPlate(s) + '<span><b>' + esc(s.title) + '</b><small>' + money(s.price) + ' / мес' +
          (store.requestFor(sel.id, s.id) ? ' · <span style="color:var(--red)">запрошен</span>' : '') + '</small></span>' +
          '<span class="switch"><input type="checkbox" role="switch" id="acc-' + esc(sel.id) + '-' + esc(s.id) + '" data-access="' + esc(s.id) + '"' + (store.hasAccess(sel.id, s.id) ? ' checked' : '') + ' aria-label="Доступ к разделу ' + esc(s.title) + '"><span></span></span></label>').join('') +
        '</div></div>' +
        '<div class="card stack"><h3>Назначенные программы</h3>' +
        assignable.map((s) => {
          const opts = s.type === 'nutrition' ? store.nutritionPlans() : store.plansFor(s.id);
          const cur = store.assignment(sel.id, s.id);
          return '<label class="field"><span>' + esc(s.title) + (store.hasAccess(sel.id, s.id) ? '' : ' — раздел закрыт') + '</span><select id="as-' + esc(sel.id) + '-' + esc(s.id) + '" data-assign="' + esc(s.id) + '">' +
            '<option value="">— не назначен —</option>' + opts.map((p) => '<option value="' + esc(p.id) + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.title) + '</option>').join('') + '</select></label>';
        }).join('') +
        '<a class="small" href="#plans">Создать или изменить план →</a></div></div>' +
        '<section class="card" style="margin-top:16px"><div class="sec-title"><h3>Видео подходов</h3><span class="muted small">' + subs.length + ' ' + plural(subs.length, ['видео', 'видео', 'видео']) + '</span></div>' +
        (subs.length ? '<div class="inbox">' + subs.map(inboxItem).join('') + '</div>' : '<div class="empty">Клиент ещё не загружал видео.</div>') + '</section>' +
        '<section class="card" style="margin-top:16px"><div class="sec-title"><h3>Прогресс</h3></div>' +
        (rows.length ? P.kpis(rows) + '<div class="fig" style="min-height:240px"><svg data-chart></svg></div>' : '<div class="empty">Записей прогресса пока нет.</div>') + '</section>';
    }

    const html = '<div class="page-head"><div><h1>Клиенты</h1><p>Открывайте разделы после оплаты, назначайте планы и отвечайте на видео.</p></div></div>' +
      '<div class="split">' + list + '<div>' + detail + '</div></div>';

    return {
      html,
      mount(root) {
        const chart = root.querySelector('[data-chart]');
        if (chart && sel) P.drawProgress(chart, store.progress(sel.id), 'weight');
        root.addEventListener('click', async (e) => {
          const c = e.target.closest('[data-sel-client]');
          if (c) { S().selClient = c.dataset.selClient; FC.app.render({ keepScroll: true }); return; }
          const r = e.target.closest('[data-review]');
          if (r) { openReview(r.dataset.review); return; }
          const as = e.target.closest('[data-as-client]');
          if (as) { FC.app.switchUser(as.dataset.asClient); return; }
          if (e.target.closest('[data-add-client]')) {
            const m = modal('Новый клиент', '<form class="stack" data-new-client>' +
              '<label class="field"><span>Имя и фамилия</span><input id="nc-name" required maxlength="60" placeholder="Например, Ирина Петрова"></label>' +
              '<label class="field"><span>Цель</span><input id="nc-goal" maxlength="120" placeholder="Например, подготовка к полумарафону"></label>' +
              '<button class="btn">Добавить</button><p class="small muted">После добавления откройте нужные разделы и назначьте план.</p></form>', { narrow: true });
            m.body.querySelector('form').addEventListener('submit', (ev) => {
              ev.preventDefault();
              const name = m.body.querySelector('#nc-name').value.trim();
              if (!name) return;
              const u = store.addClient(name, m.body.querySelector('#nc-goal').value);
              S().selClient = u.id;
              m.close();
              toast('Клиент добавлен');
              FC.app.render({ keepScroll: true });
            });
          }
        });
        root.addEventListener('change', (e) => {
          const t = e.target;
          if (t.matches('[data-access]')) {
            store.setAccess(sel.id, t.dataset.access, t.checked);
            toast((t.checked ? 'Открыт доступ: «' : 'Закрыт доступ: «') + store.section(t.dataset.access).title + '»');
            FC.app.render({ keepScroll: true });
          }
          if (t.matches('[data-assign]')) {
            store.assign(sel.id, t.dataset.assign, t.value);
            toast(t.value ? 'План назначен' : 'План снят');
          }
        });
      }
    };
  };

  /* =====================================================================
   * Планы: редактор тренировок и рационов
   * ===================================================================== */

  function videoFields(ex) {
    const v = ex.video || { type: 'demo', anim: 'squat' };
    if (v.type === 'url') {
      return '<label class="field"><span>Ссылка на YouTube, Vimeo или MP4</span><input class="input" data-vurl value="' + esc(v.url || '') + '" placeholder="https://youtu.be/…" inputmode="url"></label>' +
        '<p class="small muted">На YouTube можно выложить видео с доступом «по ссылке» — его увидят только ваши клиенты.</p>';
    }
    if (v.type === 'local') {
      return '<label class="btn line sm" style="justify-self:start">' + icon('upload') + (v.key ? 'Заменить файл' : 'Выбрать видеофайл') + '<input type="file" accept="video/*" data-vfile hidden></label>' +
        (v.fileName ? '<p class="small">' + esc(v.fileName) + '</p>' : '') +
        '<p class="small muted">В демо файл хранится только в этом браузере. С подключённым сервером он загрузится в облако и станет виден клиентам.</p>';
    }
    return '<label class="field"><span>Анимация</span><select class="input" data-anim>' +
      FC.anim.list.map((o) => '<option value="' + o.key + '"' + (o.key === v.anim ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select></label>' +
      '<p class="small muted">Пока нет своего ролика, клиент увидит схематичную анимацию техники.</p>';
  }

  function exEditor(ex, i, n) {
    const open = !!S().openEx[ex.id];
    const vtype = (ex.video && ex.video.type) || 'demo';
    const f = (k, label, extra) => '<label class="field"><span>' + label + '</span><input class="input" data-ek="' + k + '" value="' + esc(ex[k] || '') + '"' + (extra || '') + '></label>';
    return '<details class="ed-ex" data-exi="' + i + '" data-exid="' + esc(ex.id) + '"' + (open ? ' open' : '') + '>' +
      '<summary><span class="n">' + (i + 1) + '</span><b><span data-sum-name>' + esc(ex.name) + '</span><small data-sum-meta>' + esc(ex.sets) + ' × ' + esc(ex.reps) + ' · отдых ' + esc(ex.rest) + '</small></b>' +
      '<span class="row" style="gap:4px;flex-wrap:nowrap">' +
      '<button type="button" class="icon-btn" data-mv="-1" aria-label="Переместить выше"' + (i === 0 ? ' disabled' : '') + '>' + icon('up') + '</button>' +
      '<button type="button" class="icon-btn" data-mv="1" aria-label="Переместить ниже"' + (i === n - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' +
      '<button type="button" class="icon-btn" data-dup-ex aria-label="Копировать упражнение">' + icon('copy') + '</button>' +
      '<button type="button" class="icon-btn danger" data-del-ex aria-label="Удалить упражнение">' + icon('trash') + '</button></span></summary>' +
      '<div class="ed-body">' +
      '<div class="f2">' + f('name', 'Название') + f('muscles', 'Работающие мышцы') + '</div>' +
      '<div class="f4">' + f('sets', 'Подходы') + f('reps', 'Повторения') + f('rest', 'Отдых') + f('tempo', 'Темп') + '</div>' +
      f('load', 'Рабочий вес или отягощение') +
      '<div class="f2"><label class="field"><span>Техника — по шагу в строке</span><textarea class="input" rows="6" data-ek="technique" data-lines>' + esc((ex.technique || []).join('\n')) + '</textarea></label>' +
      '<label class="field"><span>Частые ошибки — по одной в строке</span><textarea class="input" rows="6" data-ek="mistakes" data-lines>' + esc((ex.mistakes || []).join('\n')) + '</textarea></label></div>' +
      f('tip', 'Совет тренера') +
      '<div class="ed-media"><div class="stack-sm"><span class="small" style="font-weight:600;color:var(--muted)">Видео техники</span>' +
      '<div class="seg">' + [['demo', 'Анимация'], ['url', 'Ссылка'], ['local', 'Файл']].map(([k, l]) => '<button type="button" data-vtype="' + k + '" aria-pressed="' + (k === vtype) + '">' + l + '</button>').join('') + '</div>' +
      '<div class="stack-sm" data-vfields>' + videoFields(ex) + '</div></div>' +
      '<div data-vprev>' + media(ex.video) + '</div></div>' +
      '</div></details>';
  }

  function programEditor(p) {
    const day = p.days.find((d) => d.id === S().edDay[p.id]) || p.days[0];
    const assigned = store.usersOnPlan(p.id);
    const sec = store.section(p.section);
    return '<div class="card stack"><div class="spread"><div><span class="badge">' + esc(sec ? sec.title : '') + '</span></div>' +
      '<div class="row"><span class="saved" data-saved hidden>' + icon('check', 'ico-s') + ' Сохранено</span>' +
      '<button type="button" class="btn ghost sm" data-dup-plan>' + icon('copy') + 'Копия</button>' +
      '<button type="button" class="btn ghost sm" data-del-plan>' + icon('trash') + 'Удалить</button></div></div>' +
      '<label class="field"><span>Название плана</span><input class="input" id="pl-title" data-pk="title" value="' + esc(p.title) + '"></label>' +
      '<label class="field"><span>Описание для клиента</span><textarea class="input" id="pl-desc" rows="3" data-pk="description">' + esc(p.description || '') + '</textarea></label>' +
      '<p class="small muted">Назначен: ' + (assigned.length ? assigned.map((u) => esc(u.name)).join(', ') : 'пока никому — назначьте в разделе «Клиенты»') + '. Изменения сохраняются автоматически и сразу видны клиентам.</p></div>' +
      '<div class="card stack" style="margin-top:16px"><div class="ed-day-tabs" role="tablist">' +
      p.days.map((d, i) => '<button type="button" class="dt" role="tab" data-ed-day="' + esc(d.id) + '" aria-selected="' + (d === day) + '">День ' + (i + 1) + '</button>').join('') +
      '<button type="button" class="btn ghost sm" data-add-day>' + icon('plus') + 'День</button></div>' +
      (day ? '<div class="f2"><label class="field"><span>Название дня</span><input class="input" data-dk="title" value="' + esc(day.title) + '"></label>' +
        '<div class="row" style="align-self:end;justify-content:flex-end"><button type="button" class="btn ghost sm" data-dup-day>' + icon('copy') + 'Копировать день</button>' +
        '<button type="button" class="btn ghost sm" data-del-day>' + icon('trash') + 'Удалить день</button></div></div>' +
        '<label class="field"><span>Заметка к дню: разминка, формат, отдых</span><textarea class="input" rows="2" data-dk="note">' + esc(day.note || '') + '</textarea></label>' +
        '<div><div class="sec-title"><h3>Упражнения</h3><span class="muted small">' + day.exercises.length + ' ' + plural(day.exercises.length, ['упражнение', 'упражнения', 'упражнений']) + '</span></div>' +
        day.exercises.map((ex, i) => exEditor(ex, i, day.exercises.length)).join('') +
        '<button type="button" class="btn line" data-add-ex style="margin-top:12px">' + icon('plus') + 'Добавить упражнение</button></div>'
        : '<div class="empty">В плане нет дней. Добавьте первый.</div>') + '</div>';
  }

  function nutritionEditor(p) {
    const day = p.days.find((d) => d.id === S().edDay[p.id]) || p.days[0];
    const t = p.targets;
    const nf = (k, label) => '<label class="field"><span>' + label + '</span><input class="input" type="number" min="0" data-tk="' + k + '" value="' + esc(t[k]) + '"></label>';
    const mf = (m, k, label, cls, type) => '<label class="field ' + (cls || '') + '"><span>' + label + '</span><input class="input" ' + (type ? 'type="number" min="0" inputmode="numeric" ' : '') + 'data-mk="' + k + '" value="' + esc(m[k] == null ? '' : m[k]) + '"></label>';
    return '<div class="card stack"><div class="spread"><span class="badge">Питание</span>' +
      '<div class="row"><span class="saved" data-saved hidden>' + icon('check', 'ico-s') + ' Сохранено</span>' +
      '<button type="button" class="btn ghost sm" data-dup-plan>' + icon('copy') + 'Копия</button>' +
      '<button type="button" class="btn ghost sm" data-del-plan>' + icon('trash') + 'Удалить</button></div></div>' +
      '<label class="field"><span>Название рациона</span><input class="input" data-pk="title" value="' + esc(p.title) + '"></label>' +
      '<div class="f4">' + nf('kcal', 'Калории, ккал') + nf('p', 'Белки, г') + nf('f', 'Жиры, г') + nf('c', 'Углеводы, г') + '</div>' +
      '<div class="f2"><label class="field"><span>Вода в день</span><input class="input" data-pk="water" value="' + esc(p.water || '') + '"></label><div></div></div>' +
      '<label class="field"><span>Принципы — по одному в строке</span><textarea class="input" rows="5" data-pk="principles" data-lines>' + esc((p.principles || []).join('\n')) + '</textarea></label></div>' +
      '<div class="card stack" style="margin-top:16px"><div class="ed-day-tabs" role="tablist">' +
      p.days.map((d) => '<button type="button" class="dt" role="tab" data-ed-day="' + esc(d.id) + '" aria-selected="' + (d === day) + '">' + esc(d.title) + '</button>').join('') +
      '<button type="button" class="btn ghost sm" data-add-day>' + icon('plus') + 'День</button></div>' +
      (day ? '<div class="f2"><label class="field"><span>Название дня</span><input class="input" data-dk="title" value="' + esc(day.title) + '"></label>' +
        '<div class="row" style="align-self:end;justify-content:flex-end"><button type="button" class="btn ghost sm" data-dup-day>' + icon('copy') + 'Копировать день</button>' +
        '<button type="button" class="btn ghost sm" data-del-day>' + icon('trash') + 'Удалить день</button></div></div>' +
        '<div>' + day.meals.map((m, i) => '<div class="meal-ed" data-mi="' + i + '">' +
          mf(m, 'time', 'Время') + mf(m, 'title', 'Приём пищи', 'wide') +
          '<label class="field full"><span>Продукты — по одному в строке</span><textarea class="input" rows="3" data-mk="items" data-lines>' + esc((m.items || []).join('\n')) + '</textarea></label>' +
          mf(m, 'kcal', 'Ккал', '', 1) + mf(m, 'p', 'Б, г', '', 1) + mf(m, 'f', 'Ж, г', '', 1) + mf(m, 'c', 'У, г', '', 1) +
          '<button type="button" class="icon-btn danger" data-del-meal style="align-self:end;margin-bottom:2px" aria-label="Удалить приём пищи">' + icon('trash') + '</button></div>').join('') +
        '<div class="spread" style="margin-top:12px"><button type="button" class="btn line" data-add-meal>' + icon('plus') + 'Приём пищи</button>' +
        '<span class="small" data-totals></span></div></div>'
        : '<div class="empty">Добавьте первый день.</div>') + '</div>';
  }

  FC.views.coachPlans = function () {
    const progSecs = store.sections().filter((s) => s.type === 'program');
    const nutSec = store.sections().find((s) => s.type === 'nutrition');
    const all = store.plans().concat(store.nutritionPlans());
    const sel = all.find((p) => p.id === S().selPlan) || all[0] || null;
    const item = (p, isNut) => {
      const n = store.usersOnPlan(p.id).length;
      return '<button type="button" data-sel-plan="' + esc(p.id) + '" aria-current="' + (p === sel) + '">' + icon(isNut ? 'bowl' : 'clipboard') +
        '<span style="flex:1">' + esc(p.title) + '<small>' + p.days.length + ' ' + plural(p.days.length, ['день', 'дня', 'дней']) + ' · ' + (n ? 'у ' + n + ' ' + plural(n, ['клиента', 'клиентов', 'клиентов']) : 'не назначен') + '</small></span></button>';
    };
    const list = '<div class="list">' +
      progSecs.map((s) => '<div class="list-group">' + esc(s.title) + '</div>' + store.plansFor(s.id).map((p) => item(p, false)).join('') +
        '<button type="button" data-new-plan="' + esc(s.id) + '" style="background:transparent;border:1.5px dashed var(--line)">' + icon('plus') + '<span>Новый план</span></button>').join('') +
      (nutSec ? '<div class="list-group">' + esc(nutSec.title) + '</div>' + store.nutritionPlans().map((p) => item(p, true)).join('') +
        '<button type="button" data-new-plan="nutrition" style="background:transparent;border:1.5px dashed var(--line)">' + icon('plus') + '<span>Новый рацион</span></button>' : '') +
      '</div>';
    const isNut = sel && sel.section === 'nutrition';
    const html = '<div class="page-head"><div><h1>Программы</h1><p>Планы тренировок и рационы. Один план можно назначить нескольким клиентам.</p></div></div>' +
      '<div class="split">' + list + '<div data-editor>' + (sel ? (isNut ? nutritionEditor(sel) : programEditor(sel)) : '<div class="empty">Создайте первый план.</div>') + '</div></div>';

    return {
      html,
      mount(root) {
        if (!sel) { bindList(root); return; }
        const plan = sel;
        const curDay = () => plan.days.find((d) => d.id === S().edDay[plan.id]) || plan.days[0];
        const save = () => { store.saveSoon(); flashSaved(root); };
        const rerender = () => FC.app.render({ keepScroll: true });
        const exAt = (el) => { const d = el.closest('[data-exi]'); return d ? curDay().exercises[+d.dataset.exi] : null; };
        const updateTotals = () => {
          const el = root.querySelector('[data-totals]');
          if (!el || !isNut) return;
          const tt = P.dayTotals(curDay());
          el.innerHTML = 'Итого за день: <b>' + num(tt.kcal) + ' ккал</b> · Б ' + num(tt.p) + ' · Ж ' + num(tt.f) + ' · У ' + num(tt.c) +
            ' <span class="muted">(цель ' + num(plan.targets.kcal) + ' ккал)</span>';
        };
        const refreshPreview = (det, ex) => {
          const prev = det.querySelector('[data-vprev]');
          prev.innerHTML = media(ex.video);
          hydrate(prev);
        };
        updateTotals();
        bindList(root);

        root.addEventListener('input', (e) => {
          const t = e.target;
          const val = t.matches('[data-lines]') ? lines(t.value) : t.value;
          if (t.dataset.pk) { plan[t.dataset.pk] = val; save(); return; }
          if (t.dataset.tk) { plan.targets[t.dataset.tk] = +t.value || 0; save(); updateTotals(); return; }
          if (t.dataset.dk) { curDay()[t.dataset.dk] = val; save(); return; }
          if (t.dataset.mk) {
            const meal = curDay().meals[+t.closest('[data-mi]').dataset.mi];
            meal[t.dataset.mk] = t.type === 'number' ? (+t.value || 0) : val;
            save(); updateTotals(); return;
          }
          if (t.dataset.ek) {
            const ex = exAt(t);
            ex[t.dataset.ek] = val;
            const det = t.closest('[data-exi]');
            det.querySelector('[data-sum-name]').textContent = ex.name;
            det.querySelector('[data-sum-meta]').textContent = ex.sets + ' × ' + ex.reps + ' · отдых ' + ex.rest;
            save(); return;
          }
          if (t.matches('[data-vurl]')) {
            const ex = exAt(t);
            ex.video.url = t.value.trim();
            save();
            clearTimeout(t._t);
            t._t = setTimeout(() => refreshPreview(t.closest('[data-exi]'), ex), 600);
          }
        });

        root.addEventListener('change', async (e) => {
          const t = e.target;
          if (t.matches('[data-anim]')) {
            const ex = exAt(t);
            ex.video.anim = t.value;
            save();
            refreshPreview(t.closest('[data-exi]'), ex);
          }
          if (t.matches('[data-vfile]')) {
            const file = t.files[0];
            if (!file) return;
            if (!((file.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name))) { toast('Нужен видеофайл: MP4, MOV или WEBM'); return; }
            if (file.size > FC.config.maxVideoMb * 1048576) { toast('Файл больше ' + FC.config.maxVideoMb + ' МБ'); return; }
            const ex = exAt(t);
            const det = t.closest('[data-exi]');
            if (ex.video.key) await FC.media.remove(ex.video.key);
            ex.video.key = await FC.media.put(file);
            ex.video.fileName = file.name;
            save();
            det.querySelector('[data-vfields]').innerHTML = videoFields(ex);
            refreshPreview(det, ex);
            toast('Видео добавлено к упражнению');
          }
        });

        root.addEventListener('toggle', (e) => {
          const d = e.target;
          if (d.matches && d.matches('details[data-exid]')) S().openEx[d.dataset.exid] = d.open;
        }, true);

        root.addEventListener('click', async (e) => {
          const t = e.target;
          const btn = t.closest('button');
          if (!btn || !root.querySelector('[data-editor]').contains(btn)) return;
          const day = curDay();
          if (btn.dataset.vtype) {
            const ex = exAt(btn);
            ex.video = Object.assign({ anim: 'squat' }, ex.video, { type: btn.dataset.vtype });
            const det = btn.closest('[data-exi]');
            det.querySelectorAll('[data-vtype]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
            det.querySelector('[data-vfields]').innerHTML = videoFields(ex);
            refreshPreview(det, ex);
            save();
            return;
          }
          if (btn.dataset.mv) {
            e.preventDefault();
            const i = +btn.closest('[data-exi]').dataset.exi, j = i + +btn.dataset.mv;
            const arr = day.exercises;
            [arr[i], arr[j]] = [arr[j], arr[i]];
            save(); rerender(); return;
          }
          if (btn.hasAttribute('data-dup-ex')) {
            e.preventDefault();
            const i = +btn.closest('[data-exi]').dataset.exi;
            const copy = store.clone(day.exercises[i]);
            copy.id = store.uid('ex');
            copy.name += ' (копия)';
            day.exercises.splice(i + 1, 0, copy);
            S().openEx[copy.id] = true;
            save(); rerender(); return;
          }
          if (btn.hasAttribute('data-del-ex')) {
            e.preventDefault();
            const i = +btn.closest('[data-exi]').dataset.exi;
            if (await ask('Удалить упражнение «' + day.exercises[i].name + '»?', 'Удалить')) { day.exercises.splice(i, 1); save(); rerender(); }
            return;
          }
          if (btn.hasAttribute('data-add-ex')) {
            const ex = store.newExercise();
            day.exercises.push(ex);
            S().openEx[ex.id] = true;
            save(); rerender(); return;
          }
          if (btn.dataset.edDay) { S().edDay[plan.id] = btn.dataset.edDay; rerender(); return; }
          if (btn.hasAttribute('data-add-day')) {
            const d = isNut ? { id: store.uid('d'), title: 'День ' + (plan.days.length + 1), meals: [{ time: '08:00', title: 'Завтрак', items: [], kcal: 0, p: 0, f: 0, c: 0 }] } : store.newDay(plan.days.length + 1);
            plan.days.push(d);
            S().edDay[plan.id] = d.id;
            save(); rerender(); return;
          }
          if (btn.hasAttribute('data-dup-day')) {
            const d = store.clone(day);
            d.id = store.uid('d');
            d.title += ' (копия)';
            (d.exercises || []).forEach((x) => { x.id = store.uid('ex'); });
            plan.days.splice(plan.days.indexOf(day) + 1, 0, d);
            S().edDay[plan.id] = d.id;
            save(); rerender(); return;
          }
          if (btn.hasAttribute('data-del-day')) {
            if (plan.days.length === 1) { toast('В плане должен остаться хотя бы один день'); return; }
            if (await ask('Удалить «' + day.title + '» со всеми упражнениями?', 'Удалить')) {
              plan.days.splice(plan.days.indexOf(day), 1);
              delete S().edDay[plan.id];
              save(); rerender();
            }
            return;
          }
          if (btn.hasAttribute('data-add-meal')) {
            const last = day.meals[day.meals.length - 1];
            day.meals.push({ time: last ? last.time : '12:00', title: 'Приём пищи', items: [], kcal: 0, p: 0, f: 0, c: 0 });
            save(); rerender(); return;
          }
          if (btn.hasAttribute('data-del-meal')) {
            day.meals.splice(+btn.closest('[data-mi]').dataset.mi, 1);
            save(); rerender(); return;
          }
          if (btn.hasAttribute('data-dup-plan')) {
            const c = store.duplicatePlan(plan.id);
            S().selPlan = c.id;
            toast('Создана копия плана');
            rerender(); return;
          }
          if (btn.hasAttribute('data-del-plan')) {
            const users = store.usersOnPlan(plan.id);
            const warn = users.length ? ' Он назначен: ' + users.map((u) => u.name).join(', ') + ' — у них план пропадёт.' : '';
            if (await ask('Удалить «' + plan.title + '»?' + warn, 'Удалить')) {
              store.deletePlan(plan.id);
              S().selPlan = null;
              toast('План удалён');
              rerender();
            }
          }
        });
      }
    };

    function bindList(root) {
      root.querySelector('.list').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.selPlan) { S().selPlan = b.dataset.selPlan; FC.app.render({ keepScroll: true }); return; }
        if (b.dataset.newPlan) {
          const p = b.dataset.newPlan === 'nutrition' ? store.createNutrition() : store.createPlan(b.dataset.newPlan);
          S().selPlan = p.id;
          if (p.days[0] && p.days[0].exercises) S().openEx[p.days[0].exercises[0].id] = true;
          toast('План создан — заполните его и назначьте клиентам');
          FC.app.render({ keepScroll: true });
        }
      });
    }
  };

  /* =====================================================================
   * Разделы сайта: названия, цены, тексты
   * ===================================================================== */

  const TYPE_LABEL = { program: 'План тренировок', nutrition: 'Питание', progress: 'Дневник прогресса', article: 'Статья' };
  const COLOR_LABEL = { red: 'Красный', blue: 'Синий', yellow: 'Жёлтый', green: 'Зелёный', black: 'Чёрный', white: 'Белый' };

  FC.views.coachSections = function () {
    const secs = store.sections();
    const html = '<div class="page-head"><div><h1>Разделы</h1><p>То, что видят клиенты в меню. Закрытые разделы показывают цену и кнопку запроса доступа.</p></div>' +
      '<div class="actions"><span class="saved" data-saved hidden>' + icon('check', 'ico-s') + ' Сохранено</span><button type="button" class="btn" data-add-sec>' + icon('plus') + 'Новый раздел</button></div></div>' +
      '<div class="stack-sm">' + secs.map((s) => {
        const n = store.clients().filter((u) => store.hasAccess(u.id, s.id)).length;
        return '<details class="ed-ex" data-sec="' + esc(s.id) + '"' + (S().openSec === s.id ? ' open' : '') + '><summary><span style="width:44px;flex:none">' + FC.icons.sectionPlate(s) + '</span>' +
          '<b><span data-sum-name>' + esc(s.title) + '</span><small>' + TYPE_LABEL[s.type] + ' · ' + money(s.price) + ' / мес · открыт у ' + n + ' ' + plural(n, ['клиента', 'клиентов', 'клиентов']) + '</small></b>' +
          (s.type === 'article' ? '<button type="button" class="icon-btn danger" data-del-sec aria-label="Удалить раздел">' + icon('trash') + '</button>' : '') + '</summary>' +
          '<div class="ed-body"><div class="f2"><label class="field"><span>Название</span><input class="input" data-sk="title" value="' + esc(s.title) + '"></label>' +
          '<label class="field"><span>Короткое описание</span><input class="input" data-sk="short" value="' + esc(s.short) + '"></label></div>' +
          '<div class="f2"><label class="field"><span>Цена в месяц, ' + esc(FC.config.currency) + '</span><input class="input" type="number" min="0" step="100" data-sk="price" value="' + esc(s.price) + '"></label>' +
          '<label class="field"><span>Цвет блина</span><select class="input" data-sk="color">' + Object.entries(COLOR_LABEL).map(([k, l]) => '<option value="' + k + '"' + (k === s.color ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div>' +
          '<label class="field"><span>Что входит — по пункту в строке (видно в закрытом разделе)</span><textarea class="input" rows="3" data-sk="features" data-lines>' + esc((s.features || []).join('\n')) + '</textarea></label>' +
          (s.type === 'article' ? '<label class="field"><span>Текст раздела. «## » в начале строки — заголовок, «- » — пункт списка</span><textarea class="input" rows="12" data-article>' + esc(store.article(s.id)) + '</textarea></label>' : '') +
          '</div></details>';
      }).join('') + '</div>';
    return {
      html,
      mount(root) {
        const save = () => flashSaved(root);
        root.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details[data-sec]') && e.target.open) S().openSec = e.target.dataset.sec; }, true);
        root.addEventListener('input', (e) => {
          const t = e.target;
          const det = t.closest('[data-sec]');
          if (!det) return;
          const id = det.dataset.sec;
          if (t.dataset.sk) {
            const v = t.matches('[data-lines]') ? lines(t.value) : (t.type === 'number' ? (+t.value || 0) : t.value);
            store.saveSection(id, { [t.dataset.sk]: v });
            if (t.dataset.sk === 'title') det.querySelector('[data-sum-name]').textContent = t.value;
            save();
          }
          if (t.matches('[data-article]')) { store.setArticle(id, t.value); save(); }
        });
        root.addEventListener('change', (e) => { if (e.target.dataset.sk === 'color') FC.app.render({ keepScroll: true }); });
        root.addEventListener('click', async (e) => {
          if (e.target.closest('[data-add-sec]')) {
            const s = store.addSection();
            S().openSec = s.id;
            toast('Раздел добавлен — заполните текст и откройте доступ клиентам');
            FC.app.render({ keepScroll: true });
            return;
          }
          const del = e.target.closest('[data-del-sec]');
          if (del) {
            e.preventDefault();
            const id = del.closest('[data-sec]').dataset.sec;
            if (await ask('Удалить раздел «' + store.section(id).title + '»? Он пропадёт у всех клиентов.', 'Удалить')) {
              store.deleteSection(id);
              FC.app.render({ keepScroll: true });
            }
          }
        });
      }
    };
  };

  FC.coach = { openReview };
})();
