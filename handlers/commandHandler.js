const fs = require('fs');
const { REST, Routes, Events } = require('discord.js');
let chalk;
try { chalk = require('chalk'); } catch { chalk = { blue: (t) => t, red: (t) => t }; }

module.exports = (client) => {
    const commands = [];
    // commands klasörünü özyineli (recursive) taramak için
    const commandFolders = fs.readdirSync('./commands');

    for (const folder of commandFolders) {
        const path = `./commands/${folder}`;
        let stats;
        try {
            stats = fs.statSync(path);
        } catch (e) {
            continue;
        }

        // Eğer bir dosya ise (klasör değilse) direkt yükle
        if (stats.isFile() && folder.endsWith('.js')) {
            try {
                const command = require(`../commands/${folder}`);
                if (command.data && command.data.name) {
                    client.commands.set(command.data.name, command);
                    commands.push(command.data.toJSON());
                    console.log(chalk.blue(`Komut Yüklendi: ${command.data.name}`));
                }
            } catch (err) {
                console.error(chalk.red(`Komut dosyası yüklenirken hata (${folder}):`), err);
            }
            continue;
        }

        // Klasör ise içindekileri yükle
        if (stats.isDirectory()) {
            const commandFiles = fs.readdirSync(path).filter(file => file.endsWith('.js'));
            for (const file of commandFiles) {
                try {
                    const command = require(`../commands/${folder}/${file}`);
                    // Kategori bilgisini komuta ekle (Sistem kapatma/açma için)
                    command.folder = folder;

                    if (command.data && command.data.name) {
                        client.commands.set(command.data.name, command);
                        commands.push(command.data.toJSON());

                        // Komut türünü göster
                        const commandType = command.data.type === 2 ? '(User Context Menu)' : '(Slash Command)';
                        console.log(chalk.blue(`Komut Yüklendi: ${command.data.name} ${commandType}`));
                    } else {
                        console.log(chalk.red(`Komut Yüklenemedi: ${file} (data veya name eksik)`));
                    }
                } catch (err) {
                    console.error(chalk.red(`Komut dosyası yüklenirken hata (${folder}/${file}):`), err);
                }
            }
        }
    }

    client.on(Events.ClientReady, async () => {
        try {
            const rest = new REST({ version: '10' }).setToken(client.config.token);

            console.log(chalk.blue('Slash komutları tüm sunuculara yükleniyor...'));

            const guilds = client.guilds.cache.map(guild => guild.id);
            for (const guildId of guilds) {
                try {
                    await rest.put(
                        Routes.applicationGuildCommands(client.config.clientId || client.user.id, guildId),
                        { body: commands },
                    );
                    console.log(chalk.blue(`Komutlar sunucuya yüklendi: ${guildId}`));
                } catch (error) {
                    console.error(chalk.red(`Sunucuya yükleme hatası (${guildId}):`), error);
                }
            }


            // Global komutları temizlemeyi denedik ama Discord'un cache'i yavaş güncelleniyor
            // Eğer hala çift görünüm varsa, Discord Developer Portal'dan Application -> Your Bot -> General Information
            // kısmından "Reset Application Commands" yapabilirsiniz. Veya aşağıdaki kodu açın:
            /*
            try {
                await rest.put(
                    Routes.applicationCommands(client.user.id),
                    { body: [] },
                );
                console.log(chalk.blue('Global komutlar temizlendi.'));
            } catch (err) {
                console.error('Global temizleme hatası:', err);
            }
            */

        } catch (error) {
            console.error(error);
        }
    });
};
