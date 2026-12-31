equire('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_CONTACT_URL = 'https://t.me/thiagopurper';
const ADMIN_USER_ID = String(process.env.ADMIN_USER_ID || '6712740219');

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
    interval: 1000,
    autoStart: false,
    params: {
      timeout: 30
    }
  }
});

// === FUNÇÕES DOS GATEWAYS ===
async function criarCobrancaMercadoPago({ valor, descricao, emailCliente, referenciaExterna }) {
  const cfg = GATEWAYS.mercadopago;
  if (!cfg.token) throw new Error('MP_ACCESS_TOKEN não configurado.');

  const res = await fetch(`${cfg.baseUrl}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${cfg.token}`,
      'X-Idempotency-Key': crypto.randomUUID()
    },
    body: JSON.stringify({
      transaction_amount: Number(valor),
      description: descricao,
      payment_method_id: 'pix',
      external_reference: referenciaExterna,
      payer: { email: emailCliente || 'cliente@exemplo.com' }
    })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Erro Mercado Pago');

  return {
    gateway: 'mercadopago',
    id: String(data.id),
    status: data.status,
    qrCodeCopiaECola: data.point_of_interaction?.transaction_data?.qr_code || null,
    linkPagamento: data.point_of_interaction?.transaction_data?.ticket_url || null
  };
}

async function criarCobrancaAsaas({ valor, descricao, referenciaExterna }) {
  const cfg = GATEWAYS.asaas;
  if (!cfg.token) throw new Error('ASAAS_API_KEY não configurado.');

  const res = await fetch(`${cfg.baseUrl}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'access_token': cfg.token
    },
    body: JSON.stringify({
      billingType: 'PIX',
      value: Number(valor),
      description: descricao,
      externalReference: referenciaExterna,
      dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.errors?.[0]?.description || 'Erro Asaas');

  let pixCopiaECola = null;
  if (data.id) {
    const pixRes = await fetch(`${cfg.baseUrl}/payments/${data.id}/pixQrCode`, {
      headers: { 'access_token': cfg.token }
    });
    if (pixRes.ok) {
      const pixData = await pixRes.json();
      pixCopiaECola = pixData.payload || null;
    }
  }

  return {
    gateway: 'asaas',
    id: String(data.id),
    status: data.status,
    qrCodeCopiaECola: pixCopiaECola,
    linkPagamento: data.invoiceUrl || null
  };
}

async function criarCobrancaPagarme({ valor, descricao, emailCliente, referenciaExterna }) {
  const cfg = GATEWAYS.pagarme;
  if (!cfg.secretKey) throw new Error('PAGARME_SECRET_KEY não configurado.');

  const authHeader = 'Basic ' + Buffer.from(`${cfg.secretKey}:`).toString('base64');
  const res = await fetch(`${cfg.baseUrl}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': authHeader
    },
    body: JSON.stringify({
      code: referenciaExterna,
      items: [
        {
          amount: Math.round(Number(valor) * 100),
          description: descricao,
          quantity: 1
        }
      ],
      customer: {
        name: 'Cliente Telegram',
        email: emailCliente || 'cliente@exemplo.com',
        type: 'individual'
      },
      payments: [
        {
          payment_method: 'pix',
          pix: { expires_in: 3600 }
        }
      ]
    })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Erro Pagar.me');

  const charge = data.charges?.[0];
  const tx = charge?.last_transaction;

  return {
    gateway: 'pagarme',
    id: String(data.id),
    status: data.status,
    qrCodeCopiaECola: tx?.qr_code || null,
    linkPagamento: tx?.qr_code_url || null
  };
}

async function criarCobranca({ gateway = ACTIVE_GATEWAY, valor, descricao, emailCliente, referenciaExterna }) {
  switch (gateway) {
    case 'asaas':
      return criarCobrancaAsaas({ valor, descricao, referenciaExterna });
    case 'pagarme':
      return criarCobrancaPagarme({ valor, descricao, emailCliente, referenciaExterna });
    case 'mercadopago':
    default:
      return criarCobrancaMercadoPago({ valor, descricao, emailCliente, referenciaExterna });
  }
}

