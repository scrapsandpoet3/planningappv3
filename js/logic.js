// Pure logic: no DOM, easy to unit test.
export const AREAS = [
  { id: 'career', title: 'Career', color: '#6366f1', icon: '💼' },
  { id: 'health', title: 'Health', color: '#22c55e', icon: '❤️' },
  { id: 'knowledge', title: 'Knowledge', color: '#f59e0b', icon: '📚' },
  { id: 'relationships', title: 'Relationships', color: '#ec4899', icon: '🤝' },
];
export const areaOf = id => AREAS.find(a => a.id === id) || AREAS[0];
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const dayKey = d => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const todayISO = () => dayKey(new Date());
export const D = iso => new Date(iso + 'T00:00:00');
export const addDays = (iso, n) => { const d = D(iso); d.setDate(d.getDate() + n); return dayKey(d); };
const f1 = v => String(Math.round(v * 10) / 10);

// ---------- Habits ----------
export const isActive = (h, d = new Date()) => dayKey(d) >= h.start;       // future start dates supported
export const isDone = (h, d = new Date()) => h.done.includes(dayKey(d));
export const allHabits = S => S.blocks.flatMap(b => b.habits);
export function streak(h) {
  let n = 0; const d = new Date();
  if (!isDone(h, d)) d.setDate(d.getDate() - 1);
  while (isDone(h, d)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- Goal health ----------
export function evaluateGoal(g, now = new Date()) {
  const s = D(g.start), e = D(g.end), total = Math.max(e - s, 1);
  let expected = Math.min(Math.max((now - s) / total, 0), 1), actual = 0, detail = '';
  const logs = g.checkpoints.filter(c => c.logged != null)
    .map(c => ({ t: new Date(c.loggedAt || D(c.due)), v: c.logged })).sort((a, b) => a.t - b.t);
  const numeric = g.target !== g.baseline;
  if (numeric) {
    const latest = logs.length ? logs[logs.length - 1].v : g.baseline, span = g.target - g.baseline;
    actual = Math.min(Math.max((latest - g.baseline) / span, 0), 1);
    detail = `You're at ${f1(latest)} ${g.unit}; the plan says ${f1(g.baseline + span * expected)} ${g.unit} by now.`;
  } else {
    const cps = g.checkpoints, due = cps.filter(c => D(c.due) <= now).length, done = cps.filter(c => c.done).length;
    if (cps.length) { expected = due / cps.length; actual = done / cps.length; }
    detail = `${done} of ${cps.length} checkpoints done; ${due} were due by now.`;
  }
  const gap = actual - expected;
  let health = gap >= -0.05 ? 'on' : gap >= -0.2 ? 'risk' : 'off';
  let why = (gap >= -0.05 ? 'Ahead of or level with the plan. ' : `${Math.round(-gap * 100)} points behind the plan. `) + detail;
  if (numeric && logs.length) {
    const days = Math.floor((now - logs[logs.length - 1].t) / 864e5);
    if (days > 14) { why += ` No check-in for ${days} days.`; if (health === 'on') health = 'risk'; }
  }
  if (now > e && actual < 1) { health = 'off'; why = `Deadline passed at ${Math.round(actual * 100)}% of target.`; }
  if (now < s) { health = 'on'; why = `Starts ${s.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.`; }
  return { health, why, actual, expected, label: { on: 'On Track', risk: 'At Risk', off: 'Off Track' }[health] };
}

// ---------- XP / levels ----------
export function xpFor(area, S) {
  let x = 0;
  for (const b of S.blocks) for (const h of b.habits) if (h.area === area) x += h.done.length * 10;
  for (const g of S.goals) if (g.area === area) for (const c of g.checkpoints) { if (c.done) x += 25; if (c.logged != null) x += 15; }
  return x;
}
export const level = xp => Math.floor(Math.sqrt(Math.floor(xp / 40))) + 1;

// ---------- Timeline layout: overlapping blocks share width in columns ----------
export function layoutBlocks(blocks) {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end);
  const out = []; let cluster = [], colEnds = [], clusterEnd = 0;
  const flush = () => { const n = Math.max(colEnds.length, 1); cluster.forEach(([b, col]) => out.push({ b, col, cols: n })); cluster = []; colEnds = []; clusterEnd = 0; };
  for (const b of sorted) {
    if (cluster.length && b.start >= clusterEnd) flush();
    const i = colEnds.findIndex(end => end <= b.start);
    if (i >= 0) { colEnds[i] = b.end; cluster.push([b, i]); } else { colEnds.push(b.end); cluster.push([b, colEnds.length - 1]); }
    clusterEnd = Math.max(clusterEnd, b.end);
  }
  flush();
  return out;
}

// ---------- Coaches ----------
export const COACHES = {
  sgt: { name: 'Sgt. Steady', blurb: 'Direct, no excuses.', L: { pre: n => `${n} in 10. Move.`, first: () => "First one down. Don't stop.", missed: h => `${h} is still open. Fix it.`, weekly: () => 'Weekly review. Face the numbers.', unlock: d => `Day ${d} orders are in.` } },
  sage: { name: 'Sage Mara', blurb: 'Calm and reflective.', L: { pre: n => `A breath, then ${n} begins.`, first: () => 'A small start. Notice how it feels.', missed: h => `${h} is waiting, gently.`, weekly: () => 'Time to look back with kindness.', unlock: d => `Day ${d} is open to you.` } },
  pip: { name: 'Pip', blurb: 'Upbeat cheerleader.', L: { pre: n => `${n} is almost on, you've got this!`, first: () => 'YOU DID IT! First one done! 🎉', missed: h => `Psst, ${h} still needs you!`, weekly: () => 'Weekly check-in time! 🌟', unlock: d => `Day ${d} unlocked! 🔓` } },
  delta: { name: 'Dr. Delta', blurb: 'Data-first and precise.', L: { pre: n => `${n} starts in 10 minutes.`, first: () => 'First completion logged. Baseline set.', missed: h => `${h}: not logged today.`, weekly: () => 'Weekly review ready: 5 minutes.', unlock: d => `Day ${d} task available.` } },
  none: { name: 'No coach', blurb: 'Mute coach copy; neutral reminders only.', L: null },
};
export const say = (coach, ev, arg) => { const c = COACHES[coach]; return c && c.L ? c.L[ev](arg) : null; };

// ---------- First 7 days ----------
export const FIRST7 = [
  { day: 1, title: 'Name your Misogi', action: 'Pick the one defining goal for the year.' },
  { day: 2, title: 'Block one hour', action: 'Add a single routine block to your day.' },
  { day: 3, title: 'Add one habit', action: 'Pick something that takes under two minutes.' },
  { day: 4, title: 'Log a baseline', action: 'Enter your current number for a goal.' },
  { day: 5, title: 'Break a task down', action: 'Add a task with three steps.' },
  { day: 6, title: 'Do a 1-minute review', action: "Close the day and pick tomorrow's #1." },
  { day: 7, title: 'Share your week', action: 'Send your summary to a friend.' },
];
export const first7Unlocked = install => Math.min(7, Math.max(1, Math.round((D(todayISO()) - D(install)) / 864e5) + 1));

// ---------- Accountability summary (encoded in a URL fragment, no backend) ----------
export function makeSummary(S) {
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return d; });
  const hs = allHabits(S).filter(h => isActive(h));
  const done = hs.reduce((n, h) => n + days.filter(d => isDone(h, d)).length, 0);
  const m = S.goals.find(g => g.isMisogi), best = [...hs].sort((a, b) => b.done.length - a.done.length)[0];
  return { weekOf: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    misogi: m ? m.title : null, status: m ? evaluateGoal(m).label : '-', done, possible: hs.length * 7, top: best ? best.title : '-' };
}
export const encodeSummary = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decodeSummary = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

// ---------- Optional LLM milestone ideas (calls the API straight from the browser) ----------
export async function suggestMilestones({ key, area, title, unit, baseline, target, units }) {
  const prompt = `Life area: ${areaOf(area).title}. Goal: "${title}". Baseline ${baseline} ${unit}, target ${target} ${unit}. User prefers ${units} units. ` +
    `Suggest 5 measurable milestones in increasing order. Reply with ONLY a JSON array of {"title": string, "target": number, "weekOffset": integer weeks from start}.`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 800, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!r.ok) throw new Error(`API error ${r.status}`);
  const data = await r.json();
  const text = data.content.map(c => c.text || '').join('').replace(/```json|```/g, '').trim();
  return JSON.parse(text);
}
