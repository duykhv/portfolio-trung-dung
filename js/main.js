(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', b === on));

  /* âm thanh tổng hợp, mặc định tắt */
  let ac, pad, sound = false;
  const tone = (f0, f1, dur, peak = 0.08, type = 'sine') => {
    if (!sound) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  };
  $('#sound').addEventListener('click', (ev) => {
    sound = !sound;
    ev.currentTarget.setAttribute('aria-pressed', sound); ev.currentTarget.textContent = sound ? 'Tắt âm thanh' : 'Bật âm thanh';
    if (!ac) {
      ac = new AudioContext(); pad = ac.createGain(); pad.gain.value = 0.035; pad.connect(ac.destination);
      [55, 82.5, 110.4, 165.3].forEach((f, i) => { const o = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(), g = ac.createGain(); o.frequency.value = f; g.gain.value = 0.6; l.frequency.value = 0.05 + i * 0.03; d.gain.value = 0.4; l.connect(d).connect(g.gain); o.connect(g).connect(pad); o.start(); l.start(); });
    }
    if (sound) ac.resume(); else ac.suspend();
  });
  document.addEventListener('click', (e) => { if (e.target.closest('button, a') && !e.target.closest('#sound')) tone(520, 880, 0.09, 0.05); });

  /* tên bay vào từng chữ */
  const h1 = $('#name'); let k = 0;
  h1.setAttribute('aria-label', h1.textContent);
  h1.innerHTML = h1.textContent.split(' ').map((w) => `<span class="w" aria-hidden="true">${[...w].map((c) => `<span class="ch" style="--i:${k++}">${c}</span>`).join('')}</span>`).join(' ');

  /* bầu trời: sao 3 lớp, chòm sao theo chuột, sao băng, thiên thạch, bước nhảy */
  const bg = $('#space'), b = bg.getContext('2d'), fx = $('#fx'), f = fx.getContext('2d');
  let W, H, stars = [], mx = -999, my = -999, warp = 0, shoot = null, meteors = [], parts = [], score = 0, last = performance.now(), nextShoot = 2, nextMeteor = 3;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight;
    for (const [c, x] of [[bg, b], [fx, f]]) { c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }
    stars = Array.from({ length: Math.min(320, Math.round(W * H / 4200)) }, () => ({ x: rnd(0, W), y: rnd(0, H), z: rnd(0.2, 1), t: rnd(0, 6) }));
    if (calm) sky(0, 0);
  };
  function sky(now, dt) {
    b.fillStyle = '#060b22'; b.fillRect(0, 0, W, H);
    const near = [];
    for (const s of stars) {
      if (warp > 0) { const dx = s.x - W / 2, dy = s.y - H / 2; s.x += dx * dt * 3 * s.z * warp; s.y += dy * dt * 3 * s.z * warp; }
      else s.y += dt * s.z * 6;
      if (s.x < 0 || s.x > W || s.y < 0 || s.y > H) { s.x = rnd(W * 0.2, W * 0.8); s.y = rnd(H * 0.2, H * 0.8); if (!warp) s.y = 0; }
      const px = s.x + (mx > 0 ? (W / 2 - mx) * s.z * 0.02 : 0), py = ((s.y - scrollY * s.z * 0.15) % H + H) % H;
      const a = 0.45 + 0.55 * Math.abs(Math.sin(now / 900 + s.t));
      if (warp > 0.05) { b.strokeStyle = `rgba(200,220,255,${a})`; b.lineWidth = s.z * 2; b.beginPath(); b.moveTo(px, py); b.lineTo(px - (s.x - W / 2) * warp * 0.18, py - (s.y - H / 2) * warp * 0.18); b.stroke(); }
      else { b.fillStyle = `rgba(215,230,255,${a * s.z})`; b.beginPath(); b.arc(px, py, s.z * 1.7, 0, 7); b.fill(); }
      if (Math.hypot(px - mx, py - my) < 130) near.push([px, py]);
    }
    b.strokeStyle = 'rgba(127,178,255,.35)'; b.lineWidth = 1;
    near.slice(0, 9).forEach(([x, y], i) => { b.beginPath(); b.moveTo(mx, my); b.lineTo(x, y); if (near[i + 1]) b.lineTo(...near[i + 1]); b.stroke(); });
    if (shoot) {
      shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt; shoot.l -= dt;
      const g = b.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.14, shoot.y - shoot.vy * 0.14); g.addColorStop(0, '#fff'); g.addColorStop(1, 'transparent');
      b.strokeStyle = g; b.lineWidth = 2; b.beginPath(); b.moveTo(shoot.x, shoot.y); b.lineTo(shoot.x - shoot.vx * 0.14, shoot.y - shoot.vy * 0.14); b.stroke();
      if (shoot.l < 0) shoot = null;
    }
  }
  const add = (p) => { if (!calm && parts.length < 320) parts.push({ vx: 0, vy: 0, g: 0, life: 1, fade: 1, r: 3, c: '#ffce3a', ...p }); };
  const burst = (x, y, n, sp, colors) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7), v = rnd(sp * 0.3, sp); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 60, r: rnd(1.5, 4), c: colors[i % colors.length], fade: rnd(0.8, 1.6) }); } };
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    warp = Math.max(0, warp - dt * 0.6);
    if ((nextShoot -= dt) < 0) { nextShoot = rnd(2, 6); shoot = { x: rnd(W * 0.3, W), y: rnd(0, H * 0.4), vx: -rnd(500, 800), vy: rnd(200, 340), l: 1 }; }
    if ((nextMeteor -= dt) < 0 && meteors.length < 3) { nextMeteor = rnd(3, 7); const left = Math.random() < 0.5; meteors.push({ x: left ? -40 : W + 40, y: rnd(90, H * 0.75), vx: (left ? 1 : -1) * rnd(55, 120), vy: rnd(-12, 40), r: rnd(14, 24), a: 0, shape: Array.from({ length: 9 }, () => rnd(0.72, 1.15)) }); }
    sky(now, dt);
    f.clearRect(0, 0, W, H);
    meteors = meteors.filter((m) => m.x > -60 && m.x < W + 60 && !m.dead);
    for (const m of meteors) {
      m.x += m.vx * dt; m.y += m.vy * dt; m.a += dt;
      if (Math.random() < 0.5) add({ x: m.x - Math.sign(m.vx) * m.r, y: m.y, vx: -m.vx * 0.4, r: rnd(1, 3), c: '#ff8a3d', fade: 2.2 });
      f.save(); f.translate(m.x, m.y); f.rotate(m.a); f.fillStyle = '#8a7a72'; f.beginPath();
      m.shape.forEach((s, i) => { const a = i / m.shape.length * Math.PI * 2; f.lineTo(Math.cos(a) * m.r * s, Math.sin(a) * m.r * s); });
      f.closePath(); f.fill(); f.fillStyle = '#5e514c'; f.beginPath(); f.arc(m.r * 0.25, -m.r * 0.2, m.r * 0.24, 0, 7); f.arc(-m.r * 0.3, m.r * 0.25, m.r * 0.16, 0, 7); f.fill(); f.restore();
    }
    parts = parts.filter((p) => (p.life -= dt * p.fade) > 0);
    for (const p of parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; f.globalAlpha = Math.min(1, p.life * 1.6); f.fillStyle = p.c; f.beginPath(); f.arc(p.x, p.y, p.r, 0, 7); f.fill(); }
    f.globalAlpha = 1;
    move(dt);
    requestAnimationFrame(tick);
  }
  let trail = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; if (e.timeStamp - trail > 28) { trail = e.timeStamp; add({ x: mx + 6, y: my + 10, vx: rnd(-20, 20), vy: rnd(30, 80), r: rnd(1.5, 3.5), c: Math.random() < 0.5 ? '#ffce3a' : '#7fb2ff', fade: 2 }); } }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('dialog, .astro, button, a, .hud')) return;
    const m = meteors.find((m) => Math.hypot(m.x - e.clientX, m.y - e.clientY) < m.r + 16);
    if (m) { m.dead = true; $('#score').textContent = ++score; burst(m.x, m.y, 34, 220, ['#ff8a3d', '#ffce3a', '#8a7a72']); tone(180, 40, 0.3, 0.18, 'sawtooth'); }
    else burst(e.clientX, e.clientY, 14, 130, ['#7fb2ff', '#fff']);
  });
  $('#warp').addEventListener('click', () => {
    if (!calm) { warp = 1; tone(80, 900, 1.1, 0.12, 'sawtooth'); }
    setTimeout(() => $('#bai-tap').scrollIntoView(), calm ? 0 : 900);
  });

  /* phi hành gia: kéo và ném, nảy trong khung màn hình */
  const astro = $('#astro');
  let ax = 0, ay = 0, vx = 0, vy = 0, held = false, lx, ly, lt, spin = 0;
  astro.addEventListener('pointerdown', (e) => { e.preventDefault(); astro.setPointerCapture(e.pointerId); held = true; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; vx = vy = 0; });
  astro.addEventListener('pointermove', (e) => { if (!held) return; const dx = e.clientX - lx, dy = e.clientY - ly, dt = Math.max(e.timeStamp - lt, 8) / 1000; ax += dx; ay += dy; vx = dx / dt; vy = dy / dt; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; place(); });
  ['pointerup', 'pointercancel'].forEach((n) => astro.addEventListener(n, () => { held = false; if (calm) vx = vy = 0; }));
  const place = () => { astro.style.translate = `${ax}px ${ay}px`; astro.style.rotate = `${spin}deg`; };
  function move(dt) {
    if (held) return;
    const r = astro.getBoundingClientRect();
    if (r.bottom < 0 || r.top > H) return;
    ax += vx * dt; ay += vy * dt; spin += vx * dt * 0.12;
    if ((r.left < 0 && vx < 0) || (r.right > W && vx > 0)) vx *= -0.8;
    if ((r.top < 0 && vy < 0) || (r.bottom > H && vy > 0)) vy *= -0.8;
    const drag = Math.pow(0.45, dt); vx *= drag; vy *= drag;
    if (Math.hypot(vx, vy) < 40) { const t = performance.now() / 1000; ax += (-ax) * dt * 0.8 + Math.cos(t) * dt * 6; ay += (-ay) * dt * 0.8 + Math.sin(t * 1.3) * dt * 12; spin += (Math.sin(t * 0.7) * 8 - spin) * dt * 2; }
    place();
  }

  /* hệ hành tinh */
  const system = $('#system'), planets = $$('.planet'), wide = matchMedia('(min-width: 56.01rem)');
  const orbit = planets.map((_, i) => ({ r: 0.2 + i * 0.058, a: i * 2.5 + 0.6, v: 0.13 - i * 0.012 }));
  const rings = orbit.map((o) => { const d = document.createElement('i'); d.className = 'ring'; d.style.width = `${o.r * 176}%`; d.style.height = `${o.r * 162}%`; system.prepend(d); return d; });
  let paused = false, prev = performance.now();
  const spinPlanets = (now) => {
    const dt = Math.min((now - prev) / 1000, 0.05); prev = now;
    if (wide.matches) {
      const w = system.clientWidth, h = system.clientHeight;
      planets.forEach((p, i) => { const o = orbit[i]; if (!paused && !calm) o.a += o.v * dt; p.style.translate = `${w / 2 + Math.cos(o.a) * o.r * w * 0.88}px ${h / 2 + Math.sin(o.a) * o.r * h * 0.81}px`; p.style.zIndex = Math.sin(o.a) > 0 ? 3 : 1; });
    } else planets.forEach((p) => { p.style.translate = ''; });
    requestAnimationFrame(spinPlanets);
  };
  planets.forEach((p) => { p.addEventListener('pointerenter', () => { paused = true; }); p.addEventListener('pointerleave', () => { paused = false; }); p.addEventListener('focus', () => { paused = true; }); p.addEventListener('blur', () => { paused = false; }); });
  requestAnimationFrame(spinPlanets);

  /* thẻ nghiêng theo chuột */
  $$('.tilt').forEach((c) => {
    c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; c.style.setProperty('--mx', `${x}px`); c.style.setProperty('--my', `${y}px`); if (!calm && e.pointerType === 'mouse') c.style.transform = `perspective(700px) rotateX(${(0.5 - y / r.height) * 10}deg) rotateY(${(x / r.width - 0.5) * 12}deg)`; });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; c.style.removeProperty('--mx'); });
  });

  /* gửi tín hiệu */
  $('#signal').addEventListener('click', () => {
    $('#sent').textContent = 'Tín hiệu đã tới Trái Đất. Danke, hẹn gặp ở chuyến bay sau!';
    for (let i = 0; i < 6; i++) setTimeout(() => { burst(rnd(W * 0.12, W * 0.88), rnd(H * 0.15, H * 0.6), 46, 240, [['#ffce3a', '#fff'], ['#7fb2ff', '#c9ffd9'], ['#ff7ab0', '#d9c6ff']][i % 3]); tone(300 + i * 90, 1200, 0.25, 0.07); }, i * 260);
  });

  /* mục đang xem, độ cao */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) $$('nav a').forEach((a) => a.classList.toggle('on', a.hash === `#${e.target.id}`)); }), { rootMargin: '-45% 0px -50% 0px' });
  $$('.page').forEach((p) => io.observe(p));
  const alt = () => { $('#ship').style.top = `${Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 96}%`; };
  addEventListener('scroll', alt, { passive: true }); alt();

  /* cửa sổ bài */
  const win = $('#win'), seen = new Set();
  const typing = new WeakMap();
  const type = () => $$('[data-type]', win).filter((el) => el.offsetParent).forEach((el) => {
    if (calm || typing.has(el)) return;
    const text = el.textContent; let i = 0; el.textContent = '';
    typing.set(el, setInterval(() => { i += 4; el.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typing.get(el)); }, 16));
  });
  const open = (n) => {
    $$('.doc').forEach((d) => { d.hidden = +d.dataset.n !== n; });
    $$('.wtabs button').forEach((t) => t.setAttribute('aria-pressed', +t.dataset.tab === n));
    const fresh = !win.open;
    if (fresh) win.showModal();
    history[fresh ? 'pushState' : 'replaceState']({ bai: n }, '', `#bai-${n}`);
    $('#wbody').scrollTop = 0;
    seen.add(n); planets[n - 1].classList.add('seen');
    $('#count').textContent = `${seen.size} / 6`; $('#bar').style.width = `${seen.size / 6 * 100}%`;
    type();
  };
  /* bay tới hành tinh: ảnh hành tinh phóng to rồi mới mở màn bài tập */
  let flying = false;
  const travel = (p) => {
    if (flying) return;
    if (calm) { open(+p.dataset.open); return; }
    flying = true; paused = true;
    const ball = $('.ball', p), r = ball.getBoundingClientRect(), t = ball.cloneNode();
    t.className = 'traveller';
    Object.assign(t.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.append(t);
    tone(120, 700, 0.6, 0.1, 'sawtooth'); warp = 0.6;
    const k = Math.max(W, H) * 1.5 / r.width;
    t.animate([{ transform: 'none' }, { transform: `translate(${W / 2 - r.left - r.width / 2}px, ${H * 0.9 - r.top - r.height / 2}px) scale(${k})` }], { duration: 650, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' })
      .finished.then(() => { open(+p.dataset.open); t.remove(); flying = false; });
  };
  planets.forEach((p) => p.addEventListener('click', () => travel(p)));
  $$('.wtabs button').forEach((t) => t.addEventListener('click', () => open(+t.dataset.tab)));
  let done = false;
  addEventListener('popstate', () => { if (win.open && !history.state?.bai) win.close(); });
  win.addEventListener('close', () => { if (history.state?.bai) history.back(); else history.replaceState(null, '', '#bai-tap'); paused = false; if (seen.size === 6 && !done) { done = true; for (let i = 0; i < 5; i++) setTimeout(() => burst(rnd(W * 0.2, W * 0.8), rnd(H * 0.2, H * 0.6), 40, 230, ['#ffce3a', '#7fb2ff', '#fff']), i * 220); } });
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));

  const nums = $$('.nums button'), stps = $$('.stp'); let step = 0;
  const go = (i) => { step = (i + 12) % 12; press(nums, nums[step]); stps.forEach((s, j) => { s.hidden = j !== step; }); $('#fuel').style.width = `${(step + 1) / 12 * 100}%`; };
  nums.forEach((n, i) => n.addEventListener('click', () => go(i)));
  $('#stepPrev').addEventListener('click', () => go(step - 1));
  $('#stepNext').addEventListener('click', () => go(step + 1));

  $$('[data-tabs]').forEach((g) => $$('button', g).forEach((t, i) => t.addEventListener('click', () => {
    press($$('button', g), t);
    $$(`[data-pane="${g.dataset.tabs}"]`).forEach((p, j) => { p.hidden = j !== i; });
    type();
  })));
  const cards = $$('.srccard');
  $$('.star').forEach((s) => s.addEventListener('click', () => { press($$('.star'), s); cards.forEach((c, i) => { c.hidden = i !== +s.dataset.i; }); }));
  $$('.flip').forEach((c) => c.addEventListener('click', () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true')));
  $$('[data-copy]').forEach((c) => c.addEventListener('click', async () => {
    const old = c.textContent;
    try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Đã sao chép'; } catch { c.textContent = 'Trình duyệt không cho sao chép'; }
    setTimeout(() => { c.textContent = old; }, 1400);
  }));

  $$('.shot').forEach((s) => s.addEventListener('click', () => { $('#lbImg').src = s.dataset.zoom; $('#lbImg').alt = s.dataset.cap; $('#lbCap').textContent = s.dataset.cap; $('#lb').showModal(); }));
  let zoom = 1;
  const setZoom = (z) => { zoom = Math.min(2.5, Math.max(0.6, z)); $('#pvPages').style.setProperty('--z', zoom); };
  $('#pvIn').addEventListener('click', () => setZoom(zoom + 0.25));
  $('#pvOut').addEventListener('click', () => setZoom(zoom - 0.25));
  $$('[data-read]').forEach((r) => r.addEventListener('click', () => {
    const n = r.dataset.read;
    $('#pvTitle').textContent = `Báo cáo Bài ${n}`;
    $('#pvPages').innerHTML = window.PAGES[n].map(([w, h], i) => `<img src="assets/pages/b${n}-${i + 1}.webp" width="${w}" height="${h}" alt="Trang ${i + 1}" loading="lazy">`).join('');
    $('#pvDl').href = `assets/pdf/bai-${n}.pdf`; $('#pvDl').download = `DoTrungDung_26041692_Bai${n}.pdf`;
    setZoom(1); $('#pv').showModal(); $('#pvPages').scrollTop = 0;
  }));

  size(); addEventListener('resize', size);
  if (!calm) requestAnimationFrame(tick);
  const hash = location.hash.match(/^#bai-([1-6])$/);
  if (hash) open(+hash[1]);
})();
