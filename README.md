# KolesYg Studio

Официальный сайт AI-студии **KolesYg Studio** (`@kolesyg_`): AI промо-видео, 2D-сторителлинг, сайты с онлайн-бронированием и QR-меню, интерактивные демо, авторская мини-игра «Золотой кадр», калькулятор сметы на 7 языках (`EN`, `UA`, `DE`, `IT`, `SQ`, `EL`, `RU`) и предзапись на курс по ИИ.

## Структура проекта

- `index.html` — главная страница (готова для GitHub Pages, Vercel, Netlify и любого статического хостинга без сборки).
- `styles/main.css` — дизайн-система на Vanilla CSS, 4 переключаемые палитры, адаптив, кинематографичная рамка и микроанимации.
- `scripts/i18n.js` — словарь переводов на 7 языков (`EN`, `UA`, `DE`, `IT`, `SQ`, `EL`, `RU`).
- `scripts/stage.js` — scroll-driven Canvas-анимация в Hero (переход: кино-кадр → вертикальный Reels → живой сайт).
- `scripts/app.js` — логика витрины, калькулятора сметы, игры «Золотой кадр» и формы предзаписи на курс.
- `assets/` — сгенерированные визуальные материалы студии и обложка первой серии (`series-ep1-cover.jpg`).

## Как добавить своё видео в витрину

1. Положите `.mp4` файл (например `showreel.mp4`) в папку `assets/`.
2. Откройте `scripts/app.js` и укажите путь в переменной `VIDEO_REEL_SRC`:
   ```js
   const VIDEO_REEL_SRC = 'assets/showreel.mp4';
   ```

## Подключение Telegram-бота для заявок на курс

В начале `scripts/app.js` вынесены `BOT_TOKEN`, `CHAT_ID` и `TELEGRAM_WEBHOOK_URL`:

> **Важно по безопасности:** в публичном GitHub-репозитории нельзя хранить живой `BOT_TOKEN` открыто — сканеры GitHub и Telegram автоматически отзывают засвеченные токены.

Рекомендуемый бесплатный способ (Cloudflare Worker за 2 минуты):
1. Создайте Worker на `dash.cloudflare.com` и вставьте код в `worker.js`:
   ```js
   export default {
     async fetch(request, env) {
       const cors = { 'Access-Control-Allow-Origin': '*' };
       if (request.method === 'OPTIONS') {
         return new Response(null, {
           headers: {
             ...cors,
             'Access-Control-Allow-Methods': 'POST, OPTIONS',
             'Access-Control-Allow-Headers': 'Content-Type',
           },
         });
       }
       if (request.method !== 'POST') {
         return new Response('KolesYg Studio Telegram Worker is active', { status: 200, headers: cors });
       }
       if (!env.BOT_TOKEN || !env.CHAT_ID) {
         return new Response(JSON.stringify({ ok: false, error: 'Missing BOT_TOKEN or CHAT_ID' }), {
           status: 500,
           headers: { 'Content-Type': 'application/json', ...cors },
         });
       }
       const { text } = await request.json();
       const tgRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ chat_id: env.CHAT_ID, text }),
       });
       return new Response(await tgRes.text(), {
         status: tgRes.status,
         headers: { 'Content-Type': 'application/json', ...cors },
       });
     },
   };
   ```
2. Добавьте `BOT_TOKEN` и `CHAT_ID` в настройках Worker (`Settings → Variables and Secrets`) и нажмите **Deploy**.
3. Вставьте URL вашего Worker в `TELEGRAM_WEBHOOK_URL` в `scripts/app.js`.
