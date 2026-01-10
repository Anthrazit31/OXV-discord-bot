const { SlashCommandBuilder } = require('discord.js');
const Team = require('../../models/team');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekippermçek')
        .setDescription('Ekip üyelerinin permlerini çeker ve kayıtsız rolü verir')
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

        if (team.members.length === 0) {
            return interaction.editReply({ content: `${config.emojis.reject} Ekipte üye bulunmuyor.` });
        }

        const permRoles = config.team.permRoles || [];
        const unregisteredRole = config.roles.unregisteredRole;

        let successCount = 0;
        let failCount = 0;

        for (const memberId of team.members) {
            try {
                const member = await interaction.guild.members.fetch(memberId).catch(() => null);
                if (member) {
                    // Perm rollerini çek
                    for (const roleId of permRoles) {
                        if (member.roles.cache.has(roleId)) {
                            await member.roles.remove(roleId);
                        }
                    }

                    // Ekip rolünü çek
                    if (team.roleId && member.roles.cache.has(team.roleId)) {
                        await member.roles.remove(team.roleId);
                    }

                    // Kayıtsız rolü ver
                    if (unregisteredRole) {
                        const unregArray = Array.isArray(unregisteredRole) ? unregisteredRole : [unregisteredRole];
                        for (const roleId of unregArray) {
                            await member.roles.add(roleId);
                        }
                    }

                    successCount++;
                } else {
                    failCount++;
                }
            } catch (error) {
                failCount++;
            }
        }

        await interaction.editReply({
            content: `${config.emojis.confirm} **${teamName}** ekibinin permleri çekildi ve kayıtsız rolü verildi.\n📊 Başarılı: ${successCount}, Başarısız: ${failCount}`
        });
    }
};
