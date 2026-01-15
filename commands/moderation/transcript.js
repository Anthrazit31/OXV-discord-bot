const { SlashCommandBuilder, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const { generateTranscript, createLogEmbed } = require('../../utils/transcriptGenerator');
const config = require('../../config');
const fs = require('fs');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('transcript')
        .setDescription('Kanalın mesaj yedeğini (transcript) alır. (Sadece Bot Sahibi)')
        .addChannelOption(option =>
            option.setName('kanal')
                .setDescription('Transcript alınacak kanal (Boş bırakılırsa mevcut kanal)')
                .setRequired(false))
        .addIntegerOption(option =>
            option.setName('miktar')
                .setDescription('Kaç mesaj alınsın? (Max 500)')
                .setRequired(false)),

    async execute(interaction) {
        // 1. Bot Owner Kontrolü
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({
                content: `${config.emojis.error} Bu komutu sadece bot sahipleri kullanabilir.`,
                ephemeral: true
            });
        }

        const channel = interaction.options.getChannel('kanal') || interaction.channel;
        const limit = interaction.options.getInteger('miktar') || 100;
        const fetchLimit = Math.min(limit, 500); // 500'den fazla alma

        if (!channel.isTextBased()) {
            return interaction.reply({ content: 'Sadece metin kanallarının transcripti alınabilir.', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });

        try {
            // Mesajları çek
            const messages = await channel.messages.fetch({ limit: fetchLimit });
            if (messages.size === 0) {
                return interaction.editReply({ content: 'Bu kanalda hiç mesaj yok.' });
            }

            // Transcript oluştur
            const html = await generateTranscript(channel, messages);
            const buffer = Buffer.from(html, 'utf-8');
            const attachment = new AttachmentBuilder(buffer, { name: `transcript-${channel.name}.html` });

            // Log kanalını bul
            const logConfig = config.logs.channels.transcript;
            let logChannel;

            if (logConfig && logConfig.webhook) {
                const webhookClient = new (require('discord.js').WebhookClient)({ url: logConfig.webhook });
                // Webhook ile gönder
                const embed = createLogEmbed(
                    '📜 Manuel Transcript Oluşturuldu',
                    `${interaction.user} (\`${interaction.user.id}\`)`,
                    `Kanal: ${channel} (\`${channel.id}\`)`,
                    interaction.channel.toString(),
                    `Mesaj Sayısı: ${messages.size}`
                );

                await webhookClient.send({
                    username: interaction.client.user.username,
                    avatarURL: interaction.client.user.displayAvatarURL(),
                    embeds: [embed],
                    files: [attachment]
                });
            } else if (logConfig && logConfig.name) {
                // Kanal ismi ile gönder (Eğer bulunursa) - Bu genelde kullanılmaz ama fallback
                logChannel = interaction.guild.channels.cache.find(c => c.name === logConfig.name);
                if (logChannel) {
                    const embed = createLogEmbed(
                        '📜 Manuel Transcript Oluşturuldu',
                        `${interaction.user} (\`${interaction.user.id}\`)`,
                        `Kanal: ${channel} (\`${channel.id}\`)`,
                        interaction.channel.toString(),
                        `Mesaj Sayısı: ${messages.size}`
                    );
                    await logChannel.send({ embeds: [embed], files: [attachment] });
                }
            }

            // Kullanıcıya da atabiliriz veya sadece loga atıp bilgi veririz.
            // Kullanıcı isteğine göre: "belirlediğimiz odaya veyahut webhook üzerinden odaya atacak" dendi.
            // Biz loga attık, şimdi yanıt verelim.

            await interaction.editReply({
                content: `${config.emojis.confirm} Transcript başarıyla oluşturuldu ve log kanalına gönderildi.`,
                files: [attachment] // İstersen buraya da koyabilirsin, ama logda kalıcı olması önemli.
            });

        } catch (error) {
            console.error(error);
            await interaction.editReply({ content: 'Transcript oluşturulurken bir hata oluştu.' });
        }
    },
};
