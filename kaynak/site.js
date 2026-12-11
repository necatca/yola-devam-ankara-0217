(() => {
  'use strict';

  const header = document.getElementById('site-header');
  const menu = document.getElementById('site-menu');
  const menuButton = header.querySelector('.site-menu-button');
  const links = [...header.querySelectorAll('.site-nav a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const track = document.getElementById('distance');
  const road = header.querySelector('.header-road');
  const roadPath = road.querySelector('#header-road-path');
  const roadGroups = [...header.querySelectorAll('.site-brand, .site-nav, .site-tools')];
  let requestedFrame = 0;

  function alignRoad() {
    const {left, width, height} = road.getBoundingClientRect();
    if (!width || !height) return;
    const lower = height - 1;
    const upper = lower - Math.min(12, Math.max(8, width * .0075));
    const spans = [];
    for (const group of roadGroups) {
      const box = group.getBoundingClientRect();
      if (!box.width) continue;
      const start = box.left - left;
      const end = box.right - left;
      const previous = spans[spans.length - 1];
      // Two adjoining groups share a shelf when there is no room for both curves.
      if (previous && start - previous.right < 52) previous.right = end;
      else spans.push({left: start, right: end});
    }
    const commands = [`M0 ${upper}`];
    spans.forEach((span, i) => {
      const before = i ? spans[i - 1].right : 0;
      const after = i + 1 < spans.length ? spans[i + 1].left : width;
      const down = Math.min(23, (span.left - before) * .35);
      const up = Math.min(23, (after - span.right) * .35);
      const entry = span.left - down / 2;
      const exit = span.right + up / 2;
      commands.push(`H${span.left - down} C${entry} ${upper} ${entry} ${lower} ${span.left} ${lower}`,
                    `H${span.right} C${exit} ${lower} ${exit} ${upper} ${span.right + up} ${upper}`);
    });
    commands.push(`H${width}`);
    road.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const edge = commands.join(' ');
    roadPath.setAttribute('d', edge);
    header.style.setProperty('--header-silhouette', `path("${edge} V0 H0 Z")`);
  }

  const roadLayout = new ResizeObserver(alignRoad);
  [road, ...roadGroups].forEach(item => roadLayout.observe(item));
  alignRoad();

  function paintHeader() {
    requestedFrame = 0;
    const readingLine = header.offsetHeight + Math.min(innerHeight * .28, 190);
    let current = 0;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top <= readingLine) current = i;
    }
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const extent = Math.max(1, document.scrollingElement.scrollHeight - innerHeight);
    const percent = Math.max(1, Math.min(100, scrollY / extent * 100));
    header.style.setProperty('--route-progress', percent.toFixed(2));
    header.classList.toggle('is-solid', track.getBoundingClientRect().bottom < innerHeight * .9);
  }

  function updateHeader() {
    if (!requestedFrame) requestedFrame = requestAnimationFrame(paintHeader);
  }

  function closeMenu() {
    if (menu.open) menu.close();
  }

  menuButton.addEventListener('click', () => {
    menu.showModal();
    menuButton.setAttribute('aria-expanded', 'true');
  });
  menu.addEventListener('close', () => menuButton.setAttribute('aria-expanded', 'false'));
  menu.querySelector('button').addEventListener('click', closeMenu);
  menu.addEventListener('click', event => {
    if (event.target.closest('a') || (event.target === menu && event.clientY > menu.getBoundingClientRect().bottom)) closeMenu();
  });
  const desktopMenu = matchMedia('(min-width:881px)');
  desktopMenu.addEventListener('change', event => { if (event.matches) closeMenu(); });

  const backToTop = document.querySelector('.yd-footer-bottom a[href="#anasayfa"]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let rewind = null;

  backToTop.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reducedMotion.matches) return;
    event.preventDefault();
    rewind?.abort();
    const controller = new AbortController();
    rewind = controller;
    const startY = Math.max(0, window.scrollY);
    const duration = Math.min(2200, Math.max(500, Math.sqrt(startY) * 24));
    let previousTime = performance.now();
    let elapsed = 0;
    let request = 0;
    function stop() { controller.abort(); }
    controller.signal.addEventListener('abort', () => {
      cancelAnimationFrame(request);
      rewind = null;
    }, {once: true});
    for (const type of ['wheel', 'pointerdown', 'keydown', 'hashchange', 'popstate', 'pagehide']) {
      window.addEventListener(type, stop, {passive: true, signal: controller.signal});
    }
    reducedMotion.addEventListener('change', stop, {signal: controller.signal});
    function advance(now) {
      // A slow video decode must not skip an entire shot during the rewind.
      elapsed += Math.min(45, Math.max(0, now - previousTime));
      previousTime = now;
      const t = Math.min(1, elapsed / duration);
      // Move the actual scroll position so all seven shots and their overlays play backwards together.
      const remaining = (1 - t) ** 3 * (1 + 3 * t);
      window.scrollTo({top: startY * remaining, behavior: 'instant'});
      if (t < 1) {
        request = requestAnimationFrame(advance);
      } else {
        stop();
        if (location.hash !== backToTop.hash) location.hash = backToTop.hash;
        header.querySelector('.site-brand').focus({preventScroll: true});
      }
    }
    request = requestAnimationFrame(advance);
  });

  addEventListener('scroll', updateHeader, {passive: true});
  addEventListener('resize', updateHeader, {passive: true});
  addEventListener('pageshow', updateHeader);
  paintHeader();
})();
