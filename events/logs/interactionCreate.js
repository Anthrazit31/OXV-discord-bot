const { EmbedBuilder } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'interactionCreate',
    async execute(interaction) {
        if (!interaction.isCommand()) return;

        const guild = interaction.guild;
        if (!guild) return;

        const commandName = interaction.commandName;
        // Subcommand varsa al
        const subCommand = interaction.options.getSubcommand(false);
        const fullCommand = subCommand ? `${commandName} ${subCommand}` : commandName;

        Logger.log(guild, 'command', {
            color: config.colors.primary,
            author: { name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() },
            description: `${interaction.user} tarafından komut kullanıldı.`,
            fields: [
                { name: 'Komut', value: `\`/${fullCommand}\``, inline: true },
                { name: 'Kanal', value: `${interaction.channel}`, inline: true }
            ],
            footer: { text: `Kullanıcı ID: ${interaction.user.id}` }
        });
    },
};
