// COKISS doodles. The drawings themselves are the d0 to d7 shapes near the top of index.html.
(() => {
  // doodles: scattered over each colour, keeping clear of words, pictures and buttons
  const hosts = [...document.querySelectorAll('.scene .bg, .page > section, .page > footer')].map(host => { const el = document.createElement('div'); el.className = 'doodles'; el.setAttribute('aria-hidden', 'true'); host.prepend(el); return [host, el]; });
  function doodle() {
    const thin = innerWidth <= 860, gap = thin ? 92 : 168, kindsOf = [0, 1, 2, 3, 0, 4, 1, 5, 3, 6, 2, 7];
    hosts.forEach(([host, el], h) => { const box = host.getBoundingClientRect(), pinned = host.classList.contains('bg') && !host.parentNode.classList.contains('hero'), busy = [], put = [];
      let s = 977 + h * 131, pick = h * 5; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const block = (r, m) => { if (r.width && r.height) busy.push([r.left - box.left - m, r.top - box.top - m, r.right - box.left + m, r.bottom - box.top + m]); };
      if (!pinned) { const area = host.classList.contains('bg') ? host.parentNode : host;
        area.querySelectorAll('h1,h2,h3,p,dt,dd,small,li a,strong').forEach(e => { if (e.closest('.exam,.order,.doodles')) return; const r = document.createRange(); r.selectNodeContents(e); for (const q of r.getClientRects()) block(q, 14); });
        area.querySelectorAll('.btn,.step,.exam,.order,.page img,.faq details,.note svg,.zones').forEach(e => block(e.getBoundingClientRect(), 12));
        area.querySelectorAll('.stills img').forEach(e => { if (e.offsetWidth) busy.push([e.offsetLeft - 4, thin ? e.offsetTop - 4 : 0, e.offsetLeft + e.offsetWidth + 4, thin ? e.offsetTop + e.offsetHeight + 4 : box.height]); });
        if (area !== host) busy.push([0, 0, box.width, 92]); }
      const space = pinned ? gap * 1.32 : gap, tries = Math.min(4000, Math.round(box.width * box.height / (space * space) * 26));
      for (let i = 0; i < tries; i++) { const tight = i > tries * .6, d = (thin ? 34 : 50) + rand() * (tight ? 16 : thin ? 34 : 62), x = rand() * (box.width + d * .5) - d * .25, y = rand() * (box.height - d - 16) + 8;
        if (busy.some(b => x + d > b[0] && x < b[2] && y + d > b[1] && y < b[3])) continue;
        if (put.some(p => Math.hypot(p[0] - x - d / 2, p[1] - y - d / 2) < (p[2] + d) / 2 + space * (tight ? .42 : .55))) continue;
        put.push([x + d / 2, y + d / 2, d, tight ? [2, 3, 4][pick++ % 3] : kindsOf[pick++ % 12], Math.round(rand() * 60 - 30)]); }
      el.innerHTML = put.map(([x, y, d, k, a], n) => `<svg viewBox="0 0 100 100" style="left:${(x - d / 2).toFixed()}px;top:${(y - d / 2).toFixed()}px;width:${d.toFixed()}px;transform:rotate(${a}deg);--n:${n}"><use href="#d${k}"/></svg>`).join(''); }); }
  let seen = 0; const redo = () => { if (innerWidth !== seen) { seen = innerWidth; doodle(); } };
  document.fonts.ready.then(redo); let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(redo, 200); }); addEventListener('load', () => { seen = 0; redo(); });
})();
