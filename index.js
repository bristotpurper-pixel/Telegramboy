const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';

// ID do grupo ou do seu chat onde você quer receber APENAS o aviso
const NOTIFY_CHAT_ID = process.env.NOTIFY_CHAT_ID || 'SEU_ID_DO_GRUPO_AQUI';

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

// Função que dispara APENAS o aviso (sem fotos e sem texto de venda)
async function sendAdminNotification(msg) {
  if (!NOTIFY_CHAT_ID || NOTIFY_CHAT_ID === 'SEU_ID_DO_GRUPO_AQUI') return;

  const nome = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || 'Cliente';
  const username = msg.from?.username ? `@${msg.from.username}` : 'Sem @username';
  const textoMensagem = msg.text || '[Mídia ou outro formato]';

  const textoAviso =
    `🔔 *Nova mensagem recebida!*\n\n` +
    `👤 *De:* ${nome}\n` +
    `🔗 *User:* ${username}\n` +
    `🆔 *ID:* \`${msg.from?.id}\`\n` +
    `💬 *Mensagem:* "${textoMensagem}"`;

  try {
    await bot.sendMessage(NOTIFY_CHAT_ID, textoAviso, { parse_mode: 'Markdown' });
  } catch (err) {
    console.error('Falha ao enviar notificação para o grupo:', err.message);
  }
}

bot.onText(/^\/start(?:\s|$)/, async (msg) => {
  await sendSalesFlow(msg.chat.id);
});

// Escuta qualquer mensagem recebida no privado do bot
bot.on('message', async (msg) => {
  // Ignora mensagens vindas do próprio grupo de aviso ou de outros grupos/bots
  if (msg.chat.type !== 'private' || msg.from?.is_bot) return;

  await sendAdminNotification(msg);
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
