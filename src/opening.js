// The start: a blurred view of the world, a few lines one after another, and behind them the world being loaded.
// Each line has a small bar that runs empty from right to left while the line is there.
//
// The words are kept in data/opening.json:
//   [{ "text": "Hello...", "seconds": 3 }, { "text": "here it is", "seconds": 6, "reveal": true }, ...]
// While the tab is hidden or a phone is held upright (turn.js) everything here stands still.
// "reveal" marks the line during which the blur turns into the real view. The lines after it are shown while she is already walking.
import { upright, onTurn } from './turn.js';
const own = Object.values(import.meta.glob('../data/opening.json', { eager: true, import: 'default' }))[0];
export const LINES = own ?? [{ text: 'Hello...', seconds: 3 }, { text: 'here it is...', seconds: 6, reveal: true }, { text: 'explore all the paths', seconds: 5 }];

const $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms)), IN = 1200, OUT = 800, GAP = 260;
let bar = null, quick = new URLSearchParams(location.search).has('skip'), over = false;
const hurry = (e) => { if (e.code === 'Enter' && !e.repeat) { quick = true; bar?.finish(); } }; // Enter goes straight in
const away = () => document.hidden || upright(), seen = async () => { while (away()) await wait(100); }, still = [];
const halt = () => { if (over) return; if (away()) { for (const a of [...($('intro')?.getAnimations({ subtree: true }) ?? []), ...$('view').getAnimations()]) if (a.playState === 'running') { a.pause(); still.push(a); } } else for (const a of still.splice(0)) if (a.playState === 'paused') a.play(); };

/** ready(): may the world be shown? left(): about how many milliseconds of loading are left; begin(): hand over the controls */
export async function opening({ ready, left, begin, calm }) {
  const back = $('back'), box = $('say'), line = $('line'), fill = $('timer').firstElementChild, view = $('view'); addEventListener('keydown', hurry); document.addEventListener('visibilitychange', halt); onTurn(halt);
  await Promise.race([Promise.all([document.fonts.load('italic 500 40px "Cormorant Garamond"'), back.decode()]).catch(() => {}), wait(1500)]); await seen(); if (!quick) { back.animate({ opacity: [0, 1] }, { duration: 1400, easing: 'ease-out', fill: 'forwards' }); if (!calm) back.animate({ transform: ['scale(1.14) translateX(1.2%)', 'scale(1.03)'] }, { duration: 34000, easing: 'ease-out', fill: 'forwards' }); await wait(700); }
  const show = async (l, hold) => { // hold: the world comes right after this line, so its bar slows down if loading needs longer
    await seen(); if (quick || over) return; const ms = l.seconds * 1000; let t0 = performance.now(); line.textContent = l.text; bar = fill.animate({ transform: ['scaleX(1)', 'scaleX(0)'] }, { duration: ms, fill: 'forwards' }); box.animate(calm ? { opacity: [0, 1] } : { opacity: [0, 1], filter: ['blur(10px)', 'blur(0px)'], transform: ['translateY(8px)', 'none'] }, { duration: IN, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
    let rate = 1; const pace = () => { if (away()) { t0 += 180; return; } const rest = ms - (bar.currentTime ?? 0), want = !ready() ? Math.min(1, rest / (left() + 600)) : performance.now() - t0 > ms ? Math.max(1, rest / 1400) : 1; if (Math.abs(want - rate) > rate * 0.06) bar.updatePlaybackRate((rate = want)); }, t = hold ? setInterval(pace, 180) : 0; if (hold) pace();
    await bar.finished; clearInterval(t); if (over) return; await box.animate({ opacity: [1, 0] }, { duration: quick ? 200 : OUT, easing: 'ease-in', fill: 'forwards' }).finished; if (!quick) await wait(GAP);
  };
  const reveal = (ms) => { back.animate({ opacity: [1, 0] }, { duration: ms * 0.9, delay: ms * 0.04, easing: 'cubic-bezier(.37,0,.63,1)', fill: 'forwards' }).finished.then(() => back.remove()); if (!calm && !quick) view.animate({ filter: ['blur(18px)', 'blur(0px)'], transform: ['scale(1.06)', 'none'] }, { duration: ms, easing: 'cubic-bezier(.55,0,.35,1)' }); };
  let inside = false; const enter = () => { if (!inside) { inside = true; document.body.classList.add('inside'); begin(); } };
  for (const [i, l] of LINES.entries()) { if (over) return; if (l.reveal) { while (!ready()) { if (over) return; await wait(50); } await seen(); reveal(quick ? 500 : l.seconds * 1000); await show(l); enter(); } else await show(l, LINES[i + 1]?.reveal); }
  while (!ready()) await wait(50); await seen(); if (back.isConnected && !inside) reveal(500); enter(); removeEventListener('keydown', hurry); $('intro').remove(); return true;
}
/** something went wrong: say so in the same place, and stay there */
export function failed(text) { over = true; bar?.cancel(); $('timer').hidden = true; $('line').textContent = text; $('back').style.opacity = 1; const b = $('say'); b.getAnimations().forEach((a) => a.cancel()); b.style.opacity = 1; }
