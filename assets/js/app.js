/*
 * Запуск приложения: маршруты по #адресу, боковое меню, вход, демо-панель.
 */
window.FC = window.FC || {};

FC.app = (function () {
  const { esc, icon, avatar, firstName, toast, ask } = FC.ui;

  /* Состояние интерфейса, которое не нужно сохранять (выбранный день, открытые карточки и т. п.) */
  const S = { day: {}, selSub: {}, pending: {}, nutDay: {}, edDay: {}, openEx: {}, metric: 'weight', selClient: null, selPlan: null, openSec: null, focusEx: null };

  const COACH = {
    coach: { title: 'Обзор', icon: 'inbox', view: (u) => FC.views.coachHome(u) },
    clients: { title: 'Клиенты', icon: 'users', view: (u) => FC.views.coachClients(u) },
    plans: { title: 'Программы', icon: 'clipboard', view: (u) => FC.views.coachPlans(u) },
    sections: { title: 'Разделы', icon: 'layers', view: (u) => FC.views.coachSections(u) }
  };

  let lastRoute = null;
  const route = () => decodeURIComponent((location.hash || '').slice(1));

  function go(name) {
    if (route() === name) render();
    else location.hash = name;
  }

  function switchUser(id) {
    FC.store.setSession(id);
    Object.values(S.pending).forEach((p) => URL.revokeObjectURL(p.url));
    S.pending = {};
    S.selSub = {};
    const u = FC.store.user(id);
    const target = u && u.role === 'coach' ? 'coach' : 'home';
    if (route() !== target) location.hash = target;
    else render();
  }

  /* ---------- разметка оболочки ---------- */

  function demoBar(user) {
    if (!FC.config.demoMode) return '';
    return '<div class="demo-bar"><b>Демо</b><span>Смотреть как:</span><div class="who">' +
      FC.store.users().map((u) => '<button type="button" data-as="' + esc(u.id) + '" aria-pressed="' + (!!user && u.id === user.id) + '">' +
        esc(firstName(u.name)) + ' · ' + (u.role === 'coach' ? 'тренер' : 'клиент') + '</button>').join('') +
      '</div><button type="button" class="reset" data-reset-demo>Сбросить демо</button></div>';
  }

  function brand(user) {
    return '<a class="brand" href="#' + (user && user.role === 'coach' ? 'coach' : 'home') + '">' + FC.icons.brandMark +
      '<span><b>' + esc(FC.config.brand) + '</b><span>' + esc(FC.config.tagline) + '</span></span></a>';
  }

  function sidebar(user, active) {
    const link = (href, inner, extra) => '<a href="#' + esc(href) + '"' + (active === href ? ' aria-current="page"' : '') + (extra || '') + '>' + inner + '</a>';
    let nav;
    if (user.role === 'coach') {
      const waiting = FC.store.inbox().length + FC.store.requests().length;
      nav = '<div class="nav-label">Кабинет тренера</div>' + Object.entries(COACH).map(([k, r]) =>
        link(k, icon(r.icon) + '<span>' + r.title + '</span>' + (k === 'coach' && waiting ? '<span class="count">' + waiting + '</span>' : ''))).join('');
    } else {
      const unread = FC.store.unreadReplies(user.id).length;
      nav = '<div class="nav-label">Мой кабинет</div>' +
        link('home', icon('home') + '<span>Главная</span>' + (unread ? '<span class="count">' + unread + '</span>' : '')) +
        FC.store.sections().map((s) => {
          const open = FC.store.hasAccess(user.id, s.id);
          return link(s.id,
            '<span class="dot' + (open ? '' : ' off') + '" style="background:' + (open ? FC.icons.plateColor(s.color) : 'transparent') + '"></span>' +
            '<span>' + esc(s.title) + '</span>' + (open ? '' : icon('lock', 'lock')), open ? '' : ' class="locked"');
        }).join('');
    }
    return '<aside class="side"><div class="side-top">' + brand(user) + '<button type="button" class="mobile-out" data-logout>Выйти</button></div>' +
      '<nav class="nav" aria-label="Разделы">' + nav + '</nav>' +
      '<div class="side-foot"><div class="me">' + avatar(user) + '<span>' + esc(user.name) + '<small>' + (user.role === 'coach' ? 'Тренер' : 'Клиент') + '</small></span></div>' +
      '<button type="button" data-logout>Выйти</button></div></aside>';
  }

  function barbell() {
    const plates = [['#e2342a', 190, 30], ['#26292f', 190, 30], ['#ffbf1f', 164, 26], ['#1f9d55', 138, 24], ['#ecebe6', 110, 20]];
    const side = (dir) => {
      let x = dir < 0 ? 196 : 444;
      let out = '<rect x="' + (dir < 0 ? x - 14 : x) + '" y="90" width="14" height="40" rx="3" fill="#8d95a5"/>';
      x += dir * 14;
      plates.forEach(([c, h, w]) => {
        const px = dir < 0 ? x - w : x, y = 110 - h / 2;
        out += '<rect x="' + px + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" fill="' + c + '"/>' +
          '<rect x="' + (px + 3) + '" y="' + (y + 6) + '" width="5" height="' + (h - 12) + '" rx="2.5" fill="#fff" fill-opacity=".35"/>' +
          '<rect x="' + (px + w - 6) + '" y="' + (y + 6) + '" width="3" height="' + (h - 12) + '" rx="1.5" fill="#000" fill-opacity=".2"/>';
        x += dir * (w + 2);
      });
      return out + '<rect x="' + (dir < 0 ? x - 12 : x) + '" y="96" width="12" height="28" rx="3" fill="#626a7a"/>';
    };
    let knurl = '';
    for (let x = 250; x < 390; x += 6) knurl += '<line x1="' + x + '" y1="106" x2="' + (x + 4) + '" y2="114" stroke="#9aa2b1"/>';
    return '<svg class="bar" viewBox="0 0 640 230" aria-hidden="true"><ellipse cx="320" cy="214" rx="300" ry="9" fill="rgba(0,0,0,.2)"/>' +
      '<rect x="0" y="104" width="640" height="12" rx="6" fill="#c9ced8"/><rect x="0" y="104" width="640" height="4" rx="2" fill="#fff" fill-opacity=".5"/>' +
      knurl + side(-1) + side(1) + '</svg>';
  }

  function login() {
    return demoBar(null) + '<div class="login"><div class="login-art">' + brand(null) +
      '<div><h1>Онлайн-тренировки с личным тренером</h1><p style="margin-top:14px">План по дням с техникой и видео, разбор твоих подходов, рацион и дневник прогресса — в одном кабинете.</p></div>' +
      barbell() + '</div>' +
      '<div class="login-form"><h2>Вход в кабинет</h2><p class="muted">Демо-версия: выберите аккаунт, пароль не нужен.</p>' +
      FC.store.users().map((u) => '<button type="button" class="acc" data-login="' + esc(u.id) + '">' + avatar(u) +
        '<span><b>' + esc(u.name) + '</b><small>' + (u.role === 'coach' ? 'Тренер' : 'Клиент') + (u.goal ? ' · ' + esc(u.goal) : '') + '</small></span>' + icon('play') + '</button>').join('') +
      '<p class="small muted">Для входа по почте и паролю подключите сервер авторизации — как это сделать, написано в README.</p></div></div>';
  }

  /* ---------- отрисовка ---------- */

  function render(opts) {
    opts = opts || {};
    const app = document.getElementById('app');
    const user = FC.store.sessionUser();
    const r = route();
    const y = window.scrollY;
    if (!user) {
      app.innerHTML = login();
      lastRoute = null;
      return;
    }
    let view, active;
    if (user.role === 'coach') {
      active = COACH[r] ? r : 'coach';
      view = COACH[active].view(user);
    } else {
      const sec = FC.store.section(r);
      active = sec ? sec.id : 'home';
      view = sec ? FC.views.section(user, sec) : FC.views.home(user);
    }
    app.innerHTML = demoBar(user) + '<div class="shell">' + sidebar(user, active) + '<main class="main" id="main">' + view.html + '</main></div>';
    const main = app.querySelector('#main');
    try { if (view.mount) view.mount(main); } catch (e) { console.error(e); }
    FC.ui.hydrate(main);
    if (opts.keepScroll) window.scrollTo(0, y);
    else if (lastRoute !== r) window.scrollTo(0, 0);
    lastRoute = r;
    const cur = app.querySelector('.nav a[aria-current="page"]');
    if (cur && window.matchMedia('(max-width: 900px)').matches) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  async function onShellClick(e) {
    const as = e.target.closest('[data-as], [data-login]');
    if (as) { switchUser(as.dataset.as || as.dataset.login); return; }
    if (e.target.closest('[data-logout]')) { FC.store.setSession(''); render(); return; }
    if (e.target.closest('[data-reset-demo]')) {
      if (await ask('Вернуть демо-данные к исходным? Все изменения и загруженные видео удалятся.', 'Сбросить')) {
        Object.assign(S, { day: {}, selSub: {}, pending: {}, nutDay: {}, edDay: {}, openEx: {}, selClient: null, selPlan: null, openSec: null });
        await FC.store.reset();
        FC.store.setSession(null);
        toast('Демо-данные восстановлены');
        if (route() !== 'home') location.hash = 'home';
        else render();
      }
    }
  }

  function init() {
    FC.store.load();
    document.getElementById('app').addEventListener('click', onShellClick);
    window.addEventListener('hashchange', () => render());
    render();
  }

  return { S, go, render, switchUser, init };
})();

FC.app.init();