async function confirmarPedidoPago(referenciaExterna, gateway, paymentId) {
  const pedido = pedidos.get(referenciaExterna);
  if (!pedido || pedido.pago) return;

  pedido.pago = true;
  pedido.gateway = gateway;
  pedido.paymentId = paymentId;
  pedido.pagoEm = formatBrazilDateTime();
  pedidos.set(referenciaExterna, pedido);

  try {
    await bot.sendMessage(
      pedido.chatId,
      '✅ <b>Pagamento confirmado!</b> Seu acesso foi liberado. Fale com o suporte se precisar do link do grupo.',
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: '🔥 Falar no suporte 🔥', url: TELEGRAM_CONTACT_URL }]]
        }
      }
    );
  } catch (err) {
    console.error('Erro ao avisar cliente sobre pagamento:', err.message);
  }

  try {
    await bot.sendMessage(
      ADMIN_USER_ID,
      [
        '💰 <b>Pagamento aprovado!</b>',
        `Gateway: <code>${escapeHtml(gateway)}</code>`,
        `Pedido: <code>${escapeHtml(referenciaExterna)}</code>`,
        `ID Gateway: <code>${escapeHtml(String(paymentId))}</code>`,
        `Cliente ID: <code>${pedido.chatId}</code>`
      ].join('\n'),
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    console.error('Erro ao avisar admin sobre pagamento:', err.message);
  }
}

