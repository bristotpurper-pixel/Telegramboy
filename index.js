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
    interval: 1000,
    autoStart: false,
    params: {
      timeout: 30
    }
  }
});

const VIDEO_FILE_ID = 'BAACAgEAAxkBAAExZWxrNPPEx8lo8BtC9VN53IwLV9_zeQACZQgAAgweqEUEdaePhW9Orz0E';
const VIDEO_FALLBACK_URL = 'https://drive.google.com/uc?export=download&id=1JkNlwGY_RjFYZWWun1wNjJCD7EZOAtJM';

const photos = [
  'https://drive.google.com/uc?export=view&id=1UNr_chr3-ahugDT6QNYlU5eU0HS12aqt',
  'https://drive.google.com/uc?export=view&id=1jtNVrTM7V1fqzsZ8zfeWPC6LSa80AGF1',
  'https://drive.google.com/uc?export=view&id=1DoK-1NV3kz9UQGioHkw5BnvL4lhL_ZWZ',
  'https://drive.google.com/uc?export=view&id=1I_iaxN5dKqSZNRcYRFQKidatbrZOdQ3I'
];

const salesText = [
  '*VEM PARTICIPAR DO GRUPO 😈🔥💦*',
  '',
  'Mais de *1.000 vídeos* liberados — e você leva *3 GRUPOS EM 1 SÓ* 😋',
  '',
  'O que rola por lá 👇',
  '• Gurias do job',
  '• Casais',
  '• Mulheres atrás de sexo',
  '• Gays',
  '• Trans',
  '',
  '💳 *Pagamento único: R$ 39,90* (sem mensalidade)'
].join('\n');

const paymentText = [
  '*Para entrar agora:*',
  '1. Faça o Pix na chave abaixo (toque para copiar)',
  '2. Envie o comprovante de pagamento pelo botão abaixo para receber seu link de acesso imediato',
  '',
  'Pix 👇',
  '`51986303107`',
  'Thiago Moreno',
  '',
  'Após o pagamento, clique abaixo e envie o comprovante para liberar seu acesso 👇'
].join('\n');

let accessCount = 0;
let lastConflictLog = 0;

function escapeMarkdown(text = '') {
  return String(text).replace(/([_*`\[])/g, '\\$1');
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
  let videoSent = false;

  // 1) Vídeo isolado no topo
  try {
    await bot.sendVideo(chatId, VIDEO_FILE_ID, {
      supports_streaming: true
    });
    videoSent = true;
  } catch (videoErr) {
    console.error('Falha no vídeo por file_id, tentando URL:', videoErr?.response?.body || videoErr.message);
    try {
      await bot.sendVideo(chatId, VIDEO_FALLBACK_URL, {
        supports_streaming: true
      });
      videoSent = true;
    } catch (urlErr) {
      console.error('Falha no vídeo por URL:', urlErr?.response?.body || urlErr.message);
    }
  }

  // 2) Fotos agrupadas em bloco (álbum)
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

  // 3) Texto de vendas separado
  const finalSalesText = videoSent
    ? salesText
    : `${salesText}\n\n_(Vídeo indisponível no momento — confira as fotos acima)_`;

  await bot.sendMessage(chatId, finalSalesText, {
    parse_mode: 'Markdown',
    disable_web_page_preview: true
  });

  // 4) Bloco de pagamento + botão clicável com foguinhos
  await bot.sendMessage(chatId, paymentText, {
    parse_mode: 'Markdown',
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: '🔥 Enviar Comprovante de Pagamento 🔥',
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
    ? ` (@${escapeMarkdown(msg.from.username)})`
    : '';
  const userId = msg.from?.id ?? 'desconhecido';
  const timestamp = formatBrazilDateTime(new Date((msg.date || Math.floor(Date.now() / 1000)) * 1000));

  const textoAviso = [
    `📊 *Novo acesso #${accessCount}*`,
    `👤 ${escapeMarkdown(firstName)}${usernamePart}`,
    `🆔 ID: \`${userId}\``,
    `🕒 ${timestamp}`
  ].join('\n');

  try {
    await bot.sendMessage(ADMIN_USER_ID, textoAviso, {
      parse_mode: 'Markdown',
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

bot.on('polling_error', (err) => {
  const now = Date.now();
  if (String(err.message).includes('409 Conflict')) {
    if (now - lastConflictLog > 15000) {
      lastConflictLog = now;
      console.error('polling_error (409): outra instância ativa usando o token.');
    }
    return;
  }
  console.error('polling_error:', err.message);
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
  console.log(`Recebido ${signal}, encerrando polling com segurança...`);
  try {
    await bot.stopPolling({ cancel: true });
  } catch (_) {}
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
