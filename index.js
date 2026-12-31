const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');

const PUBLIC_URL = (process.env.RENDER_EXTERNAL_URL || 'https://telegram-boy-p1gq.onrender.com')
  .trim()
  .replace(/\/+$/, '');
const WEBHOOK_PATH = `/webhook/${TOKEN}`;
const WEBHOOK_URL = `${PUBLIC_URL}${WEBHOOK_PATH}`;

// ID do vídeo extraído do JSON
const VIDEO_FILE_ID = 'BAACAgEAAxkBAAExZpxrNTsRDCwGOq8QkwAB-kaFGlfPgvIAApEKAAKdDrBF87eirceacx89BA';

if (!TOKEN) {
  console.error('Erro: defina BOT_TOKEN ou TELEGRAM_BOT_TOKEN nas variáveis de ambiente.');
  process.exit(1);
}

const bot = new TelegramBot(TOKEN, { polling: false });

const photos = [
  'https://drive.google.com/uc?export=view&id=1pl2AtBzxDI0FvQK5tAgJWueJzMnbaxVF',
  'https://drive.google.com/uc?export=view&id=1DoK-1NV3kz9UQGioHkw5BnvL4lhL_ZWZ',
  'https://drive.google.com/uc?export=view&id=1jtNVrTM7V1fqzsZ8zfeWPC6LSa80AGF1',
  'https://drive.google.com/uc?export=view&id=1UNr_chr3-ahugDT6QNYlU5eU0HS12aqt'
];

const salesText = [
  '🔥 <b>VEM PARTICIPAR DO GRUPO 😈🔥💦</b>',
  '',
  '🎬 Mais de <b>1.000 vídeos</b> liberados — e você leva <b>3 GRUPOS EM 1 SÓ</b> 😋💥',
  '',
  '✨ <b>O que rola por lá</b> 👇',
  '• 💃 Gurias do job',
  '• 👩‍❤️‍👨 Casais',
  '• 💋 Mulheres atrás de sexo',
  '• 🏳️‍🌈 Gays',
  '• 🔥 Trans',
  '',
  '💳 <b>Pagamento único: R$ 39,90</b> (sem mensalidade) ✅'
].join('\n');

const paymentText1 = [
  '⚡ <b>Para entrar agora:</b>',
  'Faça o Pix na chave Thiago Moreno celular',
  '',
  '📲 <b>Após pagamento, clique no link para enviar o comprovante e liberar seu acesso imediato</b> ✈️👇🔥'
].join('\n');

const paymentText2 = '<a href="tel:+5551986303107">51986303107</a>';

let accessCount = 0;

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatBrazilDateTime(date = new Date()) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(date);
}

async function sendSalesFlow(chatId) {
  // 1. Dispara o vídeo primeiro, isolado e aguardando confirmação
  try {
    await bot.sendVideo(chatId, VIDEO_FILE_ID, {
      supports_streaming: true
    });
  } catch (videoErr) {
    const errorMsg = videoErr?.response?.body?.description || videoErr.message;
    console.error('Falha ao enviar vídeo:', videoErr?.response?.body || videoErr.message);
    try {
      await bot.sendMessage(ADMIN_USER_ID, `⚠️ <b>Falha no vídeo</b> para <code>${chatId}</code>:\n${escapeHtml(errorMsg)}`, {
        parse_mode: 'HTML'
      });
    } catch (_) {}
  }

  // 2. Depois envia as fotos
  try {
    await bot.sendMediaGroup(
      chatId,
      photos.map((url) => ({
        type: 'photo',
        media: url
      }))
    );
  } catch (photosGroupErr) {
    console.error('Falha ao enviar fotos em bloco, tentando individualmente:', photosGroupErr?.response?.body || photosGroupErr.message);
    for (let i = 0; i < photos.length; i += 1) {
      try {
        await bot.sendPhoto(chatId, photos[i]);
      } catch (photoErr) {
        console.error(`Falha na foto ${i + 1}:`, photoErr.message);
      }
    }
  }

  // 3. Textos de venda e pagamento
  await bot.sendMessage(chatId, salesText, {
    parse_mode: 'HTML',
    disable_web_page_preview: true
  });

  await bot.sendMessage(chatId, paymentText1, {
    parse_mode: 'HTML',
    disable_web_page_preview: true
  });

  // 4. Telefone + botão de comprovante
  await bot.sendMessage(chatId, paymentText2, {
    parse_mode: 'HTML',
    disable_web_page_preview: false,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: '🔥 Clique aqui para enviar o comprovante 🔥',
            url: TELEGRAM_CONTACT_URL
          }
        ]
      ]
    }
  });
}

async function sendStartNotification(msg) {
  accessCount += 1;

  const firstName = msg.from?.first_name || 'Cliente';
  const usernamePart = msg.from?.username
    ? ` (@${escapeHtml(msg.from.username)})`
    : '';
  const userId = msg.from?.id ?? 'desconhecido';
  const timestamp = formatBrazilDateTime(new Date((msg.date || Math.floor(Date.now() / 1000)) * 1000));

  const textoAviso = [
    `📊 <b>Novo acesso #${accessCount}</b>`,
    `👤 ${escapeHtml(firstName)}${usernamePart}`,
    `🆔 ID: <code>${userId}</code>`,
    `🕒 ${timestamp}`
  ].join('\n');

  try {
    await bot.sendMessage(ADMIN_USER_ID, textoAviso, {
      parse_mode: 'HTML',
      disable_notification: false
    });
  } catch (err) {
    console.error('Falha ao enviar notificação para o admin:', err.message);
  }
}

bot.onText(/^\/start(?:\s|$)/, async (msg) => {
  try {
    await sendSalesFlow(msg.chat.id);
    await sendStartNotification(msg);
  } catch (err) {
    console.error('Erro no fluxo /start:', err.message);
  }
});

const server = http.createServer((req, res) => {
  const reqUrl = (req.url || '/').split('?')[0];

  if (req.method === 'POST' && reqUrl === WEBHOOK_PATH) {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString('utf8');
    });
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('OK');
      try {
        const update = JSON.parse(body);
        bot.processUpdate(update);
      } catch (err) {
        console.error('Erro ao processar update do webhook:', err.message);
      }
    });
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Bot está rodando!\n');
});

server.on('error', (err) => {
  console.error('Erro no servidor HTTP:', err.message);
});

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`Servidor HTTP rodando na porta ${PORT}`);
  try {
    await bot.setWebHook(WEBHOOK_URL);
    console.log('Webhook registrado com sucesso no Telegram.');
  } catch (err) {
    console.error('Falha ao registrar webhook:', err?.response?.body || err.message);
  }
});

async function shutdown(signal) {
  console.log(`Recebido ${signal}, encerrando servidor com segurança...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('unhandledRejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('uncaughtException:', err);
});
