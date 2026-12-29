const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
const RENDER_URL = process.env.RENDER_EXTERNAL_URL; // O Render define essa variável automaticamente
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');

if (!TOKEN) {
  console.error('Erro: defina BOT_TOKEN ou TELEGRAM_BOT_TOKEN nas variáveis de ambiente.');
  process.exit(1);
}

// Inicializa o bot SEM polling
const bot = new TelegramBot(TOKEN);

// Caminho secreto para receber as atualizações do Telegram
const WEBHOOK_PATH = `/webhook/${TOKEN}`;

const server = http.createServer((req, res) => {
  // Rota que o Telegram chama quando alguém manda mensagem
  if (req.method === 'POST' && req.url === WEBHOOK_PATH) {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        const update = JSON.parse(body);
        bot.processUpdate(update);
      } catch (err) {
        console.error('Erro ao processar update do webhook:', err.message);
      }
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');
    });
    return;
  }

  // Rota padrão para o UptimeRobot manter o servidor acordado
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Bot está a correr via Webhook!\n');
});

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`Servidor HTTP a correr na porta ${PORT}`);

  if (RENDER_URL) {
    try {
      const fullWebhookUrl = `${RENDER_URL}${WEBHOOK_PATH}`;
      await bot.setWebHook(fullWebhookUrl);
      console.log('Webhook configurado com sucesso!');
    } catch (err) {
      console.error('Erro ao configurar webhook:', err.message);
    }
  } else {
    console.warn('Atenção: RENDER_EXTERNAL_URL não encontrada. Defina a variável APP_URL/RENDER_EXTERNAL_URL se não estiver no Render.');
  }
});

const photos = [
  'https://drive.google.com/file/d/1DoK-1NV3kz9UQGioHkw5BnvL4lhL_ZWZ/view?usp=drivesdk',
  'https://https://drive.google.com/file/d/1UNr_chr3-ahugDT6QNYlU5eU0HS12aqt/view?usp=drivesdk',
  'https://https://drive.google.com/file/d/14MbSUS4_dOucJUj-af5pNMA8RJbfamBc/view?usp=drivesdk'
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
  let mediaGroupSent = false;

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
    mediaGroupSent = true;
  } catch (err) {
    console.error('Falha ao enviar mídia em grupo, a tentar foto a foto:', err.message);

    for (let i = 0; i < photos.length; i += 1) {
      try {
        await bot.sendPhoto(chatId, photos[i]);
      } catch (photoErr) {
        console.error(`Falha na foto ${i + 1}:`, photoErr.message);
      }
    }
  }

  if (!mediaGroupSent) {
    await bot.sendMessage(chatId, salesText, {
      parse_mode: 'Markdown',
      disable_web_page_preview: true
    });
  }

  await bot.sendMessage(chatId, 'Finalize o seu pagamento e envie o comprovativo:', {
    reply_markup: {
      inline_keyboard: [
        [{ text: 'Clique aqui para enviar o comprovativo', url: TELEGRAM_CONTACT_URL }]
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
  const timestamp = formatBrazilDateTime(
    new Date((msg.date || Math.floor(Date.now() / 1000)) * 1000)
  );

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

async function shutdown(signal) {
  console.log(`Recebido ${signal}, a encerrar servidor...`);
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
