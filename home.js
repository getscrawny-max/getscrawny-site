(() => {
  const selector = document.querySelector(".topic-selector");
  const buttons = [...selector.querySelectorAll("button")];
  const panels = buttons.map(button => document.getElementById(button.getAttribute("aria-controls")));

  function selectTopic(selectedButton) {
    buttons.forEach((button, index) => {
      const selected = button === selectedButton;
      button.setAttribute("aria-pressed", String(selected));
      panels[index].hidden = !selected;
    });
  }

  selectTopic(buttons[0]);
  buttons.forEach(button => {
    button.addEventListener("click", () => selectTopic(button));
  });
  selector.hidden = false;

  const art = document.querySelector(".hero-art");
  const frames = [...art.querySelectorAll("[data-pose]")];
  const sources = [...art.querySelectorAll("image")].map(image => {
    const source = new Image();
    source.src = image.getAttribute("href");
    return source;
  });
  const motionButton = document.querySelector(".hero-motion");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const poses = [0, 1, 2, 1];
  let step = 0;
  let loop = null;
  let paused = false;
  let inView = !("IntersectionObserver" in window);

  function showStep(nextStep) {
    frames[poses[step]].setAttribute("hidden", "");
    frames[poses[nextStep]].removeAttribute("hidden");
    step = nextStep;
  }

  function syncPlayback() {
    const ready = sources.every(source => source.complete && source.naturalWidth > 0);
    const canAnimate = ready && !reducedMotion.matches;
    motionButton.hidden = !canAnimate;
    if (!canAnimate || paused || !inView || document.hidden) {
      window.clearInterval(loop);
      loop = null;
      if (reducedMotion.matches && step !== 0) showStep(0);
      return;
    }
    if (loop === null) {
      loop = window.setInterval(() => showStep((step + 1) % poses.length), 1600);
    }
  }

  motionButton.addEventListener("click", () => {
    paused = !paused;
    motionButton.classList.toggle("is-paused", paused);
    motionButton.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
    syncPlayback();
  });
  document.addEventListener("visibilitychange", syncPlayback);
  reducedMotion.addEventListener("change", syncPlayback);
  sources.forEach(source => source.addEventListener("load", syncPlayback));
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(art);
  }
  syncPlayback();
})();
