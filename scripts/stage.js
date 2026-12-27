(function () {
  const cv = document.getElementById('cv');
  const story = document.getElementById('story');
  const scrollBar = document.getElementById('scroll-bar');
  const scrollHint = document.getElementById('scroll-hint');
  const caps = [...document.querySelectorAll('.cap')];
  if (!cv || !story) return;

  const ctx = cv.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mood = {
    ink: '#090b10',
    inkSoft: '#131720',
    accent: '#d94826',
    warm: '#e5a646',
    bandAccent: '#14325c'
  };

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min = 0, max = 1) {
    return Math.max(min, Math.min(max, v));
  }

  function ease(t) {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  }

  function mixColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return `rgb(${Math.round(mix(a[0], b[0], t))}, ${Math.round(mix(a[1], b[1], t))}, ${Math.round(mix(a[2], b[2], t))})`;
  }

  // Load studio artwork for the morphing frame
  const imgs = {};
  const sources = {
    cinema: 'assets/hero-cinema.jpg',
    reel: 'assets/reel-espresso.jpg',
    web: 'assets/case-barbershop.jpg'
  };
  Object.entries(sources).forEach(([key, src]) => {
    const img = new Image();
    img.src = src;
    imgs[key] = img;
  });

  function drawCover(img, x, y, w, h, zoom = 1) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let drawW, drawH;
    if (imgRatio > boxRatio) {
      drawH = h * zoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = w * zoom;
      drawH = drawW / imgRatio;
    }
    const dx = x + (w - drawW) * 0.5;
    const dy = y + (h - drawH) * 0.5;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    return true;
  }

  function roundBox(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  let W = 0;
  let H = 0;
  let progress = 0;
  let mx = 0;
  let my = 0;
  let sparks = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth || window.innerWidth;
    H = cv.clientHeight || window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointermove', (e) => {
    mx = e.clientX / Math.max(W, 1) - 0.5;
    my = e.clientY / Math.max(H, 1) - 0.5;
  });

  cv.addEventListener('pointerdown', (e) => {
    if (reducedMotion) return;
    const rect = cv.getBoundingClientRect();
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    const palette = [mood.accent, mood.warm, '#ffffff'];
    for (let i = 0; i < 34; i++) {
      const ang = (Math.PI * 2 * i) / 34 + Math.random() * 0.2;
      const spd = 2.2 + Math.random() * 5.2;
      sparks.push({
        x: ox,
        y: oy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.6,
        life: 1,
        color: palette[i % palette.length]
      });
    }
  });

  let lastCap = 0;

  function render(now) {
    const t = reducedMotion ? 0 : now / 1000;
    const rect = story.getBoundingClientRect();
    const totalScroll = Math.max(rect.height - H, 1);
    const targetProgress = clamp(-rect.top / totalScroll);
    progress += (targetProgress - progress) * (reducedMotion ? 1 : 0.11);

    const a = ease((progress - 0.16) / 0.24); // Cinema -> Reel
    const b = ease((progress - 0.56) / 0.24); // Reel -> Website

    // Smooth non-purple atmospheric backdrop transitions
    const bgColor = b > 0
      ? mixColor(mood.inkSoft, mood.bandAccent, b * 0.85)
      : mixColor(mood.ink, mood.inkSoft, a);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial ambient glow behind hero frame
    const glowGrad = ctx.createRadialGradient(
      W * (0.55 + mx * 0.08),
      H * (0.4 + my * 0.05),
      20,
      W * 0.55,
      H * 0.4,
      Math.max(W, H) * 0.6
    );
    glowGrad.addColorStop(0, b > 0.3 ? 'rgba(229,166,70,0.18)' : 'rgba(217,72,38,0.18)');
    glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, W, H);

    // Giant kinetic studio typography gliding behind the stage
    const bigFont = Math.max(64, Math.min(W * 0.14, 175));
    ctx.save();
    ctx.font = `800 ${bigFont}px Unbounded, Manrope, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.fillText('CINEMA  REEL  WEB', W * 0.1 - progress * W * 1.1, H * 0.31);
    ctx.fillText('AI  DIRECTION  2027', -W * 0.75 + progress * W * 1.05, H * 0.73);
    ctx.restore();

    // Frame geometry interpolation: 16:9 Cinema -> 9:16 Phone -> Wide Browser
    const isMobile = W < 760;
    const cineW = isMobile ? W * 0.88 : Math.min(W * 0.66, 860);
    const cineH = Math.min(cineW * 0.5625, H * 0.48);

    const reelH = isMobile ? Math.min(H * 0.47, 410) : Math.min(H * 0.56, 520);
    const reelW = reelH * 0.5625;

    const webW = isMobile ? W * 0.9 : Math.min(W * 0.72, 920);
    const webH = Math.min(webW * 0.58, H * 0.5);

    const fw = mix(mix(cineW, reelW, a), webW, b);
    const fh = mix(mix(cineH, reelH, a), webH, b);
    const radius = mix(mix(14, 34, a), 18, b);

    // Place frame in upper-middle safe zone so bottom editorial captions never overlap
    const centerX = (isMobile ? W * 0.5 : W * 0.56) + mx * 16;
    const centerY = (isMobile ? H * 0.37 : H * 0.42) + Math.sin(t * 1.2) * (reducedMotion ? 0 : 4) + my * 10;

    ctx.save();
    ctx.translate(centerX, centerY);
    const tilt = (1 - a) * -0.025 + Math.sin(a * Math.PI) * 0.045 - Math.sin(b * Math.PI) * 0.035;
    ctx.rotate(tilt);

    // Outer frame bezel & shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 55;
    ctx.shadowOffsetY = 24;
    roundBox(-fw / 2 - 8, -fh / 2 - 8, fw + 16, fh + 16, radius + 4, '#0c0f16', 'rgba(255,255,255,0.16)');
    ctx.shadowColor = 'transparent';

    // Clipped screen interior
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-fw / 2, -fh / 2, fw, fh, radius);
    ctx.clip();

    // Base fallback gradient
    const baseGrad = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2);
    baseGrad.addColorStop(0, '#182030');
    baseGrad.addColorStop(1, '#090b10');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-fw / 2, -fh / 2, fw, fh);

    // Layer 1: Cinema hero photo
    const cinemaAlpha = 1 - ease((progress - 0.16) / 0.18);
    if (cinemaAlpha > 0.01) {
      ctx.globalAlpha = cinemaAlpha;
      drawCover(imgs.cinema, -fw / 2, -fh / 2, fw, fh, 1.04 + Math.sin(t * 0.4) * 0.02);
    }

    // Layer 2: Vertical Espresso AI Promo Reel photo
    const reelAlpha = clamp(a * (1 - b));
    if (reelAlpha > 0.01) {
      ctx.globalAlpha = reelAlpha;
      drawCover(imgs.reel, -fw / 2, -fh / 2, fw, fh, 1.03 + Math.cos(t * 0.5) * 0.025);
    }

    // Layer 3: Editorial Web Showcase photo
    if (b > 0.01) {
      ctx.globalAlpha = b;
      drawCover(imgs.web, -fw / 2, -fh / 2, fw, fh, 1.02);
    }
    ctx.globalAlpha = 1;

    // Subtle interior legibility vignette
    const innerShade = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2);
    innerShade.addColorStop(0, 'rgba(9,11,16,0.28)');
    innerShade.addColorStop(0.5, 'rgba(9,11,16,0.08)');
    innerShade.addColorStop(1, 'rgba(9,11,16,0.72)');
    ctx.fillStyle = innerShade;
    ctx.fillRect(-fw / 2, -fh / 2, fw, fh);

    // HUD: Phase 1 Cinema Reticle & Timecode
    if (cinemaAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = cinemaAlpha;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      const m = 16;
      const L = 14;
      // Corner marks
      [[-fw / 2 + m, -fh / 2 + m, 1, 1], [fw / 2 - m, -fh / 2 + m, -1, 1], [-fw / 2 + m, fh / 2 - m, 1, -1], [fw / 2 - m, fh / 2 - m, -1, -1]].forEach(([cx, cy, sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(cx + sx * L, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * L);
        ctx.stroke();
      });
      ctx.fillStyle = mood.warm;
      ctx.beginPath();
      ctx.arc(-fw / 2 + 28, -fh / 2 + 28, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 11px Manrope, sans-serif';
      ctx.fillText('RAW 24FPS · KOLESYG', -fw / 2 + 40, -fh / 2 + 32);
      ctx.restore();
    }

    // HUD: Phase 2 Vertical Reel UI
    if (reelAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = reelAlpha;
      ctx.fillStyle = '#fff';
      ctx.font = '800 13px Manrope, sans-serif';
      ctx.fillText('@kolesyg_', -fw / 2 + 18, fh / 2 - 36);
      ctx.fillStyle = mood.warm;
      ctx.font = '800 11px Manrope, sans-serif';
      ctx.fillText('AI PROMO REEL · 15S', -fw / 2 + 18, fh / 2 - 54);
      roundBox(-fw / 2 + 18, fh / 2 - 22, fw - 36, 4, 2, 'rgba(255,255,255,0.28)');
      roundBox(-fw / 2 + 18, fh / 2 - 22, (fw - 36) * ((t * 0.16) % 1), 4, 2, mood.accent);
      // Animated mini audio bars on right
      for (let i = 0; i < 4; i++) {
        const bh = 8 + Math.abs(Math.sin(t * 4 + i * 1.1)) * 16;
        roundBox(fw / 2 - 24 - i * 6, fh / 2 - 30 - bh, 3.5, bh, 2, '#fff');
      }
      ctx.restore();
    }

    // HUD: Phase 3 Live Website Browser UI
    if (b > 0.05) {
      ctx.save();
      ctx.globalAlpha = b;
      const slideY = (1 - b) * 28;
      // Top browser bar
      roundBox(-fw / 2, -fh / 2, fw, 32, 0, 'rgba(9,11,16,0.92)');
      ['#ff5f57', '#febc2e', '#28c840'].forEach((dot, idx) => {
        roundBox(-fw / 2 + 14 + idx * 15, -fh / 2 + 11, 9, 9, 5, dot);
      });
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.font = '700 11px Manrope, sans-serif';
      ctx.fillText('kolesyg.studio/krojone-booking', -fw / 2 + 72, -fh / 2 + 19);

      // Web content overlay card
      const pad = Math.min(28, fw * 0.06);
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${Math.min(fw * 0.06, 34)}px Unbounded, Manrope, sans-serif`;
      ctx.fillText('Krojone & BalkanBar', -fw / 2 + pad, -fh * 0.1 + slideY);

      roundBox(-fw / 2 + pad, -fh * 0.02 + slideY, Math.min(168, fw * 0.42), 38, 19, mood.accent);
      ctx.fillStyle = '#fff';
      ctx.font = '800 13px Manrope, sans-serif';
      ctx.fillText('Book / QR Menu →', -fw / 2 + pad + 18, -fh * 0.02 + 23 + slideY);

      // Bottom 3 UI feature pills inside browser
      for (let i = 0; i < 3; i++) {
        const cw = (fw - pad * 2 - 20) / 3;
        const cx = -fw / 2 + pad + i * (cw + 10);
        const cy = fh * 0.22 + slideY * (1 + i * 0.25);
        roundBox(cx, cy, cw, fh * 0.19, 10, 'rgba(255,255,255,0.92)');
        roundBox(cx + 12, cy + 14, cw * 0.55, 7, 3, mood.accent);
        roundBox(cx + 12, cy + 28, cw * 0.76, 5, 3, 'rgba(9,11,16,0.28)');
      }
      ctx.restore();
    }

    ctx.restore(); // end interior clip
    ctx.restore(); // end frame transform

    // Interactive click sparks
    sparks = sparks.filter((s) => s.life > 0);
    sparks.forEach((s) => {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.12;
      s.life -= 0.02;
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.6 * s.life + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Update scroll bar & hero captions cleanly with zero overlap
    const maxDocScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    if (scrollBar) {
      scrollBar.style.transform = `scaleX(${clamp(window.scrollY / maxDocScroll)})`;
    }

    const activeCap = progress < 0.3 ? 0 : progress < 0.68 ? 1 : 2;
    if (activeCap !== lastCap) {
      lastCap = activeCap;
      caps.forEach((cap, idx) => cap.classList.toggle('is-active', idx === activeCap));
    }

    if (scrollHint) {
      scrollHint.style.opacity = progress > 0.12 ? '0' : '1';
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);

  window.KOLESYG_STAGE = {
    setMood(nextMood) {
      mood = { ...mood, ...nextMood };
    }
  };
})();
