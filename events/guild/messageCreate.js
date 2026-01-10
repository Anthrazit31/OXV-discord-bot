const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField } = require('discord.js');
const config = require('../../config');


module.exports = {
    name: 'messageCreate',
    async execute(message, client) {
        if (message.author.bot) return;
        if (!message.guild) return;

        // ---------------------------------------------------------------------
        // SOHBET KORUMALARI
        // ---------------------------------------------------------------------
        const checkProtections = require('../../utils/checkProtections');
        const isProtTriggered = await checkProtections(message, client);
        if (isProtTriggered) return;

        // İsim İstek Kanalı Kontrolü
        // Hem ID hem de İsim (String) olarak kontrol eder
        const nameRequestChannel = config.channels?.nameRequest || 'ic-isim';
        if (message.channel.id === nameRequestChannel || message.channel.name === nameRequestChannel) {

            // Mesajı silme işlemi İPTAL EDİLDİ (User isteği)
            // setTimeout(() => message.delete().catch(() => {}), 500);

            const requestedName = message.content;
            const user = message.author;
            const iconUrl = message.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL();

            const embed = new EmbedBuilder()
                .setAuthor({ name: user.username, iconURL: user.displayAvatarURL({ dynamic: true }) })
                .setDescription(`| ${user} adlı kişi **IC İsim** talep etti.`)
                .addFields(
                    { name: `${config.emojis.member} Kullanıcı:`, value: `${user.id}`, inline: false },
                    { name: `${config.emojis.info} İstediği İsim:`, value: `\`\`\`${requestedName}\`\`\``, inline: false }
                )
                .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                // .setImage('attachment://banner.png') // Banner İPTAL EDİLDİ
                .setColor(config.colors.info)
                .setFooter({ text: `${config.branding.name} - İsim Onay Sistemi | MsgID:${message.id}`, iconURL: iconUrl }); // MsgID footer'a eklendi

            // Butonlar
            const row1 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('name_approve').setLabel('Onayla').setStyle(ButtonStyle.Success).setEmoji(config.emojis.confirm),
                new ButtonBuilder().setCustomId('name_reject_inappropriate').setLabel('Uygunsuz İsim | Red').setStyle(ButtonStyle.Danger).setEmoji(config.emojis.reject),
                new ButtonBuilder().setCustomId('name_reject_famous').setLabel('Ünlü İsmi | Red').setStyle(ButtonStyle.Danger).setEmoji(config.emojis.reject)
            );

            const row2 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('name_reject_blacklist').setLabel('Blacklist İsim | Red').setStyle(ButtonStyle.Danger).setEmoji(config.emojis.reject),
                new ButtonBuilder().setCustomId('name_reject_custom').setLabel('Özel Sebep | Red').setStyle(ButtonStyle.Danger).setEmoji(config.emojis.reject)
            );

            await message.channel.send({
                embeds: [embed],
                components: [row1, row2]
            });
        }
    },
};
