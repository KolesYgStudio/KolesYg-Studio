const DEFAULT_CHAT_ID = '9286098742';

function getAllowedOrigin(request, url) {
  const origin = request.headers.get('Origin');
  if (!origin) return url.origin;
  if (origin === url.origin) return origin;
  if (/^https:\/\/kolesygstudio\.github\.io$/i.test(origin)) return origin;
  if (/^https:\/\/(?:[a-z0-9-]+\.)?yegorkolesnik2024\.workers\.dev$/i.test(origin)) return origin;
  if (/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(origin)) return origin;
  return null;
}

function makeCorsHeaders(allowedOrigin) {
  return {
    ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

function jsonResponse(payload, status = 200, corsHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders
    }
  });
}

function buildLeadMessage(body) {
  const name = String(body?.name || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
  const contact = String(body?.contact || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 160);
  const lang = String(body?.lang || 'ru').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 10) || 'RU';
  if (name && contact) {
    return [
      '🎓 Новая заявка на курс KolesYg Studio',
      '',
      `👤 Имя: ${name}`,
      `📩 Контакт: ${contact}`,
      `🌐 Язык сайта: ${lang}`,
      `🕒 Время (UTC): ${new Date().toISOString().replace('T', ' ').slice(0, 19)}`
    ].join('\n');
  }
  if (body && typeof body.text === 'string' && body.text.trim()) {
    return body.text.trim().slice(0, 1500);
  }
  return '';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const allowedOrigin = getAllowedOrigin(request, url);
    const corsHeaders = makeCorsHeaders(allowedOrigin);
    const isWaitlistPath = url.pathname === '/api/waitlist' || url.pathname === '/api/waitlist/';
    const isRootWorkerCall = url.pathname === '/' && request.method === 'POST';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: allowedOrigin ? 204 : 403,
        headers: corsHeaders
      });
    }

    if (isWaitlistPath || isRootWorkerCall) {
      if (request.method === 'GET' || request.method === 'HEAD') {
        return jsonResponse({
          ok: true,
          service: 'KolesYg Studio Telegram Waitlist',
          botConfigured: Boolean((env.BOT_TOKEN || '').trim()),
          chatConfigured: Boolean((env.CHAT_ID || DEFAULT_CHAT_ID).trim())
        }, 200, corsHeaders);
      }

      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
      }

      if (request.headers.get('Origin') && !allowedOrigin) {
        return jsonResponse({ ok: false, error: 'Origin not allowed' }, 403, corsHeaders);
      }

      const botToken = (env.BOT_TOKEN || '').trim();
      const chatId = (env.CHAT_ID || DEFAULT_CHAT_ID).trim();

      if (!botToken) {
        return jsonResponse(
          { ok: false, error: 'Missing BOT_TOKEN variable in Cloudflare Secrets' },
          500,
          corsHeaders
        );
      }

      const rawText = await request.text();
      if (rawText.length > 4096) {
        return jsonResponse({ ok: false, error: 'Payload too large' }, 413, corsHeaders);
      }

      let body;
      try {
        body = JSON.parse(rawText);
      } catch (_) {
        return jsonResponse({ ok: false, error: 'Invalid JSON payload' }, 400, corsHeaders);
      }

      const text = buildLeadMessage(body);
      if (!text) {
        return jsonResponse({ ok: false, error: 'Name and contact are required' }, 400, corsHeaders);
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
            502,
            corsHeaders
          );
        }
        return jsonResponse({ ok: true, message_id: tgData.result?.message_id || null }, 200, corsHeaders);
      } catch (_) {
        return jsonResponse({ ok: false, error: 'Failed to reach Telegram API' }, 502, corsHeaders);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('KolesYg Studio Telegram Worker is active', {
      status: 200,
      headers: corsHeaders
    });
  }
};
