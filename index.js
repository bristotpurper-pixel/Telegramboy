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

const bot = new TelegramBot(TOKEN, {
  polling: {
    interval: 1000,
    autoStart: true,
    params: {
      timeout: 30
    }
  }
});

// Garante que não haja webhook ativo conflitando com o polling
bot.deleteWebHook({ drop_pending_updates: false }).catch((err) => {
  console.error('Aviso ao remover webhook:', err.message);
});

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
    console.error('Falha ao enviar mídia em grupo, tentando foto por foto:', err.message);

    for (let i = 0; i < photos.length; i += 1) {
      try {
        await bot.sendPhoto(chatId, photos[i]);
      } catch (photoErr) {
        console.error(`Falha na foto
