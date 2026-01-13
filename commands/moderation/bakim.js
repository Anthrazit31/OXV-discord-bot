const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const config = require('../../config');
const path = require('path');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sunucu-bakim')
        .setDescription('Sunucunun bakımda olduğunu bildirir.')
        .addStringOption(option =>
            option.setName('baslangic')
                .setDescription('Bakım başlangıç saati (örn: 22:00)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('bitis')
                .setDescription('Bakım bitiş saati (örn: 23:00)')
                .setRequired(true)),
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

        const bas = interaction.options.getString('baslangic', true);
        const bit = interaction.options.getString('bitis', true);

        // Asset path handling
        const bannerPath = path.join(__dirname, '../../assets/banner.png');
        const attachment = new AttachmentBuilder(bannerPath, { name: 'banner.png' });

        const embed = new EmbedBuilder()
            .setTitle(config.branding.name)
            .setURL(config.branding.url)
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setDescription(`Sunucumuz artık **Bakımda,** sunucuya ${bas} saatinde giriş yapabilirsiniz. (Bakım bitiş saati: ${bit} )\n\n${config.emojis.underDevelopment} \`Sunucu Durumu:\` **Bakımda**\n${config.emojis.idle} \`Sunucu IP Adresi:\` **connect 193.164.7.173**`)
            .setColor("#f6de5c") // sarı
            .setImage('attachment://banner.png')
            .setFooter({ text: `${config.branding.name} | Sistem anonsu` });

        await interaction.channel.send({
            content: `||@everyone & @here||`,
            embeds: [embed],
            files: [attachment]
        });
    }
};
