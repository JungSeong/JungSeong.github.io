(() => {
  const canvas = document.querySelector('.weather');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 860px)');

  // Window glass in the same 512 × 768 space as the daylight overlay.
  // Trace around the hanging leaves, lamp, robot arm and monitor.
  const glass = new Path2D(`
    M198 55L275 41V248L199 253L192 237V167L201 159L210 175V150L194 137
    L201 117L204 135L224 155V137L207 122L208 109L224 117V102L205 79L216 84L211 70Z
    M308 36L512 0V226L308 246Z
    M205 267L275 262V412L222 389L199 382L192 390V344L228 334L257 316L251 293L233 277Z
    M193 444L210 418L247 432L260 444L274 472H193Z
    M308 260L512 241V349L326 354L318 472H308Z`);
  const windows = [[240,169,8,8], [253,181,6,8], [240,230,8,7], [379,164,5,15],
    [419,194,3,4], [426,204,3,4], [493,197,5,5], [463,308,10,9], [477,321,9,8]];
  const drops = Array.from({ length: 220 }, () => ({
    x: Math.random() * 368, y: Math.random() * 520, depth: Math.random()
  }));

  function rain(t, count) {
    ctx.save();
    ctx.clip(glass);
    // The beacon and office windows are behind the rain.
    ctx.fillStyle = '#ffda93';
    windows.forEach(([x, y, w, h], i) => {
      ctx.globalAlpha = .46 * Math.max(0, Math.sin(t * (.4 + i * .07) + i * 9)) ** 5;
      ctx.fillRect(x, y, w, h);
    });
    ctx.globalAlpha = .85 * Math.max(0, Math.cos(t * 2.5)) ** 4;
    ctx.fillStyle = '#ff6865';
    ctx.fillRect(461, 74, 9, 8);
    ctx.fillStyle = '#fffad3';
    ctx.fillRect(464, 74, 3, 7);

    const wind = 0.055 + .022 * Math.sin(t * .75);
    for (let i = 0; i < count; i++) {
      const { x, y, depth } = drops[i];
      const speed = 175 + depth * depth * 460;
      const top = Math.floor((y + t * speed) % 520) - 32;
      const left = Math.round(173 + x - top * wind);
      const length = 2 + Math.floor(depth * 6);
      const width = depth > .9 ? 2 : 1;
      ctx.fillStyle = '#bddfff';
      ctx.globalAlpha = .09 + depth * .18;
      ctx.fillRect(left, top, width, length);
      ctx.fillRect(left - 1, top + length, width, length);
      ctx.globalAlpha *= 2;
      ctx.fillRect(left - 1, top + length * 2, width, 2);
    }

    // Beads cling to the glass before slipping down and leaving a faint trail.
    for (let i = 0; i < count / 10; i++) {
      const { x, y, depth } = drops[i];
      const phase = (t / (5 + depth * 5) + x) % 1;
      const slide = Math.max(0, (phase - .52) / .48) ** 2;
      const left = Math.round(188 + x * .87 + Math.sin(slide * 8));
      const top = Math.round(y * .65 + slide * 118);
      ctx.globalAlpha = Math.min(.65, phase * 4, (1 - phase) * 5);
      ctx.fillStyle = '#acdfff55';
      ctx.fillRect(left, top, 1, -Math.min(27, slide * 118));
      ctx.fillStyle = '#152046';
      ctx.fillRect(left - 1, top, 4, 5);
      ctx.fillStyle = '#cef4ff';
      ctx.fillRect(left, top, 2, 2);
      ctx.fillRect(left, top + 4, 2, 1);
    }
    ctx.restore();
  }

  function dust(t, count) {
    ctx.fillStyle = '#fff9cd';
    for (let i = 0; i < count / 5; i++) {
      const { x, y, depth } = drops[i];
      const phase = (y / 520 + t * (.012 + depth * .018)) % 1;
      ctx.globalAlpha = .82 * Math.sin(phase * Math.PI) ** 2;
      const size = depth > .6 ? 2 : 1;
      ctx.fillRect(Math.round(76 + x * .86 - phase * 70 + 9 * Math.sin(t * .5 + y)),
        Math.round(205 + phase * 385), size, size);
    }
    ctx.globalAlpha = 1;
  }

  let rainLevel;
  let visible = false;
  let frame, last, time = 0;
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const day = document.documentElement.dataset.theme === 'light';
    const elapsed = now - last;
    if (elapsed < (day && !rainLevel ? 60 : 32)) return;
    time += Math.min(elapsed, 100) / 1000;
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const count = mobile.matches ? 125 : drops.length;
    const change = Math.min(elapsed, 100) / 1500;
    rainLevel = Math.max(0, Math.min(1, rainLevel + (day ? -change : change)));
    if (rainLevel < 1) dust(time, count * (1 - rainLevel));
    if (rainLevel > 0) rain(time, count * rainLevel);
  }

  function sync() {
    cancelAnimationFrame(frame);
    const paused = reduced.matches || document.hidden || !visible;
    canvas.parentElement.classList.toggle('paused', paused);
    if (paused) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    rainLevel = document.documentElement.dataset.theme === 'light' ? 0 : 1;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
})();
