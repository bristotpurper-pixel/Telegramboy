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

server.on('error', (err) => {
  console.error('Erro no servidor HTTP:', err.message);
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

bot.deleteWebHook({ drop_pending_updates: false }).catch((err) => {
  console.error('Aviso ao remover webhook:', err.message);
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
  let videoSent =
