const { EmbedBuilder } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'messageUpdate',
    async execute(oldMessage, newMessage) {
        if (!newMessage.guild || newMessage.author?.bot) return;
        if (oldMessage.content === newMessage.content) return; // İçerik değişmediyse (Örn: Embed eklendi) geç

        const guild = newMessage.guild;

        Logger.log(guild, 'message', {
            color: config.colors.warning,
            author: { name: newMessage.author.tag, iconURL: newMessage.author.displayAvatarURL() },
            description: `**${newMessage.channel}** kanalında bir mesaj düzenlendi.`,
            fields: [
                { name: 'Mesaj Sahibi', value: `${newMessage.author}`, inline: true },
                { name: 'Eski Hali', value: oldMessage.content ? oldMessage.content.substring(0, 1024) : '*(Veri Yok)*', inline: false },
                { name: 'Yeni Hali', value: newMessage.content ? newMessage.content.substring(0, 1024) : '*(Veri Yok)*', inline: false }
            ],
            footer: { text: `Mesaj ID: ${newMessage.id}` }
        });
    },
};
