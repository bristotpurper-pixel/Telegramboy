const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';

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

// Contador de acessos (reseta se o servidor reiniciar)
let totalClicks = 0;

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

async function notifyAdmin(msg) {
  totalClicks += 1;
  const userName = msg.from?.first_name || 'Sem nome';
  const username = msg.from?.username ? `@${msg.from.username}` : 'sem @';
  const userId = msg.from?.id || 'desconhecido';
  const now = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  const logMessage = `📊 Novo acesso #${totalClicks}\n👤 ${userName} (${username})\n🆔 ID: ${userId}\n🕒 ${now}`;
  console.log(logMessage);

  if (ADMIN_CHAT_ID) {
    try {
      await bot.sendMessage(ADMIN_CHAT_ID, logMessage);
    } catch (err) {
      console.error('Erro ao notificar admin:', err.message);
    }
  }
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

  await bot.sendMessage(chatId, 'FINALIZE O PAGAMENTO E ENVIO O COMPROVANTE', {
    reply_markup: {
      inline_keyboard: [
        [{ text: '🔥 CLIQUE AQUI 🔥', url: TELEGRAM_CONTACT_URL }]
      ]
    }
  });
}

// Comando útil para descobrir o seu Chat ID
bot.onText(/^\/meu_id(?:\s|$)/, async (msg) => {
  await bot.sendMessage(msg.chat.id, `Seu Chat ID é: ${msg.chat.id}`);
});

bot.onText(/^\/start(?:\s|$)/, async (msg) => {
  await notifyAdmin(msg);
  await sendSalesFlow(msg.chat.id);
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
