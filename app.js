/* ============================================================
   启学 · 学习智能体  —— 前端应用（零依赖，原生 JS）
   数据只保存在浏览器 localStorage；不读取/使用任何 API Key
   ============================================================ */
(() => {
'use strict';

const CONFIG = window.STUDY_CONFIG || { apiBase: '' };
const API_BASE = String(CONFIG.apiBase || '').replace(/\/+$/, '');
const STORAGE_KEY = 'qixue.study.v1';
const DELAYS = [10 / 1440, 1, 2, 4, 7, 15]; // 盒 0..5 对应间隔（天）
const LETTERS = 'ABCD';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(+n) ? Math.round(+n) : lo));
const todayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const fmtDate = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}月${d.getDate()}日`; };
const fmtTime = (ts) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtClock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

/* ------------------------------ 图标 ------------------------------ */
const ICON_PATHS = {
  send: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  play: '<path d="M7 4l13 8-13 8V4Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  cards: '<rect x="7" y="3" width="14" height="14" rx="3"/><path d="M3 8v10a3 3 0 0 0 3 3h10"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
};
function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ''}</svg>`;
}

/* ------------------------------ 状态 ------------------------------ */
const VIEW_META = {
  chat: ['对话', '和你的 AI 学习搭子聊聊'],
  plan: ['学习计划', '把大目标拆成每天能完成的小任务'],
  quiz: ['测验', '做题 → 解析 → 错题本，形成闭环'],
  cards: ['闪卡', '间隔重复，把知识记牢'],
  mistakes: ['错题本', '错题不是失败，是下一次进步的线索'],
  focus: ['专注', '一次只做好一件事'],
  stats: ['学习统计', '看见自己的积累'],
  about: ['关于与设置', '了解启学，管理你的学习档案'],
};

function defaultState() {
  return {
    profile: { name: '', goal: '' },
    plan: null,
    planDone: {},
    quizzes: [],
    quizResults: [],
    decks: [],
    mistakes: [],
    sessions: [],
    messages: [],
    view: 'chat',
    streak: { lastDay: null, days: 0 },
    focus: { mode: 'focus', totalMin: 25, remainingMs: 25 * 60000, running: false, endAt: null, task: '' },
  };
}
function welcomeMessage() {
  return {
    id: 'welcome', role: 'assistant', welcome: true, tool: null, trace: [], ts: Date.now(),
    content: '嗨，我是启学 👋 你的 AI 学习搭子。\n\n我可以帮你**规划学习**、**出题测验**、**制作闪卡**，也能陪你一步步把难题弄懂。\n\n试试下面的示例，或者直接告诉我：你想学什么？',
  };
}
let state;
try {
  const raw = localStorage.getItem(STORAGE_KEY);
  state = raw ? { ...defaultState(), ...JSON.parse(raw) } : defaultState();
  state.profile = { ...defaultState().profile, ...(state.profile || {}) };
  state.focus = { ...defaultState().focus, ...(state.focus || {}) };
  state.streak = { ...defaultState().streak, ...(state.streak || {}) };
  ['planDone', 'quizzes', 'quizResults', 'decks', 'mistakes', 'sessions', 'messages'].forEach((k) => {
    if (!state[k] || typeof state[k] !== 'object') state[k] = k === 'planDone' ? {} : [];
  });
} catch { state = defaultState(); }
if (!state.messages.length) state.messages.push(welcomeMessage());
if (!VIEW_META[state.view]) state.view = 'chat';

const ui = {
  sending: false, draft: '', steps: [], stepIdx: 0, stepTimer: null,
  quiz: null, deck: null, redo: null,
  online: null, // null=checking, true/false
};
function persist() {
  try {
    const { profile, plan, planDone, quizzes, quizResults, decks, mistakes, sessions, messages, view, streak, focus } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, plan, planDone, quizzes, quizResults, decks, mistakes, sessions, messages, view, streak, focus }));
  } catch {}
}

/* ------------------------------ 工具函数 ------------------------------ */
function toast(text) {
  const root = $('#toastRoot'); if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = text;
  root.appendChild(el);
  setTimeout(() => { el.classList.add('out'); }, 2300);
  setTimeout(() => { el.remove(); }, 2800);
}
function touchStreak() {
  const key = todayKey();
  if (state.streak.lastDay === key) return;
  const y = new Date(Date.now() - 86400000);
  state.streak.days = state.streak.lastDay === todayKey(y) ? (state.streak.days || 0) + 1 : 1;
  state.streak.lastDay = key;
}
function buildContext() {
  return {
    name: state.profile.name || '',
    goal: state.profile.goal || '',
    planGoal: state.plan ? state.plan.goal : '',
    planDays: state.plan ? state.plan.days : 0,
    mistakeCount: state.mistakes.filter((m) => !m.resolved).length,
    cardCount: state.decks.reduce((a, d) => a + d.cards.length, 0),
  };
}

/* ------------------------------ Markdown ------------------------------ */
function mdInline(s) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
}
function mdBlocks(src) {
  const lines = String(src ?? '').replace(/\r\n/g, '\n').split('\n');
  let html = '', para = [], list = null;
  const flushPara = () => { if (para.length) { html += `<p>${para.map((l) => mdInline(esc(l))).join('<br>')}</p>`; para = []; } };
  const closeList = () => { if (list) { html += `</${list}>`; list = null; } };
  const openList = (tag) => { flushPara(); closeList(); list = tag; html += `<${tag}>`; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); closeList(); continue; }
    if (/^-{3,}$/.test(line)) { flushPara(); closeList(); html += '<hr>'; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { flushPara(); closeList(); html += `<h4>${mdInline(esc(h[2]))}</h4>`; continue; }
    if (/^>\s?/.test(line)) { flushPara(); closeList(); html += `<blockquote>${mdInline(esc(line.replace(/^>\s?/, '')))}</blockquote>`; continue; }
    const ul = /^[-*•]\s+(.*)$/.exec(line);
    if (ul) { if (list !== 'ul') openList('ul'); html += `<li>${mdInline(esc(ul[1]))}</li>`; continue; }
    const ol = /^(\d+)[.、)]\s+(.*)$/.exec(line);
    if (ol) { if (list !== 'ol') openList('ol'); html += `<li>${mdInline(esc(ol[2]))}</li>`; continue; }
    if (list) closeList();
    para.push(line);
  }
  flushPara(); closeList();
  return html;
}
function mdToHtml(src) {
  const parts = String(src ?? '').replace(/\r\n/g, '\n').split('```');
  let out = '';
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const body = part.replace(/^[a-zA-Z0-9_+-]*\n/, '');
      out += `<pre class="code"><code>${esc(body.replace(/\n$/, ''))}</code></pre>`;
    } else out += mdBlocks(part);
  });
  return out;
}

