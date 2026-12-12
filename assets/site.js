const photo = document.querySelector('#photo');
document.querySelector('.portrait').addEventListener('click', () => photo.showModal());
photo.addEventListener('click', event => {
  if (event.target === photo) photo.close();
});

const nav = document.querySelector('.tabs');
const tabs = [...nav.querySelectorAll('a')];
const indicator = nav.querySelector('.indicator');
const panels = document.querySelector('.panels');

function positionIndicator() {
  const current = nav.querySelector('[aria-current]');
  indicator.style.setProperty('--x', current.offsetLeft + 'px');
  indicator.style.setProperty('--w', current.offsetWidth + 'px');
}

function select(tab) {
  for (const link of tabs) link.removeAttribute('aria-current');
  tab.setAttribute('aria-current', 'page');
  if (panels && panels.dataset.active !== tab.dataset.tab) {
    panels.dataset.active = tab.dataset.tab;
    panels.classList.add('switched');
    document.title = tab.textContent + ' - ' + document.querySelector('.name').textContent;
  }
  positionIndicator();
}

function activeTab() {
  const query = new URLSearchParams(location.search).get('tab');
  return tabs.find(t => t.dataset.tab === query) ||
    tabs.find(t => t.pathname === location.pathname) ||
    tabs.find(t => t.dataset.tab === (panels?.dataset.active ?? 'blog'));
}

select(activeTab());
requestAnimationFrame(() => nav.classList.add('ready'));
new ResizeObserver(positionIndicator).observe(nav);

// Each URL works as a static page. Switch locally only within the index.
if (panels) {
  nav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.hasAttribute('aria-current')) return;
    history.pushState(null, '', link.href);
    select(link);
  });
  window.addEventListener('popstate', () => select(activeTab()));
}

const views = document.querySelector('.views');
const count = views.querySelector('.view-count');
const statusLabel = views.querySelector('.view-status');
const published = location.hostname === 'dmitryglhf.github.io';
const viewInterval = 5 * 60 * 1000;

views.hidden = false;
views.addEventListener('pointerenter', () => views.classList.remove('dismissed'));
views.addEventListener('focus', () => views.classList.remove('dismissed'));
views.addEventListener('click', () => {
  views.classList.remove('dismissed');
  views.focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') views.classList.add('dismissed');
});

let displayedViews;

function showViews(value, increment = false) {
  if (!Number.isSafeInteger(value) || value < 0 || value === displayedViews) return;
  // On a first visit, only a successful increment tells us the previous total.
  const previous = displayedViews ?? (increment && value > 0 ? value - 1 : value);
  displayedViews = value;
  const text = value.toLocaleString('en-US');
  const label = text + (value === 1 ? ' view' : ' views');
  views.setAttribute('aria-label', label);
  views.querySelector('.view-summary span').textContent = label;
  if (value <= previous || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    count.textContent = text;
    return;
  }

  const outgoing = document.createElement('span');
  const incoming = document.createElement('span');
  outgoing.ariaHidden = 'true';
  outgoing.textContent = previous.toLocaleString('en-US');
  incoming.textContent = text;
  count.replaceChildren(outgoing, incoming);

  const slide = { duration: 300, easing: 'ease-out' };
  outgoing.animate(
    [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(20px)' }],
    { ...slide, delay: 200, fill: 'forwards' }
  ).onfinish = () => outgoing.remove();
  incoming.animate(
    [{ opacity: 0, transform: 'translateY(-20px)' }, { opacity: 1, transform: 'none' }],
    { ...slide, delay: 250, fill: 'backwards' }
  );

  // Tint the eye and both numbers together, then fade back to the current theme.
  views.animate([
    { color: 'var(--view-frost)', offset: 100 / 1150 },
    { color: 'var(--view-frost)', offset: 550 / 1150, easing: 'ease-out' }
  ], 1150);
}

async function updateViews(visit) {
  try {
    const now = Date.now();
    const last = Number(localStorage.getItem('lastSiteView'));
    const increment = visit && (!last || now - last >= viewInterval);
    let value = Number(localStorage.getItem('siteViews'));
    if (published) {
      if (visit && Number.isSafeInteger(value) && value > 0) showViews(value);
      const action = increment ? 'hit' : 'get';
      const response = await fetch(`https://abacus.jasoncameron.dev/${action}/${location.hostname}/views`, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000)
      });
      if (!response.ok) throw new Error('Counter unavailable');
      value = (await response.json()).value;
    } else if (increment) {
      value++;
    }
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid view count');
    if (increment) localStorage.setItem('lastSiteView', now);
    localStorage.setItem('siteViews', value);
    statusLabel.textContent = published ? 'Live' : 'Local preview';
    showViews(value, increment);
  } catch {
    statusLabel.textContent = count.textContent === '-' ? 'Unavailable' : 'Offline';
  }
}

// Serialize simultaneous tab loads. Only a page load can register a visit.
function refreshViews(visit) {
  if (navigator.locks) return navigator.locks.request('siteViews', () => updateViews(visit));
  return updateViews(visit);
}

refreshViews(true);
window.addEventListener('storage', event => {
  if (event.key === 'siteViews' && event.newValue !== null) showViews(Number(event.newValue));
});
if (published) {
  setInterval(() => {
    if (!document.hidden) refreshViews(false);
  }, 30000);
}
