// Shared parts for the Brio mockups.
const I = {
  today: () => `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="13" cy="14" r="8.5"/><circle cx="13" cy="14" r="4"/><path d="M4.5 3.5v5M21.5 3.5v5"/></svg>`,
  recipes: () => `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M5.5 5h11.5a3 3 0 0 1 3 3v13.5H8.5a3 3 0 0 1-3-3V5Z"/><path d="M5.5 18.5a3 3 0 0 1 3-3H20"/></svg>`,
  list: () => `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="4" width="17" height="18" rx="4"/><path d="m8.5 10.5 2 2 3.5-3.5M8.5 17h9"/></svg>`,
  wall: () => `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="8.5" cy="8.5" r="4"/><circle cx="17.5" cy="8.5" r="4"/><circle cx="8.5" cy="17.5" r="4"/><circle cx="17.5" cy="17.5" r="4"/></svg>`,
  plus: (c = '#FFD23F') => `<svg width="26" height="26" viewBox="0 0 26 26" stroke="${c}" stroke-width="3.4" stroke-linecap="round"><path d="M13 4v18M4 13h18"/></svg>`,
  back: (c = '#000') => `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 4 6.5 11l7 7"/></svg>`,
  share: (c = '#000') => `<svg width="21" height="21" viewBox="0 0 22 22" fill="none" stroke="${c}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M11 13V3M7 6.5 11 2.5l4 4M5 10v7.5a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5V10"/></svg>`,
  heart: (c = '#000') => `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.3" stroke-linejoin="round"><path d="M12 20s-7.5-4.8-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.2 12 20 12 20Z"/></svg>`,
  close: (c = '#000') => `<svg width="18" height="18" viewBox="0 0 20 20" stroke="${c}" stroke-width="2.6" stroke-linecap="round"><path d="m5 5 10 10M15 5 5 15"/></svg>`,
  check: (c = '#fff', s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 14 14" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 7.3 2.6 2.6L11 4.5"/></svg>`,
  search: () => `<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="#5E5A52" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="9" r="6"/><path d="m14 14 3.5 3.5"/></svg>`,
  shuffle: () => `<svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h3.5c4 0 4.5 8 8.5 8H17M14.5 11.5 17 14l-2.5 2.5M3 14h3.5c1.4 0 2.3-1 3-2.3M14.5 3.5 17 6l-2.5 2.5M17 6h-2c-1.4 0-2.3.8-3 2"/></svg>`,
  camera: (c = 'currentColor') => `<svg width="20" height="20" viewBox="0 0 22 22" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h2.3l1.5-2h5.4l1.5 2h2.3A1.5 1.5 0 0 1 19 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5v-9Z"/><circle cx="11" cy="11.5" r="3.5"/></svg>`,
  link: () => `<svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M7.5 10.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-.8.8M10.5 7.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l.8-.8"/></svg>`,
  play: () => `<svg width="15" height="15" viewBox="0 0 16 16"><path d="M4 2.6v10.8a.9.9 0 0 0 1.4.8l8.3-5.4a.9.9 0 0 0 0-1.6L5.4 1.8A.9.9 0 0 0 4 2.6Z" fill="currentColor"/></svg>`,
  clock: () => `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="8" cy="8" r="6.2"/><path d="M8 4.8V8l2.2 1.4"/></svg>`,
  video: () => `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="3" width="10" height="10" rx="2.5"/><path d="m11.5 6.6 3.1-1.9v6.6l-3.1-1.9z"/></svg>`,
  pot: () => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7h11v4.5a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V7ZM1 7h14M6 4.5c0-1 .8-1.5 2-1.5s2 .5 2 1.5"/></svg>`,
  chev: (c = '#8C877D') => `<svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m1.5 1.5 5 5-5 5"/></svg>`,
};

function statusBar(el) {
  const c = el.classList.contains('light') ? '#fff' : '#000';
  el.innerHTML = `<span>${el.dataset.time ?? '9:41'}</span><span class="ico">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="${c}"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
    <svg width="16" height="12" viewBox="0 0 16 12" fill="${c}"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0L8 11.5ZM3.4 6.8a6.6 6.6 0 0 1 9.2 0l-1.4 1.5a4.6 4.6 0 0 0-6.4 0L3.4 6.8ZM1 4.4a10 10 0 0 1 14 0l-1.4 1.5a8 8 0 0 0-11.2 0L1 4.4Z"/></svg>
    <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="${c}" opacity=".4"/><rect x="2" y="2" width="16" height="9" rx="2.2" fill="${c}"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="${c}" opacity=".5"/></svg></span>`;
}

function tabBar(el) {
  const on = el.dataset.on;
  const t = (k, label) => `<div class="tab ${on === k ? 'on' : ''}">${I[k]()}<span>${label}</span></div>`;
  el.innerHTML = t('today', 'Today') + t('recipes', 'Recipes') + t('list', 'List') + t('wall', 'Wall');
  const fab = document.createElement('div');
  fab.className = 'fab';
  fab.innerHTML = I.plus();
  el.after(fab);
}

/* Stamps. Ink is uneven on purpose: a pressure fade, rough edges and small gaps, like a real rubber stamp. */
let sN = 0;
function scallop(r, n, amp) {
  let d = '';
  for (let i = 0; i <= n * 8; i++) {
    const a = (i / (n * 8)) * Math.PI * 2;
    const rr = r + amp * Math.cos(a * n);
    d += (i ? 'L' : 'M') + (100 + rr * Math.cos(a)).toFixed(2) + ',' + (100 + rr * Math.sin(a)).toFixed(2);
  }
  return d + 'Z';
}
function stamp({ size = 120, kind = 'date', day = '18', month = 'dec', ring = 'cooked by sam', color, rot = -12, backing = false, press = 0.35 }) {
  const id = 'st' + sN++;
  const col = color || { date: '#FF4A1C', solid: '#FF4A1C', star: '#E8A800', fav: '#111' }[kind];
  const ringText = (ring + '  ✶  ').repeat(kind === 'date' ? 2 : 3);
  let art = '';
  if (kind === 'date') art = `
      <circle cx="100" cy="100" r="93" fill="none" stroke-width="8"/>
      <circle cx="100" cy="100" r="63" fill="none" stroke-width="3"/>
      <text font-family="Brico" font-weight="700" font-size="19" letter-spacing="2.2" stroke="none" style="font-stretch:90%"><textPath href="#${id}p">${ringText}</textPath></text>
      <text x="100" y="${month ? 113 : 124}" text-anchor="middle" font-family="Brico" font-weight="800" font-size="${month ? 64 : 72}" stroke="none" style="font-stretch:87%">${day}</text>
      <text x="100" y="142" text-anchor="middle" font-family="Brico" font-weight="700" font-size="22" stroke="none" letter-spacing="1" style="font-stretch:90%">${month}</text>`;
  if (kind === 'solid') art = `
      <circle cx="100" cy="100" r="96" stroke="none"/>
      <circle cx="100" cy="100" r="80" fill="none" stroke="#fff" stroke-width="5"/>
      <text x="100" y="${month ? 112 : 130}" text-anchor="middle" font-family="Brico" font-weight="800" font-size="${month ? 70 : 96}" fill="#fff" stroke="none" style="font-stretch:87%">${day}</text>
      ${month ? `<text x="100" y="146" text-anchor="middle" font-family="Brico" font-weight="700" font-size="26" fill="#fff" stroke="none" style="font-stretch:90%">${month}</text>` : ''}`;
  if (kind === 'star' || kind === 'fav') art = `
      <path d="${scallop(90, 18, 6)}" stroke="none"/>
      <circle cx="100" cy="100" r="70" fill="none" stroke="#fff" stroke-width="3.5"/>
      <text x="100" y="${kind === 'star' ? 96 : 98}" text-anchor="middle" font-family="Brico" font-weight="800" font-size="${kind === 'star' ? 40 : 34}" fill="#fff" stroke="none" style="font-stretch:85%">${day}</text>
      <text x="100" y="128" text-anchor="middle" font-family="Brico" font-weight="700" font-size="22" fill="#fff" stroke="none" style="font-stretch:90%">${month}</text>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" style="transform: rotate(${rot}deg); display:block; overflow:visible">
    <defs>
      <path id="${id}p" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"/>
      <radialGradient id="${id}g" cx="${30 + (sN * 37) % 40}%" cy="${25 + (sN * 53) % 40}%" r="90%"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="${1 - press}"/></radialGradient>
      <mask id="${id}m"><rect width="200" height="200" fill="url(#${id}g)"/></mask>
      <filter id="${id}f" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${sN * 7}" result="warp"/>
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="4.5" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="${sN * 3}" result="spk"/>
        <feColorMatrix in="spk" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.7" result="holes"/>
        <feComposite in="d" in2="holes" operator="in"/>
      </filter>
    </defs>
    ${backing ? '<circle cx="100" cy="100" r="99" fill="#fff"/>' : ''}
    <g mask="url(#${id}m)"><g filter="url(#${id}f)" fill="${col}" stroke="${col}">${art}</g></g>
  </svg>`;
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.sb').forEach(statusBar);
  document.querySelectorAll('.tabs').forEach(tabBar);
  document.querySelectorAll('[data-stamp]').forEach((el) => { el.innerHTML = stamp(JSON.parse(el.dataset.stamp || '{}')); });
  document.querySelectorAll('[data-i]').forEach((el) => {
    const [k, ...a] = el.dataset.i.split(':');
    el.innerHTML = I[k](...a);
  });
});
