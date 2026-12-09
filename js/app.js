import { AREAS, areaOf, uid, dayKey, todayISO, addDays, D, evaluateGoal, xpFor, level, layoutBlocks, isActive, isDone, streak,
  say, COACHES, FIRST7, first7Unlocked, makeSummary, encodeSummary, allHabits, suggestMilestones } from './logic.js';
import { S, save, replaceState } from './store.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PALETTE = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6'];
const HOUR = 64, DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const ui = { modal: null, onb: 0, ideas: [], scrolled: false };
const fmtMin = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmtDate = iso => D(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const coachName = () => COACHES[S.coach]?.name || 'Coach';
const findBlock = id => S.blocks.find(b => b.id === id);
const findGoal = id => S.goals.find(g => g.id === id);

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('popover', 'manual'); t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.append(t); try { t.showPopover(); } catch { /* older browsers */ } setTimeout(() => t.remove(), 3500);
}
function notify(title, body) {
  toast(`${title}: ${body}`);
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body, icon: 'icon.svg' });
}

// ---------- SVG bits ----------
function stickman(lv, color) {
  const arm = lv >= 3 ? -22 : 22;
  return `<svg viewBox="0 0 100 160" class="stick" role="img" aria-label="Level ${lv} avatar">
  ${lv >= 4 ? `<polygon points="50,52 28,122 72,122" fill="${color}" opacity=".3"/>` : ''}
  <g stroke="${color}" stroke-width="${3 + Math.min(lv, 5) * 0.8}" stroke-linecap="round" fill="none">
   <circle cx="50" cy="28" r="14"/><line x1="50" y1="42" x2="50" y2="100"/>
   <line x1="50" y1="56" x2="16" y2="${56 + arm}"/><line x1="50" y1="56" x2="84" y2="${56 + arm}"/>
   <line x1="50" y1="100" x2="26" y2="152"/><line x1="50" y1="100" x2="74" y2="152"/></g>
  ${lv >= 2 ? '<line x1="36" y1="26" x2="64" y2="26" stroke="#ef4444" stroke-width="3"/>' : ''}
  ${lv >= 5 ? '<polygon points="36,14 40,2 50,10 60,2 64,14" fill="#facc15"/>' : ''}</svg>`;
}
function chart(g) {
  const W = 600, H = 220, P = 36, s = D(g.start).getTime(), e = D(g.end).getTime();
  const pts = g.checkpoints.filter(c => c.logged != null).map(c => ({ x: new Date(c.loggedAt || D(c.due)).getTime(), y: c.logged })).sort((a, b) => a.x - b.x);
  const ys = [g.baseline, g.target, ...pts.map(p => p.y)], lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo || 1) * 0.12;
  const X = t => P + Math.min(Math.max((t - s) / (e - s || 1), 0), 1) * (W - 2 * P);
  const Y = v => H - P - (v - (lo - pad)) / ((hi + pad) - (lo - pad)) * (H - 2 * P);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress chart for ${esc(g.title)}">
   <line x1="${P}" x2="${W - P}" y1="${Y(g.target)}" y2="${Y(g.target)}" stroke="var(--ok)" stroke-dasharray="5 4"/>
   <text x="${W - P}" y="${Y(g.target) - 5}" text-anchor="end" font-size="11" fill="var(--ok)">Target ${g.target} ${esc(g.unit)}</text>
   <line x1="${X(s)}" y1="${Y(g.baseline)}" x2="${X(e)}" y2="${Y(g.target)}" stroke="var(--mute)" stroke-dasharray="3 4"/>
   ${path ? `<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="3"/>` : ''}
   ${pts.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" fill="var(--acc)"/>`).join('')}
   <text x="${P}" y="${H - 8}" font-size="11" fill="var(--mute)">${fmtDate(g.start)}</text>
   <text x="${W - P}" y="${H - 8}" font-size="11" fill="var(--mute)" text-anchor="end">${fmtDate(g.end)}</text></svg>`;
}
function grid() {
  const counts = {}; allHabits(S).forEach(h => h.done.forEach(d => { counts[d] = (counts[d] || 0) + 1; }));
  const max = Math.max(1, ...Object.values(counts)), weeks = 20, today = new Date(), idx = today.getDay(); let cells = '';
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const off = (weeks - 1 - w) * 7 + (idx - d);
    if (off < 0) { cells += '<i class="void"></i>'; continue; }
    const dt = new Date(today); dt.setDate(dt.getDate() - off); const c = counts[dayKey(dt)] || 0;
    cells += `<i title="${dayKey(dt)}: ${c}" style="${c ? `background:color-mix(in srgb,var(--ok) ${30 + 70 * c / max}%,transparent)` : ''}"></i>`;
  }
  return `<div class="grid" role="img" aria-label="Habit completions, last ${weeks} weeks">${cells}</div>`;
}
const ring = pct => `<svg class="ring" viewBox="0 0 36 36" role="img" aria-label="${pct}% done"><circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--line)" stroke-width="3"/>
  <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--ok)" stroke-width="3" stroke-dasharray="${pct} 100" stroke-linecap="round" transform="rotate(-90 18 18)"/>
  <text x="18" y="21" text-anchor="middle" font-size="8" font-weight="700" fill="var(--ink)">${pct}%</text></svg>`;

// ---------- Views ----------
function first7Card() {
  const un = first7Unlocked(S.install), card = FIRST7.find(c => c.day <= un && !S.first7.includes(c.day));
  if (!card) return '';
  const line = say(S.coach, 'unlock', card.day);
  return `<div class="card"><div class="mini">First 7 days · Day ${card.day}</div><strong>${esc(card.title)}</strong><div>${esc(card.action)}</div>
   ${line ? `<div class="mini"><em>${esc(line)}</em></div>` : ''}<button class="btn small" style="margin-top:8px" data-act="first7Done" data-a="${card.day}">Mark done</button></div>`;
}
function timeline() {
  const wd = new Date().getDay(), placed = layoutBlocks(S.blocks.filter(b => b.days.includes(wd)));
  const hours = [...Array(24)].map((_, h) => `<div class="hr" style="top:${h * HOUR}px"><span>${String(h).padStart(2, '0')}:00</span><i></i></div>`).join('');
  const blocks = placed.map(({ b, col, cols }) => {
    const open = b.tasks.length ? `${b.tasks.filter(t => t.steps.length && t.steps.every(s => s.done)).length}/${b.tasks.length} tasks` : '';
    return `<button class="blk" style="--c:${b.color};top:${b.start / 60 * HOUR}px;height:${Math.max((b.end - b.start) / 60 * HOUR - 2, 28)}px;left:calc(50px + (100% - 50px) * ${col} / ${cols});width:calc((100% - 50px) / ${cols} - 3px)" data-act="openBlock" data-a="${b.id}">
     <b>${esc(b.name)}</b>${open}</button>`;
  }).join('');
  const n = new Date(), now = (n.getHours() * 60 + n.getMinutes()) / 60 * HOUR;
  return `<div class="tl">${hours}${blocks}<div class="now" style="top:${now}px"></div></div>`;
}
const views = {
  today: () => `<div class="top"><div><h1>Today</h1><p class="sub">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
    <button class="btn" data-act="addBlock">Add block</button></div>${first7Card()}
    <div class="row"><button class="btn ghost small" data-act="review" data-a="daily">1-min review</button><button class="btn ghost small" data-act="review" data-a="weekly">Weekly review</button><button class="btn ghost small" data-act="review" data-a="quarterly">Quarterly review</button></div>
    ${S.blocks.length ? '' : '<div class="card" style="margin-top:12px">No blocks yet. Add one for deep work, a workout, anything you want to protect.</div>'}${timeline()}`,
  plan() {
    const sections = AREAS.map(a => {
      const gs = S.goals.filter(g => g.area === a.id); if (!gs.length) return '';
      return `<h3>${a.icon} ${a.title}</h3>${gs.map(g => { const st = evaluateGoal(g);
        return `<button class="card" style="width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer" data-act="openGoal" data-a="${g.id}">
         <div class="row" style="justify-content:space-between"><strong>${g.isMisogi ? '⭐ ' : ''}${esc(g.title)}</strong><span class="tag ${st.health}">${st.label}</span></div>
         <div class="mini">${esc(st.why)}</div></button>`; }).join('')}`;
    }).join('');
    return `<div class="top"><h1>Plan</h1><div class="row"><button class="btn ghost" data-act="misogi">Misogi</button><button class="btn" data-act="addGoal">Add goal</button></div></div>
      ${sections || '<div class="card">No goals yet. Add your first one.</div>'}`;
  },
  insights() {
    const av = AREAS.map(a => { const xp = xpFor(a.id, S), lv = level(xp);
      return `<div class="card av">${stickman(lv, a.color)}<div><strong>${a.icon} ${a.title}</strong></div><div class="mini">Lv ${lv} · ${xp} XP</div></div>`; }).join('');
    const num = S.goals.filter(g => g.target !== g.baseline).map(g => `<h3>${esc(g.title)}</h3><div class="card">${chart(g)}</div>`).join('');
    return `<div class="top"><h1>Insights</h1></div><div class="avatars">${av}</div><h3>Habit activity</h3><div class="card">${grid()}</div>${num}
      <h3>Accountability partner</h3><div class="card"><p class="mini">Sends a read-only weekly link. Your friend needs no account and no app.</p><button class="btn" data-act="share">Share weekly summary</button></div>`;
  },
  settings: () => `<div class="top"><h1>Settings</h1></div>
    <div class="card"><h3 style="margin-top:0">Coach</h3>${Object.entries(COACHES).map(([id, c]) => `<label class="pick"><input type="radio" name="coach" ${S.coach === id ? 'checked' : ''} data-act="setCoach" data-a="${id}"><span><strong>${c.name}</strong><br><span class="mini">${c.blurb}</span></span></label>`).join('')}</div>
    <form class="card" data-form="settings"><label class="f">Units<select name="units"><option value="metric" ${S.units === 'metric' ? 'selected' : ''}>Metric (kg, km)</option><option value="imperial" ${S.units === 'imperial' ? 'selected' : ''}>Imperial (lbs, mi)</option></select></label>
     <label class="f">Currency code<input name="currency" value="${esc(S.currency)}" maxlength="3"></label>
     <label class="f">Daily review time<input type="time" name="daily" value="${S.times.daily}"></label>
     <label class="f">Weekly review time (Sundays)<input type="time" name="weekly" value="${S.times.weekly}"></label>
     <label class="f">Anthropic API key (optional, for milestone ideas)<input type="password" name="llmKey" value="${esc(S.llmKey)}" autocomplete="off"></label>
     <p class="mini">The key stays in this browser's localStorage and is sent only to api.anthropic.com. Use a throwaway key with a spend limit.</p><button class="btn">Save settings</button></form>
    <div class="card"><h3 style="margin-top:0">Reminders</h3><p class="mini">Reminders fire while Resolute is open in a tab or installed as an app. Browsers can't schedule alerts for a closed page without a push server.</p>
     <button class="btn" data-act="askNotif">Enable notifications</button></div>
    <div class="card"><h3 style="margin-top:0">Your data</h3><div class="row"><button class="btn ghost" data-act="export">Export JSON</button><label class="btn ghost">Import JSON<input type="file" accept="application/json" data-act="import" hidden></label><button class="btn ghost" data-act="reset">Erase everything</button></div></div>`,
  quick() {
    const hs = allHabits(S).filter(h => isActive(h)), done = hs.filter(h => isDone(h)).length, pct = hs.length ? Math.round(done * 100 / hs.length) : 0;
    const n = new Date(), m = n.getHours() * 60 + n.getMinutes();
    const next = S.blocks.filter(b => b.days.includes(n.getDay()) && b.start > m).sort((a, b) => a.start - b.start)[0];
    return `<div class="top"><h1>Quick view</h1></div><div class="card center">${ring(pct)}<div class="mini">Next: ${next ? `${esc(next.name)} at ${fmtMin(next.start)}` : 'nothing else today'}</div></div>
      <div class="card">${hs.map(h => `<div class="line"><button class="chk ${isDone(h) ? 'on' : ''}" data-act="toggleHabitById" data-a="${h.id}" aria-label="${esc(h.title)}">${isDone(h) ? '✓' : ''}</button><span class="grow">${esc(h.title)}</span><span class="tag">${streak(h)}d streak</span></div>`).join('') || '<p class="mini">No active habits yet.</p>'}</div>
      <p class="mini center">Add this page to your phone's home screen for a one-tap habit check-off.</p>`;
  },
};
const tabbar = route => `<nav class="tabs" aria-label="Main">${[['today', 'Today'], ['plan', 'Plan'], ['insights', 'Insights'], ['quick', 'Quick'], ['settings', 'Settings']]
  .map(([r, t]) => `<a href="#${r}" ${route === r ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;

// ---------- Onboarding ----------
function onboarding() {
  const step = ui.onb;
  const body = [
    () => `<h1>Welcome to Resolute</h1><p class="sub">Pick a coach. You can change it any time.</p>${Object.entries(COACHES).map(([id, c]) => `<label class="pick"><input type="radio" name="coach" ${S.coach === id ? 'checked' : ''} data-act="setCoach" data-a="${id}"><span><strong>${c.name}</strong><br><span class="mini">${c.blurb}</span></span></label>`).join('')}
      <button class="btn" data-act="onb" data-a="1">Continue</button>`,
    () => `<h1>Your goals</h1><p class="sub">Add the goals you're considering. Next you'll pick one to define the year.</p>
      ${S.goals.map(g => `<div class="card">${esc(g.title)} <span class="tag">${areaOf(g.area).title}</span></div>`).join('')}
      <div class="row"><button class="btn ghost" data-act="addGoal">Add a goal</button><button class="btn" data-act="onb" data-a="2" ${S.goals.length ? '' : 'disabled'}>Next</button></div>`,
    () => `<h1>Choose your Misogi</h1>${misogiList()}<button class="btn" data-act="onb" data-a="3" ${S.goals.some(g => g.isMisogi) ? '' : 'disabled'}>Lock in my Misogi</button>`,
    () => `<h1>Stay on track</h1><p class="sub">Allow notifications so Resolute can alert you before blocks and when a habit is still open.</p>
      <div class="row"><button class="btn" data-act="finishOnb" data-a="ask">Enable and start</button><button class="btn ghost" data-act="finishOnb">Skip</button></div>`,
  ][step]();
  return `<main>${body}</main>`;
}
const misogiList = () => `<p class="sub">A Misogi is one hard, defining challenge for the year. Pick the one you'd be proud of.</p>${S.goals.map(g =>
  `<label class="pick"><input type="radio" name="misogi" ${g.isMisogi ? 'checked' : ''} data-act="setMisogi" data-a="${g.id}"><span><strong>${esc(g.title)}</strong><br><span class="mini">${areaOf(g.area).title}</span></span></label>`).join('') || '<p class="mini">Add a goal first.</p>'}`;

// ---------- Modals ----------
function blockModal(b) {
  return `<h2>${esc(b.name)}</h2><p class="sub">${fmtMin(b.start)} to ${fmtMin(b.end)}</p>
  <h3>Top priorities</h3>${b.priorities.map((p, i) => `<div class="line"><span class="grow">⚑ ${esc(p)}</span><button class="x" data-act="delPriority" data-a="${b.id}" data-b="${i}" aria-label="Remove">✕</button></div>`).join('')}
  <form class="row" data-form="addPriority" data-a="${b.id}"><input name="t" placeholder="Add a priority" required><button class="btn small">Add</button></form>
  <h3>Habits</h3>${b.habits.map(h => { const act = isActive(h);
    return `<div class="line"><button class="chk ${isDone(h) ? 'on' : ''}" data-act="toggleHabit" data-a="${b.id}" data-b="${h.id}" ${act ? '' : 'disabled'} aria-label="${esc(h.title)}">${isDone(h) ? '✓' : ''}</button>
     <span class="grow">${esc(h.title)} ${act ? '' : `<span class="mini">Starts ${fmtDate(h.start)}</span>`}</span><button class="x" data-act="delHabit" data-a="${b.id}" data-b="${h.id}" aria-label="Delete habit">✕</button></div>`; }).join('')}
  <form class="row" data-form="addHabit" data-a="${b.id}"><input name="t" placeholder="New habit" required><select name="area">${AREAS.map(a => `<option value="${a.id}">${a.title}</option>`).join('')}</select><input type="date" name="start" value="${todayISO()}" aria-label="Start date"><button class="btn small">Add</button></form>
  <h3>Tasks</h3>${b.tasks.map(t => `<details><summary>${esc(t.title)} <span class="mini">${t.steps.filter(s => s.done).length}/${t.steps.length} completed</span></summary>
    ${t.steps.map((s, i) => `<label class="line"><input type="checkbox" ${s.done ? 'checked' : ''} data-act="toggleStep" data-a="${b.id}" data-b="${t.id}" data-c="${i}"> ${esc(s.t)}</label>`).join('')}
    <form class="row" data-form="setReminder" data-a="${b.id}" data-b="${t.id}"><input type="datetime-local" name="r" value="${t.reminder || ''}" aria-label="Reminder"><button class="btn small ghost">Set reminder</button><button type="button" class="btn small ghost" data-act="delTask" data-a="${b.id}" data-b="${t.id}">Delete</button></form></details>`).join('')}
  <form data-form="addTask" data-a="${b.id}"><div class="row"><input name="t" placeholder="New task" required></div><div class="row" style="margin-top:6px"><input name="steps" placeholder="Steps, comma separated"><button class="btn small">Add task</button></div></form>
  <div style="margin-top:18px"><button class="btn ghost small" data-act="delBlock" data-a="${b.id}">Delete block</button></div>`;
}
function addBlockModal() {
  return `<h2>New block</h2><form data-form="addBlock"><label class="f">Name (duplicates are fine)<input name="name" required placeholder="Deep Work"></label>
   <div class="row">${PALETTE.map((c, i) => `<label><input type="radio" name="color" value="${c}" ${i ? '' : 'checked'}><span style="display:inline-block;width:20px;height:20px;border-radius:50%;background:${c};vertical-align:middle"></span></label>`).join('')}</div>
   <div class="row"><label class="f">Start<input type="time" name="start" value="09:00" required></label><label class="f">End<input type="time" name="end" value="10:00" required></label></div>
   <div class="row">${DAYS.map((d, i) => `<label><input type="checkbox" name="day" value="${i}" checked> ${d}</label>`).join('')}</div><br><button class="btn">Save block</button></form>`;
}
function goalFormModal() {
  const t = todayISO();
  return `<h2>New goal</h2><form data-form="addGoal"><label class="f">Title<input name="title" required placeholder="Run a 10K"></label>
   <label class="f">Life area<select name="area">${AREAS.map(a => `<option value="${a.id}">${a.title}</option>`).join('')}</select></label>
   <div class="row"><label class="f">Unit<input name="unit" placeholder="kg, lbs, ${esc(S.currency)}, books"></label><label class="f">Baseline<input name="baseline" type="number" step="any" value="0"></label><label class="f">Target<input name="target" type="number" step="any" value="0"></label></div>
   <div class="row"><label class="f">Start<input type="date" name="start" value="${t}" required></label><label class="f">End<input type="date" name="end" value="${addDays(t, 365)}" required></label></div>
   ${S.llmKey ? `<button type="button" class="btn ghost small" data-act="suggest">Suggest milestones with AI</button><div id="ideas" class="mini"></div>` : '<p class="mini">Add an API key in Settings to get AI milestone ideas.</p>'}
   <br><button class="btn">Save goal</button></form>`;
}
function goalModal(g) {
  const st = evaluateGoal(g), numeric = g.target !== g.baseline;
  return `<h2>${g.isMisogi ? '⭐ ' : ''}${esc(g.title)}</h2><span class="tag ${st.health}">${st.label}</span><p>${esc(st.why)}</p>
  ${numeric ? `<div class="card">${chart(g)}</div><form class="row" data-form="logValue" data-a="${g.id}"><input name="v" type="number" step="any" required placeholder="Today's value (${esc(g.unit)})"><button class="btn small">Log</button></form>` : ''}
  <h3>Checkpoints</h3>${g.checkpoints.sort((a, b) => a.due.localeCompare(b.due)).map(c => `<label class="line"><input type="checkbox" ${c.done ? 'checked' : ''} data-act="toggleCp" data-a="${g.id}" data-b="${c.id}"><span class="grow">${esc(c.title)}</span><span class="mini">${fmtDate(c.due)}${c.logged != null ? ` · ${c.logged}` : ''}</span></label>`).join('') || '<p class="mini">None yet.</p>'}
  <form class="row" data-form="addCp" data-a="${g.id}"><input name="t" placeholder="New checkpoint" required><input type="date" name="due" value="${addDays(todayISO(), 30)}"><button class="btn small">Add</button></form>
  <h3>Chapters</h3>${g.chapters.sort((a, b) => a.start.localeCompare(b.start)).map(c => `<div class="line"><span class="grow"><strong>${esc(c.title)}</strong> <span class="mini">${fmtDate(c.start)} to ${fmtDate(c.end)}</span></span><button class="x" data-act="delChapter" data-a="${g.id}" data-b="${c.id}" aria-label="Remove">✕</button></div>`).join('')}
  <form class="row" data-form="addChapter" data-a="${g.id}"><input name="t" placeholder="Chapter (e.g. Base building)" required><input type="date" name="s" value="${todayISO()}"><input type="date" name="e" value="${addDays(todayISO(), 14)}"><button class="btn small">Add</button></form>
  <div class="row" style="margin-top:18px"><button class="btn ghost small" data-act="setMisogi" data-a="${g.id}">Make this my Misogi</button><button class="btn ghost small" data-act="delGoal" data-a="${g.id}">Delete goal</button></div>`;
}
const REVIEWS = {
  daily: { title: '1-minute daily review', prompts: ["What's one win from today?", 'What got in the way?'] },
  weekly: { title: '5-minute weekly review', prompts: ['Biggest win this week?', 'What slipped, and why?', "What's the one change for next week?", 'Rate your week from 1 to 10.'] },
  quarterly: { title: 'Quarterly objective review', prompts: ['Which objectives still matter most?', 'What will you adjust or drop?', 'What is the focus for next quarter?'] },
};
function reviewSteps(kind) {
  const s = REVIEWS[kind].prompts.map((_, i) => ({ t: 'p', i }));
  if (kind === 'daily') s.push({ t: 'pick' }); if (kind === 'quarterly') s.unshift({ t: 'health' }); return s;
}
function reviewModal() {
  const m = ui.modal, steps = reviewSteps(m.kind), st = steps[m.step], last = m.step === steps.length - 1;
  let body = '';
  if (st.t === 'p') body = `<h3>${REVIEWS[m.kind].prompts[st.i]}</h3><textarea rows="5" data-ans="${st.i}" aria-label="Your answer">${esc(m.answers[st.i] || '')}</textarea>`;
  else if (st.t === 'pick') { const ts = S.blocks.flatMap(b => b.tasks.map(t => ({ t, b }))).filter(({ t }) => !(t.steps.length && t.steps.every(s => s.done)));
    body = `<h3>Pick your #1 task for tomorrow</h3>${ts.map(({ t, b }) => `<label class="pick"><input type="radio" name="pick" ${m.pick === t.id ? 'checked' : ''} data-act="pickTask" data-a="${t.id}"><span>${esc(t.title)}<br><span class="mini">${esc(b.name)}</span></span></label>`).join('') || '<p class="mini">No open tasks. Add one inside a block.</p>'}`; }
  else body = `<h3>Where each goal stands</h3>${S.goals.map(g => { const e = evaluateGoal(g); return `<div class="card"><div class="row" style="justify-content:space-between"><strong>${esc(g.title)}</strong><span class="tag ${e.health}">${e.label}</span></div><div class="mini">${esc(e.why)}</div></div>`; }).join('') || '<p class="mini">No goals yet.</p>'}`;
  return `<h2>${REVIEWS[m.kind].title}</h2><div class="bar" style="margin:8px 0"><i style="width:${(m.step + 1) / steps.length * 100}%"></i></div>${body}<br><button class="btn" data-act="reviewNext">${last ? 'Finish' : 'Next'}</button>`;
}
function modalHTML() {
  const m = ui.modal;
  if (m.type === 'block') { const b = findBlock(m.id); return b ? blockModal(b) : ''; }
  if (m.type === 'goal') { const g = findGoal(m.id); return g ? goalModal(g) : ''; }
  if (m.type === 'addBlock') return addBlockModal();
  if (m.type === 'addGoal') return goalFormModal();
  if (m.type === 'misogi') return `<h2>Choose your Misogi</h2>${misogiList()}<button class="btn" data-act="closeModal" ${S.goals.some(g => g.isMisogi) ? '' : 'disabled'}>Lock in</button>`;
  if (m.type === 'review') return reviewModal();
  return '';
}
function renderModal() {
  const dlg = $('#dlg');
  if (!ui.modal) { if (dlg.open) dlg.close(); return; }
  const sy = dlg.scrollTop; dlg.innerHTML = `<div class="sheet"><button class="x close" data-act="closeModal" aria-label="Close">✕</button>${modalHTML()}</div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = sy;
}
function render() {
  const sy = window.scrollY, app = $('#app');
  if (!S.onboarded) app.innerHTML = onboarding();
  else {
    let route = (location.hash || '#today').slice(1); if (!views[route]) route = 'today';
    app.innerHTML = `<main>${views[route]()}</main>${tabbar(route)}`;
    if (route === 'today' && !ui.scrolled) { ui.scrolled = true; window.scrollTo(0, Math.max(0, (new Date().getHours() - 2) * HOUR)); } else window.scrollTo(0, sy);
  }
  renderModal();
}

// ---------- Actions ----------
const upd = (fn) => { fn(); save(); render(); };
const acts = {
  openBlock: d => { ui.modal = { type: 'block', id: d.a }; renderModal(); },
  openGoal: d => { ui.modal = { type: 'goal', id: d.a }; renderModal(); },
  addBlock: () => { ui.modal = { type: 'addBlock' }; renderModal(); },
  addGoal: () => { ui.ideas = []; ui.modal = { type: 'addGoal' }; renderModal(); },
  misogi: () => { ui.modal = { type: 'misogi' }; renderModal(); },
  closeModal: () => { ui.modal = null; render(); },
  review: d => { ui.modal = { type: 'review', kind: d.a, step: 0, answers: [], pick: null }; renderModal(); },
  reviewNext() {
    const m = ui.modal, steps = reviewSteps(m.kind);
    if (m.step < steps.length - 1) { m.step++; renderModal(); return; }
    upd(() => {
      S.reviews.push({ kind: m.kind, date: todayISO(), answers: m.answers });
      if (m.kind === 'daily' && m.pick) S.blocks.forEach(b => b.tasks.forEach(t => { t.tomorrowTop = t.id === m.pick; }));
      ui.modal = null; if (!S.first7.includes(6) && m.kind === 'daily') S.first7.push(6);
    });
    toast('Review saved.');
  },
  pickTask: d => { ui.modal.pick = d.a; },
  onb: d => { ui.onb = +d.a; render(); },
  finishOnb: async d => { if (d.a === 'ask' && 'Notification' in window) { try { await Notification.requestPermission(); } catch { /* ignore */ } }
    upd(() => { S.onboarded = true; S.install = todayISO(); if (S.goals.some(g => g.isMisogi)) S.first7.push(1); }); },
  first7Done: d => upd(() => { S.first7.push(+d.a); }),
  setCoach: d => upd(() => { S.coach = d.a; }),
  setMisogi: d => upd(() => { S.goals.forEach(g => { g.isMisogi = g.id === d.a; }); if (!S.first7.includes(1)) S.first7.push(1); }),
  toggleHabit: d => toggleHabit(findBlock(d.a)?.habits.find(h => h.id === d.b)),
  toggleHabitById: d => toggleHabit(allHabits(S).find(h => h.id === d.a)),
  delHabit: d => upd(() => { const b = findBlock(d.a); b.habits = b.habits.filter(h => h.id !== d.b); }),
  delPriority: d => upd(() => findBlock(d.a).priorities.splice(+d.b, 1)),
  toggleStep: d => upd(() => { const s = findBlock(d.a).tasks.find(t => t.id === d.b).steps[+d.c]; s.done = !s.done; }),
  delTask: d => upd(() => { const b = findBlock(d.a); b.tasks = b.tasks.filter(t => t.id !== d.b); }),
  delBlock: d => { if (confirm('Delete this block?')) upd(() => { S.blocks = S.blocks.filter(b => b.id !== d.a); ui.modal = null; }); },
  delGoal: d => { if (confirm('Delete this goal?')) upd(() => { S.goals = S.goals.filter(g => g.id !== d.a); ui.modal = null; }); },
  toggleCp: d => upd(() => { const c = findGoal(d.a).checkpoints.find(c => c.id === d.b); c.done = !c.done; }),
  delChapter: d => upd(() => { const g = findGoal(d.a); g.chapters = g.chapters.filter(c => c.id !== d.b); }),
  askNotif: async () => { if (!('Notification' in window)) return toast('This browser has no notification support.');
    const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Notifications enabled.' : 'Notifications are blocked in browser settings.'); },
  async suggest(d, el) {
    const f = el.closest('form'), v = new FormData(f), box = $('#ideas'); box.textContent = 'Thinking...';
    try {
      ui.ideas = await suggestMilestones({ key: S.llmKey, area: v.get('area'), title: v.get('title'), unit: v.get('unit'), baseline: v.get('baseline'), target: v.get('target'), units: S.units });
      box.innerHTML = ui.ideas.map((i, n) => `<label class="line"><input type="checkbox" name="idea" value="${n}" checked> ${esc(i.title)} <span class="mini">(week ${+i.weekOffset})</span></label>`).join('');
    } catch (err) { box.innerHTML = `<span class="err">Couldn't get ideas: ${esc(err.message)}</span>`; }
  },
  share: async () => {
    const s = makeSummary(S), url = new URL('share.html', location.href); url.hash = encodeSummary(s);
    const text = `Resolute weekly update (${s.weekOf}): Misogi "${s.misogi || 'not set'}" is ${s.status}. Habits ${s.done}/${s.possible}.`;
    if (!S.first7.includes(7)) { S.first7.push(7); save(); }
    if (navigator.share) { try { await navigator.share({ title: 'My weekly progress', text, url: url.href }); } catch { /* cancelled */ } }
    else { try { await navigator.clipboard.writeText(`${text} ${url.href}`); toast('Link copied. Send it to your partner.'); } catch { prompt('Copy this link:', url.href); } }
  },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); a.download = `resolute-${todayISO()}.json`; a.click(); },
  import: (d, el) => { const f = el.files[0]; if (!f) return; f.text().then(t => { try { replaceState(JSON.parse(t)); render(); toast('Imported.'); } catch { toast('That file is not valid Resolute JSON.'); } }); },
  reset: () => { if (confirm('Erase all goals, blocks and habits on this device?')) { replaceState({}); ui.onb = 0; ui.modal = null; render(); } },
};
function toggleHabit(h) {
  if (!h || !isActive(h)) return;
  const k = todayISO(), i = h.done.indexOf(k);
  upd(() => { if (i >= 0) h.done.splice(i, 1); else h.done.push(k); });
  if (i < 0 && !S.celebrated) { S.celebrated = true; save(); toast(say(S.coach, 'first') || 'First completion done.'); if (!S.first7.includes(3)) { S.first7.push(3); save(); } }
}
const forms = {
  addPriority: (f, d) => upd(() => findBlock(d.a).priorities.push(f.get('t').trim())),
  addHabit: (f, d) => upd(() => findBlock(d.a).habits.push({ id: uid(), title: f.get('t').trim(), area: f.get('area'), start: f.get('start') || todayISO(), done: [] })),
  addTask: (f, d) => upd(() => findBlock(d.a).tasks.push({ id: uid(), title: f.get('t').trim(), steps: f.get('steps').split(',').map(s => s.trim()).filter(Boolean).map(t => ({ t, done: false })), reminder: null, tomorrowTop: false })),
  setReminder: (f, d) => upd(() => { findBlock(d.a).tasks.find(t => t.id === d.b).reminder = f.get('r') || null; }),
  addBlock: f => upd(() => {
    const s = toMin(f.get('start')), e = Math.max(toMin(f.get('end')), s + 15);
    S.blocks.push({ id: uid(), name: f.get('name').trim(), color: f.get('color'), start: s, end: e, days: f.getAll('day').map(Number), priorities: [], habits: [], tasks: [] });
    ui.modal = null; if (!S.first7.includes(2)) S.first7.push(2);
  }),
  addGoal: f => upd(() => {
    const g = { id: uid(), title: f.get('title').trim(), area: f.get('area'), unit: f.get('unit').trim(), baseline: +f.get('baseline') || 0, target: +f.get('target') || 0, isMisogi: false, start: f.get('start'), end: f.get('end'), chapters: [], checkpoints: [] };
    f.getAll('idea').forEach(n => { const i = ui.ideas[+n]; if (i) g.checkpoints.push({ id: uid(), title: i.title, due: addDays(g.start, 7 * (+i.weekOffset || 0)), target: i.target ?? null, logged: null, loggedAt: null, done: false }); });
    S.goals.push(g); ui.modal = null; ui.ideas = [];
  }),
  logValue: (f, d) => upd(() => { findGoal(d.a).checkpoints.push({ id: uid(), title: 'Check-in', due: todayISO(), target: null, logged: +f.get('v'), loggedAt: new Date().toISOString(), done: true }); if (!S.first7.includes(4)) S.first7.push(4); }),
  addCp: (f, d) => upd(() => findGoal(d.a).checkpoints.push({ id: uid(), title: f.get('t').trim(), due: f.get('due'), target: null, logged: null, loggedAt: null, done: false })),
  addChapter: (f, d) => { if (f.get('e') < f.get('s')) return toast('Chapter must end after it starts.'); upd(() => findGoal(d.a).chapters.push({ id: uid(), title: f.get('t').trim(), start: f.get('s'), end: f.get('e') })); },
  settings: f => { upd(() => { S.units = f.get('units'); S.currency = (f.get('currency') || 'USD').toUpperCase(); S.times = { daily: f.get('daily'), weekly: f.get('weekly') }; S.llmKey = f.get('llmKey').trim(); }); toast('Saved.'); },
};

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && el.tagName !== 'INPUT' || el?.type === 'checkbox' || el?.type === 'radio') acts[el.dataset.act]?.(el.dataset, el, e); });
document.addEventListener('change', e => { if (e.target.dataset.act === 'import') acts.import(e.target.dataset, e.target); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; forms[f.dataset.form]?.(new FormData(f), f.dataset); });
document.addEventListener('input', e => { if (e.target.dataset.ans != null && ui.modal?.type === 'review') ui.modal.answers[+e.target.dataset.ans] = e.target.value; });
$('#dlg').addEventListener('click', e => { if (e.target === e.currentTarget) acts.closeModal(); });
$('#dlg').addEventListener('close', () => { if (ui.modal) { ui.modal = null; render(); } });
window.addEventListener('hashchange', render);

