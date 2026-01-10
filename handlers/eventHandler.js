const fs = require('fs');
let chalk;
try { chalk = require('chalk'); } catch { chalk = { blue: (t) => t }; }

module.exports = (client) => {
    const eventFolders = fs.readdirSync('./events');

    for (const folder of eventFolders) {
        const path = `./events/${folder}`;
        let stats;
        try {
            stats = fs.statSync(path);
        } catch (e) {
            continue;
        }

        // Eğer dosya ise
        if (stats.isFile() && folder.endsWith('.js')) {
            try {
                const event = require(`../events/${folder}`);
                if (event.once) {
                    client.once(event.name, (...args) => event.execute(...args, client));
                } else {
                    client.on(event.name, (...args) => event.execute(...args, client));
                }
                console.log(chalk.blue(`Event Yüklendi: ${event.name}`));
            } catch (err) {
                console.error(chalk.red(`Event yüklenirken hata (${folder}):`), err);
            }
            continue;
        }

        // Klasör ise
        if (stats.isDirectory()) {
            const eventFiles = fs.readdirSync(path).filter(file => file.endsWith('.js'));
            for (const file of eventFiles) {
                try {
                    const event = require(`../events/${folder}/${file}`);
                    if (event.once) {
                        client.once(event.name, (...args) => event.execute(...args, client));
                    } else {
                        client.on(event.name, (...args) => event.execute(...args, client));
                    }
                    console.log(chalk.blue(`Event Yüklendi: ${event.name}`));
                } catch (err) {
                    console.error(chalk.red(`Event yüklenirken hata (${folder}/${file}):`), err);
                }
            }
        }
    }
};
