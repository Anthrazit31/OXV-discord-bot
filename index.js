const { Partials } = require('discord.js'); // Client comes from Manager now
const mongoose = require('mongoose');
const fs = require('fs');
const config = require('./config');
const ClientManager = require('./utils/clientManager');

// chalk modülünü dinamik import yapacağız çünkü v5+ ES module oldu. 
// Ancak user için v4.1.2 kurduk, o yüzden require kullanabiliriz.
// Fakat hata riskini azaltmak için basit console.log kullanacağım veya try-catch ile alacağım.
let chalk;
try {
    chalk = require('chalk');
} catch (e) {
    chalk = { green: (t) => t, red: (t) => t, blue: (t) => t, yellow: (t) => t };
}

// Handler Yükleyici
const loadHandlers = async (client) => {
    const handlerFiles = fs.readdirSync('./handlers').filter(file => file.endsWith('.js'));
    for (const file of handlerFiles) {
        require(`./handlers/${file}`)(client);
    }
};

const initBot = async () => {
    // 1. Initialize all clients
    await ClientManager.init(config.tokens || [config.token], config);
    const mainClient = ClientManager.getMainClient();

    if (!mainClient) {
        console.error(chalk.red('FATAL: Main client failed to initialize. Exiting...'));
        process.exit(1);
    }

    // 2. Load Handlers ONLY for Main Client (Interactions, Events)
    // **CRITICAL FIX**: Listeners must be attached BEFORE login to catch 'ready' event.
    await loadHandlers(mainClient);

    // 3. Webhook Server (Auto-Update)
    require('./utils/webhookServer')(mainClient);

    // 4. Log in all clients
    await ClientManager.loginAll();

    // 4. MongoDB Bağlantısı
    mongoose.set('strictQuery', false);
    await mongoose.connect(config.mongoURI || '', {
        serverSelectionTimeoutMS: 30000, // Increased to 30s
        socketTimeoutMS: 60000, // Increased to 60s
        family: 4, // Force IPv4
        autoIndex: false
    }).then(() => {
        console.log(chalk.green('MongoDB bağlantısı başarılı!'));
    }).catch((err) => {
        console.log(chalk.red('MongoDB bağlantı hatası! (Config dosyasını kontrol edin)'));
        console.error(err);
        process.exit(1); // Force restart if DB fails
    });
};

initBot();

// Hata yönetimi (Global)
process.on('unhandledRejection', (reason, p) => {
    console.log(chalk.red('Unhandled Rejection/Catch:'), reason);
});

process.on('uncaughtException', (err, origin) => {
    // Network hatalarını (özellikle 522 ve 521) özel olarak ele al
    // Network hatalarını (özellikle 522, 521, ETIMEDOUT) özel olarak ele al
    if (err.message && (
        err.message.includes('Unexpected server response: 522') ||
        err.message.includes('522') ||
        err.message.includes('Unexpected server response: 521') ||
        err.message.includes('521') ||
        err.message.includes('ETIMEDOUT') ||
        err.code === 'ETIMEDOUT' ||
        err.name === 'AggregateError'
    )) {
        console.log(chalk.yellow('⚠️ Geçici Bağlantı Sorunu (ETIMEDOUT/5xx): Discord API veya Proxy anlık yanıt vermedi. (Önemli değil, bot çalışıyor)'));
        return;
    }
    console.log(chalk.red('Uncaught Exception/Catch:'), err, origin);
});

// Warning Handler (Stack Trace için)
process.on('warning', (warning) => {
    console.log(chalk.yellow('⚠️ Process Warning:'));
    console.warn(warning.name);    // Print the warning name
    console.warn(warning.message); // Print the warning message
    console.warn(warning.stack);   // Print the stack trace
});
