const TelegramBot = require('node-telegram-bot-api');

const http = require('http');

// Configuração do servidor HTTP para manter o Render acordado
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Bot está rodando!\n');
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor HTTP rodando na porta ${PORT}`);
});

// Token configurado nas variáveis de ambiente do Render
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || 'SEU_TOKEN_AQUI';
const bot = new TelegramBot(TOKEN, { polling: true });

// URLs diretas do Google Drive das 3 fotos iniciais
const photos = [
  'https://drive.google.com/uc?export=view&id=1I_iaxN5dKqSZNRcYRFQKidatbrZOdQ3I',
  'https://drive.google.com/uc?export=view&id=1DoK-1NV3kz9UQGioHkw5BnvL4lhL_ZWZ',
  'https://drive.google.com/uc?export=view&id=1jtNVrTM7V1fqzsZ8zfeWPC6LSa80AGF1'
];

// Texto de venda exacto
const salesText = `VEM PARTICIPAR DO GRUPO 😈🔥💦
MAIS DE 1000 VÍDEOS 

PARTICIPANTES ,👇

GAYS 
TRANS 
GURIAS DO JOB
CASAIS 
MULHER ATRÁS DE SEXO 
E MUITO MAIS 

Pagamento único 👇👇
💲39.90

3 GRUPOS EM 1 SÓ 😋

Pix 👇 

51986303107

Thiago Moreno`;

// Lógica para disparar o fluxo completo ao receber qualquer mensagem (incluindo /start)
bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  if (text && text.startsWith('/')) {

  // Ignora comandos desconhecidos, mas aceita /start e mensagens comuns
  if (text && text. text.startsWith('/') && text !== '/start') {
    return;
  }

  try {
    // 1. Envia a sequência de 3 fotos
    for (const photoUrl of photos) {
      await bot.sendPhoto(chatId, photoUrl);
    }

    // 2. Envia o texto de vendas
    await bot.sendMessage(chatId, salesText);

    // 3. Envia a mensagem final com o botão clicável para o comprovante
    await bot.sendMessage(
      chatId,
      'envia o comprovante de pagamento. Clique abaixo.\nhttps://t.me/thiagopurper',
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: 'Enviar comprovante',
                url: 'https://t.me/thiagopurper'
              }
            ]
          ]
        }
      }
    );
  } catch (error) {
    console.error('Erro ao enviar mensagens:', error);
  }
});

console.log('Bot do Telegram iniciado com sucesso!');
