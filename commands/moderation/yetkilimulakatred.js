const { SlashCommandBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yetkilimülakatred')
        .setDescription('Yetkili mülakat red komutu')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Reddedilecek kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Red sebebi')
                .setRequired(true)),

    async execute(interaction) {
        // Yetki Kontrolü: StaffRoleId
        const staffRoleId = config.ticket.staffRoleId;
        if (!interaction.member.roles.cache.has(staffRoleId)) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const targetUser = interaction.options.getUser('user');
        const reason = interaction.options.getString('sebep');

        // Log Kanalı
        const logChannelId = config.moderation.whitelistLogChannel;
        const logChannel = interaction.guild.channels.cache.get(logChannelId);

        if (!logChannel) {
            return interaction.reply({ content: '❌ Whitelist Log kanalı bulunamadı.', ephemeral: true });
        }

        try {
            // Log Gönderimi (Whitelist-red şablonu)
            await logChannel.send({
                content: `${targetUser} Yetkili başvurunuz **${reason}** nedeniyle reddedilmiştir, lütfen başvurunuzu gözden geçirerek tekrardan atınız.`
            });

            await interaction.reply({ content: `✅ ${targetUser} için mülakat red logu gönderildi.`, ephemeral: true });

        } catch (error) {
            console.error('Yetkili Mülakat Red hatası:', error);
            await interaction.reply({ content: '❌ Bir hata oluştu.', ephemeral: true });
        }
    }
};
