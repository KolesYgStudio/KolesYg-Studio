# KolesYg Studio

Официальный сайт AI-студии **KolesYg Studio** (`@kolesyg_`): AI промо-видео, 2D-сторителлинг, сайты с онлайн-бронированием и QR-меню, интерактивные демо, авторская мини-игра «Золотой кадр», калькулятор сметы на 7 языках (`EN`, `UA`, `DE`, `IT`, `SQ`, `EL`, `RU`) и предзапись на курс по ИИ.

## Структура проекта

- `index.html` — главная страница (готова для GitHub Pages, Vercel, Netlify и любого статического хостинга без сборки).
- `styles/main.css` — дизайн-система на Vanilla CSS, 4 переключаемые палитры, адаптив, кинематографичная рамка и микроанимации.
- `scripts/i18n.js` — словарь переводов на 7 языков (`EN`, `UA`, `DE`, `IT`, `SQ`, `EL`, `RU`).
- `scripts/stage.js` — scroll-driven Canvas-анимация в Hero (переход: кино-кадр → вертикальный Reels → живой сайт).
- `scripts/app.js` — логика витрины, калькулятора сметы, игры «Золотой кадр» и формы предзаписи на курс.
- `worker.js`, `wrangler.jsonc`, `.assetsignore` — готовый серверлесс-обработчик Cloudflare Workers + Static Assets для приёма заявок через `/api/waitlist` и безопасного хранения `BOT_TOKEN` в секретах Cloudflare.
- `assets/` — сгенерированные визуальные материалы студии и обложка первой серии (`series-ep1-cover.jpg`).

## Как добавить своё видео в витрину

1. Положите `.mp4` файл (например `showreel.mp4`) в папку `assets/`.
2. Откройте `scripts/app.js` и укажите путь в переменной `VIDEO_REEL_SRC`:
   ```js
   const VIDEO_REEL_SRC = 'assets/showreel.mp4';
   ```

## Подключение Telegram-бота через GitHub + Cloudflare (автоматический деплой)

В публичном GitHub-репозитории нельзя хранить живой `BOT_TOKEN` открыто — сканеры GitHub и Telegram автоматически отзывают засвеченные токены. В проекте уже настроены `worker.js` и `wrangler.jsonc`, чтобы **весь сайт + бот** работали на Cloudflare напрямую из этого репозитория:

1. В панели `dash.cloudflare.com` откройте **Workers & Pages → Create → Import a repository (GitHub)** и выберите **`KolesYgStudio/KolesYg-Studio`** (имя проекта: `kolesyg-studio`).
2. Нажмите **Deploy** — Cloudflare автоматически развернёт статический сайт и `/api/waitlist`.
3. В настройках проекта (**Settings → Variables and Secrets**) добавьте:
   - `BOT_TOKEN` *(Secret)* — токен бота от `@BotFather`
   - `CHAT_ID` *(опционально, по умолчанию `9286098742`)*
4. После сохранения форма предзаписи сразу начнёт отправлять заявки в `@KolesYgStudio_bot`.
   *(Если нужно, чтобы заявки уходили также с копии сайта на GitHub Pages, просто впишите адрес `https://<ваш-воркер>.workers.dev/api/waitlist` в `TELEGRAM_WEBHOOK_URL` в `scripts/app.js`.)*