/* ------------------------------ 视图切换 / 外壳 ------------------------------ */
function openView(view) {
  if (!VIEW_META[view]) view = 'chat';
  if (view !== 'quiz') ui.quiz = null;
  if (view !== 'cards') ui.deck = null;
  if (view !== 'mistakes') ui.redo = null;
  state.view = view;
  persist();
  render();
  const v = $('#view'); if (v) v.scrollTop = 0;
}
function render() {
  updateShell();
  const el = $('#view'); if (!el) return;
  el.className = 'view';
  switch (state.view) {
    case 'chat': renderChat(el); break;
    case 'plan': renderPlan(el); break;
    case 'quiz': renderQuiz(el); break;
    case 'cards': renderCards(el); break;
    case 'mistakes': renderMistakes(el); break;
    case 'focus': renderFocus(el); break;
    case 'stats': renderStats(el); break;
    case 'about': renderAbout(el); break;
    default: state.view = 'chat'; renderChat(el);
  }
  persist();
}
function updateShell() {
  $$('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === state.view));
  const badge = (id, text) => { const el = $('#' + id); if (el) el.textContent = text || ''; };
  badge('badgePlan', state.plan ? state.plan.days + '天' : '');
  badge('badgeQuiz', state.quizzes.length ? String(state.quizzes.length) : '');
  badge('badgeCards', state.decks.reduce((a, d) => a + d.cards.length, 0) ? String(state.decks.reduce((a, d) => a + d.cards.length, 0)) : '');
  badge('badgeMistakes', state.mistakes.filter((m) => !m.resolved).length ? String(state.mistakes.filter((m) => !m.resolved).length) : '');

  const name = state.profile.name || '同学';
  const pn = $('#profileName'); if (pn) pn.textContent = name;
  const pg = $('#profileGoal'); if (pg) pg.textContent = state.profile.goal || '点击设置学习目标';
  const pa = $('#profileAvatar'); if (pa) pa.textContent = (name || '学').slice(0, 1);

  const meta = VIEW_META[state.view] || VIEW_META.chat;
  const vt = $('#viewTitle'); if (vt) vt.textContent = meta[0];
  const vs = $('#viewSub'); if (vs) vs.textContent = meta[1];
  const td = $('#todayDate'); if (td) td.textContent = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });

  const statusText = $('#statusText'), statusPill = $('#statusPill');
  const engineText = $('#engineText'), enginePill = $('#enginePill');
  const online = ui.online === true;
  if (statusText) statusText.textContent = ui.online === null ? '连接中…' : online ? '智能引擎在线' : '本地引擎模式';
  if (statusPill) { statusPill.classList.toggle('on', true); statusPill.classList.toggle('off', false); }
  if (engineText) engineText.textContent = ui.online === null ? '正在加载智能引擎…' : '本地智能引擎 · 无需 API Key';
  if (enginePill) { enginePill.classList.toggle('on', true); enginePill.classList.toggle('off', false); }
}
async function checkHealth() {
  try {
    const r = await fetch(API_BASE + '/api/health', { signal: AbortSignal.timeout(6000), cache: 'no-store' });
    const j = await r.json();
    ui.online = !!(j && j.ok);
  } catch { ui.online = false; }
  updateShell();
}

/* ------------------------------ 对话 ------------------------------ */
function suggestions() {
  const list = [];
  if (state.plan) list.push({ label: '🧮 测测我的计划', text: `根据我的计划「${state.plan.goal}」，出 4 道选择题测试一下我` });
  else list.push({ label: '📅 14天 Python 计划', text: '帮我制定一个 14 天、每天 60 分钟的 Python 入门学习计划' });
  list.push({ label: '🧠 英语四级闪卡', text: '把英语四级高频词汇做成 8 张闪卡' });
  if (!state.plan) list.push({ label: '🧮 出一组数学题', text: '出 4 道一元二次方程的选择题，中等难度' });
  list.push({ label: '📖 讲讲牛顿第二定律', text: '帮我讲讲牛顿第二定律，最好从生活中的例子入手' });
  return list.slice(0, 4);
}
function buildPendingSteps(text) {
  if (/闪卡|记忆卡|卡片/.test(text)) return ['提炼核心知识点', '正在制作闪卡…', '安排复习节奏…'];
  if (/出.{0,10}题|测验|自测|考考我|做题|练习题|测试/.test(text)) return ['分析主题与难度', '正在筛选并核对题目…', '编写解析…'];
  if (/计划|规划|安排|日程/.test(text)) return ['理解你的学习目标', '拆分阶段与每日任务…', '安排复习与检测节奏…'];
  return ['理解你的问题', '匹配知识要点…', '组织讲解…'];
}
function startPendingTimer() {
  clearInterval(ui.stepTimer);
  ui.stepTimer = setInterval(() => {
    if (ui.stepIdx < ui.steps.length - 1) {
      ui.stepIdx++;
      const el = $('#pendingStep'); if (el) el.textContent = ui.steps[ui.stepIdx] || '';
    }
  }, 1100);
}
function stopPendingTimer() { clearInterval(ui.stepTimer); ui.stepTimer = null; }
function scrollChat() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const c = $('#chatMessages'); if (c) c.scrollTop = c.scrollHeight;
  }));
}
function toolCardHtml(tool) {
  if (!tool) return '';
  if (tool.name === 'make_study_plan') {
    const p = state.plan && state.plan.id === tool.resultId ? state.plan : null;
    if (!p) return '';
    return `<div class="tool-card">
      <div class="tool-icon">🗺️</div>
      <div class="tool-main">
        <span class="tool-kicker">学习计划已生成</span>
        <h4>${esc(p.title)}</h4>
        <p>${p.days} 天 · 每天约 ${p.minutesPerDay} 分钟 · ${p.phases.length} 个阶段 · ${esc(p.subjectLabel || '')}</p>
      </div>
      <button class="btn primary sm" data-act="open-plan">打开计划 ${icon('calendar', 15)}</button>
    </div>`;
  }
  if (tool.name === 'make_quiz') {
    const q = state.quizzes.find((x) => x.id === tool.resultId);
    if (!q) return '';
    return `<div class="tool-card">
      <div class="tool-icon">📝</div>
      <div class="tool-main">
        <span class="tool-kicker">测验已生成</span>
        <h4>${esc(q.topic)} · ${q.questions.length} 道选择题</h4>
        <p>难度：${esc(q.difficulty)} · 含答案解析 · 错题自动进入错题本</p>
      </div>
      <button class="btn primary sm" data-act="open-quiz" data-id="${q.id}">开始测验 ${icon('list', 15)}</button>
    </div>`;
  }
  if (tool.name === 'make_flashcards') {
    const d = state.decks.find((x) => x.id === tool.resultId);
    if (!d) return '';
    return `<div class="tool-card">
      <div class="tool-icon">🧠</div>
      <div class="tool-main">
        <span class="tool-kicker">闪卡已生成</span>
        <h4>${esc(d.name)}</h4>
        <p>${d.cards.length} 张卡片 · 支持翻面自测 · 自动安排下次复习</p>
      </div>
      <button class="btn primary sm" data-act="open-deck" data-id="${d.id}">开始复习 ${icon('cards', 15)}</button>
    </div>`;
  }
  return '';
}
function chatMessageHtml(msg) {
  if (msg.role === 'user') {
    return `<div class="msg user"><div class="bubble">${esc(msg.content).replace(/\n/g, '<br>')}</div><div class="avatar me">我</div></div>`;
  }
  const trace = Array.isArray(msg.trace) && msg.trace.length
    ? `<details class="trace"><summary>${icon('spark', 14)} 智能体执行过程 · ${msg.trace.length} 步</summary><ol>${msg.trace.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></details>` : '';
  return `<div class="msg assistant fade-in">
    <div class="avatar ai">启</div>
    <div class="msg-body">
      <div class="msg-meta"><b>启学</b><span>${fmtTime(msg.ts)}</span></div>
      <div class="bubble md">${mdToHtml(msg.content)}</div>
      ${toolCardHtml(msg.tool)}
      ${trace}
    </div>
  </div>`;
}
function pendingMessageHtml() {
  return `<div class="msg assistant">
    <div class="avatar ai">启</div>
    <div class="msg-body">
      <div class="msg-meta"><b>启学</b><span class="tag">思考中</span></div>
      <div class="bubble"><div class="typing"><span></span><span></span><span></span></div><div class="pending-step" id="pendingStep">${esc(ui.steps[ui.stepIdx] || '')}</div></div>
    </div>
  </div>`;
}
function renderChat(el) {
  el.classList.add('chat');
  el.innerHTML = `<div class="chat-wrap">
    <div class="chat-messages" id="chatMessages">
      ${state.messages.map(chatMessageHtml).join('')}
      ${ui.sending ? pendingMessageHtml() : ''}
    </div>
    <div class="chat-bottom">
      <div class="chips" id="chatChips">
        ${suggestions().map((s) => `<button class="chip" data-act="suggest" data-text="${esc(s.text)}" ${ui.sending ? 'disabled' : ''}>${esc(s.label)}</button>`).join('')}
      </div>
      <form class="composer" id="chatForm" autocomplete="off">
        <textarea id="chatInput" rows="1" maxlength="1200" placeholder="告诉启学你想学什么…（Enter 发送，Shift+Enter 换行）" ${ui.sending ? 'disabled' : ''}>${esc(ui.draft)}</textarea>
        <button type="submit" class="send-btn" aria-label="发送" ${ui.sending ? 'disabled' : ''}>${icon('send', 20)}</button>
      </form>
      <div class="composer-hint">启学 · 本地智能引擎驱动 · 内容仅供学习参考，请结合课本与老师要求甄别</div>
    </div>
  </div>`;
  const input = $('#chatInput');
  if (input) {
    autoGrow(input);
    if (!ui.sending) input.focus({ preventScroll: true });
  }
  scrollChat();
}
function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }

