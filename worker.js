const DEFAULT_CHAT_ID = '9286098742';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}

function buildLeadMessage(body) {
  if (body && typeof body.text === 'string' && body.text.trim()) {
    return body.text.trim().slice(0, 2000);
  }
  const name = String(body?.name || '').trim().slice(0, 120);
  const contact = String(body?.contact || '').trim().slice(0, 160);
  const lang = String(body?.lang || 'ru').trim().toUpperCase().slice(0, 10);
  if (!name || !contact) return '';
  return [
    '🎓 Новая заявка на курс KolesYg Studio',
    '',
    `👤 Имя: ${name}`,
    `📩 Контакт: ${contact}`,
    `🌐 Язык сайта: ${lang}`,
    `🕒 Время (UTC): ${new Date().toISOString().replace('T', ' ').slice(0, 19)}`
  ].join('\n');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isWaitlistPath = url.pathname === '/api/waitlist' || url.pathname === '/api/waitlist/';
    const isRootWorkerCall = url.pathname === '/' && request.method === 'POST';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (isWaitlistPath || isRootWorkerCall) {
      if (request.method === 'GET' || request.method === 'HEAD') {
        return jsonResponse({
          ok: true,
          service: 'KolesYg Studio Telegram Waitlist',
          botConfigured: Boolean((env.BOT_TOKEN || '').trim()),
          chatConfigured: Boolean((env.CHAT_ID || DEFAULT_CHAT_ID).trim())
        });
      }

      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
      }

      const botToken = (env.BOT_TOKEN || '').trim();
      const chatId = (env.CHAT_ID || DEFAULT_CHAT_ID).trim();

      if (!botToken) {
        return jsonResponse(
          { ok: false, error: 'Missing BOT_TOKEN variable in Cloudflare Secrets' },
          500
        );
      }

      let body;
      try {
        body = await request.json();
      } catch (_) {
        return jsonResponse({ ok: false, error: 'Invalid JSON payload' }, 400);
      }

      const text = buildLeadMessage(body);
      if (!text) {
        return jsonResponse({ ok: false, error: 'Name and contact are required' }, 400);
      }

      try {
        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, text })
        });
        const tgData = await tgRes.json().catch(() => ({}));
        if (!tgRes.ok || !tgData.ok) {
          return jsonResponse(
            { ok: false, error: tgData.description || 'Telegram API rejected the message' },
            502
          );
        }
        return jsonResponse({ ok: true, message_id: tgData.result?.message_id || null }, 200);
      } catch (_) {
        return jsonResponse({ ok: false, error: 'Failed to reach Telegram API' }, 502);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('KolesYg Studio Telegram Worker is active', {
      status: 200,
      headers: CORS_HEADERS
    });
  }
};
