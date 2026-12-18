export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const haptic = (pattern) => {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
};
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const pad = (n) => String(n).padStart(2, '0');

/** restart a css animation class on an element */
export function replay(el, cls, ms) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  clearTimeout(el[`_t_${cls}`]);
  el[`_t_${cls}`] = setTimeout(() => el.classList.remove(cls), ms);
}

/* ---------- effects layer ---------- */
const layer = () => document.querySelector('.fx');

const SPARK = '<svg viewBox="0 0 24 24"><path d="M12 1.5C12.8 8.4 15.6 11.2 22.5 12 15.6 12.8 12.8 15.6 12 22.5 11.2 15.6 8.4 12.8 1.5 12 8.4 11.2 11.2 8.4 12 1.5Z" fill="currentColor"/></svg>';
const DOT = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="currentColor"/></svg>';
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20.5C5 15.6 2.6 12 3.4 8.6 4.3 5 8.6 4 12 7.6 15.4 4 19.7 5 20.6 8.6 21.4 12 19 15.6 12 20.5Z" fill="currentColor"/></svg>';

/** a small, restrained burst at viewport coords */
export function sparkle(x, y, { count = 12, spread = 90, hearts = false, colors = ['#EC3F82', '#F2AE2E', '#ffffff', '#FF8CBB'] } = {}) {
  if (reducedMotion()) return;
  const fx = layer();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    const shape = hearts && i % 3 === 0 ? HEART : i % 4 === 0 ? DOT : SPARK;
    s.innerHTML = shape;
    const size = 7 + Math.random() * (shape === DOT ? 5 : 11);
    s.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;color:${colors[i % colors.length]}`;
    fx.appendChild(s);
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.6;
    const d = spread * (0.45 + Math.random() * 0.65);
    const dx = Math.cos(a) * d;
    const dy = Math.sin(a) * d - spread * 0.25;
    const rot = (Math.random() - 0.5) * 220;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(.2) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.8}px), calc(-50% + ${dy * 0.8}px)) scale(1) rotate(${rot * 0.7}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 24}px)) scale(.6) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' },
    ).onfinish = () => s.remove();
  }
}

/** short-lived note near the top of the board; a newer one replaces an older one */
let current = null;
export function toast(text, ms = 2200) {
  const fx = layer();
  if (current) {
    const old = current;
    old.classList.remove('is-in');
    setTimeout(() => old.remove(), 300);
  }
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = text;
  fx.appendChild(t);
  current = t;
  requestAnimationFrame(() => t.classList.add('is-in'));
  setTimeout(() => {
    t.classList.remove('is-in');
    setTimeout(() => t.remove(), 400);
    if (current === t) current = null;
  }, ms);
}
