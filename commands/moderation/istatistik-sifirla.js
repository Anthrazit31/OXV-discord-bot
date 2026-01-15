const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const StatsManager = require('../../utils/statsManager');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('istatistiksıfırla')
        .setDescription('İstatistikleri sıfırlar (Sadece Üst Yetkililer).')
        .addStringOption(option =>
            option.setName('tur')
                .setDescription('Hangi istatistik sıfırlansın?')
                .setRequired(true)
                .addChoices(
                    { name: 'Ticket İstatistikleri', value: 'ticket' },
                    { name: 'Ekip İstatistikleri', value: 'team' },
                    { name: 'HEPSİ', value: 'all' }
                )
        ),

    async execute(interaction) {
        // YETKİ KONTROLÜ: Sadece Bot Owner ve Whitelist (Full)
        const owners = config.guard.botOwnerIds || [];
        const whitelist = config.guard.whitelist && config.guard.whitelist.full ? config.guard.whitelist.full : [];

        const hasPermission = owners.includes(interaction.user.id) || whitelist.includes(interaction.user.id);

        if (!hasPermission) {
            return interaction.reply({ content: '❌ Bu komutu sadece Bot Owner ve Whitelist (Full) üyeleri kullanabilir.', ephemeral: true });
        }

        const tur = interaction.options.getString('tur');
        await interaction.deferReply();

        let message = '';
        let success = true;

        if (tur === 'ticket' || tur === 'all') {
            const ticketReset = StatsManager.resetTicketStats();
            if (ticketReset) message += '✅ Ticket istatistikleri sıfırlandı.\n';
            else { message += '❌ Ticket istatistikleri sıfırlanamadı.\n'; success = false; }
        }

        if (tur === 'team' || tur === 'all') {
            const teamReset = StatsManager.resetTeamStats();
            if (teamReset) message += '✅ Ekip istatistikleri sıfırlandı.\n';
            else { message += '❌ Ekip istatistikleri sıfırlanamadı.\n'; success = false; }
        }

        const embed = new EmbedBuilder()
            .setColor(success ? config.colors.success : config.colors.error)
            .setTitle('İstatistik Sıfırlama')
            .setDescription(message)
            .setFooter({ text: `${interaction.user.tag} tarafından işlem yapıldı.` });

        await interaction.editReply({ embeds: [embed] });
    }
};
