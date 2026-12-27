(function () {
  // 1. Вставьте путь к локальному MP4 (например 'assets/showreel.mp4'), чтобы проигрывать своё видео в витрине
  const VIDEO_REEL_SRC = '';

  // 2. Настройки Telegram-бота для заявок с формы предзаписи на курс (метод sendMessage):
  //    При размещении сайта на Cloudflare (через worker.js и wrangler.jsonc) форма автоматически
  //    отправляет заявки на /api/waitlist этого же сайта — BOT_TOKEN безопасно хранится в Secrets Cloudflare.
  //    Ниже поля можно оставить пустыми, или указать TELEGRAM_WEBHOOK_URL для GitHub Pages.
  const BOT_TOKEN = '';
  const CHAT_ID = '9286098742';

  // 3. Прокси-URL для внешнего хостинга (GitHub Pages -> Cloudflare Worker)
  const TELEGRAM_WEBHOOK_URL = 'https://kolesyg-studio.yegorkolesnik2024.workers.dev/api/waitlist';

  const MOODS = {
    obsidian: {
      paper: '#f4efe6',
      ink: '#090b10',
      inkSoft: '#131720',
      accent: '#d94826',
      warm: '#e5a646',
      bandAccent: '#14325c'
    },
    adriatic: {
      paper: '#f3f6fa',
      ink: '#071122',
      inkSoft: '#0e1b33',
      accent: '#0e47e6',
      warm: '#ff5238',
      bandAccent: '#0b2bd6'
    },
    sunset: {
      paper: '#fdf4eb',
      ink: '#190b08',
      inkSoft: '#29130e',
      accent: '#d9471c',
      warm: '#f2b138',
      bandAccent: '#8f2d14'
    },
    olive: {
      paper: '#eff2ea',
      ink: '#0e1711',
      inkSoft: '#17251c',
      accent: '#2f6845',
      warm: '#c86d2e',
      bandAccent: '#234732'
    }
  };

  const dict = window.KOLESYG_I18N || {};
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  const savedLang = localStorage.getItem('kolesyg_lang');
  const navLang = (navigator.language || 'ru').toLowerCase();

  function normalizeLang(code) {
    if (!code) return '';
    const clean = String(code).toLowerCase().trim().split(/[-_]/)[0];
    return clean === 'uk' ? 'ua' : clean;
  }

  function detectLang() {
    const u = normalizeLang(urlLang);
    if (u && dict[u]) return u;
    const s = normalizeLang(savedLang);
    if (s && dict[s]) return s;
    const nav = normalizeLang(navLang);
    if (nav === 'be') return 'ru';
    if (dict[nav]) return nav;
    return 'en';
  }

  let currentLang = detectLang();
  let currentShowcaseKey = 'reel';
  let currentBookingSlot = '';
  let currentVideos = 1;
  let currentSite = 0;
  let currentAmount = 150;

  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  function fallbackCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } catch (_) {
      // ignore fallback errors
    }
    document.body.removeChild(area);
  }

  function t(key) {
    return (dict[currentLang] && dict[currentLang][key]) || (dict.ru && dict.ru[key]) || '';
  }

  // Mobile Menu Drawer
  const menuBtn = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  let closeLangMenu = () => {};

  function setDrawer(open) {
    if (!menuBtn || !drawer) return;
    if (open) closeLangMenu();
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? t('menuCloseLabel') : t('menuOpenLabel'));
    drawer.hidden = !open;
  }

  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      setDrawer(!isOpen);
    });
    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setDrawer(false);
    });
  }

  // Scroll Reveal Observer
  const revealEls = [...document.querySelectorAll('.reveal')];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Showcase Frame Controls
  const cinemaFrame = document.getElementById('cinema-frame');
  const frameImg = document.getElementById('frame-img');
  const customVideo = document.getElementById('custom-showcase-video');
  const frameBadge = document.getElementById('frame-badge');
  const frameFps = document.getElementById('frame-fps');
  const frameKicker = document.getElementById('frame-kicker');
  const frameHeadline = document.getElementById('frame-headline');
  const frameCaption = document.getElementById('frame-caption');
  const frameEmotion = document.getElementById('frame-emotion');
  const frameTimecode = document.getElementById('frame-timecode');
  const framePromptLayer = document.getElementById('frame-prompt-layer');
  const framePromptText = document.getElementById('frame-prompt-text');
  const frameTurnaround = document.getElementById('frame-turnaround');
  const frameOutputType = document.getElementById('frame-output-type');
  const motionToggle = document.getElementById('frame-motion-toggle');
  const compareToggle = document.getElementById('frame-compare-toggle');
  const frameAddBtn = document.getElementById('frame-add-btn');
  const frameWatchLink = document.getElementById('frame-watch-link');
  const frameTabs = [...document.querySelectorAll('#frame-tabs button')];

  function renderShowcase(key) {
    currentShowcaseKey = key;
    const items = (dict[currentLang] && dict[currentLang].showcaseItems) || dict.ru.showcaseItems;
    const item = items[key] || items.reel;
    if (!item) return;

    if (cinemaFrame) {
      cinemaFrame.dataset.mode = key;
    }

    frameTabs.forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.demo === key));
    });

    if (key === 'reel' && VIDEO_REEL_SRC && customVideo) {
      if (customVideo.getAttribute('src') !== VIDEO_REEL_SRC) {
        customVideo.src = VIDEO_REEL_SRC;
      }
      customVideo.hidden = false;
      frameImg.hidden = true;
      customVideo.play().catch(() => {});
    } else if (customVideo && frameImg) {
      customVideo.pause();
      customVideo.hidden = true;
      frameImg.hidden = false;
      frameImg.src = item.img;
      frameImg.alt = item.headline;
    }

    if (frameWatchLink) {
      if (item.watchUrl) {
        frameWatchLink.href = item.watchUrl;
        frameWatchLink.textContent = t('frameWatchEp1');
        frameWatchLink.hidden = false;
      } else {
        frameWatchLink.hidden = true;
      }
    }

    if (frameBadge) frameBadge.textContent = item.badge;
    if (frameFps) frameFps.textContent = item.fps;
    if (frameKicker) frameKicker.textContent = item.kicker;
    if (frameHeadline) frameHeadline.textContent = item.headline;
    if (frameCaption) frameCaption.textContent = item.caption;
    if (frameEmotion) frameEmotion.textContent = item.emotion;
    if (frameTimecode) frameTimecode.textContent = item.timecode;
    if (framePromptText) framePromptText.textContent = item.prompt;
    if (frameTurnaround) frameTurnaround.textContent = item.turnaround;
    if (frameOutputType) frameOutputType.textContent = item.output;
  }

  frameTabs.forEach((btn) => {
    btn.addEventListener('click', () => renderShowcase(btn.dataset.demo));
  });

  if (motionToggle && cinemaFrame) {
    motionToggle.addEventListener('click', () => {
      const isPlaying = motionToggle.getAttribute('aria-pressed') === 'true';
      const next = !isPlaying;
      motionToggle.setAttribute('aria-pressed', String(next));
      cinemaFrame.classList.toggle('is-paused', !next);
      motionToggle.textContent = next ? t('framePause') : t('framePlay');
      if (customVideo && !customVideo.hidden) {
        if (next) customVideo.play().catch(() => {});
        else customVideo.pause();
      }
    });
  }

  if (compareToggle && framePromptLayer) {
    compareToggle.addEventListener('click', () => {
      const isOpen = compareToggle.getAttribute('aria-pressed') === 'true';
      const next = !isOpen;
      compareToggle.setAttribute('aria-pressed', String(next));
      framePromptLayer.hidden = !next;
      compareToggle.textContent = next ? t('frameAfter') : t('frameBefore');
    });
  }

  // Preload showcase images
  [
    'assets/hero-cinema.jpg',
    'assets/reel-espresso.jpg',
    'assets/series-ep1-cover.jpg',
    'assets/ai-product.jpg',
    'assets/case-restaurant-qr.jpg',
    'assets/ai-course-studio.jpg'
  ].forEach((src) => {
    const im = new Image();
    im.src = src;
  });

  // Services Matrix & Calculator Sync
  const svTiles = [...document.querySelectorAll('#sv .sv-tile')];
  const pickContainer = document.getElementById('pick');
  const siteChoiceBtns = [...document.querySelectorAll('#site-choices button')];
  const vidCountEl = document.getElementById('vn');
  const sumEl = document.getElementById('sum');
  const reqEl = document.getElementById('req');
  const bundleNoteEl = document.getElementById('bundle-note');
  const orderBtn = document.getElementById('order');

  function getTileLabel(tile) {
    const span = tile.querySelector('[data-i18n]');
    return span ? span.textContent.trim() : '';
  }

  function buildPickChips() {
    if (!pickContainer) return;
    pickContainer.innerHTML = '';
    svTiles.forEach((tile, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.idx = String(idx);
      btn.setAttribute('aria-pressed', tile.getAttribute('aria-pressed'));
      btn.textContent = getTileLabel(tile);
      btn.addEventListener('click', () => tile.click());
      pickContainer.appendChild(btn);
    });
  }

  function updateCalculator() {
    const selectedTiles = svTiles.filter((b) => b.getAttribute('aria-pressed') === 'true');
    const selectedLabels = selectedTiles.map((b) => getTileLabel(b));

    if (pickContainer) {
      [...pickContainer.children].forEach((chip, idx) => {
        chip.textContent = getTileLabel(svTiles[idx]);
        chip.setAttribute('aria-pressed', svTiles[idx].getAttribute('aria-pressed'));
      });
    }

    if (vidCountEl) vidCountEl.textContent = String(currentVideos);

    const hasBundle = currentSite > 0 && currentVideos >= 2;
    let total = currentVideos * 150 + currentSite;
    if (hasBundle) total -= 80;
    currentAmount = total;

    if (bundleNoteEl) {
      bundleNoteEl.textContent = hasBundle ? t('bundleApplied') : t('bundleHint');
    }

    let priceStr = '—';
    if (total > 0) {
      priceStr = `${t('fromPrefix')}$${total}${selectedLabels.length ? ' + ' + t('onRequest') : ''}`;
    } else if (selectedLabels.length > 0) {
      priceStr = t('onRequest');
    }

    if (sumEl) sumEl.textContent = priceStr;

    const activeSiteBtn = siteChoiceBtns.find((b) => b.getAttribute('aria-pressed') === 'true') || siteChoiceBtns[0];
    const siteLabel = activeSiteBtn ? activeSiteBtn.textContent : '';
    const extraPart = selectedLabels.length ? ` | ${selectedLabels.join(', ')}` : '';
    const brief = `KolesYg Studio — ${t('calcVideos')}: ${currentVideos}. ${siteLabel}${extraPart}. ${priceStr}`;
    if (reqEl) reqEl.textContent = brief;

    if (orderBtn) {
      const empty = priceStr === '—';
      orderBtn.disabled = empty;
      orderBtn.title = empty ? t('orderEmptyMsg') : '';
    }
  }

  svTiles.forEach((tile) => {
    tile.addEventListener('click', () => {
      const pressed = tile.getAttribute('aria-pressed') === 'true';
      tile.setAttribute('aria-pressed', String(!pressed));
      updateCalculator();
    });
  });

  document.getElementById('vid-dec')?.addEventListener('click', () => {
    currentVideos = Math.max(0, currentVideos - 1);
    updateCalculator();
  });

  document.getElementById('vid-inc')?.addEventListener('click', () => {
    currentVideos = Math.min(8, currentVideos + 1);
    updateCalculator();
  });

  siteChoiceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      currentSite = Number(btn.dataset.w || 0);
      siteChoiceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      updateCalculator();
    });
  });

  if (frameAddBtn) {
    frameAddBtn.addEventListener('click', () => {
      const items = (dict[currentLang] && dict[currentLang].showcaseItems) || dict.ru.showcaseItems;
      const item = items[currentShowcaseKey];
      const action = item ? item.actionType : 'video';

      if (action === 'video') {
        currentVideos = Math.max(1, currentVideos);
      } else if (action.startsWith('site:')) {
        const w = Number(action.split(':')[1]);
        currentSite = w;
        siteChoiceBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === w)));
      } else if (action === 'combo') {
        currentVideos = Math.max(2, currentVideos);
        currentSite = 400;
        siteChoiceBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === 400)));
      } else if (action.startsWith('sv:')) {
        const key = action.split(':')[1];
        const targetTile = svTiles.find((el) => el.dataset.key === key);
        if (targetTile) targetTile.setAttribute('aria-pressed', 'true');
      }

      updateCalculator();
      showToast(t('toastAdded'));
      document.getElementById('calc')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Case Card Quick Presets
  document.querySelectorAll('.case-action').forEach((link) => {
    link.addEventListener('click', () => {
      const preset = link.dataset.preset;
      if (preset === 'video_only') {
        currentVideos = Math.max(2, currentVideos);
      } else if (preset === 'booking') {
        currentVideos = Math.max(1, currentVideos);
        currentSite = 550;
      } else if (preset === 'product') {
        const targetTile = svTiles.find((el) => el.dataset.key === 'productPhotos');
        if (targetTile) targetTile.setAttribute('aria-pressed', 'true');
      }
      siteChoiceBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === currentSite)));
      updateCalculator();
    });
  });

  // Order Modal
  const dialog = document.getElementById('od');
  const dealEl = document.getElementById('deal');
  const fullEl = document.getElementById('full');

  orderBtn?.addEventListener('click', () => {
    if (!dialog || (sumEl && sumEl.textContent === '—')) return;
    const disc = currentAmount ? Math.round(currentAmount * 0.9) : 0;
    if (dealEl) {
      dealEl.innerHTML = currentAmount
        ? `<s>$${currentAmount}</s> ${t('fromPrefix')}$${disc}`
        : '−10%';
    }
    if (fullEl && reqEl) {
      fullEl.textContent = `${reqEl.textContent} (−10%${currentAmount ? `: $${disc}` : ''})`;
    }
    dialog.showModal();
  });

  document.getElementById('cx')?.addEventListener('click', () => dialog?.close());

  dialog?.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  [document.getElementById('send-ig'), document.getElementById('send-tg')].forEach((btn) => {
    btn?.addEventListener('click', () => {
      const txt = (fullEl && fullEl.textContent) || (reqEl && reqEl.textContent) || '';
      copyText(txt).then(() => showToast(t('toastCopied')));
    });
  });

  // Mood Switcher
  let activeMood = MOODS.obsidian;
  const moodBtns = [...document.querySelectorAll('#moods button')];
  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.mood;
      const m = MOODS[name];
      if (!m) return;
      activeMood = m;
      const root = document.documentElement.style;
      root.setProperty('--paper', m.paper);
      root.setProperty('--ink', m.ink);
      root.setProperty('--ink-soft', m.inkSoft);
      root.setProperty('--accent', m.accent);
      root.setProperty('--warm', m.warm);
      root.setProperty('--band-accent', m.bandAccent);
      moodBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (window.KOLESYG_STAGE) window.KOLESYG_STAGE.setMood(m);
    });
  });

  // Interactive Demos 1-3
  const demoReelWord = document.getElementById('demo-reel-word');
  const reelWords = ['CRAFT · 24H', 'COLD · CRISP', 'REELS · ADS', 'NEW · TASTE'];
  let reelWordIdx = 0;
  setInterval(() => {
    if (!demoReelWord) return;
    reelWordIdx = (reelWordIdx + 1) % reelWords.length;
    demoReelWord.textContent = reelWords[reelWordIdx];
  }, 1900);

  const bookingOut = document.getElementById('booking-out');
  document.querySelectorAll('#demo-booking button[data-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#demo-booking button[data-slot]').forEach((b) => b.classList.remove('is-on'));
      btn.classList.add('is-on');
      currentBookingSlot = btn.dataset.slot;
      if (bookingOut) bookingOut.textContent = t('bookingConfirmed') + currentBookingSlot;
    });
  });

  let menuTotal = 0;
  const menuOut = document.getElementById('menu-out');
  document.querySelectorAll('#demo-menu button[data-price]').forEach((btn) => {
    btn.addEventListener('click', () => {
      menuTotal += Number(btn.dataset.price || 0);
      if (menuOut) menuOut.textContent = `€${menuTotal}`;
    });
  });

  document.getElementById('menu-reset')?.addEventListener('click', () => {
    menuTotal = 0;
    if (menuOut) menuOut.textContent = '€0';
  });

  // Signature Game 4: "Golden Frame" (Director's Viewfinder Timing Game)
  const gameBox = document.getElementById('demo-game');
  const gameCv = document.getElementById('game-cv');
  const gfFramesEl = document.getElementById('gf-frames');
  const gfTakesEl = document.getElementById('gf-takes');
  const gfBestEl = document.getElementById('gf-best');
  const gfStatusEl = document.getElementById('gf-status');
  const gfBtn = document.getElementById('gf-btn');

  if (gameBox && gameCv) {
    const gctx = gameCv.getContext('2d');
    const SLOT_TAGS = ['HOOK', 'LIGHT', 'AI', 'SFX', 'REEL'];
    let gfState = 'playing'; // 'playing' | 'won' | 'lost'
    let gfFrameIdx = 0;
    let gfTakes = 3;
    let gfScore = 0;
    let gfStreak = 1;
    let gfBest = Number(localStorage.getItem('kolesyg_gf_best') || 0);
    let gfNeedle = 0.15;
    let gfDir = 1;
    let gfTargetCenter = 0.52;
    let gfTargetWidth = 0.24;
    let gfFlash = 0;
    let gfMissFlash = 0;
    let gfParticles = [];
    let gfStatusMode = 'ready'; // 'ready' | 'perfect' | 'good' | 'miss' | 'won' | 'lost'
    let gfLastPts = 0;
    let gw = 260;
    let gh = 116;

    function resizeGame() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      gw = gameCv.clientWidth || 260;
      gh = gameCv.clientHeight || 116;
      gameCv.width = gw * dpr;
      gameCv.height = gh * dpr;
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resizeGame);
    resizeGame();

    function nextTarget() {
      gfTargetWidth = Math.max(0.13, 0.25 - gfFrameIdx * 0.025);
      const margin = gfTargetWidth * 0.55 + 0.08;
      gfTargetCenter = margin + Math.random() * (1 - margin * 2);
    }

    function updateGameHud() {
      if (gfFramesEl) gfFramesEl.textContent = `${gfFrameIdx}/5`;
      if (gfTakesEl) {
        gfTakesEl.textContent = '●'.repeat(gfTakes) + '○'.repeat(Math.max(0, 3 - gfTakes));
      }
      if (gfBestEl) gfBestEl.textContent = `BEST ${gfBest}`;
      if (gfBtn) {
        gfBtn.textContent = gfState === 'playing' ? t('gfSnapBtn') : t('gfRetryBtn');
      }
      if (gfStatusEl) {
        if (gfStatusMode === 'ready') gfStatusEl.textContent = t('gfReady');
        else if (gfStatusMode === 'perfect') gfStatusEl.textContent = t('gfPerfect').replace('{pts}', String(gfLastPts));
        else if (gfStatusMode === 'good') gfStatusEl.textContent = t('gfGood').replace('{pts}', String(gfLastPts));
        else if (gfStatusMode === 'miss') gfStatusEl.textContent = t('gfMiss');
        else if (gfStatusMode === 'won') gfStatusEl.textContent = t('gfWin').replace('{pts}', String(gfScore));
        else if (gfStatusMode === 'lost') gfStatusEl.textContent = t('gfFail').replace('{pts}', String(gfScore));
      }
    }

    function spawnBurst(normX, y, count, palette) {
      const cx = 14 + normX * (gw - 28);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 4.2;
        gfParticles.push({
          x: cx,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.8,
          life: 1,
          c: palette[i % palette.length]
        });
      }
    }

    function resetGame() {
      gfState = 'playing';
      gfFrameIdx = 0;
      gfTakes = 3;
      gfScore = 0;
      gfStreak = 1;
      gfNeedle = 0.1;
      gfDir = 1;
      gfStatusMode = 'ready';
      nextTarget();
      updateGameHud();
    }

    function snapShutter() {
      if (gfState !== 'playing') {
        resetGame();
        return;
      }
      const dist = Math.abs(gfNeedle - gfTargetCenter);
      const half = gfTargetWidth / 2;
      const trackY = 78;

      if (dist <= half * 0.5) {
        const pts = 30 * gfStreak;
        gfScore += pts;
        gfLastPts = pts;
        gfStreak = Math.min(4, gfStreak + 1);
        gfFrameIdx += 1;
        gfFlash = 0.85;
        gfStatusMode = 'perfect';
        spawnBurst(gfNeedle, trackY, 22, [activeMood.warm, '#ffffff', activeMood.accent]);
      } else if (dist <= half * 1.05) {
        const pts = 15;
        gfScore += pts;
        gfLastPts = pts;
        gfStreak = 1;
        gfFrameIdx += 1;
        gfFlash = 0.45;
        gfStatusMode = 'good';
        spawnBurst(gfNeedle, trackY, 12, [activeMood.warm, '#ffffff']);
      } else {
        gfStreak = 1;
        gfTakes = Math.max(0, gfTakes - 1);
        gfMissFlash = 0.8;
        gfStatusMode = 'miss';
        if (gfTakes === 0) {
          gfState = 'lost';
          gfStatusMode = 'lost';
        }
      }

      if (gfFrameIdx >= 5) {
        gfScore += gfTakes * 20;
        gfState = 'won';
        gfStatusMode = 'won';
        if (gfScore > gfBest) {
          gfBest = gfScore;
          localStorage.setItem('kolesyg_gf_best', String(gfBest));
        }
        spawnBurst(0.5, 48, 34, [activeMood.warm, activeMood.accent, '#ffffff']);
      } else if (gfState === 'playing' && (gfStatusMode === 'perfect' || gfStatusMode === 'good')) {
        nextTarget();
      } else if (gfState === 'lost' && gfScore > gfBest) {
        gfBest = gfScore;
        localStorage.setItem('kolesyg_gf_best', String(gfBest));
      }

      updateGameHud();
    }

    let lastTime = performance.now();
    function tickGame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (gfState === 'playing') {
        const speed = 0.72 + gfFrameIdx * 0.16;
        gfNeedle += gfDir * speed * dt;
        if (gfNeedle >= 1) {
          gfNeedle = 1;
          gfDir = -1;
        } else if (gfNeedle <= 0) {
          gfNeedle = 0;
          gfDir = 1;
        }
      }

      gctx.clearRect(0, 0, gw, gh);

      // 5 storyboard film cells across top
      const pad = 12;
      const gap = 6;
      const cellW = (gw - pad * 2 - gap * 4) / 5;
      const cellH = 34;
      for (let i = 0; i < 5; i++) {
        const x = pad + i * (cellW + gap);
        const y = 8;
        const done = i < gfFrameIdx;
        const curr = i === gfFrameIdx && gfState === 'playing';
        gctx.beginPath();
        gctx.roundRect(x, y, cellW, cellH, 6);
        gctx.fillStyle = done ? activeMood.warm : curr ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
        gctx.fill();
        gctx.strokeStyle = curr ? activeMood.accent : 'rgba(255,255,255,0.14)';
        gctx.lineWidth = curr ? 1.5 : 1;
        gctx.stroke();

        gctx.fillStyle = done ? '#090b10' : 'rgba(255,255,255,0.72)';
        gctx.font = '800 9px Manrope, sans-serif';
        gctx.textAlign = 'center';
        gctx.fillText(SLOT_TAGS[i], x + cellW / 2, y + 21);
      }

      // Score watermark on right above track
      gctx.textAlign = 'center';
      gctx.fillStyle = 'rgba(255,255,255,0.6)';
      gctx.font = '800 10px Unbounded, Manrope, sans-serif';
      gctx.fillText(`${gfScore} PTS`, gw / 2, 59);

      // Shutter track
      const tx = 14;
      const tw = gw - 28;
      const ty = 78;
      gctx.beginPath();
      gctx.roundRect(tx, ty - 7, tw, 14, 7);
      gctx.fillStyle = 'rgba(255,255,255,0.12)';
      gctx.fill();

      // Golden target zone
      const zx = tx + (gfTargetCenter - gfTargetWidth / 2) * tw;
      const zw = gfTargetWidth * tw;
      gctx.beginPath();
      gctx.roundRect(zx, ty - 8, zw, 16, 8);
      gctx.fillStyle = 'rgba(229, 166, 70, 0.38)';
      gctx.fill();
      gctx.strokeStyle = activeMood.warm;
      gctx.lineWidth = 1.5;
      gctx.stroke();

      // Center sweet-spot tick
      const zc = tx + gfTargetCenter * tw;
      gctx.fillStyle = '#fff';
      gctx.fillRect(zc - 1, ty - 11, 2, 22);

      // Moving playhead needle
      const nx = tx + gfNeedle * tw;
      gctx.beginPath();
      gctx.roundRect(nx - 3, ty - 15, 6, 30, 3);
      gctx.fillStyle = gfState === 'lost' ? '#ff4b4b' : activeMood.accent;
      gctx.fill();
      gctx.beginPath();
      gctx.arc(nx, ty, 3, 0, Math.PI * 2);
      gctx.fillStyle = '#fff';
      gctx.fill();

      // Sparks
      gfParticles = gfParticles.filter((p) => p.life > 0);
      gfParticles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.life -= 0.035;
        gctx.globalAlpha = Math.max(0, p.life);
        gctx.fillStyle = p.c;
        gctx.beginPath();
        gctx.arc(p.x, p.y, 2.8 * p.life + 0.8, 0, Math.PI * 2);
        gctx.fill();
      });
      gctx.globalAlpha = 1;

      // Shutter flash / miss flash
      if (gfFlash > 0.01) {
        gctx.fillStyle = `rgba(255,255,255,${gfFlash * 0.28})`;
        gctx.fillRect(0, 0, gw, gh);
        gfFlash *= 0.82;
      }
      if (gfMissFlash > 0.01) {
        gctx.fillStyle = `rgba(217,72,38,${gfMissFlash * 0.24})`;
        gctx.fillRect(0, 0, gw, gh);
        gfMissFlash *= 0.84;
      }

      requestAnimationFrame(tickGame);
    }

    nextTarget();
    updateGameHud();
    requestAnimationFrame(tickGame);

    gameBox.addEventListener('click', () => {
      snapShutter();
    });

    // Expose updater for language switch
    window.KOLESYG_REFRESH_GAME = updateGameHud;
  }

  // Course Waitlist Form -> Telegram Bot API (sendMessage) or proxy webhook
  const wlForm = document.getElementById('waitlist-form');
  const wlName = document.getElementById('wl-name');
  const wlContact = document.getElementById('wl-contact');
  const wlStatus = document.getElementById('wl-status');
  const wlSubmit = document.getElementById('wl-submit');
  const wlBtnLabel = wlSubmit?.querySelector('.wl-btn-label');

  const savedWl = localStorage.getItem('kolesyg_waitlist_name');
  if (savedWl && wlStatus) {
    wlStatus.textContent = t('wlDone').replace('{name}', savedWl);
    wlStatus.classList.add('is-success');
  }

  function setWaitlistLoading(loading) {
    if (!wlSubmit) return;
    wlSubmit.disabled = loading;
    wlSubmit.classList.toggle('is-loading', loading);
    if (wlBtnLabel) {
      wlBtnLabel.textContent = loading ? t('wlSending') : t('wlBtn');
    }
  }

  wlForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (wlName?.value || '').trim();
    const contact = (wlContact?.value || '').trim();

    if (wlStatus) {
      wlStatus.classList.remove('is-success', 'is-error');
    }

    if (!name || !contact) {
      if (wlStatus) {
        wlStatus.textContent = t('wlErr');
        wlStatus.classList.add('is-error');
      }
      return;
    }

    setWaitlistLoading(true);
    const leadText = [
      '🎓 Новая заявка на курс KolesYg Studio',
      '',
      `👤 Имя: ${name}`,
      `📩 Контакт: ${contact}`,
      `🌐 Язык сайта: ${currentLang.toUpperCase()}`,
      `🕒 Время: ${new Date().toLocaleString('ru-RU')}`
    ].join('\n');

    try {
      if (BOT_TOKEN && CHAT_ID) {
        const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: CHAT_ID, text: leadText })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.description || 'Telegram sendMessage failed');
      } else {
        const isExternalHost = /(?:^|\.)github\.io$/i.test(window.location.hostname) || window.location.protocol === 'file:';
        const endpoint = (isExternalHost && TELEGRAM_WEBHOOK_URL) ? TELEGRAM_WEBHOOK_URL : '/api/waitlist';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, contact, lang: currentLang, text: leadText })
        });
        let data = {};
        try {
          data = await res.json();
        } catch (_) {
          data = {};
        }
        if (!res.ok || data.ok === false) {
          throw new Error(data.error || data.description || 'Waitlist request failed');
        }
      }

      localStorage.setItem('kolesyg_waitlist_name', name);
      localStorage.setItem('kolesyg_waitlist_contact', contact);
      const msg = t('wlDone').replace('{name}', name);
      if (wlStatus) {
        wlStatus.textContent = msg;
        wlStatus.classList.add('is-success');
      }
      showToast(msg);
      wlForm.reset();
    } catch (_) {
      if (wlStatus) {
        wlStatus.textContent = t('wlSendErr');
        wlStatus.classList.add('is-error');
      }
      showToast(t('wlSendErr'));
    } finally {
      setWaitlistLoading(false);
    }
  });

  // Apply Language & Custom 7-Language Switcher
  const langSwitcher = document.getElementById('lang-switcher');
  const langTrigger = document.getElementById('lang-trigger');
  const langMenu = document.getElementById('lang-menu');
  const langCodeEl = document.getElementById('lang-current-code');
  const langOptionBtns = [...document.querySelectorAll('#lang-menu [data-lang]')];
  const langPillBtns = [...document.querySelectorAll('.lang-pill-strip [data-lang]')];
  let swapTimer = null;

  function setLangMenu(open) {
    if (!langTrigger || !langMenu) return;
    if (open) setDrawer(false);
    langTrigger.setAttribute('aria-expanded', String(open));
    langMenu.hidden = !open;
  }

  closeLangMenu = () => setLangMenu(false);

  function applyLanguage(rawLang, options = {}) {
    const lang = normalizeLang(rawLang);
    if (!dict[lang]) return;
    const prevLang = currentLang;
    currentLang = lang;
    localStorage.setItem('kolesyg_lang', lang);
    document.documentElement.lang = lang === 'ua' ? 'uk' : lang;
    document.title = t('pageTitle');

    if (langCodeEl) langCodeEl.textContent = lang.toUpperCase();
    if (langTrigger) langTrigger.setAttribute('aria-label', `${t('langLabel')}: ${t('langName')}`);
    if (langMenu) langMenu.setAttribute('aria-label', t('langLabel'));

    langOptionBtns.forEach((btn) => {
      btn.setAttribute('aria-selected', String(normalizeLang(btn.dataset.lang) === lang));
    });
    langPillBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(normalizeLang(btn.dataset.lang) === lang));
    });

    if (options.announce && prevLang !== lang) {
      document.body.classList.add('is-lang-swapping');
      clearTimeout(swapTimer);
      swapTimer = setTimeout(() => document.body.classList.remove('is-lang-swapping'), 160);
    }

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      const val = t(key);
      if (val) el.textContent = val;
    });

    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.dataset.i18nHtml;
      const val = t(key);
      if (val) el.innerHTML = val;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      const val = t(key);
      if (val) el.setAttribute('placeholder', val);
    });

    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.dataset.i18nAria;
      const val = t(key);
      if (val) el.setAttribute('aria-label', val);
    });

    document.getElementById('vid-dec')?.setAttribute('aria-label', t('calcVideoDec'));
    document.getElementById('vid-inc')?.setAttribute('aria-label', t('calcVideoInc'));
    if (menuBtn) {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-label', isOpen ? t('menuCloseLabel') : t('menuOpenLabel'));
    }

    if (motionToggle) {
      const playing = motionToggle.getAttribute('aria-pressed') === 'true';
      motionToggle.textContent = playing ? t('framePause') : t('framePlay');
    }
    if (compareToggle) {
      const showingPrompt = compareToggle.getAttribute('aria-pressed') === 'true';
      compareToggle.textContent = showingPrompt ? t('frameAfter') : t('frameBefore');
    }
    if (bookingOut) {
      bookingOut.textContent = currentBookingSlot
        ? t('bookingConfirmed') + currentBookingSlot
        : t('bookingEmpty');
    }
    const activeWlName = localStorage.getItem('kolesyg_waitlist_name');
    if (activeWlName && wlStatus) {
      wlStatus.textContent = t('wlDone').replace('{name}', activeWlName);
      wlStatus.classList.add('is-success');
    }

    if (window.KOLESYG_REFRESH_GAME) window.KOLESYG_REFRESH_GAME();

    renderShowcase(currentShowcaseKey);
    updateCalculator();

    if (options.announce) {
      showToast(t('langSwitched') || t('langName'));
    }
  }

  langTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = langTrigger.getAttribute('aria-expanded') === 'true';
    setLangMenu(!isOpen);
    if (!isOpen) {
      const activeOpt = langOptionBtns.find((b) => b.getAttribute('aria-selected') === 'true') || langOptionBtns[0];
      activeOpt?.focus();
    }
  });

  langOptionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang, { announce: true });
      setLangMenu(false);
    });
  });

  langPillBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang, { announce: true });
      setLangMenu(false);
    });
  });

  langMenu?.addEventListener('keydown', (e) => {
    if (!langOptionBtns.length) return;
    const idx = langOptionBtns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      langOptionBtns[(idx + 1) % langOptionBtns.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      langOptionBtns[(idx - 1 + langOptionBtns.length) % langOptionBtns.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      langOptionBtns[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      langOptionBtns[langOptionBtns.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      setLangMenu(false);
      langTrigger?.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (langSwitcher && !langSwitcher.contains(e.target)) {
      setLangMenu(false);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setLangMenu(false);
  });

  buildPickChips();
  applyLanguage(currentLang);
})();