async function sendMessage(text) {
  text = String(text || '').trim().slice(0, 1500);
  if (!text || ui.sending) return;
  const history = state.messages.filter((m) => !m.welcome && (m.role === 'user' || m.role === 'assistant')).slice(-8).map((m) => ({ role: m.role, content: m.content }));
  state.view = 'chat';
  state.messages.push({ id: uid('m'), role: 'user', content: text, ts: Date.now() });
  ui.draft = '';
  ui.sending = true;
  ui.steps = buildPendingSteps(text);
  ui.stepIdx = 0;
  persist();
  render();
  scrollChat();
  startPendingTimer();
  let data = null;
  if (ui.online === false) {
    data = localAgent(text);
  } else {
    try {
      const r = await fetch(API_BASE + '/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history, context: buildContext() }),
        signal: AbortSignal.timeout(30000),
      });
      data = await r.json();
      if (!data || !data.ok) throw new Error((data && data.error) || '服务暂不可用');
      ui.online = true;
    } catch (err) {
      ui.online = false;
      data = localAgent(text);
    }
  }
  stopPendingTimer();
  if (data.tool && data.tool.result) {
    const { name, result } = data.tool;
    if (name === 'make_study_plan') { state.plan = result; state.planDone = {}; }
    else if (name === 'make_quiz') { state.quizzes.unshift(result); }
    else if (name === 'make_flashcards') { state.decks.unshift(result); }
  }
  state.messages.push({
    id: uid('m'), role: 'assistant', content: data.reply || '好的。',
    trace: data.trace || [], tool: data.tool && data.tool.result ? { name: data.tool.name, resultId: data.tool.result.id } : null,
    engine: data.engine || '', ts: Date.now(),
  });
  if (state.messages.length > 80) state.messages = state.messages.slice(-80);
  ui.sending = false;
  persist();
  render();
  scrollChat();
}

