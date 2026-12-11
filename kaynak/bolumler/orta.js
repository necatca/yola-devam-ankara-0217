(() => {
  const title = document.getElementById('yd-about-title');
  if (!title) return;
  title.setAttribute('data-scrubbed', '');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let frame = 0;
  function sync() {
    frame = 0;
    if (!motion.matches) return;
    const box = title.getBoundingClientRect();
    const progress = (innerHeight - box.top) / (innerHeight + box.height);
    function phase(start, end) {
      return Math.max(0, Math.min(1, (progress - start) / (end - start)));
    }
    const call = phase(.08, .39);
    const swing = Math.sin(Math.PI * call) * Math.sin(4 * Math.PI * call);
    const wave = call + (1 - call) * Math.sin(2 * Math.PI * call) ** 2;
    title.style.setProperty('--yd-ring-angle', (swing * 6).toFixed(2) + 'deg');
    title.style.setProperty('--yd-wave-alpha', (.28 + .47 * wave).toFixed(3));
    title.style.setProperty('--yd-wave-offset', (.55 * (1 - wave)).toFixed(3));
    const key = phase(.39, .64);
    const eased = key * key * (3 - 2 * key);
    title.style.setProperty('--yd-key-angle', (-14 * (1 - eased)).toFixed(2) + 'deg');
    title.style.setProperty('--yd-key-height', (-2 * (1 - eased)).toFixed(2) + 'px');
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(sync); }
  function track(visible) {
    if (visible) addEventListener('scroll', schedule, {passive: true});
    else removeEventListener('scroll', schedule);
    schedule();
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => track(entry.isIntersecting), {rootMargin: '120px'});
    observer.observe(title);
  } else {
    track(true);
  }
  addEventListener('resize', schedule, {passive: true});
  motion.addEventListener('change', schedule);
  sync();
})();

(() => {
  const regions = document.querySelector('.yd-regions');
  if (!regions) return;

  const map = regions.querySelector('.yd-regions__map');
  const mapLabel = map.querySelector('[data-district-label]');
  const heading = regions.querySelector('[data-district-heading]');
  const areas = regions.querySelector('[data-district-areas]');
  const buttons = regions.querySelectorAll('button[data-area]');

  function selectDistrict(selected) {
    if (selected.getAttribute('aria-pressed') === 'true') return;
    buttons.forEach(button => {
      button.setAttribute('aria-pressed', String(button === selected));
    });
    const name = selected.textContent.trim();
    heading.textContent = name;
    areas.textContent = selected.dataset.area;
    mapLabel.textContent = name;
    map.style.setProperty('--pin-x', selected.dataset.x + '%');
    map.style.setProperty('--pin-y', selected.dataset.y + '%');
  }

  for (const button of buttons) {
    button.addEventListener('click', () => selectDistrict(button));
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      regions.toggleAttribute('data-map-visible', entry.isIntersecting);
    });
    observer.observe(regions);
  } else {
    regions.setAttribute('data-map-visible', '');
  }
})();
