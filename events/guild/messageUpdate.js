const checkProtections = require('../../utils/checkProtections');

module.exports = {
    name: 'messageUpdate',
    async execute(oldMessage, newMessage, client) {
        // Eğer mesaj kısmı yüklenmemişse (partial) veya bot tarafından atıldıysa işlem yapma
        if (newMessage.partial) {
            try {
                await newMessage.fetch();
            } catch (error) {
                console.error('Mesaj fetch edilemedi (messageUpdate):', error);
                return;
            }
        }

        if (!newMessage.guild) return;
        if (newMessage.author.bot) return;

        // İçerik değişmiş mi? (Embed güncellemeleri vb. tetiklemesin)
        if (oldMessage.content === newMessage.content) return;

        // Korumaları Kontrol Et
        await checkProtections(newMessage, client);
    },
};
