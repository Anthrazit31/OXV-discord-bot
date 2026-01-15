const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');
const config = require('../config');

async function checkUpdates(client) {
    try {
        const changelogPath = path.join(__dirname, '../changelog.json');
        const lastUpdatePath = path.join(__dirname, '../data/lastUpdate.json');

        if (!fs.existsSync(changelogPath)) return;
        if (!fs.existsSync(lastUpdatePath)) {
            // Create data dir if not exists
            const dataDir = path.dirname(lastUpdatePath);
            if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
            fs.writeFileSync(lastUpdatePath, JSON.stringify({ version: "0.0.0" }));
        }

        const changelog = JSON.parse(fs.readFileSync(changelogPath, 'utf8'));
        const lastUpdate = JSON.parse(fs.readFileSync(lastUpdatePath, 'utf8'));

        if (!changelog || changelog.length === 0) return;

        const latestUpdate = changelog[0];

        if (latestUpdate.version !== lastUpdate.version) {
            // New update found!
            const channelId = config.channels.updatesChannelId;
            if (!channelId) {
                console.warn('[UPDATE] Update channel ID not configured.');
                return;
            }

            const channel = await client.channels.fetch(channelId).catch(() => null);
            if (!channel) {
                console.warn(`[UPDATE] Update channel (${channelId}) not found.`);
                return;
            }

            const embed = new EmbedBuilder()
                .setTitle(latestUpdate.title || `v${latestUpdate.version} Güncelleme Notları`)
                .setDescription(latestUpdate.description || 'Yeni özellikler eklendi!')
                .setColor(config.colors.info || '#3498db')
                .setThumbnail(config.logo || client.user.displayAvatarURL())
                .setTimestamp();

            if (latestUpdate.features && Array.isArray(latestUpdate.features)) {
                let currentField = '';
                let fieldCount = 1;

                for (const feature of latestUpdate.features) {
                    const line = feature + '\n';
                    if (currentField.length + line.length > 1024) {
                        embed.addFields({ name: `Yenilikler (${fieldCount})`, value: currentField });
                        currentField = line;
                        fieldCount++;
                    } else {
                        currentField += line;
                    }
                }

                if (currentField.length > 0) {
                    embed.addFields({ name: fieldCount > 1 ? `Yenilikler (${fieldCount})` : 'Yenilikler', value: currentField });
                }
            }

            if (latestUpdate.footer) {
                embed.setFooter({ text: `${config.branding.footer} | ${latestUpdate.footer}` });
            }

            const files = [];
            // Logo Local Asset Logic
            if (config.updateLogo && config.updateLogo.startsWith('./assets/')) {
                const logoPath = path.join(__dirname, '../', config.updateLogo);
                if (fs.existsSync(logoPath)) {
                    const logoName = path.basename(logoPath);
                    files.push({ attachment: logoPath, name: logoName });
                    embed.setThumbnail(`attachment://${logoName}`);
                }
            } else {
                embed.setThumbnail(config.updateLogo || client.user.displayAvatarURL());
            }

            await channel.send({ embeds: [embed], files: files });
            console.log(`[UPDATE] ${latestUpdate.version} duyurusu yapıldı.`);

            // Save new version
            fs.writeFileSync(lastUpdatePath, JSON.stringify({ version: latestUpdate.version }, null, 2));
        }

    } catch (error) {
        console.error('[UPDATE] Update check failed:', error);
    }
}

module.exports = { checkUpdates };
