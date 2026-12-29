const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
function toggleMenu(open) {
  nav.classList.toggle('hidden', !open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') === 'false'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});
for (const button of document.querySelectorAll('[data-filter]')) {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelectorAll('[data-category]').forEach(card => {
      card.style.display = button.dataset.filter === 'همه' || card.dataset.category === button.dataset.filter ? '' : 'none';
    });
  });
}
// Observe each item once. Native scrolling stays independent of the animation.
function startScrollEntries() {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches || !('IntersectionObserver' in window)) return;
  const candidates = document.querySelectorAll('main h2, main h3, main img, main .card, .people article, .expertise > article, .channel, .studio-intro h1, .closing h1');
  const observer = new IntersectionObserver(entries => {
    let previousRow = null;
    let delay = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target;
      observer.unobserve(item);
      const top = entry.boundingClientRect.top;
      if (item.matches('.card, .people article, .channel') && previousRow !== null && Math.abs(top - previousRow) < 2) {
        delay = Math.min(delay + 65, 130);
      } else {
        delay = 0;
      }
      previousRow = item.matches('.card, .people article, .channel') ? top : null;
      item.style.setProperty('--entry-delay', delay + 'ms');
      item.classList.replace('motion-wait', 'motion-enter');
    }
  }, { threshold: 0 });
  for (const item of candidates) {
    if (item.closest('.opening, .fan') || item.parentElement.closest('.card, .people article, .expertise > article, .study')) continue;
    item.classList.add('motion-wait');
    observer.observe(item);
  }
  preference.addEventListener('change', () => {
    observer.disconnect();
    for (const item of candidates) item.classList.remove('motion-enter', 'motion-wait');
  }, { once: true });
}
startScrollEntries();



for (const pager of document.querySelectorAll('[data-pager]')) {
  const timeline = pager.dataset.pager === 'step';
  const items = [...document.querySelectorAll(timeline ? '.track article' : '.study')];
  const meter = pager.querySelector('progress');
  const number = new Intl.NumberFormat('fa', {minimumIntegerDigits: 2});
  let current = 0;
  meter.max = items.length;
  pager.querySelector('span').textContent = number.format(items.length);
  function showItem() {
    pager.querySelector('output').textContent = number.format(current + 1);
    meter.value = current + 1;
    items.forEach((item, index) => {
      if (timeline) {
        item.classList.toggle('active-step', current === index);
        item.style.order = (index - current + items.length) % items.length;
      } else {
        item.hidden = index !== current;
      }
    });
  }
  function move(step) {
    current = (current + step + items.length) % items.length;
    showItem();
    reveal(timeline ? pager.closest('.timeline').querySelector('.track') : items[current], step);
  }
  onSwipe(pager.closest('section'), move);
  pager.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      move(Number(button.dataset.step));
    });
  });
  showItem();
}


function reveal(element, direction) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element.animate([
    {opacity: .3, transform: 'translateX(' + direction * -16 + 'px)'},
    {opacity: 1, transform: 'none'}
  ], {duration: 380, easing: 'cubic-bezier(.2,.7,.25,1)'});
}

function onSwipe(area, move) {
  let start;
  area.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  area.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) move(Math.sign(dx));
  }, {passive: true});
}

document.addEventListener('click', event => {
  if (!event.target.closest('header') || event.target.closest('nav a')) toggleMenu(false);
});
const viewer = document.querySelector('.viewer');
if (viewer) {
  let photos = [];
  const preview = viewer.querySelector('img');
  let active = 0;
  function showPhoto(step) {
    active = (active + step + photos.length) % photos.length;
    preview.src = photos[active].src;
    preview.alt = photos[active].alt;
    viewer.querySelector('output').textContent = (active + 1).toLocaleString('fa') + ' از ' + photos.length.toLocaleString('fa');
    reveal(preview, step);
  }
  function openProject() {
    const card = [...document.querySelectorAll('.card')].find(item => item.hash === location.hash);
    if (!card) {
      if (viewer.open) viewer.close();
      return;
    }
    const cover = card.querySelector('img');
    const title = card.querySelector('h3').textContent;
    photos = [cover, {src: cover.src.replace('.webp', '-detail.webp'), alt: 'نمای دوم ' + title}];
    viewer.querySelector('h2').textContent = title;
    viewer.querySelector('p').textContent = card.dataset.description;
    active = 0;
    if (!viewer.open) viewer.showModal();
    showPhoto(0);
  }
  window.addEventListener('hashchange', openProject);
  viewer.addEventListener('close', () => {
    if (location.hash && !viewer.open && [...document.querySelectorAll('.card')].some(card => card.hash === location.hash)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });
  openProject();
  viewer.querySelector('.dismiss').onclick = () => viewer.close();
  viewer.querySelectorAll('[data-move]').forEach(button => {
    button.onclick = () => showPhoto(Number(button.dataset.move));
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') showPhoto(-1);
    if (event.key === 'ArrowLeft') showPhoto(1);
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  onSwipe(viewer, showPhoto);
}
