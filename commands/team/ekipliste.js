const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Team = require('../../models/team');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekipliste')
        .setDescription('Ekip üyelerini listeler')
        .addStringOption(option =>
            option.setName('ekip')
                .setDescription('Ekip adı')
                .setRequired(true)
                .setAutocomplete(true)),

    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused().toLowerCase();
        const teams = await Team.find({ guildId: interaction.guild.id });

        const filtered = teams
            .filter(team => team.teamName.includes(focusedValue))
            .slice(0, 25);

        await interaction.respond(
            filtered.map(team => ({ name: team.teamName, value: team.teamName }))
        );
    },

    async execute(interaction) {
        await interaction.deferReply();

        // Yetki kontrolü
        if (config.team && config.team.staffRole) {
            const allowedRoles = Array.isArray(config.team.staffRole)
                ? config.team.staffRole
                : [config.team.staffRole];

            const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

            if (!hasPermission) {
                return interaction.editReply({ content: `${config.emojis.reject} Bu komutu kullanmak için yetkiniz yok.` });
            }
        }

        const teamName = interaction.options.getString('ekip').toLowerCase();
        const team = await Team.findOne({ guildId: interaction.guild.id, teamName });

        if (!team) {
            return interaction.editReply({ content: `${config.emojis.reject} "${teamName}" adında bir ekip bulunamadı.` });
        }

        // Üye listesi oluştur
        let memberList = '';
        if (team.members.length === 0) {
            memberList = 'Ekipte henüz üye yok.';
        } else {
            memberList = team.members.map((id, index) => `${index + 1}. <@${id}>`).join('\n');
        }

        const embed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`${config.emojis.paper} ${teamName.toUpperCase()} Ekibi`)
            .setDescription(memberList)
            .addFields(
                { name: `${config.emojis.member} Toplam Üye`, value: `${team.members.length}`, inline: true },
                { name: `${config.emojis.link} Kanal`, value: `<#${team.channelId}>`, inline: true },
                { name: `${config.emojis.shield} Oluşturan`, value: `<@${team.createdBy}>`, inline: true }
            )
            .setTimestamp();

        // Butonlar
        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`team_add_member_${team._id}`)
                .setLabel('Üye Ekle')
                .setEmoji(config.emojis.member)
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId(`team_whitelist_all_${team._id}`)
                .setLabel('Toplu Whitelist')
                .setEmoji(config.emojis.confirm)
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`team_blacklist_all_${team._id}`)
                .setLabel('Toplu Blacklist')
                .setEmoji(config.emojis.fire)
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId(`team_remove_perm_${team._id}`)
                .setLabel('Perm Çek')
                .setEmoji(config.emojis.warning2)
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`team_delete_${team._id}`)
                .setLabel('Ekibi Sil')
                .setEmoji(config.emojis.trash)
                .setStyle(ButtonStyle.Danger)
        );

        await interaction.editReply({ embeds: [embed], components: [buttons] });
    }
};
