const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID || null;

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
  'https://drive.google.com/uc?export=view&id=1jtNVrTMV1fqzsZ8zfeWPC6LSa80AGF1'
];

const salesText = [
  '🔥 *Oferta Especial*',
  '',
  'Confira as imagens do produto acima.',
  'Após realizar o pagamento, clique no botão abaixo para enviar o comprovante.'
].join('\n');

const awaitingProof = new Set();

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
    await bot.sendMessage(chatId, salesText, { parse_mode: 'Markdown' });
  }

  await bot.sendMessage(chatId, 'Pronto para finalizar?', {
    reply_markup: {
      inline_keyboard: [
        [{ text: '📎 Clique aqui para mandar o comprovante', callback_data: 'send_proof' }]
      ]
    }
  });
}

bot.onText(/^\/start(?:\s|$)/, async (msg) => {
  const chatId = msg.chat.id;
  awaitingProof.delete(chatId);
  await sendSalesFlow(chatId);
});

bot.on('callback_query', async (query) => {
  const chatId = query.message?.chat?.id;
  if (!chatId) return;

  if (query.data === 'send_proof') {
    awaitingProof.add(chatId);
    await bot.answerCallbackQuery(query.id);
    await bot.sendMessage(
      chatId,
      'Envie agora a *foto ou o PDF* do seu comprovante aqui nesta conversa.',
      { parse_mode: 'Markdown' }
    );
  }
});

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text || '';

  if (text.startsWith('/start')) return;

  if (awaitingProof.has(chatId)) {
    const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;
    const hasDocument = Boolean(msg.document);

    if (!hasPhoto && !hasDocument) {
      await bot.sendMessage(chatId, 'Por favor, envie a imagem ou o arquivo do comprovante.');
      return;
    }

    awaitingProof.delete(chatId);
    await bot.sendMessage(chatId, '✅ Comprovante recebido! Vamos confirmar e liberar seu acesso.');

    if (ADMIN_CHAT_ID) {
      try {
        await bot.sendMessage(
          ADMIN_CHAT_ID,
          `Novo comprovante de @${msg.from?.username || 'sem_usuario'} (ID: ${chatId}).`
        );
        await bot.forwardMessage(ADMIN_CHAT_ID, chatId, msg.message_id);
      } catch (err) {
        console.error('Erro ao encaminhar comprovante para ADMIN_CHAT_ID:', err.message);
      }
    }
  }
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
