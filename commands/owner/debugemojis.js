const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('debugemojis')
        .setDescription('Botun görebildiği tüm emojileri listeler (Debug Amaçlı)'),

    async execute(interaction) {
        // Sadece kurucu kullanabilsin (güvenlik için)
        const config = require('../../config');
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) return interaction.reply({ content: 'Yetkiniz yok.', ephemeral: true });

        await interaction.deferReply();

        try {
            // Application Emojilerini çek (önbellekte olmayabilir)
            await interaction.client.application.emojis.fetch();
        } catch (e) {
            console.log('App emoji fetch failed:', e);
        }

        const emojis = interaction.client.emojis.cache;

        if (emojis.size === 0) {
            return interaction.editReply('Botun görebildiği hiç emoji yok.');
        }

        const emojiList = emojis.map(e => {
            return `Name: ${e.name} | ID: ${e.id} | String: ${e.toString()} | Animated: ${e.animated} | Managed: ${e.managed}`;
        }).join('\n');

        // Mesaj çok uzunsa parça parça veya dosya olarak at
        if (emojiList.length > 2000) {
            const buffer = Buffer.from(emojiList, 'utf-8');
            return interaction.editReply({ content: `Toplam ${emojis.size} emoji bulundu.`, files: [{ attachment: buffer, name: 'emojis.txt' }] });
        }

        await interaction.editReply({ content: `\`\`\`text\n${emojiList}\n\`\`\`` });
    }
};
