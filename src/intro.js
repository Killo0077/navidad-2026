/* PRESENTACIÓN DE PAPÁ NOEL (animación en código, sin vídeo)
 * Se ejecuta dentro de la carta cifrada, justo después de acertar la contraseña.
 * Para cambiar el guion, edita privado/guion-santa.json y vuelve a generar los audios.
 */
(() => {
  "use strict";
  const padre = window.parent !== window ? window.parent : null;
  document.getElementById("replay-intro")?.addEventListener("click", () => padre?.NavidadPresentacion?.repetir());
  const raiz = document.getElementById("intro");
  if (!raiz) { padre?.NavidadAudio?.resumeAfterIntro?.(); return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { raiz.remove(); padre?.NavidadAudio?.resumeAfterIntro?.(); return; }

  // ───────────────────────── GUION ─────────────────────────
  // dice: lo que dice Papá Noel (se oye y sale como subtítulo)
  // fuerte: true → voz más grave y lenta (para los "jo, jo, jo")
  // espera: segundos de pausa · hasta: espera a ese segundo desde el inicio
  // nombre: muestra un nombre brillante grande (con lluvia de estrellas) · sale: Papá Noel se despide volando
  const GUION = window.NAVIDAD?.intro?.guion || [];
  if (!GUION.length) { raiz.remove(); padre?.NavidadAudio?.resumeAfterIntro?.(); return; }
  // ──────────────────────────────────────────────────────────

  const voz = padre && padre.NavidadVoz;
  voz?.cargar(window.NAVIDAD?.narraciones || {});
  const musica = padre && padre.NavidadAudio;
  const lienzo = document.getElementById("intro-lienzo");
  const sub = document.getElementById("intro-sub");
  const cartel = document.getElementById("intro-nombre");
  const c = lienzo.getContext("2d");
  document.body.classList.add("intro-activa");
  musica?.pauseForIntro?.();

  let W = 0, H = 0, dpr = 1, terminado = false, raf = 0;
  let reloj0 = performance.now(), ultimo = reloj0;
  const ABORTAR = Symbol("abortar");
  let despertar = [];

  // ─────────── utilidades ───────────
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const salida = t => 1 - Math.pow(1 - t, 3);
  const entrada = t => t * t * t;
  const bezier = (a, b, d, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * d;

  // ─────────── escenario fijo ───────────
  const estrellas = Array.from({ length: 170 }, () => ({ x: azar(), y: azar() * 0.7, r: 0.4 + azar() * 1.5, f: azar() * 6, v: 0.6 + azar() * 2 }));
  const nieve = Array.from({ length: 130 }, () => ({ x: azar(), y: azar(), r: 0.8 + azar() * 2.4, v: 0.04 + azar() * 0.09, d: azar() * 6 }));
  const montes = Array.from({ length: 12 }, (_, i) => ({ x: i / 11, h: 0.1 + azar() * 0.14 }));
  const colinas = Array.from({ length: 9 }, (_, i) => ({ x: i / 8, h: 0.04 + azar() * 0.05 }));
  const abetos = Array.from({ length: 34 }, () => ({ x: azar(), s: 0.6 + azar() * 0.9, capa: azar() }));
  const casas = Array.from({ length: 11 }, (_, i) => ({ x: 0.1 + (i / 11) * 0.8 + azar() * 0.03, w: 0.016 + azar() * 0.014, h: 0.02 + azar() * 0.02, l: azar() > 0.25 }));
  let cielo = null;

  function ajustar() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = raiz.clientWidth; H = raiz.clientHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    cielo = c.createLinearGradient(0, 0, 0, H);
    cielo.addColorStop(0, "#04061a"); cielo.addColorStop(0.45, "#101c44"); cielo.addColorStop(0.8, "#2c3a73"); cielo.addColorStop(1, "#4b4a80");
  }
  window.addEventListener("resize", ajustar);
  ajustar();

  function suave(puntos, base, escala, color, y0) {
    c.beginPath(); c.moveTo(0, H);
    puntos.forEach((p, i) => {
      const x = p.x * W, y = y0 - p.h * escala;
      if (i === 0) c.lineTo(x, y);
      else { const q = puntos[i - 1]; c.quadraticCurveTo((q.x * W + x) / 2, (y0 - q.h * escala + y) / 2 - 6, x, y); }
    });
    c.lineTo(W, H); c.closePath(); c.fillStyle = color; c.fill();
  }

  function fondo(t) {
    c.fillStyle = cielo; c.fillRect(0, 0, W, H);
    // aurora
    c.save(); c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) {
      c.beginPath(); c.moveTo(0, H * 0.4);
      for (let x = 0; x <= W; x += W / 24) c.lineTo(x, H * (0.2 + k * 0.08) + Math.sin(x * 0.004 + t * 0.35 + k * 2) * H * 0.05);
      for (let x = W; x >= 0; x -= W / 24) c.lineTo(x, H * (0.34 + k * 0.1) + Math.sin(x * 0.003 + t * 0.25 + k) * H * 0.06);
      c.closePath();
      const g = c.createLinearGradient(0, H * 0.15, 0, H * 0.5);
      g.addColorStop(0, k ? "rgba(150,90,255,0)" : "rgba(60,255,170,0)");
      g.addColorStop(0.5, k ? "rgba(150,90,255,.10)" : "rgba(60,255,170,.11)"); g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g; c.fill();
    }
    c.restore();
    for (const e of estrellas) {
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * e.v + e.f));
      c.fillStyle = "#fff6dc"; c.beginPath(); c.arc(e.x * W, e.y * H, e.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // luna
    const mx = W * 0.8, my = H * 0.17, mr = Math.min(W, H) * 0.055;
    const halo = c.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4.2);
    halo.addColorStop(0, "rgba(255,240,190,.45)"); halo.addColorStop(1, "rgba(255,240,190,0)");
    c.fillStyle = halo; c.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    c.fillStyle = "#fff4cf"; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
    c.fillStyle = "rgba(230,205,150,.35)"; c.beginPath(); c.arc(mx - mr * 0.3, my - mr * 0.15, mr * 0.28, 0, 7); c.fill();
    c.beginPath(); c.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.18, 0, 7); c.fill();
    // montañas lejanas y castillo
    suave(montes, 0, H, "#1b2552", H * 0.78);
    c.fillStyle = "#12193b";
    const cx = W * 0.17, cy = H * 0.78 - 0.14 * H;
    c.fillRect(cx - 40, cy - 28, 80, 34);
    [[-46, 54], [-14, 70], [18, 62], [42, 48]].forEach(([dx, h]) => {
      c.fillRect(cx + dx - 8, cy - h, 16, h + 8);
      c.beginPath(); c.moveTo(cx + dx - 11, cy - h); c.lineTo(cx + dx, cy - h - 24); c.lineTo(cx + dx + 11, cy - h); c.fill();
    });
    c.fillStyle = "#ffcb69";
    [[-46, -40], [-14, -52], [18, -44], [42, -34], [-4, -12], [8, -12]].forEach(([dx, dy], i) => { if (Math.sin(t * 2 + i * 3) > -0.7) c.fillRect(cx + dx - 2, cy + dy, 4, 6); });
    suave(colinas, 0, H, "#0f1736", H * 0.86);
    // aldea
    for (const casa of casas) {
      const x = casa.x * W, y = H * 0.86 - 4, w = casa.w * W + 10, h = casa.h * H + 10;
      c.fillStyle = "#0a0f26"; c.fillRect(x, y - h, w, h);
      c.beginPath(); c.moveTo(x - 3, y - h); c.lineTo(x + w / 2, y - h - h * 0.6); c.lineTo(x + w + 3, y - h); c.fill();
      c.fillStyle = "#e6e9ff"; c.beginPath(); c.moveTo(x - 3, y - h); c.lineTo(x + w / 2, y - h - h * 0.6); c.lineTo(x + w / 2 + 3, y - h - h * 0.6 + 4); c.lineTo(x + w + 3, y - h); c.lineTo(x, y - h + 3); c.fill();
      if (casa.l) { c.fillStyle = "#ffc765"; c.fillRect(x + w * 0.3, y - h * 0.65, w * 0.28, h * 0.32); }
    }
    // colina nevada y abetos
    suave([{ x: 0, h: 0.05 }, { x: 0.25, h: 0.09 }, { x: 0.55, h: 0.05 }, { x: 0.8, h: 0.1 }, { x: 1, h: 0.06 }], 0, H, "#c9d4f2", H * 1.02);
    suave([{ x: 0, h: 0.03 }, { x: 0.3, h: 0.055 }, { x: 0.62, h: 0.03 }, { x: 1, h: 0.05 }], 0, H, "#e8eeff", H * 1.04);
    for (const a of abetos) {
      const x = a.x * W, y = H * (0.9 + a.capa * 0.09), s = (22 + a.capa * 30) * a.s * Math.min(1, W / 700 + 0.4);
      c.fillStyle = "#0b2a22";
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - s * (0.5 - i * 0.1), y - s * i * 0.55); c.lineTo(x, y - s * (i * 0.55 + 0.95)); c.lineTo(x + s * (0.5 - i * 0.1), y - s * i * 0.55); c.fill(); }
      c.fillStyle = "rgba(240,246,255,.85)"; c.beginPath(); c.moveTo(x - s * 0.2, y - s * 1.25); c.lineTo(x, y - s * 1.9); c.lineTo(x + s * 0.2, y - s * 1.25); c.fill();
    }
  }

  // ─────────── partículas mágicas ───────────
  const chispas = [];
  function chispa(x, y, vx, vy, vida, tam, color) { chispas.push({ x, y, vx, vy, vida, max: vida, tam, color }); }
  function estrella(x, y, r, giro) {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = giro + (i * Math.PI) / 4, rr = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  function lluvia(x, y, n, colores) {
    for (let i = 0; i < n; i++) {
      const a = azar() * 6.283, v = 60 + azar() * 240;
      chispa(x, y, Math.cos(a) * v, Math.sin(a) * v - 40, 1.2 + azar() * 1.4, 3 + azar() * 7, colores[Math.floor(azar() * colores.length)]);
    }
  }
  function dibujarChispas(dt) {
    c.save(); c.globalCompositeOperation = "lighter";
    for (let i = chispas.length - 1; i >= 0; i--) {
      const p = chispas[i]; p.vida -= dt;
      if (p.vida <= 0) { chispas.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; p.vx *= 0.99;
      c.globalAlpha = Math.min(1, (p.vida / p.max) * 1.4); c.fillStyle = p.color;
      estrella(p.x, p.y, p.tam, p.vida * 3);
    }
    c.restore(); c.globalAlpha = 1;
  }

  // ─────────── Papá Noel, trineo y renos (miran hacia la izquierda) ───────────
  let hablando = false, entusiasmo = 0;

  function reno(x, y, fase, rudolph, t) {
    c.save(); c.translate(x, y);
    c.lineCap = "round"; c.lineJoin = "round";
    const marron = "#35200f";
    // patas en pleno galope
    [[-36, 0, -0.55], [-22, 2.4, -0.45], [30, 1.2, 0.55], [42, 3.6, 0.45]].forEach(([lx, off, sesgo]) => {
      const a = sesgo + Math.sin(fase + off) * 0.75;
      c.strokeStyle = marron; c.lineWidth = 7;
      c.beginPath(); c.moveTo(lx, 14); c.lineTo(lx + Math.sin(a) * 16, 38); c.lineTo(lx + Math.sin(a) * 34 + (sesgo < 0 ? -6 : 6), 36 + Math.cos(a) * 20); c.stroke();
      c.strokeStyle = "#f2e1be"; c.lineWidth = 3; c.beginPath(); c.moveTo(lx + Math.sin(a) * 32 + (sesgo < 0 ? -6 : 6), 52 + Math.cos(a) * 4); c.lineTo(lx + Math.sin(a) * 34 + (sesgo < 0 ? -6 : 6), 36 + Math.cos(a) * 20); c.stroke();
    });
    c.fillStyle = marron; c.strokeStyle = marron;
    c.beginPath(); c.ellipse(0, 0, 54, 25, 0, 0, 7); c.fill();
    c.fillStyle = "#c58a50"; c.beginPath(); c.ellipse(-2, 9, 40, 12, 0, 0, 7); c.fill();       // panza clara
    c.fillStyle = marron;
    c.beginPath(); c.moveTo(-34, -14); c.quadraticCurveTo(-52, -26, -66, -44); c.lineTo(-52, -52); c.quadraticCurveTo(-36, -30, -22, -18); c.fill(); // cuello
    c.beginPath(); c.ellipse(-82, -48, 19, 11, 0.55, 0, 7); c.fill();                                                                         // cabeza
    c.beginPath(); c.ellipse(-70, -56, 5, 9, -0.9, 0, 7); c.fill();                                                                            // oreja
    c.fillStyle = "#e8d6b2"; c.beginPath(); c.ellipse(55, -8, 8, 5, -0.6, 0, 7); c.fill();                                                   // cola
    // astas
    c.strokeStyle = "#8a6a43"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-76, -58); c.quadraticCurveTo(-72, -86, -56, -106); c.stroke();
    [[-70, -78, -86, -92], [-63, -92, -78, -108], [-60, -98, -46, -112]].forEach(([x1, y1, x2, y2]) => { c.lineWidth = 3; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
    c.fillStyle = "#120904"; c.beginPath(); c.arc(-84, -52, 2.2, 0, 7); c.fill();                                                              // ojo
    // collar con cascabel
    c.strokeStyle = "#d9a93e"; c.lineWidth = 4; c.beginPath(); c.moveTo(-48, -30); c.quadraticCurveTo(-44, -8, -36, -6); c.stroke();
    c.fillStyle = "#ffd76a"; c.beginPath(); c.arc(-42, -6, 4, 0, 7); c.fill();
    // nariz
    const nx = -98, ny = -44;
    if (rudolph) {
      const pulso = 0.75 + 0.25 * Math.sin(t * 5) + entusiasmo * 0.4;
      const g = c.createRadialGradient(nx, ny, 2, nx, ny, 46 * pulso);
      g.addColorStop(0, "rgba(255,70,50,.95)"); g.addColorStop(0.35, "rgba(255,60,40,.45)"); g.addColorStop(1, "rgba(255,40,30,0)");
      c.fillStyle = g; c.fillRect(nx - 60, ny - 60, 120, 120);
      c.fillStyle = "#ff3a2b"; c.beginPath(); c.arc(nx, ny, 7, 0, 7); c.fill();
      c.fillStyle = "#ffd0c0"; c.beginPath(); c.arc(nx - 2, ny - 2, 2, 0, 7); c.fill();
    } else { c.fillStyle = "#120904"; c.beginPath(); c.arc(nx, ny, 4.5, 0, 7); c.fill(); }
    c.restore();
  }

  function trineo(t) {
    // arreos dorados
    c.strokeStyle = "#e5bd62"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-536, -14);
    [-410, -280, -150].forEach(x => c.lineTo(x, -14 + Math.sin(x) * 3));
    c.quadraticCurveTo(-110, 20, -66, -30); c.stroke();
    // saco de regalos
    c.fillStyle = "#8c5a2b"; c.beginPath(); c.moveTo(100, -8); c.quadraticCurveTo(80, -90, 120, -130); c.quadraticCurveTo(170, -100, 165, -8); c.closePath(); c.fill();
    c.fillStyle = "#6e4420"; c.beginPath(); c.ellipse(120, -128, 22, 8, 0, 0, 7); c.fill();
    [["#2e8f5a", 104, -150, 22, 20], ["#d6a52f", 126, -158, 20, 24], ["#3f68c6", 142, -146, 18, 18]].forEach(([col, x, y, w, h]) => {
      c.fillStyle = col; c.fillRect(x, y, w, h); c.fillStyle = "#f4e6bb"; c.fillRect(x + w / 2 - 2, y, 4, h); c.fillRect(x, y + h / 2 - 2, w, 4);
    });
    // patines
    c.strokeStyle = "#e0b650"; c.lineWidth = 6; c.lineCap = "round";
    c.beginPath(); c.moveTo(-100, 8); c.quadraticCurveTo(-108, 36, -72, 38); c.lineTo(150, 38); c.quadraticCurveTo(188, 38, 182, 14); c.stroke();
    c.lineWidth = 4; [-40, 50, 135].forEach(x => { c.beginPath(); c.moveTo(x, -4); c.lineTo(x, 36); c.stroke(); });
    // caja del trineo
    const g = c.createLinearGradient(0, -70, 0, 0); g.addColorStop(0, "#d92e38"); g.addColorStop(1, "#8f1620");
    c.fillStyle = g; c.beginPath(); c.moveTo(-76, -50); c.quadraticCurveTo(-88, -16, -48, -2); c.lineTo(152, -2);
    c.quadraticCurveTo(178, -30, 174, -72); c.lineTo(112, -64); c.quadraticCurveTo(40, -52, -10, -54); c.quadraticCurveTo(-50, -56, -76, -50); c.closePath(); c.fill();
    c.strokeStyle = "#f0c65a"; c.lineWidth = 4; c.beginPath(); c.moveTo(-72, -46); c.quadraticCurveTo(-82, -16, -46, -4); c.lineTo(150, -4); c.stroke();
    c.fillStyle = "#ffd76a"; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-30 + i * 28, -20, 3.2, 0, 7); c.fill(); }
    // Papá Noel
    const b = hablando ? Math.sin(t * 13) * 1.6 : 0;
    c.fillStyle = "#c2242c"; c.beginPath(); c.ellipse(42, -88, 31, 36, 0.1, 0, 7); c.fill();
    c.fillStyle = "#231716"; c.fillRect(14, -84, 56, 7); c.fillStyle = "#f2c94c"; c.fillRect(37, -85, 11, 9);
    // brazo que saluda
    const ang = -1.15 + Math.sin(t * (hablando ? 6.5 : 3.2)) * (0.35 + entusiasmo * 0.35);
    const hx = 28 + Math.cos(ang) * 42 - 10, hy = -104 + Math.sin(ang) * 42;
    c.strokeStyle = "#c2242c"; c.lineWidth = 13; c.beginPath(); c.moveTo(28, -104); c.lineTo(hx, hy); c.stroke();
    c.fillStyle = "#f7f3ea"; c.beginPath(); c.arc(hx, hy, 8, 0, 7); c.fill();
    // cabeza
    c.fillStyle = "#f1c8a3"; c.beginPath(); c.arc(40, -134, 17, 0, 7); c.fill();
    c.fillStyle = "rgba(235,120,120,.5)"; c.beginPath(); c.arc(31, -128, 4.5, 0, 7); c.fill(); c.beginPath(); c.arc(49, -128, 4.5, 0, 7); c.fill();
    c.fillStyle = "#1b1210"; const par = Math.sin(t * 0.9) > 0.97 ? 0.6 : 2.4;
    c.beginPath(); c.ellipse(33, -138, 2, par, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(47, -138, 2, par, 0, 0, 7); c.fill();
    // barba y bigote
    c.fillStyle = "#fbfbf7";
    c.beginPath(); c.moveTo(22, -132); c.quadraticCurveTo(22, -100 + b, 40, -92 + b); c.quadraticCurveTo(58, -100 + b, 58, -132); c.quadraticCurveTo(48, -122, 40, -124); c.quadraticCurveTo(32, -122, 22, -132); c.fill();
    c.beginPath(); c.ellipse(34, -126, 9, 4.5, 0.25, 0, 7); c.fill(); c.beginPath(); c.ellipse(46, -126, 9, 4.5, -0.25, 0, 7); c.fill();
    c.fillStyle = "#d77a74"; c.beginPath(); c.ellipse(40, -120 + b * 0.5, 4, hablando ? 3.2 : 1.6, 0, 0, 7); c.fill();
    // gorro
    c.fillStyle = "#c2242c"; c.beginPath(); c.moveTo(22, -145); c.quadraticCurveTo(38, -176, 62, -160); c.quadraticCurveTo(76, -150, 84, -128); c.quadraticCurveTo(66, -132, 58, -145); c.closePath(); c.fill();
    c.fillStyle = "#fbfbf7"; c.beginPath(); c.roundRect(20, -150, 40, 11, 5); c.fill();
    c.beginPath(); c.arc(84 + Math.sin(t * 4) * 1.5, -126, 8, 0, 7); c.fill();
  }

  // ─────────── movimiento del trineo ───────────
  const APROXIMACION = 9;
  let salidaT = null;
  function pose(t) {
    const cx = W * 0.5, cy = H * 0.4;
    const base = Math.min((W * 0.8) / 850, (H * 0.5) / 190);
    if (salidaT != null && t >= salidaT) {
      const q = Math.min(1, (t - salidaT) / 4.6), e = entrada(q);
      return { x: bezier(cx, W * 0.2, -W * 0.15, e), y: bezier(cy, -H * 0.05, H * 0.0, e), s: base * lerp(1, 0.05, Math.pow(q, 0.7)), r: -0.12 * e };
    }
    if (t < APROXIMACION) {
      const p = salida(t / APROXIMACION);
      return { x: bezier(W * 1.08, W * 0.85, cx, p), y: bezier(H * 0.14, H * 0.02, cy, p), s: base * lerp(0.045, 1, Math.pow(p, 1.15)), r: lerp(0.06, 0, p) };
    }
    return { x: cx + Math.sin(t * 0.7) * 9, y: cy + Math.sin(t * 1.25) * 11, s: base, r: Math.sin(t * 0.9) * 0.015 };
  }

  function dibujarTrineo(t, dt) {
    const p = pose(t);
    c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(p.s, p.s); c.translate(225, 20);
    const fase = t * 9;
    [[-540, 0, true], [-410, 7, false], [-280, 0, false], [-150, 7, false]].forEach(([x, y, rud], i) => reno(x, y + Math.sin(fase + i) * 5, fase + i * 0.9, rud, t));
    trineo(t);
    // estela dorada
    const m = c.getTransform();
    if (p.s > 0.03) for (let i = 0; i < 2; i++) {
      const q = m.transformPoint({ x: 190 + azar() * 20, y: 10 + azar() * 40 });
      chispa(q.x / dpr, q.y / dpr, 20 + azar() * 40, (azar() - 0.5) * 30, 0.9 + azar(), Math.max(1, p.s * 3.2), azar() > 0.5 ? "#ffd76a" : "#fff4c8");
    }
    c.restore();
    return p;
  }

  // ─────────── bucle de animación ───────────
  function cuadro(ahora) {
    if (terminado) return;
    const t = (ahora - reloj0) / 1000, dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    fondo(t);
    dibujarTrineo(t, dt);
    for (const n of nieve) {
      n.y += n.v * dt; if (n.y > 1.02) { n.y = -0.02; n.x = azar(); }
      c.fillStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.arc((n.x + Math.sin(t * 0.6 + n.d) * 0.012) * W, n.y * H, n.r, 0, 7); c.fill();
    }
    dibujarChispas(dt);
    raf = requestAnimationFrame(cuadro);
  }

  // ─────────── guion: subtítulos, voz y eventos ───────────
  function dormir(ms) {
    return new Promise((resolve, reject) => {
      if (terminado) return reject(ABORTAR);
      const id = setTimeout(resolve, ms);
      despertar.push(() => { clearTimeout(id); reject(ABORTAR); });
    });
  }
  const tiempo = () => (performance.now() - reloj0) / 1000;
  function mostrarSub(texto) {
    sub.classList.remove("visible");
    setTimeout(() => { if (!terminado) { sub.textContent = texto; sub.classList.add("visible"); } }, 120);
  }
  async function activarVoz() {
    const button = document.createElement("button");
    button.className = "intro-activar-voz";
    button.type = "button";
    button.textContent = "Escuchar a Papá Noel";
    raiz.append(button);
    await new Promise((resolve, reject) => {
      button.addEventListener("click", () => {
        const ready = voz?.preparar();
        button.remove();
        Promise.resolve(ready).then(resolve, resolve);
      }, { once: true });
      despertar.push(() => { button.remove(); reject(ABORTAR); });
    });
  }
  async function decir(paso) {
    mostrarSub(paso.dice);
    const inicio = performance.now();
    const estimado = (paso.dice.length * 72 + 1000) * (paso.fuerte ? 1.15 : 1);
    hablando = true;
    let hablo = false;
    if (voz?.disponible) {
      hablo = await Promise.race([
        voz.hablar(paso.dice, paso.fuerte ? { tono: 0.5, ritmo: 0.72, volumen: paso.volumen ?? 1 } : { tono: 0.68, ritmo: 0.9, volumen: paso.volumen ?? 1 }),
        dormir(60000).then(() => false, () => false)
      ]);
    }
    if (!hablo && !terminado && voz?.error === "bloqueada") {
      await activarVoz();
      if (terminado) throw ABORTAR;
      hablo = await voz.hablar(paso.dice, { volumen: paso.volumen ?? 1 });
    }
    if (terminado) throw ABORTAR;
    const falta = estimado - (performance.now() - inicio);
    if (!hablo && falta > 0) await dormir(falta);
    hablando = false;
    await dormir(hablo ? 260 : 150);
  }
  function mostrarNombre(paso) {
    cartel.textContent = paso.nombre;
    cartel.classList.remove("muestra"); void cartel.offsetWidth; cartel.classList.add("muestra");
    entusiasmo = 1; setTimeout(() => { entusiasmo = 0; }, 5200);
    const paleta = paso.estilo === "liam" ? ["#ffd76a", "#9fd0ff", "#ffffff", "#7ab8ff"] : ["#ffd76a", "#ff9ec4", "#fff4c8", "#ffb347", "#ffffff"];
    lluvia(W * 0.5, H * 0.3, 90, paleta);
    [350, 900, 1500, 2300].forEach(ms => setTimeout(() => { if (!terminado) lluvia(W * (0.25 + azar() * 0.5), H * (0.2 + azar() * 0.2), 40, paleta); }, ms));
  }
  async function correr() {
    try {
      for (const paso of GUION) {
        if (paso.espera) await dormir(paso.espera * 1000);
        if (paso.hasta) { const f = paso.hasta - tiempo(); if (f > 0) await dormir(f * 1000); }
        if (paso.nombre) mostrarNombre(paso);
        if (paso.sale) { salidaT = tiempo(); lluvia(W * 0.5, H * 0.4, 70, ["#ffd76a", "#fff4c8"]); }
        if (paso.dice) await decir(paso);
      }
      sub.classList.remove("visible");
      terminar();
    } catch (e) { if (e !== ABORTAR) { console.error(e); terminar(); } }
  }

  function terminar() {
    if (terminado) return;
    terminado = true;
    cancelAnimationFrame(raf);
    despertar.forEach(f => f()); despertar = [];
    try { voz?.cancelar(); } catch (_) {}
    raiz.classList.add("sale");
    document.body.classList.remove("intro-activa");
    window.removeEventListener("resize", ajustar);
    document.removeEventListener("keydown", tecla);
    setTimeout(() => {
      raiz.remove();
      musica?.resumeAfterIntro?.();
      const principal = document.querySelector("main"); if (principal) { principal.setAttribute("tabindex", "-1"); principal.focus({ preventScroll: true }); }
    }, 1250);
  }
  const tecla = e => { if (e.key === "Escape") terminar(); };
  document.addEventListener("keydown", tecla);
  document.getElementById("intro-saltar").addEventListener("click", terminar);

  reloj0 = performance.now(); ultimo = reloj0;
  raf = requestAnimationFrame(cuadro);
  correr();
})();
