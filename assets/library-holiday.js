(() => {
  const hero = document.querySelector('.library-holiday');
  if (!hero) return;
  const snow = hero.querySelector('.library-holiday-snow');
  if (!snow) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  const flakes = document.createDocumentFragment();
  for (let index = 0; index < 48; index += 1) {
    const flake = document.createElement('span');
    flake.className = 'library-holiday-flake';
    // Fixed, staggered positions avoid a fresh burst of snow on every load.
    const values = {
      x: `${2 + (index * 37) % 94}%`,
      size: `${3 + (index % 5)}px`,
      alpha: `${0.82 + (index % 4) * 0.06}`,
      rest: `${4 + (index * 29) % 88}%`,
      duration: `${12 + (index * 7) % 13}s`,
      delay: `${-((index * 11) % 23) - 1}s`,
      drift: `${index % 2 ? -14 : 18}px`
    };
    for (const [name, value] of Object.entries(values)) flake.style.setProperty(`--${name}`, value);
    flakes.append(flake);
  }
  snow.append(flakes);
  hero.classList.add('is-snow-ready');

  function syncMotion() {
    hero.classList.toggle('is-snow-running', visible && !document.hidden && !reducedMotion.matches);
  }

  document.addEventListener('visibilitychange', syncMotion);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncMotion);
  else reducedMotion.addListener(syncMotion);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    });
    observer.observe(hero);
  } else {
    visible = true;
  }
  syncMotion();
})();
