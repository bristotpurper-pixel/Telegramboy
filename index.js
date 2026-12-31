try {
  require('dotenv').config();
} catch (_) {}

const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');

if (!TOKEN) {
  console.error('Erro: defina BOT_TOKEN ou TELEGRAM_BOT_TOKEN nas variáveis de ambiente.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Bot está rodando!\n');
});

server.on('error', (err) => {
  console.error('Erro no servidor HTTP:', err.message);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor HTTP rodando na porta ${PORT}`);
});

const bot = new TelegramBot(TOKEN, {
  polling: {
    interval: 1500,
    autoStart: false,
    params: {
      timeout: 25
    }
  }
});

const VIDEO_FILE_IDS = [
  'BAACAgEAAxkBAAExaEZrNbLdqIMy8rI-UxLXEteuf91tgQACZQgAAgweqEUEdaePhW9Orz0E',
  'BAACAgEAAxkBAAExaadrNiZVkBz3zUf2mWf8uiKDuKafmAADEAAC0fOwRbztRQ-6FxgNPQQ'
];

const PHOTOS = [
  'https://drive.google.com/uc?export=view&id=1pl2AtBzxDI0FvQK5tAgJWueJzMnbaxVF',
  'https://drive.google.com/uc?export=view&id=1DoK-1NV3kz9UQGioHkw5BnvL4lhL_ZWZ',
  'https://drive.google.com/uc?export=view&id=1jtNVrTM7V1fqzsZ8zfeWPC6LSa80AGF1',
  'https://drive.google.com/uc?export=view&id=1UNr_chr3-ahugDT6QNYlU5eU0HS12aqt'
];

const SALES_TEXT = [
  '❇️ <b>GRUPO TEM VÁRIAS CASAS</b>',
  '❇️ +2.000 VÍDEOS FEITOS PELOS PRÓPRIOS PARTICIPANTES',
  '❇️ CONTATINHO DIRETO DAS GURIAS',
  '❇️ CASAIS PROCURANDO OUTROS CASAIS',
  '❇️ HÉTERO 🤫',
  '',
  '✨ <b>O que rola por lá</b> 🤩',
  '✅ SWING',
  '✅ JOB',
  '✅ BRODERAGEM',
  '✅ CONTEÚDO MEU',
  '',
  '📍 <b>Galera de Porto Alegre e região</b> 🏆',
  '',
  '💳 <b>PAGAMENTO ÚNICO: R$ 39,90</b> 🤑'
].join('\n');

const PIX_INSTRUCTIONS_TEXT = [
  '2️⃣ Assim que eu conferir o comprovante, mando o link do grupo NA HORA 🫱🏾‍🫲🏿',
  '1️⃣ Faça o Pix e clique no botão abaixo para enviar o comprovante.',
  '',
  'Dúvidas? Chama no privado 🚨',
  '',
  '<b>Pix celular 👇</b>',
  '(<b>Thiago Moreno</b>)'
].join('\n');

let accessCount = 0;
let lastConflictLog = 0;
let isShuttingDown = false;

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

async function sendMediaSection(chatId) {
  for (let i = 0; i < VIDEO_FILE_IDS.length; i += 1) {
    try {
      await bot.sendVideo(chatId, VIDEO_FILE_IDS[i], {
        supports_streaming: true
      });
    } catch (err) {
      console.error(`Erro ao enviar vídeo ${i + 1}:`, err?.response?.body || err.message);
    }
  }

  const mediaGroup = PHOTOS.map((url) => ({
    type: 'photo',
    media: url
  }));

  try {
    await bot.sendMediaGroup(chatId, mediaGroup);
  } catch (err) {
    console.error('Falha no media group, enviando fotos avulsas:', err?.response?.body || err.message);
    for (let i = 0; i < PHOTOS.length; i += 1) {
      try {
        await bot.sendPhoto(chatId, PHOTOS[i]);
      } catch (photoErr) {
        console.error(`Erro na foto ${i + 1}:`, photoErr?.response?.body || photoErr.message);
      }
    }
  }
}

async function sendSalesFlow(chatId) {
  await sendMediaSection(chatId);

  await bot.sendMessage(chatId, SALES_TEXT, {
    parse_mode: 'HTML',
    disable_web_page_preview: true
  });

  await bot.sendMessage(chatId, PIX_INSTRUCTIONS_TEXT, {
    parse_mode: 'HTML',
    disable_web_page_preview: true
  });

  await bot.sendMessage(chatId, '<code>51986303107</code>', {
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [{ text: '🔥 ENVIO DE COMPROVANTE 🔥', url: TELEGRAM_CONTACT_URL }]
      ]
    }
  });
}

async function sendStartNotification(msg) {
  accessCount += 1;

  const firstName = msg.from?.first_name || 'Cliente';
  const username = msg.from?.username ? ` (@${escapeHtml(msg.from.username)})` : '';
  const userId = msg.from?.id ?? 'desconhecido';
  const timestamp = formatBrazilDateTime(
    new Date((msg.date || Math.floor(Date.now() / 1000)) * 1000)
  );

  const aviso = [
    `📊 <b>Novo acesso #${accessCount}</b>`,
    `👤 ${escapeHtml(firstName)}${username}`,
    `🆔 ID: <code>${userId}</code>`,
    `🕒 ${timestamp}`
  ].join('\n');

  try {
    await bot.sendMessage(ADMIN_USER_ID, aviso, {
      parse_mode: 'HTML',
      disable_notification: false
    });
  } catch (err) {
    console.error('Erro ao notificar admin:', err?.response?.body || err.message);
  }
}

bot.onText(/^\/start(?:\s|$)/, async (msg) => {
  try {
    await sendSalesFlow(msg.chat.id);
    await sendStartNotification(msg);
  } catch (err) {
    console.error('Erro no /start:', err?.response?.body || err.message);
  }
});

bot.on('polling_error', (err) => {
  const now = Date.now();
  const message = String(err?.message || '');
  if (message.includes('409 Conflict')) {
    if (now - lastConflictLog > 15000) {
      lastConflictLog = now;
      console.error('polling_error (409): outra instância usando o token.');
    }
    return;
  }
  console.error('polling_error:', err?.response?.body || message);
});

async function startBot() {
  try {
    await bot.deleteWebHook({ drop_pending_updates: false });
  } catch (err) {
    console.error('Aviso ao remover webhook:', err?.response?.body || err.message);
  }

  try {
    await bot.startPolling({ restart: false });
    console.log('Polling do Telegram iniciado.');
  } catch (err) {
    console.error('Falha ao iniciar polling:', err?.response?.body || err.message);
  }
}

startBot();

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown
