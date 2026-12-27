(function () {
  // Optional: set a local MP4 path (e.g. 'assets/showreel.mp4') to play real video inside the Showcase Frame
  const VIDEO_REEL_SRC = '';

  // Optional: webhook / Cloudflare Worker URL that forwards waitlist leads to your Telegram bot (ready for phase 2)
  const TELEGRAM_BOT_ENDPOINT = '';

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

  function detectLang() {
    if (urlLang && dict[urlLang]) return urlLang;
    if (savedLang && dict[savedLang]) return savedLang;
    if (/^(ru|uk|be)/.test(navLang)) return 'ru';
    if (navLang.startsWith('sq')) return 'sq';
    if (navLang.startsWith('el')) return 'el';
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

  function setDrawer(open) {
    if (!menuBtn || !drawer) return;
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
    'assets/reel-espresso.jpg',
    'assets/series-ep1-cover.jpg',
    'assets/ai-product.jpg',
    'assets/case-restaurant-qr.jpg',
    'assets/case-caffe-brio.jpg',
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
      if (preset === 'video_site') {
        currentVideos = 2;
        currentSite = 400;
      } else if (preset === 'booking') {
        currentVideos = Math.max(1, currentVideos);
        currentSite = 550;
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
  const moodBtns = [...document.querySelectorAll('#moods button')];
  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.mood;
      const m = MOODS[name];
      if (!m) return;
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

  // Interactive Demos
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

  let gameScore = 0;
  const gameBox = document.getElementById('demo-game');
  const lemonBtn = document.getElementById('lemon-btn');
  const gameOut = document.getElementById('game-out');
  lemonBtn?.addEventListener('click', () => {
    gameScore += 1;
    if (gameOut) gameOut.textContent = String(gameScore);
    if (!gameBox) return;
    const maxX = Math.max(gameBox.clientWidth - 72, 24);
    const maxY = Math.max(gameBox.clientHeight - 92, 24);
    lemonBtn.style.left = `${Math.round(12 + Math.random() * maxX)}px`;
    lemonBtn.style.top = `${Math.round(12 + Math.random() * maxY)}px`;
  });

  // Course Waitlist Form (ready for Telegram Bot webhook connection via TELEGRAM_BOT_ENDPOINT)
  const wlForm = document.getElementById('waitlist-form');
  const wlName = document.getElementById('wl-name');
  const wlContact = document.getElementById('wl-contact');
  const wlStatus = document.getElementById('wl-status');

  const savedWl = localStorage.getItem('kolesyg_waitlist_name');
  if (savedWl && wlStatus) {
    wlStatus.textContent = t('wlDone').replace('{name}', savedWl);
  }

  wlForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (wlName?.value || '').trim();
    const contact = (wlContact?.value || '').trim();
    if (!name || !contact) {
      if (wlStatus) wlStatus.textContent = t('wlErr');
      return;
    }

    localStorage.setItem('kolesyg_waitlist_name', name);
    localStorage.setItem('kolesyg_waitlist_contact', contact);

    if (TELEGRAM_BOT_ENDPOINT) {
      try {
        await fetch(TELEGRAM_BOT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, contact, lang: currentLang, source: 'kolesyg-course-waitlist' })
        });
      } catch (_) {
        // fallback silently to local confirmation if webhook unreachable
      }
    }

    const msg = t('wlDone').replace('{name}', name);
    if (wlStatus) wlStatus.textContent = msg;
    showToast(msg);
    wlForm.reset();
  });

  // Apply Language
  const langSelect = document.getElementById('lang');

  function applyLanguage(lang) {
    if (!dict[lang]) return;
    currentLang = lang;
    localStorage.setItem('kolesyg_lang', lang);
    document.documentElement.lang = lang;
    document.title = t('pageTitle');
    if (langSelect) {
      langSelect.value = lang;
      langSelect.setAttribute('aria-label', t('langLabel'));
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
    lemonBtn?.setAttribute('aria-label', t('lemonLabel'));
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
    }

    renderShowcase(currentShowcaseKey);
    updateCalculator();
  }

  langSelect?.addEventListener('change', (e) => applyLanguage(e.target.value));

  buildPickChips();
  applyLanguage(currentLang);
})();
