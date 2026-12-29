const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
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

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor HTTP rodando na porta ${PORT}`);
});

const bot = new TelegramBot(TOKEN, { polling: true });

const photos = [
  'https://drive.google.com/uc?export=view&id=1I_iaxN5dKqSZNRcYRFQKidatbrZOdQ3I',
  'https://drive.google.com/uc?export=view&id=1DoK-1NV3kz9UQGioHkw5BnvL4lhL_ZWZ',
  'https://drive.google.com/uc?export=view&id=1jtNVrTMV1fqzsZ8zfeWPC6LSa80AGF1',
  'https://drive.google.com/uc?export=view&id=1UNr_chr3-ahugDT6QNYlU5eU0HS12aqt'
];

const salesText = [
  'VEM PARTICIPAR DO GRUPO 😈🔥💦',
  'MAIS DE 1000 VÍDEOS',
  '',
  'PARTICIPANTES ,👇',
  '',
  'GAYS',
  'TRANS',
  'GURIAS DO JOB',
  'CASAIS',
  'MULHER ATRÁS DE SEXO',
  'E MUITO MAIS',
  '',
  'Pagamento único 👇👇',
  '💲39.90',
  '',
  '3 GRUPOS EM 1 SÓ 😋',
  '',
  'Pix 👇',
  '',
  '51986303107',
  '',
  'Thiago Moreno'
].join('\n');

let accessCount = 0;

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
  try {
    await bot.sendMediaGroup(
      chatId,
      photos.map((url, index) => ({
        type: 'photo',
        media: url,
        caption: index === 0 ? salesText : undefined,
        parse_mode: index === 0 ? 'Markdown' : undefined
      }))
    );
  } catch (err) {
    console.error('Falha ao enviar mídia em grupo, tentando foto por foto:', err.message);
    for (let i = 0; i < photos.length; i += 1) {
      try {
        await bot.sendPhoto(chatId, photos[i]);
      } catch (photoErr) {
        console.error(`Falha na foto ${i + 1}:`, photoErr.message);
      }
    }
    await bot.sendMessage(chatId, salesText, {
      parse_mode: 'Markdown',
      disable_web_page_preview: true
    });
  }

  await bot.sendMessage(chatId, 'Finalize seu pagamento e envie o comprovante:', {
    reply_markup: {
      inline_keyboard: [
        [{ text: 'Clique aqui para enviar o comprovante', url: TELEGRAM_CONTACT_URL }]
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
  await sendSalesFlow(msg.chat.id);
  await sendStartNotification(msg);
});

bot.on('polling_error', (err) => {
  console.error('polling_error:', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('unhandledRejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('uncaughtException:', err);
});
