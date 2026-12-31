const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');

// ID do vídeo extraído do JSON
const VIDEO_FILE_ID = 'BAACAgEAAxkBAAExZpxrNTsRDCwGOq8QkwAB-kaFGlfPgvIAApEKAAKdDrBF87eirceacx89BA';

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
let lastConflictLog = 0;
let isShuttingDown = false;
let isReconnecting = false;
let reconnectAttempt = 0;
let reconnectTimer = null;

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
    second
