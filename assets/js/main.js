(() => {
  'use strict';
  const nav = document.querySelector('#site-nav');
  const toggle = document.querySelector('.nav-toggle');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  }
  toggle.addEventListener('click', event => {
    const open = !nav.classList.contains('open');
    setMenu(open);
    if (open && event.detail === 0) nav.querySelector('a').focus();
  });
  document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (nav.classList.contains('open') && !event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.matchMedia('(min-width:991px)').addEventListener('change', event => {
    if (event.matches) setMenu(false);
  });
  const items = Array.from(document.querySelectorAll('.gallery-item'));
  const dialog = document.querySelector('#lightbox');
  if (!dialog || !items.length) return;
  const photo = document.querySelector('#lightbox-image');
  const caption = document.querySelector('#lightbox-caption');
  const filters = document.querySelectorAll('[data-filter]');
  let visible = items;
  let active = 0;

  function displayPhoto(index) {
    active = (index + visible.length) % visible.length;
    const item = visible[active];
    photo.src = item.href;
    photo.alt = item.dataset.caption;
    caption.textContent = (active + 1) + ' / ' + visible.length + ' · ' + item.dataset.caption;
  }
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
      for (const item of items) item.hidden = filter.dataset.filter !== 'Alle' && item.dataset.category !== filter.dataset.filter;
      visible = items.filter(item => !item.hidden);
      document.querySelector('#gallery-status').textContent = visible.length + ' Fotos im Bereich ' + filter.dataset.filter;
    });
  }
  for (const item of items) {
    item.addEventListener('click', event => {
      if (typeof dialog.showModal !== 'function' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      displayPhoto(visible.indexOf(item));
      dialog.showModal();
    });
  }
  for (const button of dialog.querySelectorAll('[data-lb]')) {
    button.addEventListener('click', () => displayPhoto(active + Number(button.dataset.lb)));
  }
  dialog.querySelector('.lb-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    displayPhoto(active + (event.key === 'ArrowLeft' ? -1 : 1));
  });
})();
