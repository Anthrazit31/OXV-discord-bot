const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const config = require('../../config');
const path = require('path');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sunucu-aktif')
        .setDescription('Sunucunun aktif olduğunu bildirir.'),
    async execute(interaction) {
        const hasPermission =
            interaction.member.roles.cache.has('457139821561643206') ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission) {
            return interaction.reply({ content: 'Bu komutu kullanmak için gerekli yetkiye sahip değilsiniz.', ephemeral: true });
        }

        await interaction.reply({ content: 'İşlem Sürüyor Lütfen Bekleyiniz...', ephemeral: true });

        const bannerPath = path.join(__dirname, '../../assets/banner.png');
        const attachment = new AttachmentBuilder(bannerPath, { name: 'banner.png' });

        const embed = new EmbedBuilder()
            .setTitle(config.branding.name)
            .setURL(config.branding.url)
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setColor("#1c541c") // yeşil
            .setImage('attachment://banner.png')
            .setDescription(`Sunucumuz artık **Aktif,** sunucuya giriş sağlıyabilirsiniz\n\n${config.emojis.vip} \`Sunucu Durumu:\` **Aktif**\n${config.emojis.verified} \`Sunucu IP Adresi:\` **connect 193.164.7.173**`)
            .setFooter({ text: `${config.branding.name} | Sistem anonsu` });

        await interaction.channel.send({
            content: `||@everyone & @here||`, // herkesi etiketler
            embeds: [embed],
            files: [attachment]
        });
    }
};