/* ------------------------------ 学习计划 ------------------------------ */
function allTasks(plan) {
  const tasks = [];
  (plan.phases || []).forEach((ph) => (ph.days || []).forEach((d) => (d.tasks || []).forEach((t) => tasks.push({ ...t, day: d.day }))));
  return tasks;
}
function planProgress(plan) {
  const tasks = allTasks(plan);
  const done = tasks.filter((t) => state.planDone[t.id]).length;
  return { total: tasks.length, done, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}
function renderPlan(el) {
  el.classList.add('page-view');
  const plan = state.plan;
  if (!plan) {
    el.innerHTML = `<div class="page">
      ${emptyHtml('🗺️', '还没有学习计划', '告诉启学你的目标和可用时间，它会帮你拆成每天能完成的小任务，还能每天打卡。',
        `<button class="btn primary" data-act="suggest" data-text="帮我制定一个 14 天、每天 60 分钟的 Python 入门学习计划">生成 14 天 Python 入门计划</button>
         <button class="btn ghost" data-act="nav" data-view="chat">去对话</button>`)}
    </div>`;
    return;
  }
  const p = planProgress(plan);
  let nextDay = null;
  for (const ph of plan.phases) for (const d of ph.days) { if (!nextDay && d.tasks.some((t) => !state.planDone[t.id])) nextDay = d.day; }
  const phasesHtml = plan.phases.map((ph, i) => {
    const daysHtml = ph.days.map((d) => {
      const doneCount = d.tasks.filter((t) => state.planDone[t.id]).length;
      const isNext = d.day === nextDay;
      const allDone = doneCount === d.tasks.length;
      return `<div class="plan-day ${isNext ? 'next' : ''} ${allDone ? 'all-done' : ''}">
        <div class="plan-day-head">
          <span class="day-num">Day ${d.day}</span>
          <h4>${esc(d.title)}</h4>
          ${isNext ? '<span class="badge now">下一站</span>' : ''}
          ${allDone ? '<span class="badge done">已完成</span>' : ''}
        </div>
        <div class="tasks">
          ${d.tasks.map((t) => {
            const done = !!state.planDone[t.id];
            return `<button class="task ${done ? 'done' : ''}" data-act="plan-toggle" data-task="${t.id}">
              <span class="task-check">${done ? icon('check', 13) : ''}</span>
              <span class="task-text">${esc(t.text)}</span>
              <span class="task-min">${t.minutes} 分钟</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    }).join('');
    return `<div class="phase">
      <div class="phase-head"><span class="phase-idx">${i + 1}</span><h3>${esc(ph.name.replace(/^阶段\s*\d+\s*·\s*/, ''))}</h3><span class="phase-range">第 ${ph.startDay}–${ph.endDay} 天</span></div>
      <div class="phase-days">${daysHtml}</div>
    </div>`;
  }).join('');
  el.innerHTML = `<div class="page">
    <div class="plan-hero">
      <div class="plan-hero-main">
        <span class="eyebrow">🎯 我的学习计划</span>
        <h2>${esc(plan.title)}</h2>
        <div class="hero-chips">
          <span>${esc(plan.subjectLabel || '通用学习')}</span><span>${plan.days} 天</span><span>每天约 ${plan.minutesPerDay} 分钟</span>${plan.level ? `<span>${esc(plan.level)}</span>` : ''}
        </div>
        <div class="hero-actions">
          <button class="btn light sm" data-act="nav" data-view="chat">💬 和启学聊聊调整</button>
          <button class="btn ghost-light sm" data-act="plan-delete">删除计划</button>
        </div>
      </div>
      <div class="plan-hero-side">
        <div class="plan-ring" style="--p:${p.pct}"><div class="plan-ring-in"><b>${p.pct}%</b><small>已完成 ${p.done} / ${p.total} 项</small></div></div>
      </div>
    </div>
    ${phasesHtml}
    <div class="card tips-card">
      <h3>💡 学习建议</h3>
      <ul class="tips-list">${(plan.tips || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>
  </div>`;
}
function handlePlanToggle(taskId) {
  if (!taskId || !state.plan) return;
  state.planDone[taskId] = !state.planDone[taskId];
  if (state.planDone[taskId]) { touchStreak(); toast('打卡成功，继续保持 💪'); }
  persist(); render();
}
function handlePlanDelete() {
  if (!state.plan) return;
  if (!window.confirm('确定删除当前学习计划吗？已打卡记录也会一并清除。')) return;
  state.plan = null; state.planDone = {};
  persist(); render(); toast('计划已删除');
}

/* ------------------------------ 测验 ------------------------------ */
function startQuiz(id) {
  const quiz = state.quizzes.find((q) => q.id === id);
  if (!quiz) return;
  ui.quiz = { quizId: id, index: 0, selected: null, locked: false, answers: [], finished: false };
  state.view = 'quiz';
  persist(); render();
}
function addMistake(q, yourLetter, quiz) {
  const existing = state.mistakes.find((m) => !m.resolved && m.question === q.question && m.topic === quiz.topic);
  const entry = {
    id: existing ? existing.id : uid('m'), question: q.question, options: q.options.slice(), correct: q.answer,
    yourAnswer: yourLetter, explanation: q.explanation, topic: quiz.topic, createdAt: Date.now(), resolved: false,
  };
  if (existing) Object.assign(existing, entry); else state.mistakes.unshift(entry);
}
function handleQuizChoose(i) {
  if (!ui.quiz || ui.quiz.locked) return;
  ui.quiz.selected = i;
  render();
}
function handleQuizConfirm() {
  const u = ui.quiz; if (!u || u.locked) return;
  if (u.selected == null) { toast('请先选择一个答案'); return; }
  const quiz = state.quizzes.find((q) => q.id === u.quizId); if (!quiz) return;
  const q = quiz.questions[u.index];
  const correct = LETTERS[u.selected] === q.answer;
  u.locked = true;
  u.answers[u.index] = { selected: u.selected, correct };
  if (!correct) { addMistake(q, LETTERS[u.selected], quiz); toast('已加入错题本，稍后可以重做'); }
  persist(); render();
}
function finishQuiz(quiz) {
  const u = ui.quiz;
  const score = u.answers.filter((a) => a && a.correct).length;
  u.finished = true;
  state.quizResults.unshift({ id: uid('qr'), quizId: quiz.id, topic: quiz.topic, score, total: quiz.questions.length, ts: Date.now() });
  touchStreak(); persist(); render();
}
function handleQuizNext() {
  const u = ui.quiz; if (!u || !u.locked) return;
  const quiz = state.quizzes.find((q) => q.id === u.quizId); if (!quiz) return;
  if (u.index + 1 >= quiz.questions.length) { finishQuiz(quiz); return; }
  u.index++; u.selected = null; u.locked = false;
  render();
}
function handleQuizDelete(id) {
  state.quizzes = state.quizzes.filter((q) => q.id !== id);
  state.quizResults = state.quizResults.filter((r) => r.quizId !== id);
  if (ui.quiz && ui.quiz.quizId === id) ui.quiz = null;
  persist(); render(); toast('测验已删除');
}
function quizPlayerHtml(quiz) {
  const u = ui.quiz;
  if (u.finished) {
    const score = u.answers.filter((a) => a && a.correct).length;
    const total = quiz.questions.length;
    const pct = Math.round((score / total) * 100);
    const msg = pct >= 80 ? '太棒了，这一组你掌握得很好！' : pct >= 60 ? '不错，再把做错的题过一遍就稳了。' : '别灰心，错题已经进了错题本，重做一遍会有惊喜。';
    const review = quiz.questions.map((q, i) => {
      const a = u.answers[i] || {};
      const ok = a.correct;
      return `<div class="review-item ${ok ? 'ok' : 'bad'}">
        <div class="review-q"><span class="review-mark">${ok ? '✓' : '✗'}</span><b>第 ${i + 1} 题</b> ${esc(q.question)}</div>
        <div class="review-line">你的答案：<b>${a.selected != null ? LETTERS[a.selected] : '—'}</b> ｜ 正确答案：<b>${q.answer}</b></div>
        <div class="review-exp">${esc(q.explanation)}</div>
      </div>`;
    }).join('');
    return `<div class="page">
      <button class="back-link" data-act="quiz-exit">${icon('back', 16)} 返回测验列表</button>
      <div class="card result-card">
        <div class="result-emoji">${pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '💪'}</div>
        <div class="result-score">${score}<span>/ ${total}</span></div>
        <div class="result-pct">正确率 ${pct}%</div>
        <p class="result-msg">${msg}</p>
        <div class="result-actions">
          <button class="btn primary" data-act="quiz-retry">再测一次</button>
          <button class="btn ghost" data-act="quiz-exit">返回测验列表</button>
        </div>
      </div>
      <h3 class="section-title">答题回顾</h3>
      ${review}
    </div>`;
  }
  const q = quiz.questions[u.index];
  const total = quiz.questions.length;
  const locked = u.locked;
  const correct = u.selected != null && LETTERS[u.selected] === q.answer;
  const opts = q.options.map((opt, i) => {
    const letter = LETTERS[i];
    let cls = '';
    if (locked) { if (letter === q.answer) cls = ' correct'; else if (u.selected === i) cls = ' wrong'; }
    else if (u.selected === i) cls = ' selected';
    return `<button class="quiz-opt${cls}" data-act="quiz-choose" data-opt="${i}" ${locked ? 'disabled' : ''}>
      <span class="opt-letter">${letter}</span><span class="opt-text">${esc(opt)}</span>
    </button>`;
  }).join('');
  const progress = Math.round(((u.index + (locked ? 1 : 0)) / total) * 100);
  return `<div class="page narrow">
    <button class="back-link" data-act="quiz-exit">${icon('back', 16)} 退出测验</button>
    <div class="quiz-top">
      <div><h2>${esc(quiz.topic)}</h2><p class="muted small">${esc(quiz.difficulty)}难度 · 共 ${total} 题</p></div>
      <span class="quiz-count">第 ${u.index + 1} / ${total} 题</span>
    </div>
    <div class="progress"><div class="progress-fill" style="width:${progress}%"></div></div>
    <div class="card quiz-card">
      <div class="quiz-q">${esc(q.question)}</div>
      <div class="quiz-opts">${opts}</div>
      ${locked ? `<div class="explain ${correct ? 'ok' : 'bad'}">
        <b>${correct ? '✅ 回答正确！' : `❌ 正确答案：${q.answer}`}</b>
        <p>${esc(q.explanation)}</p>
      </div>` : ''}
    </div>
    <div class="quiz-footer">
      ${locked
        ? `<button class="btn primary lg" data-act="quiz-next">${u.index + 1 >= total ? '查看结果' : '下一题'} ${icon('send', 16)}</button>`
        : `<button class="btn primary lg" data-act="quiz-confirm" ${u.selected == null ? 'disabled' : ''}>确认答案</button>`}
    </div>
  </div>`;
}
function renderQuiz(el) {
  el.classList.add('page-view');
  const quiz = ui.quiz ? state.quizzes.find((q) => q.id === ui.quiz.quizId) : null;
  if (ui.quiz && !quiz) ui.quiz = null;
  if (ui.quiz && quiz) { el.innerHTML = quizPlayerHtml(quiz); return; }
  const listHtml = state.quizzes.length ? state.quizzes.map((quiz) => {
    const results = state.quizResults.filter((r) => r.quizId === quiz.id);
    const best = results.length ? Math.max(...results.map((r) => Math.round((r.score / r.total) * 100))) : null;
    return `<div class="list-card">
      <div class="list-icon">📝</div>
      <div class="list-main">
        <h3>${esc(quiz.topic)} <span class="mini-chip">${esc(quiz.difficulty)}</span></h3>
        <p>${quiz.questions.length} 道选择题 · 创建于 ${fmtDate(quiz.createdAt)}${best != null ? ` · 最佳正确率 ${best}%` : ' · 尚未作答'}</p>
      </div>
      <div class="list-actions">
        <button class="btn primary sm" data-act="open-quiz" data-id="${quiz.id}">开始测验</button>
        <button class="btn icon danger" data-act="quiz-delete" data-id="${quiz.id}" title="删除测验">${icon('trash', 16)}</button>
      </div>
    </div>`;
  }).join('') : emptyHtml('📝', '还没有测验', '让启学围绕任意主题出一组题，做完自动批改、附解析，错题自动进入错题本。',
    `<button class="btn primary" data-act="suggest" data-text="出 4 道一元二次方程的选择题，中等难度">出 4 道一元二次方程选择题</button>
     <button class="btn ghost" data-act="nav" data-view="chat">去对话</button>`);
  el.innerHTML = `<div class="page">${listHtml}</div>`;
}

/* ------------------------------ 闪卡 ------------------------------ */
function startDeck(id) {
  const deck = state.decks.find((d) => d.id === id);
  if (!deck) return;
  ui.deck = { deckId: id, queue: deck.cards.map((c) => c.id), index: 0, flipped: false, finished: false };
  state.view = 'cards';
  persist(); render();
}
function handleCardFlip(el) {
  if (!ui.deck || ui.deck.flipped) return;
  ui.deck.flipped = true;
  el.classList.add('flipped');
  const rate = $('#cardRating'); if (rate) rate.hidden = false;
}
function nextBox(box, rate) {
  if (rate === 0) return 0;
  if (rate === 1) return box;
  if (rate === 2) return Math.min(5, box + 1);
  return Math.min(5, box + 2);
}
function intervalLabel(days) { return days < 1 ? `${Math.round(days * 24 * 60)} 分钟后` : `${days} 天后`; }
function handleCardRate(rate) {
  if (!ui.deck) return;
  const deck = state.decks.find((d) => d.id === ui.deck.deckId); if (!deck) return;
  const cardId = ui.deck.queue[ui.deck.index];
  const card = deck.cards.find((c) => c.id === cardId); if (!card) return;
  const box = nextBox(card.box || 0, rate);
  card.box = box;
  card.due = Date.now() + DELAYS[box] * 86400000;
  card.lapses = (card.lapses || 0) + (rate === 0 ? 1 : 0);
  card.lastReviewed = Date.now();
  ui.deck.index++;
  ui.deck.flipped = false;
  if (ui.deck.index >= ui.deck.queue.length) {
    ui.deck.finished = true;
    touchStreak(); toast('本轮闪卡复习完成 🎉');
  }
  persist(); render();
}
function handleDeckDelete(id) {
  state.decks = state.decks.filter((d) => d.id !== id);
  if (ui.deck && ui.deck.deckId === id) ui.deck = null;
  persist(); render(); toast('闪卡组已删除');
}
function renderCards(el) {
  el.classList.add('page-view');
  const deck = ui.deck ? state.decks.find((d) => d.id === ui.deck.deckId) : null;
  if (ui.deck && !deck) ui.deck = null;
  if (ui.deck && deck) {
    if (ui.deck.finished) {
      const mastered = deck.cards.filter((c) => (c.box || 0) >= 3).length;
      el.innerHTML = `<div class="page narrow">
        <button class="back-link" data-act="cards-exit">${icon('back', 16)} 返回闪卡库</button>
        <div class="card result-card">
          <div class="result-emoji">🧠</div>
          <h2>本轮复习完成！</h2>
          <p class="result-msg">共复习 ${deck.cards.length} 张卡片，其中 ${mastered} 张已进入「熟练」盒。明天记得回来复习到期卡片。</p>
          <div class="result-actions">
            <button class="btn primary" data-act="cards-exit">返回闪卡库</button>
            <button class="btn ghost" data-act="open-deck" data-id="${deck.id}">再复习一轮</button>
          </div>
        </div>
      </div>`;
      return;
    }
    const card = deck.cards.find((c) => c.id === ui.deck.queue[ui.deck.index]);
    if (!card) { ui.deck = null; renderCards(el); return; }
    const total = ui.deck.queue.length;
    const box = card.box || 0;
    const hint = (rate) => `下次：${intervalLabel(DELAYS[nextBox(box, rate)])}`;
    el.innerHTML = `<div class="page narrow">
      <button class="back-link" data-act="cards-exit">${icon('back', 16)} 返回闪卡库</button>
      <div class="deck-top">
        <div><h2>${esc(deck.name)}</h2><p class="muted small">点击卡片翻面，再根据记忆程度打分 · 已学 ${box}/5 盒</p></div>
        <span class="quiz-count">${ui.deck.index + 1} / ${total}</span>
      </div>
      <div class="progress"><div class="progress-fill" style="width:${Math.round((ui.deck.index / total) * 100)}%"></div></div>
      <div class="flashcard ${ui.deck.flipped ? 'flipped' : ''}" data-act="card-flip" role="button" tabindex="0">
        <div class="flashcard-inner">
          <div class="flash-face front">
            <span class="face-tag">问题</span>
            <div class="face-text">${esc(card.front).replace(/\n/g, '<br>')}</div>
            <span class="face-hint">点击卡片翻面</span>
          </div>
          <div class="flash-face back">
            <span class="face-tag">答案</span>
            <div class="face-text">${esc(card.back).replace(/\n/g, '<br>')}</div>
            <span class="face-hint">你记住了吗？在下方打分</span>
          </div>
        </div>
      </div>
      <div class="rate-row" id="cardRating" ${ui.deck.flipped ? '' : 'hidden'}>
        <button class="rate-btn r0" data-act="card-rate" data-rate="0"><b>忘记</b><small>${hint(0)}</small></button>
        <button class="rate-btn r1" data-act="card-rate" data-rate="1"><b>模糊</b><small>${hint(1)}</small></button>
        <button class="rate-btn r2" data-act="card-rate" data-rate="2"><b>记得</b><small>${hint(2)}</small></button>
        <button class="rate-btn r3" data-act="card-rate" data-rate="3"><b>熟练</b><small>${hint(3)}</small></button>
      </div>
    </div>`;
    return;
  }
  const listHtml = state.decks.length ? state.decks.map((d) => {
    const now = Date.now();
    const due = d.cards.filter((c) => (c.due || 0) <= now).length;
    const mastered = d.cards.filter((c) => (c.box || 0) >= 3).length;
    return `<div class="list-card">
      <div class="list-icon">🧠</div>
      <div class="list-main">
        <h3>${esc(d.name)}</h3>
        <p>${d.cards.length} 张卡片 · 到期 ${due} 张 · 已掌握 ${mastered} 张</p>
      </div>
      <div class="list-actions">
        <button class="btn primary sm" data-act="open-deck" data-id="${d.id}">开始复习</button>
        <button class="btn icon danger" data-act="deck-delete" data-id="${d.id}" title="删除闪卡组">${icon('trash', 16)}</button>
      </div>
    </div>`;
  }).join('') : emptyHtml('🧠', '还没有闪卡', '把要记的知识点、单词或公式做成闪卡，按「忘记 / 模糊 / 记得 / 熟练」打分，系统自动安排下次复习。',
    `<button class="btn primary" data-act="suggest" data-text="把英语四级高频词汇做成 8 张闪卡">生成英语四级闪卡</button>
     <button class="btn ghost" data-act="nav" data-view="chat">去对话</button>`);
  el.innerHTML = `<div class="page">${listHtml}</div>`;
}

/* ------------------------------ 错题本 ------------------------------ */
function handleRedoConfirm() {
  const r = ui.redo; if (!r || r.locked) return;
  if (r.selected == null) { toast('请先选择一个答案'); return; }
  const m = state.mistakes.find((x) => x.id === r.id); if (!m) return;
  r.locked = true;
  r.correct = LETTERS[r.selected] === m.correct;
  if (r.correct && !m.resolved) {
    m.resolved = true; m.resolvedAt = Date.now();
    touchStreak(); toast('🎉 已掌握！这道题从“待复习”中移除');
  }
  persist(); render();
}
function handleMistakeDelete(id) {
  state.mistakes = state.mistakes.filter((m) => m.id !== id);
  if (ui.redo && ui.redo.id === id) ui.redo = null;
  persist(); render();
}
function renderMistakes(el) {
  el.classList.add('page-view');
  const openCount = state.mistakes.filter((m) => !m.resolved).length;
  const listHtml = state.mistakes.length ? state.mistakes.map((m) => {
    const redo = ui.redo && ui.redo.id === m.id ? ui.redo : null;
    let redoHtml = '';
    if (redo) {
      const opts = m.options.map((opt, i) => {
        const letter = LETTERS[i];
        let cls = '';
        if (redo.locked) { if (letter === m.correct) cls = ' correct'; else if (redo.selected === i) cls = ' wrong'; }
        else if (redo.selected === i) cls = ' selected';
        return `<button class="quiz-opt${cls}" data-act="redo-choose" data-opt="${i}" ${redo.locked ? 'disabled' : ''}><span class="opt-letter">${letter}</span><span class="opt-text">${esc(opt)}</span></button>`;
      }).join('');
      redoHtml = `<div class="redo-panel">
        <div class="quiz-opts">${opts}</div>
        ${redo.locked ? `<div class="explain ${redo.correct ? 'ok' : 'bad'}"><b>${redo.correct ? '✅ 这次答对了！' : `❌ 正确答案：${m.correct}`}</b><p>${esc(m.explanation)}</p></div>
          <div class="redo-actions">${redo.correct ? '' : '<span class="muted small">再想想，看看解析后重新作答。</span>'}<button class="btn ghost sm" data-act="redo-close">收起</button></div>`
          : `<div class="redo-actions"><button class="btn primary sm" data-act="redo-confirm" ${redo.selected == null ? 'disabled' : ''}>确认答案</button><button class="btn ghost sm" data-act="redo-close">取消</button></div>`}
      </div>`;
    }
    return `<div class="mistake-card ${m.resolved ? 'resolved' : ''}">
      <div class="mistake-head">
        <span class="mini-chip">${esc(m.topic)}</span>
        ${m.resolved ? '<span class="badge done">已掌握</span>' : '<span class="badge now">待复习</span>'}
        <span class="muted small">${fmtDate(m.createdAt)}</span>
        <span class="spacer"></span>
        <button class="btn ghost sm" data-act="mistake-redo" data-id="${m.id}">${redo ? '重做中…' : '重做'}</button>
        <button class="btn icon danger" data-act="mistake-delete" data-id="${m.id}" title="删除">${icon('trash', 16)}</button>
      </div>
      <div class="mistake-q">${esc(m.question)}</div>
      <div class="mistake-ans"><span class="wrong-ans">你选：${esc(m.yourAnswer)}</span><span class="ok-ans">正确：${esc(m.correct)}</span></div>
      <div class="mistake-exp">${esc(m.explanation)}</div>
      ${redoHtml}
    </div>`;
  }).join('') : emptyHtml('📗', '错题本还是空的', '测验中答错的题会自动收进这里。重做并答对后，它会标记为「已掌握」。',
    `<button class="btn primary" data-act="suggest" data-text="出 4 道一元二次方程的选择题，中等难度">去做一组题</button>`);
  el.innerHTML = `<div class="page">
    <div class="page-head"><p class="muted">共 ${state.mistakes.length} 题${openCount ? `，其中 ${openCount} 题待复习` : ''}。重做并答对即可标记为已掌握。</p></div>
    ${listHtml}
  </div>`;
}

/* ------------------------------ 专注 ------------------------------ */
function renderFocus(el) {
  el.classList.add('page-view');
  const f = state.focus;
  const totalMs = f.totalMin * 60000;
  const remain = Math.max(0, Math.min(totalMs, f.remainingMs));
  const pct = totalMs ? remain / totalMs : 0;
  const R = 108, C = 2 * Math.PI * R;
  const todayMin = state.sessions.filter((s) => todayKey(new Date(s.ts)) === todayKey()).reduce((a, s) => a + s.minutes, 0);
  const presets = [{ min: 25, mode: 'focus', label: '25 分钟专注' }, { min: 5, mode: 'break', label: '5 分钟休息' }, { min: 1, mode: 'focus', label: '1 分钟 · 演示' }];
  el.innerHTML = `<div class="page narrow focus-page">
    <div class="card focus-card">
      <div class="focus-modes">
        ${presets.map((p) => `<button class="seg ${f.totalMin === p.min && f.mode === p.mode ? 'active' : ''}" data-act="focus-preset" data-min="${p.min}" data-mode="${p.mode}">${p.label}</button>`).join('')}
      </div>
      <div class="focus-ring-wrap">
        <svg class="focus-ring" viewBox="0 0 250 250">
          <circle cx="125" cy="125" r="${R}" class="ring-bg"/>
          <circle cx="125" cy="125" r="${R}" class="ring-fg" id="focusRing" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}" transform="rotate(-90 125 125)"/>
        </svg>
        <div class="focus-center">
          <span class="focus-mode-label">${f.mode === 'focus' ? '专注中' : '休息一下'}</span>
          <b id="focusTime">${fmtClock(remain)}</b>
          <span class="focus-total">共 ${f.totalMin} 分钟</span>
        </div>
      </div>
      <div class="focus-task">
        <input id="focusTask" maxlength="40" placeholder="这次要专注的任务（可选），例如：背 20 个四级单词" value="${esc(f.task || '')}">
      </div>
      <div class="focus-actions">
        <button class="btn ghost" data-act="focus-reset">${icon('reset', 16)} 重置</button>
        <button class="btn primary lg" data-act="focus-toggle">${f.running ? icon('pause', 16) + ' 暂停' : icon('play', 16) + (f.remainingMs < totalMs ? ' 继续' : f.mode === 'focus' ? ' 开始专注' : ' 开始休息')}</button>
      </div>
      <p class="focus-note">${f.mode === 'focus' ? '专注期间只做一件事；完成后会自动记录学习时长并计入统计。' : '休息一下：站起来走走、喝口水，让大脑重启。'}</p>
    </div>
    <div class="focus-stats">
      <div class="card stat-mini"><b>${todayMin}</b><span>今日专注（分钟）</span></div>
      <div class="card stat-mini"><b>${state.streak.days || 0}</b><span>连续学习（天）</span></div>
      <div class="card stat-mini"><b>${state.sessions.length}</b><span>累计专注次数</span></div>
    </div>
  </div>`;
}
function handleFocusPreset(ds) {
  const min = Number(ds.min) || 25;
  const mode = ds.mode === 'break' ? 'break' : 'focus';
  state.focus = { ...state.focus, mode, totalMin: min, remainingMs: min * 60000, running: false, endAt: null };
  persist(); render();
}
function handleFocusToggle() {
  const f = state.focus;
  const input = $('#focusTask'); if (input) f.task = input.value.slice(0, 60);
  if (f.running) { f.remainingMs = Math.max(0, (f.endAt || Date.now()) - Date.now()); f.running = false; f.endAt = null; }
  else {
    if (f.remainingMs <= 0) f.remainingMs = f.totalMin * 60000;
    f.endAt = Date.now() + f.remainingMs; f.running = true;
    toast(f.mode === 'focus' ? '开始专注，加油！' : '开始休息～');
  }
  persist(); render();
}
function handleFocusReset() {
  const f = state.focus;
  f.remainingMs = f.totalMin * 60000; f.running = false; f.endAt = null;
  persist(); render();
}
function updateFocusDom() {
  const f = state.focus;
  const t = $('#focusTime'), ring = $('#focusRing');
  if (!t || !ring) return;
  t.textContent = fmtClock(f.remainingMs);
  const totalMs = f.totalMin * 60000;
  const pct = totalMs ? Math.max(0, Math.min(totalMs, f.remainingMs)) / totalMs : 0;
  const C = 2 * Math.PI * 108;
  ring.setAttribute('stroke-dashoffset', (C * (1 - pct)).toFixed(1));
}
function completeFocus() {
  const f = state.focus;
  f.running = false; f.endAt = null; f.remainingMs = 0;
  if (f.mode === 'focus') {
    const minutes = f.totalMin;
    state.sessions.unshift({ id: uid('s'), ts: Date.now(), minutes, task: (f.task || '').trim() || '专注学习' });
    touchStreak();
    toast(`🎉 专注完成！已记录 ${minutes} 分钟`);
    state.focus = { ...state.focus, mode: 'break', totalMin: 5, remainingMs: 5 * 60000, running: false, endAt: null };
  } else {
    toast('休息结束，回来继续加油 💪');
    state.focus = { ...state.focus, mode: 'focus', totalMin: 25, remainingMs: 25 * 60000, running: false, endAt: null };
  }
  persist();
  if (state.view === 'focus' || state.view === 'stats') render(); else updateShell();
}

/* ------------------------------ 学习统计 ------------------------------ */
function renderStats(el) {
  el.classList.add('page-view');
  const totalMin = state.sessions.reduce((a, s) => a + s.minutes, 0);
  const todayMin = state.sessions.filter((s) => todayKey(new Date(s.ts)) === todayKey()).reduce((a, s) => a + s.minutes, 0);
  const cards = state.decks.reduce((a, d) => a + d.cards.length, 0);
  const mastered = state.decks.reduce((a, d) => a + d.cards.filter((c) => (c.box || 0) >= 3).length, 0);
  const results = state.quizResults;
  const acc = results.length ? Math.round(results.reduce((a, r) => a + r.score / r.total, 0) / results.length * 100) : 0;
  const tasks = state.plan ? allTasks(state.plan) : [];
  const tasksDone = tasks.filter((t) => state.planDone[t.id]).length;

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = todayKey(d);
    const minutes = state.sessions.filter((s) => todayKey(new Date(s.ts)) === key).reduce((a, s) => a + s.minutes, 0);
    days.push({ label: i === 0 ? '今天' : `周${'日一二三四五六'[d.getDay()]}`, minutes });
  }
  const maxMin = Math.max(1, ...days.map((d) => d.minutes));
  const bars = days.map((d) => {
    const h = d.minutes > 0 ? Math.max(10, Math.round((d.minutes / maxMin) * 100)) : 3;
    return `<div class="bar-col"><span class="bar-val">${d.minutes > 0 ? d.minutes + '′' : ''}</span><div class="bar-track"><div class="bar-fill ${d.minutes > 0 ? '' : 'zero'}" style="height:${h}%"></div></div><span class="bar-label">${d.label}</span></div>`;
  }).join('');

  const recent = [];
  state.sessions.forEach((s) => recent.push({ ts: s.ts, emoji: '⏱️', title: `专注 ${s.minutes} 分钟`, sub: s.task || '专注学习' }));
  state.quizResults.forEach((r) => recent.push({ ts: r.ts, emoji: '📝', title: `${r.topic} · ${r.score}/${r.total}`, sub: `正确率 ${Math.round((r.score / r.total) * 100)}%` }));
  state.mistakes.forEach((m) => recent.push({ ts: m.createdAt, emoji: '📗', title: '错题已收录', sub: m.topic }));
  recent.sort((a, b) => b.ts - a.ts);
  const recentHtml = recent.slice(0, 8).map((r) => `<div class="recent-row"><span class="recent-emoji">${r.emoji}</span><div class="recent-main"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></div><span class="muted small">${fmtDate(r.ts)} ${fmtTime(r.ts)}</span></div>`).join('')
    || '<p class="muted small">还没有学习记录。完成计划任务、做一组测验、复习闪卡或完成一次专注，都会记录在这里。</p>';

  el.innerHTML = `<div class="page">
    <div class="stat-grid">
      <div class="card stat-tile"><span class="stat-ico">⏱️</span><b>${totalMin}</b><span>累计专注（分钟）</span><small>今日 ${todayMin} 分钟</small></div>
      <div class="card stat-tile"><span class="stat-ico">🔥</span><b>${state.streak.days || 0}</b><span>连续学习（天）</span><small>打卡任务 / 测验 / 闪卡 / 专注都会续上</small></div>
      <div class="card stat-tile"><span class="stat-ico">🧠</span><b>${cards}</b><span>闪卡（张）</span><small>已掌握 ${mastered} 张 · 进入“熟练”盒</small></div>
      <div class="card stat-tile"><span class="stat-ico">🎯</span><b>${results.length ? acc + '%' : '—'}</b><span>测验平均正确率</span><small>${results.length} 次测验</small></div>
    </div>
    <div class="card chart-card">
      <div class="card-head"><h3>近 7 天专注时长</h3><span class="muted small">单位：分钟</span></div>
      <div class="bars">${bars}</div>
    </div>
    <div class="card recent-card">
      <div class="card-head"><h3>最近学习记录</h3>${state.plan ? `<span class="muted small">计划任务已完成 ${tasksDone}/${tasks.length}</span>` : ''}</div>
      ${recentHtml}
    </div>
  </div>`;
}

