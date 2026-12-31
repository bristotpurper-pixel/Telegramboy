try {
  require('dotenv').config();
} catch (_) {}

const TelegramBot = require('node-telegram-bot-api');
const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');

// ID do vídeo extraído do JSON (720p via Mensagens Salvas)
const VIDEO_FILE_ID = 'BAACAgEAAxkBAAExZpxrNTsRDCwGOq8QkwAB-kaFGlfPgvIAApEKAAKdDrBF87eirceacx89BA';

// === CONFIGURAÇÃO DE GATEWAYS DE PAGAMENTO ===
const GATEWAYS = {
  mercadopago: {
    baseUrl: process.env.MP_API_URL || 'https://api.mercadopago.com/v1',
    token: (process.env.MP_ACCESS_TOKEN || '').trim(),
    webhookSecret: (process.env.MP_WEBHOOK_SECRET || '').trim()
  },
  asaas: {
    baseUrl: process.env.ASAAS_API_URL || 'https://api.asaas.com/v3',
    token: (process.env.ASAAS_API_KEY || '').trim(),
    webhookToken: (process.env.ASAAS_WEBHOOK_TOKEN || '').trim()
  },
  pagarme: {
    baseUrl: process.env.PAGARME_API_URL || 'https://api.pagar.me/core/v5',
    secretKey: (process.env.PAGARME_SECRET_KEY || '').trim()
  }
};

const ACTIVE_GATEWAY = (process.env.PAYMENT_GATEWAY || 'mercadopago').toLowerCase();

if (!TOKEN) {
  console.error('Erro: defina BOT_TOKEN ou TELEGRAM_BOT_TOKEN nas variáveis de ambiente.');
  process.exit(1);
}

const pedidos = new Map();

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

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

const bot = new TelegramBot(TOKEN, {
  polling: {
    interval: 1500,
    autoStart: false,
    params: {
      timeout: 25
    }