// ---------- Reminder scheduler (runs while the page is open) ----------
function tick() {
  if (!S.onboarded) return;
  const now = new Date(), key = dayKey(now), mins = now.getHours() * 60 + now.getMinutes(), wd = now.getDay();
  Object.keys(S.notified).forEach(k => { if (!k.startsWith(key)) delete S.notified[k]; });
  const once = (id, fn) => { const k = `${key}:${id}`; if (!S.notified[k]) { S.notified[k] = 1; save(); fn(); } };
  const within = t => mins >= t && mins < t + 5;
  S.blocks.forEach(b => {
    if (b.days.includes(wd) && within(Math.max(0, b.start - 10)) && mins < b.start) once('b' + b.id, () => notify(b.name, say(S.coach, 'pre', b.name) || `${b.name} starts soon`));
    b.tasks.forEach(t => { if (t.reminder && new Date(t.reminder) <= now && now - new Date(t.reminder) < 36e5) once('t' + t.id, () => notify('Task reminder', t.title)); });
  });
  if (within(toMin(S.times.daily))) once('daily', () => notify('Daily review', "One minute. Pick tomorrow's #1."));
  if (wd === 0 && within(toMin(S.times.weekly))) once('weekly', () => notify('Weekly review', say(S.coach, 'weekly') || 'Weekly review is ready.'));
  if (within(20 * 60)) allHabits(S).filter(h => isActive(h) && !isDone(h)).forEach(h => once('n' + h.id, () => notify('Habit check', say(S.coach, 'missed', h.title) || `${h.title} isn't logged yet.`)));
}
setInterval(tick, 20000); tick();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