/* ------------------------------ 关于与设置 ------------------------------ */
function handleProfileSave() {
  const n = $('#profName'), g = $('#profGoal');
  state.profile.name = n ? n.value.trim().slice(0, 20) : '';
  state.profile.goal = g ? g.value.trim().slice(0, 60) : '';
  persist(); render(); toast('学习档案已保存');
}
function handleCopyLink() {
  const url = location.href;
  const done = () => toast('链接已复制，可以粘贴到答题框里了');
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else fallbackCopy(url, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch { toast('复制失败，请手动选择链接复制'); }
  ta.remove();
}
function handleResetData() {
  if (!window.confirm('确定清空所有本地学习数据吗？此操作不可恢复。')) return;
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState();
  state.messages.push(welcomeMessage());
  ui.quiz = null; ui.deck = null; ui.redo = null; ui.sending = false;
  ['chatInput', 'profName', 'profGoal'].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ''; });
  persist(); render(); toast('已清空本地学习数据');
}
function renderAbout(el) {
  el.classList.add('page-view');
  const link = CONFIG.publicUrl || location.href.split('#')[0];
  el.innerHTML = `<div class="page">
    <div class="card about-hero">
      <div class="about-logo">启</div>
      <div class="about-main">
        <h2>启学 · 学习智能体</h2>
        <p>会规划、会出题、会做闪卡、会讲知识点的 AI 学习搭子</p>
        <div class="hero-chips light"><span>v1.0.0</span><span>本地智能引擎</span><span>无需 API Key</span><span>零外部依赖</span></div>
      </div>
    </div>
    <div class="about-grid">
      <div class="card">
        <h3>它能做什么</h3>
        <ul class="feature-list">
          <li><b>学习规划</b>：把目标拆成阶段 + 每日任务，可打卡、看进度</li>
          <li><b>智能出题</b>：围绕主题出选择题，自动批改并附解析</li>
          <li><b>错题本</b>：答错自动收录，重做答对后标记「已掌握」</li>
          <li><b>间隔重复闪卡</b>：按忘记 / 模糊 / 记得 / 熟练打分，自动排下次复习</li>
          <li><b>知识讲解</b>：常见知识点结构化讲解 + 引导式追问</li>
          <li><b>专注与统计</b>：番茄钟计时、打卡连续天数、7 天专注图表</li>
        </ul>
      </div>
      <div class="card">
        <h3>它是怎么工作的</h3>
        <ol class="steps-list">
          <li><b>理解需求</b>：识别“计划 / 出题 / 闪卡 / 提问”等意图</li>
          <li><b>调用工具</b>：make_study_plan / make_quiz / make_flashcards 或知识引擎</li>
          <li><b>生成结果</b>：拆分每日任务 / 生成题目与解析 / 生成卡片</li>
          <li><b>持续反馈</b>：打卡、错题、闪卡复习、统计数据形成学习闭环</li>
        </ol>
        <p class="muted small">智能体完全在你的浏览器里运行（纯前端、零依赖、无需服务器），<b>不调用任何外部模型 API，不读取或使用任何账号密钥</b>；对话和学习数据只保存在你自己的浏览器（localStorage）中，不会上传。</p>
      </div>
    </div>
    <div class="card">
      <h3>学习档案</h3>
      <div class="form-row"><label for="profName">怎么称呼你</label><input id="profName" maxlength="20" placeholder="例如：小明" value="${esc(state.profile.name)}"></div>
      <div class="form-row"><label for="profGoal">长期学习目标</label><input id="profGoal" maxlength="60" placeholder="例如：通过英语四级 / 学会 Python" value="${esc(state.profile.goal)}"></div>
      <button class="btn primary" data-act="profile-save">保存档案</button>
    </div>
    <div class="card">
      <h3>分享链接</h3>
      <div class="share-row">
        <input id="shareUrl" readonly value="${esc(link)}">
        <button class="btn primary" data-act="copy-link">${icon('copy', 16)} 复制链接</button>
      </div>
      <p class="muted small">把这个链接发给老师或同学，就可以直接打开使用；不需要登录，也不需要安装任何东西。</p>
    </div>
    <div class="card">
      <h3>数据与隐私</h3>
      <p class="muted small">所有学习数据只保存在当前浏览器中；清除浏览器数据或更换设备后不会同步。智能体服务端不记录你的学习内容。</p>
      <button class="btn ghost danger-text" data-act="reset-data">清空本地学习数据</button>
    </div>
  </div>`;
}

