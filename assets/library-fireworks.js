(() => {
  const canvas = document.querySelector(".library-fireworks");
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const colors = ["#ffe4a1", "#c2edff", "#ffd1e7", "#e6d2ff"];
  const launchTime = 0.45;
  const maxLife = 2.2;
  const bursts = [];
  const pockets = [
    { x: [96, 129], y: [103, 135], radius: [84, 94] },
    { x: [140, 193], y: [183, 229], radius: [94, 110] },
    { x: [223, 271], y: [87, 119], radius: [67, 82] },
    { x: [705, 758], y: [104, 144], radius: [92, 108] },
    { x: [791, 815], y: [165, 212], radius: [68, 82] },
    { x: [752, 797], y: [230, 258], radius: [86, 99] }
  ];
  let nextBurst = 0.65;
  let recentPockets = [];
  let colorIndex = Math.floor(Math.random() * colors.length);
  const between = (min, max) => min + Math.random() * (max - min);
  const distance = (t) => 1 - Math.exp(-2.7 * t);

  function makeBurst(start) {
    const choices = pockets.filter((pocket) => !recentPockets.includes(pocket));
    const pocket = choices[Math.floor(Math.random() * choices.length)];
    recentPockets = [pocket, ...recentPockets.slice(0, 2)];
    const radius = between(...pocket.radius);
    const rotation = between(0, Math.PI * 2);
    const count = Math.round(between(50, 62));
    const burst = {
      start,
      x: between(...pocket.x),
      y: between(...pocket.y),
      color: colors[colorIndex],
      sparks: Array.from({ length: count }, (_, i) => {
        const angle = rotation + (i + between(-0.4, 0.4)) / count * Math.PI * 2;
        const speed = radius * between(0.48, 1.04);
        return {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: between(0.95, 2.4),
          life: between(1.35, maxLife)
        };
      })
    };
    colorIndex = (colorIndex + Math.ceil(between(0, colors.length - 1))) % colors.length;
    return burst;
  }

  let frame = 0;
  let previous;
  let time = 0;
  let visible = true;

  function draw(now) {
    if (previous !== undefined) time += Math.min((now - previous) / 1000, 0.05);
    previous = now;
    if (time >= nextBurst - launchTime) {
      bursts.push(makeBurst(nextBurst));
      nextBurst += between(1.5, 1.9);
    }
    while (bursts.length && time - bursts[0].start >= maxLife) bursts.shift();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(width / 900, 0, 0, height / 507, 0, 0);
    ctx.clearRect(0, 0, 900, 507);
    ctx.lineCap = "round";

    for (const burst of bursts) {
      const age = time - burst.start;
      ctx.strokeStyle = burst.color;
      ctx.fillStyle = "#fff8e9";
      if (age < 0) {
        const p = Math.max(0, 1 + age / launchTime);
        const y = burst.y + (1 - p) * 75;
        ctx.globalAlpha = p * 0.8;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(burst.x, y + 10 * p);
        ctx.lineTo(burst.x, y);
        ctx.stroke();
        continue;
      }

      const lead = distance(age);
      const tailAge = Math.max(0, age - 0.13);
      const trail = distance(tailAge);
      for (const spark of burst.sparks) {
        if (age >= spark.life) continue;
        const x = burst.x + spark.vx * lead;
        const y = burst.y + spark.vy * lead + 14 * age * age;
        const alpha = (1 - age / spark.life) ** 1.55;
        ctx.globalAlpha = alpha * 0.74;
        ctx.lineWidth = spark.size;
        ctx.beginPath();
        ctx.moveTo(burst.x + spark.vx * trail, burst.y + spark.vy * trail + 14 * tailAge * tailAge);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, spark.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    if (visible && !document.hidden && !motion.matches) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = undefined;
      ctx.clearRect(0, 0, 900, 507);
    }
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  sync();
})();
