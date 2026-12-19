// Onboarding helpers: chapter progress bar, keyboard, top bar.
const CHAPS = ['About you', 'Your kitchen', 'One-tap saving', 'Your plan'];
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-chap]').forEach((el) => {
    // data-chap="chapterIndex:fractionOfThatChapter"
    const [c, f] = el.dataset.chap.split(':').map(Number);
    const bars = CHAPS.map((_, i) => `<i><b style="width:${i < c ? 100 : i === c ? Math.round(f * 100) : 0}%"></b></i>`).join('');
    el.innerHTML = `<div class="lab"><span>${CHAPS[c]}</span><span>${c + 1} of 4</span></div><div class="bars">${bars}</div>`;
  });
  document.querySelectorAll('.keyb').forEach((el) => {
    const row = (s, extra = '') => `<div class="kr">${extra}${[...s].map((k) => `<div class="k">${k}</div>`).join('')}</div>`;
    el.innerHTML = row('qwertyuiop') + row('asdfghjkl') +
      `<div class="kr"><div class="k g" style="width:44px"><svg width="18" height="17" viewBox="0 0 18 17" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"><path d="M9 1.5 1.8 9H6v6.5h6V9h4.2z"/></svg></div><div style="width:8px"></div>${[...'zxcvbnm'].map((k) => `<div class="k">${k}</div>`).join('')}<div style="width:8px"></div><div class="k g" style="width:44px"><svg width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="#000" stroke-width="1.8" stroke-linejoin="round"><path d="M7 1.5h12.5v13H7L1.5 8z"/><path d="m10.5 5.5 5 5M15.5 5.5l-5 5" stroke-linecap="round"/></svg></div></div>` +
      `<div class="kr"><div class="k g" style="width:88px;font-size:16px">123</div><div class="k" style="width:186px;font-size:16px">space</div><div class="k" style="width:88px;font-size:16px;background:#000;color:#fff;box-shadow:none">done</div></div>`;
  });
});
// Spotlight: <el data-spot="pad,radius" data-tip="Text|side|offset"> -> places .spot, .touch, .tip relative to its .phone
window.addEventListener('load', () => setTimeout(() => {
  document.querySelectorAll('[data-spot]').forEach((el) => {
    const ph = el.closest('.phone'), P = ph.getBoundingClientRect(), r = el.getBoundingClientRect();
    const [pad, rad] = el.dataset.spot.split(',').map(Number);
    const x = r.left - P.left, y = r.top - P.top, cx = x + r.width / 2, cy = y + r.height / 2;
    const s = document.createElement('div'); s.className = 'spot';
    Object.assign(s.style, { left: x - pad + 'px', top: y - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px', borderRadius: isNaN(rad) ? '50%' : rad + 'px' });
    ph.appendChild(s);
    if (!el.hasAttribute('data-notouch')) { const t = document.createElement('div'); t.className = 'touch'; Object.assign(t.style, { left: cx + (+el.dataset.tx || 0) + 'px', top: cy + (+el.dataset.ty || 0) + 'px' }); ph.appendChild(t); }
    if (el.dataset.tip) {
      const [txt, side, off] = el.dataset.tip.split('|'); const tp = document.createElement('div');
      tp.className = 'tip ' + ({ above: 'down', below: 'up', left: 'right' })[side]; tp.innerHTML = txt; ph.appendChild(tp);
      const w = tp.offsetWidth, h = tp.offsetHeight, g = pad + 16;
      let L = cx - w / 2, T = side === 'above' ? y - pad - h - 18 : y + r.height + pad + 18;
      if (side === 'left') { L = x - pad - w - 18; T = cy - 20; }
      const cl = Math.max(14, Math.min(390 - 14 - w, L + (+off || 0)));
      tp.style.left = cl + 'px'; tp.style.top = T + 'px';
      if (side !== 'left') tp.style.setProperty('--tx', (cx - cl) + 'px');
    }
  });
}, 300));
