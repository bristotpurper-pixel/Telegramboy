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
vê
// Token configurado nas variáveis de ambiente do Render
const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || 'SEU_TOKEN_AQUI';
