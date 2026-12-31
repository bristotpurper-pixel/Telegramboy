try {
  require('dotenv').config();
} catch (_) {}

const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');
const PIX_KEY = '51986303107';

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

if (!TOKEN) {
  console.error('Aviso: BOT_TOKEN ou TELEGRAM_BOT_TOKEN não definido; servidor HTTP ativo sem polling.');
} else {
  const bot = new TelegramBot(TOKEN, {
    polling: {
      interval: 1500,
      autoStart: false,
      params: { timeout: 25 }
    }
  });

  async function sendMediaSection(chatId) {
    for (let i = 0; i < VIDEO_FILE_IDS.length; i += 1) {
      try {
        await bot.sendVideo(chatId, VIDEO_FILE_IDS[i], { supports_streaming: true });
      } catch (err) {
        console.error(`Erro ao enviar vídeo ${i + 1}:`, err?.response?.body || err.message);
      }
    }

    const mediaGroup = PHOTOS.map((url) => ({ type: 'photo',