// === SERVIDOR HTTP (HEALTHCHECK + WEBHOOKS DOS GATEWAYS) ===
const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bot está rodando!\n');
  }

  if (req.method === 'POST' && urlPath === '/webhook/mercadopago') {
    try {
      const body = await readJsonBody(req);
      const paymentId = body?.data?.id || body?.id;
      const tipo = body?.type || body?.topic;
      if (tipo === 'payment' && paymentId && GATEWAYS.mercadopago.token) {
        const mpRes = await fetch(`${GATEWAYS.mercadopago.baseUrl}/payments/${paymentId}`, {
          headers: { Authorization: `Bearer ${GATEWAYS.mercadopago.token}` }
        });
        if (mpRes.ok) {
          const mpData = await mpRes.json();
          if (mpData.status === 'approved' && mpData.external_reference) {
            await confirmarPedidoPago(mpData.external_reference, 'mercadopago', mpData.id);
          }
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      console.error('Webhook Mercado Pago erro:', err.message);
      res.writeHead(500);
      return res.end('erro');
    }
  }

  if (req.method === 'POST' && urlPath === '/webhook/asaas') {
    try {
      const tokenHeader = req.headers['asaas-access-token'];
      if (GATEWAYS.asaas.webhookToken && tokenHeader !== GATEWAYS.asaas.webhookToken) {
        res.writeHead(401);
        return res.end('não autorizado');
      }
      const body = await readJsonBody(req);
      const evento = body?.event;
      const payment = body?.payment;
      if (
        (evento === 'PAYMENT_RECEIVED' || evento === 'PAYMENT_CONFIRMED') &&
        payment?.externalReference
      ) {
        await confirmarPedidoPago(payment.externalReference, 'asaas', payment.id);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      console.error('Webhook Asaas erro:', err.message);
      res.writeHead(500);
      return res.end('erro');
    }
  }

  if (req.method === 'POST' && urlPath === '/webhook/pagarme') {
    try {
      const body = await readJsonBody(req);
      const tipo = body?.type;
      const orderCode = body?.data?.code || body?.data?.order?.code;
      const orderId = body?.data?.id || body?.id;
      if ((tipo === 'order.paid' || tipo === 'charge.paid') && orderCode) {
        await confirmarPedidoPago(orderCode, 'pagarme', orderId);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      console.error('Webhook Pagar.me erro:', err.message);
      res.writeHead(500);
      return res.end('erro');
    }
  }

  res.writeHead(404);
  res.end('Não encontrado');
});

server.on('error', (err) => {
  console.error('Erro no servidor HTTP:', err.message);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor HTTP rodando na porta ${PORT} (gateway padrão: ${ACTIVE_GATEWAY})`);
});

// === CONTEÚDO E FLUXOS DO BOT ===
const photos = [
  'https://drive.google.com/uc?export=view&id=1I_iaxN5dKqSZNRcYRFQKidatbrZOdQ3I',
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

async function sendSalesFlow(chatId) {
  try {
    await bot.sendMediaGroup(
      chatId,
      photos.map((url) => ({
        type: 'photo',
        media: url
      }))
    );
  } catch (photosGroupErr) {
    console.error('Falha ao enviar fotos em bloco, tentando individualmente:', photosGroupErr?.response?.body || photosGroupErr.message);
    for (let i = 0; i < photos.length; i += 1) {
      try {
        await bot.sendPhoto(chatId, photos[i]);
      } catch (photoErr) {
        console.error(`Falha na foto ${i + 1}:`, photoErr.message);
      }
    }
  }

  await bot.sendMessage(chatId, salesText, {
    parse_mode: 'HTML',
    disable_web_page_preview: true
  });

  await bot.sendMessage(chatId, paymentText1, {
    parse_mode: 'HTML',
    disable_web_page_preview: true
  });

  await bot.sendMessage(chatId, paymentText2, {
    parse_mode: 'HTML',
    disable_web_page_preview: false,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '💳 Gerar Pix (Mercado Pago)', callback_data: 'pay:mercadopago' },
          { text: '💳 Gerar Pix (Asaas)', callback_data: 'pay:asaas' }
        ],
        [
          { text: '💳 Gerar Pix (Pagar.me)', callback_data: 'pay:pagarme' }
        ],
        [
          { text: '🔥 Enviar comprovante manual 🔥', url: TELEGRAM_CONTACT_URL }
        ]
      ]
    }
  });
}

async function sendStartNotification(msg) {
  accessCount += 1;

  const firstName = msg.from?.first_name || 'Cliente';
  const usernamePart = msg.from?.username
    ? ` (@${escapeHtml(msg.from.username)})`
    : '';
  const userId = msg.from?.id ?? 'desconhecido';
  const timestamp = formatBrazilDateTime(new Date((msg.date || Math.floor(Date.now() / 1000)) * 1000));

  const textoAviso = [
    `📊 <b>Novo acesso #${accessCount}</b>`,
    `👤 ${escapeHtml(firstName)}${usernamePart}`,
    `🆔 ID: <code>${userId}</code>`,
    `🕒 ${timestamp}`
  ].join('\n');

  try {
    await bot.sendMessage(ADMIN_USER_ID, textoAviso, {
      parse_mode: 'HTML',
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

bot.on('callback_query', async (query) => {
  const data = query.data || '';
  const chatId = query.message?.chat?.id;
  if (!chatId || !data.startsWith('pay:')) return;

  const gateway = data.replace('pay:', '');
  const referenciaExterna = `pedido_${chatId}_${Date.now()}`;

  await bot.answerCallbackQuery(query.id, { text: `Gerando cobrança via ${gateway}...` });

  try {
    const cobranca = await criarCobranca({
      gateway,
      valor: 39.9,
      descricao: 'Acesso 3 Grupos VIP',
      emailCliente: `user_${chatId}@telegram.local`,
      referenciaExterna
    });

    pedidos.set(referenciaExterna, {
      chatId,
      gateway,
      paymentId: cobranca.id,
      pago: false
    });

    const linhas = [
      `💠 <b>Cobrança gerada (${escapeHtml(gateway)})</b>`,
      `Pedido: <code>${escapeHtml(referenciaExterna)}</code>`,
      `Valor: <b>R$ 39,90</b>`
    ];
    if (cobranca.qrCodeCopiaECola) {
      linhas.push('', '📋 <b>Pix Copia e Cola:</b>', `<code>${escapeHtml(cobranca.qrCodeCopiaECola)}</code>`);
    }
    if (cobranca.linkPagamento) {
      linhas.push('', `🔗 <a href="${escapeHtml(cobranca.linkPagamento)}">Abrir link de pagamento</a>`);
    }

    await bot.sendMessage(chatId, linhas.join('\n'), {
      parse_mode: 'HTML',
      disable_web_page_preview: true
    });
  } catch (err) {
    console.error(`Erro ao gerar cobrança (${gateway}):`, err.message);
    await bot.sendMessage(
      chatId,
      `⚠️ Não foi possível gerar o Pix automático por <b>${escapeHtml(gateway)}</b> agora. Use a chave manual ou fale com o suporte.`,
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: '🔥 Enviar comprovante manual 🔥', url: TELEGRAM_CONTACT_URL }]]
        }
      }
    );
  }
});

bot.on('polling_error', (err) => {
  const now = Date.now();
  if (String(err.message).includes('409 Conflict')) {
    if (now - lastConflictLog > 15000) {
      lastConflictLog = now;
      console.error('polling_error (409): outra instância ativa usando o token.');
    }
    return;
  }
  console.error('polling_error:', err.message);
});

async function startBot() {
  try {
    await bot.deleteWebHook({ drop_pending_updates: false });
  } catch (err) {
    console.error('Aviso ao remover webhook:', err?.response?.body || err.message);
  }

  try {
    await bot.startPolling({ restart: false });
    console.log('Polling do Telegram iniciado.');
  } catch (err) {
    console.error('Falha ao iniciar polling:', err?.response?.body || err.message);
  }
}

startBot();

async function shutdown(signal) {
  console.log(`Recebido ${signal}, encerrando polling com segurança...`);
  try {
    await bot.stopPolling({ cancel: true });
  } catch (_) {}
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
