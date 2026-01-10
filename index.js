const { Client, GatewayIntentBits, Collection, Partials } = require('discord.js');
const mongoose = require('mongoose');
const fs = require('fs');
const config = require('./config');
// chalk modülünü dinamik import yapacağız çünkü v5+ ES module oldu. 
// Ancak user için v4.1.2 kurduk, o yüzden require kullanabiliriz.
// Fakat hata riskini azaltmak için basit console.log kullanacağım veya try-catch ile alacağım.
let chalk;
try {
    chalk = require('chalk');
} catch (e) {
    chalk = { green: (t) => t, red: (t) => t, blue: (t) => t, yellow: (t) => t };
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

client.commands = new Collection();
client.config = config;

// Handler Yükleyici
const loadHandlers = async () => {
    const handlerFiles = fs.readdirSync('./handlers').filter(file => file.endsWith('.js'));
    for (const file of handlerFiles) {
        require(`./handlers/${file}`)(client);
    }
};

loadHandlers();


// Webhook Server Başlatma (Auto-Update)
require('./utils/webhookServer')(client);

// MongoDB Bağlantısı
mongoose.set('strictQuery', false);
mongoose.connect(config.mongoURI || '', {
    // useNewUrlParser: true, // Deprecated in new Mongoose
    // useUnifiedTopology: true // Deprecated in new Mongoose
}).then(() => {
    console.log(chalk.green('MongoDB bağlantısı başarılı!'));
}).catch((err) => {
    console.log(chalk.red('MongoDB bağlantı hatası! (Config dosyasını kontrol edin)'));
    console.error(err);
});

client.login(config.token).catch(err => {
    console.log(chalk.red('Bot giriş yapamadı! Tokeni kontrol edin.'));
});

// Hata yönetimi
process.on('unhandledRejection', (reason, p) => {
    console.log(chalk.red('Unhandled Rejection/Catch:'), reason);
});

process.on('uncaughtException', (err, origin) => {
    // Network hatalarını (özellikle 522 ve 521) özel olarak ele al
    if (err.message && (err.message.includes('Unexpected server response: 522') || err.message.includes('522') || err.message.includes('Unexpected server response: 521') || err.message.includes('521'))) {
        console.log(chalk.yellow('⚠️ Bağlantı Hatası (521/522): Discord sunucularına bağlanırken sorun oluştu (Sunucu kapalı veya ulaşılamıyor). Bot çalışmaya devam ediyor...'));
        return;
    }
    console.log(chalk.red('Uncaught Exception/Catch:'), err, origin);
});
