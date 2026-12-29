const TelegramBot = require('node-telegram-bot-api');
const http = require('http');

// Configuração do servidor HTTP para manter o Render acordado
const server = http.createServer((req, res) =&gt; {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Bot está rodando!\n');
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () =&gt; {
  console.log(`Servidor HTTP rodando na porta ${PORT}`);
});

// Token configurado nas variáveis de ambiente do Render
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || 'SEU_TOKEN_AQUI';
const bot = new TelegramBot(TOKEN, { polling: true });

// URLs ou file_ids das 3 fotos de prévia/divulgação
const photos = [
  'https://images.unsplash.com/photo-1579546929518-9e396f3cc809', // Substitua pela foto 1
  'https://images.unsplash.com/photo-1557683316-973673baf926',    // Substitua pela foto 2
  'https://images.unsplash.com/photo-1579546929662-711aa81148cf'  // Substitua pela foto 3
];

// Texto de venda exato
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

bot.on('message', async (msg) =&gt; {
  const chatId = msg.chat.id;
  const text = msg.text;

  // Ignora mensagens sem texto ou comandos que não sejam /start
  if (!text || (text.startsWith('/') &amp;&amp; !text.startsWith('/start'))) {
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
      'envia o comprovante de pagamento clique abaixo\nhttps://t.me/thiagopurper',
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
