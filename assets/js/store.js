/*
 * Слой данных. Все чтения и записи проходят через FC.store — интерфейс не знает,
 * где лежат данные. Сейчас это localStorage (демо-режим: данные видны только в этом браузере).
 *
 * Чтобы подключить настоящий сервер, достаточно переписать load()/save()
 * и функции, которые меняют данные (они собраны ниже), на запросы к API.
 */
window.FC = window.FC || {};

FC.store = (function () {
  const KEY = FC.config.storageKey;
  const SESSION_KEY = KEY + ':session';
  let state = null;

  const uid = (p) => (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) state = JSON.parse(raw);
    } catch (e) { state = null; }
    if (!state || state.version !== 1) state = FC.demoData();
    ['access', 'assignments', 'articles', 'progress', 'done', 'seen'].forEach((k) => { state[k] = state[k] || {}; });
    ['submissions', 'comments', 'requests', 'plans', 'nutrition'].forEach((k) => { state[k] = state[k] || []; });
    // имя тренера всегда берётся из config.js — так его можно поменять без сброса данных
    const c = state.users.find((u) => u.role === 'coach');
    if (c && FC.config.coachName) c.name = FC.config.coachName;
    save();
  }

  let saveTimer = null;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* хранилище недоступно — работаем в памяти */ }
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 250);
  }

  /* ---------- сессия ---------- */
  let memSession;
  function sessionUser() {
    let id = memSession;
    try { const v = localStorage.getItem(SESSION_KEY); if (v !== null) id = v; } catch (e) {}
    if (id == null) id = state.users.find((u) => u.role === 'client').id;
    return id ? user(id) : null;
  }
  /** id — войти; '' — выйти; null — сбросить к пользователю по умолчанию */
  function setSession(id) {
    memSession = id;
    try {
      if (id === null) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, id);
    } catch (e) {}
  }

  /* ---------- пользователи ---------- */
  const users = () => state.users;
  const user = (id) => state.users.find((u) => u.id === id) || null;
  const clients = () => state.users.filter((u) => u.role === 'client');
  const coach = () => state.users.find((u) => u.role === 'coach');
  function addClient(name, goal) {
    const colors = ['#13874a', '#1c3fc6', '#b8860b', '#8a2be2', '#c2410c', '#0e7490'];
    const u = { id: uid('u'), role: 'client', name: name.trim(), goal: (goal || '').trim(), since: FC.ui.todayISO(), color: colors[state.users.length % colors.length] };
    state.users.push(u);
    state.access[u.id] = [];
    state.assignments[u.id] = {};
    save();
    return u;
  }

  /* ---------- разделы и доступ ---------- */
  const sections = () => state.sections;
  const section = (id) => state.sections.find((s) => s.id === id) || null;
  const hasAccess = (userId, sectionId) => (state.access[userId] || []).includes(sectionId);
  function setAccess(userId, sectionId, on) {
    const list = new Set(state.access[userId] || []);
    on ? list.add(sectionId) : list.delete(sectionId);
    state.access[userId] = [...list];
    state.requests.forEach((r) => { if (on && r.userId === userId && r.sectionId === sectionId && r.status === 'open') r.status = 'granted'; });
    save();
  }
  function saveSection(id, patch) {
    Object.assign(section(id), patch);
    saveSoon();
  }
  function addSection() {
    const s = { id: uid('s'), title: 'Новый раздел', type: 'article', color: 'white', short: 'Короткое описание раздела', price: 1000, features: [] };
    state.sections.push(s);
    state.articles[s.id] = 'Текст раздела. Строка с «## » в начале — заголовок, с «- » — пункт списка.';
    save();
    return s;
  }
  function deleteSection(id) {
    state.sections = state.sections.filter((s) => s.id !== id);
    Object.keys(state.access).forEach((u) => { state.access[u] = state.access[u].filter((x) => x !== id); });
    delete state.articles[id];
    save();
  }

  /* ---------- планы тренировок и питания ---------- */
  const plans = () => state.plans;
  const plansFor = (sectionId) => state.plans.filter((p) => p.section === sectionId);
  const plan = (id) => state.plans.find((p) => p.id === id) || null;
  const nutritionPlans = () => state.nutrition;
  const nutritionPlan = (id) => state.nutrition.find((p) => p.id === id) || null;
  const assignment = (userId, sectionId) => (state.assignments[userId] || {})[sectionId] || null;
  function assignedPlan(userId, sectionId) {
    const id = assignment(userId, sectionId);
    if (!id) return null;
    return section(sectionId)?.type === 'nutrition' ? nutritionPlan(id) : plan(id);
  }
  function assign(userId, sectionId, planId) {
    state.assignments[userId] = state.assignments[userId] || {};
    if (planId) state.assignments[userId][sectionId] = planId;
    else delete state.assignments[userId][sectionId];
    save();
  }
  function newExercise() {
    return { id: uid('ex'), name: 'Новое упражнение', muscles: '', sets: '3', reps: '10', rest: '60 с', tempo: '2-0-1', load: '', technique: [], mistakes: [], tip: '', video: { type: 'demo', anim: 'squat' } };
  }
  function newDay(n) {
    return { id: uid('d'), title: 'День ' + n, note: '', exercises: [newExercise()] };
  }
  function createPlan(sectionId) {
    const p = { id: uid('p'), section: sectionId, title: 'Новый план', description: '', days: [newDay(1)] };
    state.plans.push(p);
    save();
    return p;
  }
  function duplicatePlan(id) {
    const src = plan(id) || nutritionPlan(id);
    const copy = clone(src);
    copy.id = uid(src.section === 'nutrition' ? 'n' : 'p');
    copy.title = src.title + ' (копия)';
    (copy.days || []).forEach((d) => { d.id = uid('d'); (d.exercises || []).forEach((e) => { e.id = uid('ex'); }); });
    (src.section === 'nutrition' ? state.nutrition : state.plans).push(copy);
    save();
    return copy;
  }
  function createNutrition() {
    const p = { id: uid('n'), section: 'nutrition', title: 'Новый рацион', targets: { kcal: 2000, p: 120, f: 65, c: 230 }, water: '2 л', principles: [],
      days: [{ id: uid('d'), title: 'День 1', meals: [{ time: '08:00', title: 'Завтрак', items: [], kcal: 0, p: 0, f: 0, c: 0 }] }] };
    state.nutrition.push(p);
    save();
    return p;
  }
  function deletePlan(id) {
    state.plans = state.plans.filter((p) => p.id !== id);
    state.nutrition = state.nutrition.filter((p) => p.id !== id);
    Object.values(state.assignments).forEach((a) => Object.keys(a).forEach((k) => { if (a[k] === id) delete a[k]; }));
    save();
  }
  function usersOnPlan(id) {
    return clients().filter((u) => Object.values(state.assignments[u.id] || {}).includes(id));
  }

  /* ---------- выполнение тренировок ---------- */
  const doneKey = (planId, exId) => planId + '/' + exId;
  const isDone = (userId, planId, exId) => !!(state.done[userId] || {})[doneKey(planId, exId)];
  function setDone(userId, planId, exId, on) {
    state.done[userId] = state.done[userId] || {};
    if (on) state.done[userId][doneKey(planId, exId)] = Date.now();
    else delete state.done[userId][doneKey(planId, exId)];
    save();
  }
  function dayProgress(userId, p, day) {
    const total = day.exercises.length;
    const done = day.exercises.filter((e) => isDone(userId, p.id, e.id)).length;
    return { total, done, complete: total > 0 && done === total };
  }
  function resetWeek(userId, planId) {
    const d = state.done[userId] || {};
    Object.keys(d).forEach((k) => { if (k.startsWith(planId + '/')) delete d[k]; });
    save();
  }

  /* ---------- видео подходов и комментарии ---------- */
  const submission = (id) => state.submissions.find((s) => s.id === id) || null;
  const submissionsFor = (userId, planId, exId) => state.submissions
    .filter((s) => s.userId === userId && s.planId === planId && s.exerciseId === exId)
    .sort((a, b) => b.createdAt - a.createdAt);
  const submissionsOf = (userId) => state.submissions.filter((s) => s.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
  const inbox = () => state.submissions.filter((s) => s.status === 'new').sort((a, b) => lastActivity(b) - lastActivity(a));
  function addSubmission(data) {
    const s = Object.assign({ id: uid('sub'), createdAt: Date.now(), status: 'new' }, data);
    state.submissions.push(s);
    save();
    return s;
  }
  async function deleteSubmission(id) {
    const s = submission(id);
    if (s && s.videoKey) await FC.media.remove(s.videoKey);
    state.submissions = state.submissions.filter((x) => x.id !== id);
    state.comments = state.comments.filter((c) => c.submissionId !== id);
    save();
  }
  const comments = (subId) => state.comments.filter((c) => c.submissionId === subId).sort((a, b) => a.createdAt - b.createdAt);
  function addComment(subId, authorId, text) {
    const c = { id: uid('c'), submissionId: subId, authorId, text: text.trim(), createdAt: Date.now() };
    state.comments.push(c);
    const s = submission(subId);
    if (s) s.status = user(authorId)?.role === 'coach' ? 'reviewed' : 'new';
    markSeen(authorId, subId);
    save();
    return c;
  }
  function setStatus(subId, status) {
    const s = submission(subId);
    if (s) { s.status = status; save(); }
  }
  function lastActivity(s) {
    const cs = comments(s.id);
    return cs.length ? cs[cs.length - 1].createdAt : s.createdAt;
  }
  function markSeen(userId, subId) {
    state.seen[userId] = state.seen[userId] || {};
    state.seen[userId][subId] = Date.now();
    saveSoon();
  }
  /** Ответы тренера, которые клиент ещё не открыл */
  function unreadReplies(userId) {
    const seen = state.seen[userId] || {};
    return submissionsOf(userId).map((s) => {
      const fresh = comments(s.id).filter((c) => c.authorId !== userId && c.createdAt > (seen[s.id] || 0));
      return fresh.length ? { sub: s, comment: fresh[fresh.length - 1], count: fresh.length } : null;
    }).filter(Boolean);
  }

  /* ---------- прогресс ---------- */
  const progress = (userId) => (state.progress[userId] || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  function addProgress(userId, entry) {
    state.progress[userId] = state.progress[userId] || [];
    const existing = state.progress[userId].find((e) => e.date === entry.date);
    if (existing) Object.assign(existing, entry);
    else state.progress[userId].push(Object.assign({ id: uid('pr') }, entry));
    save();
  }
  function removeProgress(userId, id) {
    state.progress[userId] = (state.progress[userId] || []).filter((e) => e.id !== id);
    save();
  }

  /* ---------- запросы доступа ---------- */
  const requests = () => state.requests.filter((r) => r.status === 'open').sort((a, b) => b.createdAt - a.createdAt);
  const requestFor = (userId, sectionId) => state.requests.find((r) => r.userId === userId && r.sectionId === sectionId && r.status === 'open') || null;
  function addRequest(userId, sectionId) {
    if (requestFor(userId, sectionId)) return;
    state.requests.push({ id: uid('rq'), userId, sectionId, createdAt: Date.now(), status: 'open' });
    save();
  }
  function resolveRequest(id, grant) {
    const r = state.requests.find((x) => x.id === id);
    if (!r) return;
    if (grant) setAccess(r.userId, r.sectionId, true);
    r.status = grant ? 'granted' : 'declined';
    save();
  }

  /* ---------- статьи ---------- */
  const article = (sectionId) => state.articles[sectionId] || '';
  function setArticle(sectionId, text) { state.articles[sectionId] = text; saveSoon(); }

  async function reset() {
    state = FC.demoData();
    await FC.media.clear();
    save();
  }

  return {
    load, save, saveSoon, uid, clone,
    sessionUser, setSession,
    users, user, clients, coach, addClient,
    sections, section, hasAccess, setAccess, saveSection, addSection, deleteSection,
    plans, plansFor, plan, nutritionPlans, nutritionPlan, assignment, assignedPlan, assign,
    newExercise, newDay, createPlan, duplicatePlan, createNutrition, deletePlan, usersOnPlan,
    isDone, setDone, dayProgress, resetWeek,
    submission, submissionsFor, submissionsOf, inbox, addSubmission, deleteSubmission,
    comments, addComment, setStatus, markSeen, unreadReplies, lastActivity,
    progress, addProgress, removeProgress,
    requests, requestFor, addRequest, resolveRequest,
    article, setArticle, reset
  };
})();
