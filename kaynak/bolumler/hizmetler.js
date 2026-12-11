(() => {
  const services = document.querySelector('.yd-services');
  if (!services) return;

  const tablist = services.querySelector('[role="tablist"]');
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const compact = window.matchMedia('(max-width: 690px)');

  function selectTab(next) {
    tabs.forEach((tab, index) => {
      const active = tab === next;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[index].hidden = !active;
      panels[index].toggleAttribute('data-reveal', active);
    });
  }

  tabs.forEach(tab => tab.addEventListener('click', () => selectTab(tab)));
  tablist.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const directions = compact.matches
      ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }
      : { ArrowUp: -1, ArrowDown: 1 };
    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (event.key in directions) next = (index + directions[event.key] + tabs.length) % tabs.length;
    else return;
    event.preventDefault();
    event.stopPropagation();
    selectTab(tabs[next]);
    tabs[next].focus();
  });

  const updateOrientation = () => tablist.setAttribute('aria-orientation', compact.matches ? 'horizontal' : 'vertical');
  updateOrientation();
  compact.addEventListener('change', updateOrientation);

  if ('IntersectionObserver' in window) {
    const heading = services.querySelector('h2');
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      services.classList.add('yd-services--enter');
      observer.disconnect();
    }, { threshold: .5 });
    observer.observe(heading);
  }
})();
