import { todayISO } from './logic.js';
const KEY = 'resolute-web-v1';
const blank = () => ({ onboarded: false, install: todayISO(), coach: 'sage', units: 'metric', currency: 'USD', llmKey: '',
  times: { daily: '21:30', weekly: '18:00' }, goals: [], blocks: [], reviews: [], first7: [], celebrated: false, notified: {} });
export const S = blank();
try { const raw = localStorage.getItem(KEY); if (raw) Object.assign(S, JSON.parse(raw)); } catch { /* storage blocked */ }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ } };
export const replaceState = o => { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, blank(), o); save(); };
