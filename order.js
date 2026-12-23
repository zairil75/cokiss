// Packs, prices, delivery fee and the WhatsApp order. Edit prices, the fee or the phone number here.
{
  const PHONE = '601121558256';
  const FEE = 1, FREE_FROM = 3;   // delivery is RM1.00, or free from 3 packs
  const PACKS = [
    { id: 'bite',  name: 'Bite',  price: 1.5, text: '2 cookies in a sealed bag. A small, cheap treat for one.', img: 'pack-bite.webp',  alt: 'A hand holding a COKISS Bite pack with 2 chocolate chip cookies' },
    { id: 'break', name: 'Break', price: 2,   text: '3 cookies in a sealed bag. A study break between lectures.', img: 'pack-break.webp', alt: 'Hands holding a COKISS Break pack with 3 chocolate chip cookies' },
    { id: 'share', name: 'Share', price: 2.5, text: '5 cookies in a sealed bag. For a friend, a small group or a club.', img: 'pack-share.webp', alt: 'A hand holding a COKISS Share pack with 5 chocolate chip cookies' },
    { id: 'exam',  name: 'Exam Survival Pack', price: 4.5 }
  ];
  const $ = id => document.getElementById(id);
  const rm = n => 'RM' + n.toFixed(2);

  let qty = {};
  try { qty = JSON.parse(sessionStorage.getItem('cokiss-order')) || {}; } catch {}
  for (const p of PACKS) qty[p.id] = Math.min(99, Math.max(0, qty[p.id] | 0));

  $('grid').innerHTML = PACKS.slice(0, 3).map(p => `
    <article class="card">
      <div class="ph"><img src="assets/${p.img}" alt="${p.alt}" width="864" height="1152" loading="lazy"></div>
      <div><div class="row"><h3>${p.name}</h3><span>${rm(p.price)}</span></div>
      <p>${p.text}</p><div class="step" data-id="${p.id}"></div></div>
    </article>`).join('');

  document.querySelectorAll('.step').forEach(el => {
    const name = PACKS.find(p => p.id === el.dataset.id).name;
    el.innerHTML = `<button type="button" data-d="-1" aria-label="Remove one ${name}">−</button><b aria-live="polite">0</b><button type="button" data-d="1" aria-label="Add one ${name}">+</button>`;
  });

  function draw() {
    const picked = PACKS.filter(p => qty[p.id]);
    const total = picked.reduce((s, p) => s + p.price * qty[p.id], 0);
    const count = picked.reduce((s, p) => s + qty[p.id], 0);
    document.querySelectorAll('.step').forEach(el => { el.querySelector('b').textContent = qty[el.dataset.id]; });
    document.querySelectorAll('[data-add]').forEach(b => {
      const p = PACKS.find(x => x.id === b.dataset.add), n = qty[p.id];
      b.textContent = n ? `Add another (${n} in your order)` : `Add a ${p.name} pack`;
    });
    $('lines').innerHTML = picked.length
      ? picked.map(p => `<li><span>${qty[p.id]} × ${p.name}</span><span>${rm(p.price * qty[p.id])}</span></li>`).join('')
      : '<li class="none">Nothing here yet. Add a pack above.</li>';
    $('total').textContent = rm(total);
    const short = FREE_FROM - count;
    $('fee').textContent = !count ? `Delivery is ${rm(FEE)} for 1 or 2 packs and free for 3 or more.`
      : short > 0 ? `Plus ${rm(FEE)} if we deliver. Add ${short} more ${short > 1 ? 'packs' : 'pack'} for free delivery.`
      : 'Delivery is free for this order.';
    $('count').textContent = count;
    $('count').hidden = !count;
    document.querySelector('.bag').setAttribute('aria-label', count ? `Your order, ${count} packs` : 'Your order');
    const place = $('place').value;
    const msg = picked.length
      ? `Hi COKISS! I'd like to order:\n${picked.map(p => `- ${qty[p.id]} x ${p.name} (${rm(p.price * qty[p.id])})`).join('\n')}\nTotal: ${rm(total)} ${short > 0 ? `(plus ${rm(FEE)} if delivered)` : '(free delivery)'}${place ? `\nMeet me at: ${place}` : ''}`
      : 'Hi COKISS! I have a question about your cookies.';
    $('send').href = `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}`;
    $('send').textContent = picked.length ? 'Send on WhatsApp' : 'Ask us on WhatsApp';
    try { sessionStorage.setItem('cokiss-order', JSON.stringify(qty)); } catch {}
  }
  const change = (id, d) => { qty[id] = Math.min(99, Math.max(0, qty[id] + d)); draw(); };

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]'), st = e.target.closest('.step button');
    if (add) change(add.dataset.add, 1);
    if (st) change(st.parentNode.dataset.id, +st.dataset.d);
  });
  $('place').addEventListener('change', draw);
  $('order').addEventListener('submit', e => e.preventDefault());

  // phone menu
  const burger = $('burger'), menu = $('menu');
  const toggle = open => { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  burger.addEventListener('click', () => toggle(!menu.classList.contains('open')));
  menu.addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  draw();
}