/* ------------------------------ 通用小组件 ------------------------------ */
function emptyHtml(emoji, title, desc, actions = '') {
  return `<div class="empty">
    <div class="empty-emoji">${emoji}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(desc)}</p>
    ${actions ? `<div class="empty-actions">${actions}</div>` : ''}
  </div>`;
}

/* ------------------------------ 本地智能引擎（静态部署 / 后端不可达时使用） ------------------------------ */
const CN_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function parseNumber(s) {
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  return Object.prototype.hasOwnProperty.call(CN_NUM, s) ? CN_NUM[s] : null;
}
function cleanTopic(s) {
  return String(s || '')
    .replace(/[「」『』《》"'“”]/g, ' ')
    .replace(/[，,。.、；;：:！!？?\s]+/g, ' ')
    .replace(/^(关于|围绕|学习|一下|一些|请|帮我|把|的)+/, '')
    .replace(/(的|学习|相关|方面|内容|知识)+$/, '')
    .replace(/^(关于|围绕|学习|一下|一些|请|帮我|把|的)+/, '')
    .trim();
}
function localIntent(message, context = {}) {
  const m = String(message || '');
  const quoted = /[「『《"“]([^」』》"”]{1,40})[」』》"”]/.exec(m);
  const explicitTopic = quoted ? cleanTopic(quoted[1]) : '';
  if (/闪卡|记忆卡|单词卡|单词卡片|卡片/.test(m)) {
    let topic = explicitTopic || cleanTopic(m.replace(/请|帮我|把|围绕|做|制作|生成|整理|成|一些|几张|张|学习|的|闪卡|记忆卡|单词卡片?|卡片|一下|我|做成|整理成/g, '').replace(/\d+/g, ''));
    const cnt = /(\d+|[一二两三四五六七八九十]+)\s*张/.exec(m);
    if (!topic) topic = context.planGoal || '核心知识点';
    return { name: 'make_flashcards', args: { topic: topic.slice(0, 40) || '核心知识点', count: cnt ? parseNumber(cnt[1]) || 6 : 6 } };
  }
  if (/出.{0,10}题|出题|测验|测一测|自测|考考我|练习题|做题|测试一下/.test(m)) {
    const diff = /困难|较难|难一点/.test(m) ? '困难' : /简单|容易|基础/.test(m) ? '简单' : '中等';
    let topic = explicitTopic || cleanTopic(m.replace(/请|帮我|给我|出|道|题|选择题|题目|关于|围绕|一下|来|一组|做|测验|测一测|自测|考考我|练习|的|测试|根据|我的|计划|中等难度|困难|简单|难度|我/g, '').replace(/\d+/g, ''));
    const cnt = /(\d+|[一二两三四五六七八九十]+)\s*道/.exec(m);
    if (!topic) topic = context.planGoal || '综合知识';
    return { name: 'make_quiz', args: { topic: topic.slice(0, 40) || '综合知识', count: cnt ? parseNumber(cnt[1]) || 4 : 4, difficulty: diff } };
  }
  if (/计划|规划|安排|日程|打卡表|学习表/.test(m)) {
    const daysM = /(\d+|[一二两三四五六七八九十]+)\s*天/.exec(m);
    const minM = /(?:每天|每日|一天)\D{0,4}(\d+)\s*分钟/.exec(m) || /(\d+)\s*分钟\s*\/?\s*天/.exec(m);
    let goal = explicitTopic || cleanTopic(m.replace(/请|帮我|给我|制定|做|生成|一个|一份|关于|的|学习计划|计划|规划|安排|每天|每日|分钟|天|零基础|有基础/g, '').replace(/\d+/g, ''));
    if (!goal || goal === '学习') goal = context.goal || '高效学习';
    return {
      name: 'make_study_plan',
      args: {
        goal: goal.slice(0, 40) || '高效学习',
        days: daysM ? parseNumber(daysM[1]) || 14 : 14,
        minutes_per_day: minM ? Number(minM[1]) || 60 : 60,
        level: /零基础/.test(m) ? '零基础' : '',
      },
    };
  }
  return null;
}
function buildLocalToolResult(intent) {
  const qc = window.QixueContent;
  const args = intent.args || {};
  if (intent.name === 'make_study_plan') return qc.buildPlan(args);
  if (intent.name === 'make_quiz') {
    const topic = String(args.topic || '综合知识').slice(0, 60) || '综合知识';
    const count = clamp(args.count ?? 4, 3, 5);
    const qs = qc.pickFallbackQuiz(topic, count);
    return { id: uid('quiz'), topic, difficulty: args.difficulty || '中等', createdAt: Date.now(), questions: qs.map((q, i) => ({ ...q, id: `q${i + 1}` })) };
  }
  const topic = String(args.topic || '核心知识点').slice(0, 60) || '核心知识点';
  const count = clamp(args.count ?? 6, 4, 8);
  const cards = qc.pickFallbackCards(topic, count);
  return { id: uid('deck'), name: `${topic} · 闪卡`, topic, createdAt: Date.now(), cards: cards.map((c, i) => ({ ...c, id: `c${i + 1}`, box: 0, due: Date.now(), lapses: 0 })) };
}
function localAgent(text) {
  const qc = window.QixueContent;
  const m = String(text || '');
  const context = buildContext();
  if (!qc) {
    return { ok: true, engine: 'local', reply: '本地智能引擎还没有加载完成，请刷新页面后再试一次。', trace: ['本地引擎'], tool: null };
  }
  const intent = localIntent(m, context);
  if (intent) {
    const result = buildLocalToolResult(intent);
    const reply = intent.name === 'make_study_plan' ? qc.fallbackReplyForPlan(result)
      : intent.name === 'make_quiz' ? qc.fallbackReplyForQuiz(result.topic, result.questions.length)
      : qc.fallbackReplyForCards(result.topic, result.cards.length);
    const label = { make_study_plan: '学习计划', make_quiz: '测验题', make_flashcards: '闪卡' }[intent.name];
    return {
      ok: true, engine: 'local', reply,
      trace: ['理解你的需求', `调用工具 · ${intent.name}`, `生成${label}`, '整理回答'],
      tool: { name: intent.name, result },
    };
  }
  return { ok: true, engine: 'local', reply: qc.fallbackChat(m, context), trace: ['本地知识引擎', '匹配知识要点', '生成回答'], tool: null };
}

/* ------------------------------ 事件 ------------------------------ */
function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const prevent = () => { e.preventDefault(); e.stopPropagation(); };
  switch (act) {
    case 'nav': prevent(); openView(el.dataset.view); break;
    case 'suggest': prevent(); if (!ui.sending) sendMessage(el.dataset.text); break;
    case 'open-plan': prevent(); openView('plan'); break;
    case 'open-quiz': prevent(); startQuiz(el.dataset.id); break;
    case 'open-deck': prevent(); startDeck(el.dataset.id); break;
    case 'plan-toggle': prevent(); handlePlanToggle(el.dataset.task); break;
    case 'plan-delete': prevent(); handlePlanDelete(); break;
    case 'quiz-exit': prevent(); ui.quiz = null; render(); break;
    case 'quiz-choose': prevent(); handleQuizChoose(Number(el.dataset.opt)); break;
    case 'quiz-confirm': prevent(); handleQuizConfirm(); break;
    case 'quiz-next': prevent(); handleQuizNext(); break;
    case 'quiz-retry': prevent(); if (ui.quiz) startQuiz(ui.quiz.quizId); break;
    case 'quiz-delete': prevent(); handleQuizDelete(el.dataset.id); break;
    case 'cards-exit': prevent(); ui.deck = null; render(); break;
    case 'card-flip': prevent(); handleCardFlip(el); break;
    case 'card-rate': prevent(); handleCardRate(Number(el.dataset.rate)); break;
    case 'deck-delete': prevent(); handleDeckDelete(el.dataset.id); break;
    case 'mistake-redo': prevent(); ui.redo = { id: el.dataset.id, selected: null, locked: false, correct: false }; render(); break;
    case 'redo-choose': prevent(); if (ui.redo && !ui.redo.locked) { ui.redo.selected = Number(el.dataset.opt); render(); } break;
    case 'redo-confirm': prevent(); handleRedoConfirm(); break;
    case 'redo-close': prevent(); ui.redo = null; render(); break;
    case 'mistake-delete': prevent(); handleMistakeDelete(el.dataset.id); break;
    case 'focus-preset': prevent(); handleFocusPreset(el.dataset); break;
    case 'focus-toggle': prevent(); handleFocusToggle(); break;
    case 'focus-reset': prevent(); handleFocusReset(); break;
    case 'copy-link': prevent(); handleCopyLink(); break;
    case 'profile-save': prevent(); handleProfileSave(); break;
    case 'reset-data': prevent(); handleResetData(); break;
    default: break;
  }
}
function onSubmit(e) {
  if (e.target && e.target.id === 'chatForm') {
    e.preventDefault();
    const input = $('#chatInput');
    const text = input ? input.value.trim() : '';
    if (text && !ui.sending) sendMessage(text);
  }
}
let taskTimer = null;
function onInput(e) {
  const t = e.target;
  if (!t) return;
  if (t.id === 'chatInput') { ui.draft = t.value; autoGrow(t); }
  if (t.id === 'focusTask') {
    state.focus.task = t.value.slice(0, 60);
    clearTimeout(taskTimer);
    taskTimer = setTimeout(() => persist(), 400);
  }
}
function onKeydown(e) {
  const t = e.target;
  if (t && t.id === 'chatInput' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!ui.sending && t.value.trim()) sendMessage(t.value);
  }
  if (t && t.dataset && t.dataset.act === 'card-flip' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    handleCardFlip(t);
  }
}

/* ------------------------------ 启动 ------------------------------ */
function tick() {
  const f = state.focus;
  if (!f.running || !f.endAt) return;
  const left = f.endAt - Date.now();
  if (left <= 0) { completeFocus(); return; }
  f.remainingMs = left;
  updateFocusDom();
}
function init() {
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', onKeydown);
  render();
  checkHealth();
  setInterval(tick, 250);
  setInterval(checkHealth, 60000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
