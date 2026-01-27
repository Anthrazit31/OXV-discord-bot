const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dmduyuru')
        .setDescription('Belirlenen yetkili rollerine DM üzerinden duyuru yapar.')
        .addStringOption(option =>
            option.setName('mesaj')
                .setDescription('Gönderilecek duyuru metni')
                .setRequired(true)),

    async execute(interaction) {
        // 1. Yetki Kontrolü (Sadece Bot Owner)
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({
                content: 'Bu komutu kullanma yetkiniz yok.',
                ephemeral: true
            });
        }

        const messageContent = interaction.options.getString('mesaj');
        const targetRoleIds = config.announcement.staffRoleIds;

        if (!targetRoleIds || targetRoleIds.length === 0) {
            return interaction.reply({
                content: 'Config dosyasında "announcement.staffRoleIds" ayarlanmamış!',
                ephemeral: true
            });
        }

        await interaction.reply({
            content: 'Kullanıcılar taranıyor ve mesaj gönderimi başlıyor...',
            ephemeral: true
        });

        try {
            // Tüm üyeleri çekelim (cache eksik olabilir)
            const members = await interaction.guild.members.fetch();

            // Hedef rollere sahip üyeleri filtrele
            const targetMembers = members.filter(member =>
                member.roles.cache.some(role => targetRoleIds.includes(role.id)) && !member.user.bot
            );

            if (targetMembers.size === 0) {
                return interaction.editReply({
                    content: 'Belirtilen rollere sahip hiç üye bulunamadı.'
                });
            }

            // Duyuru Embedi
            const announcementEmbed = new EmbedBuilder()
                .setColor(config.colors.info)
                .setTitle(`${config.emojis.announce} OX Roleplay Duyuru Sistemi`)
                .setDescription(messageContent)
                .setFooter({
                    text: `Mesajı atan yetkili: ${interaction.user.tag}`,
                    iconURL: interaction.user.displayAvatarURL()
                })
                .setTimestamp();

            const successList = [];
            const failList = [];

            // DM Gönderimi
            for (const [id, member] of targetMembers) {
                try {
                    await member.send({
                        embeds: [announcementEmbed]
                    });
                    successList.push(`<@${member.id}> (${member.user.tag})`);
                } catch (e) {
                    failList.push(`<@${member.id}> (${member.user.tag})`);
                }
            }

            // Listeleri Parçalara Bölerek Ekle (Embed Field Limiti: 1024 karakter)
            const formatList = (list) => {
                if (list.length === 0) return 'Yok';
                const str = list.join('\n');
                return str.length > 1000 ? str.substring(0, 997) + '...' : str;
            };

            const logDataFields = [
                { name: `${config.emojis.member} Gönderen`, value: `<@${interaction.user.id}>`, inline: true },
                { name: `${config.emojis.info} İstatistik`, value: `${config.emojis.confirm} Başarılı: ${successList.length}\n${config.emojis.reject} Başarısız: ${failList.length}`, inline: true },
                { name: `${config.emojis.chat} Mesaj İçeriği`, value: messageContent.length > 1000 ? messageContent.substring(0, 997) + '...' : messageContent },
                { name: `${config.emojis.confirm} Ulaşan Kişiler`, value: formatList(successList) },
                { name: `${config.emojis.reject} Ulaşılamayan Kişiler (DM Kapalı)`, value: formatList(failList) }
            ];

            // 1. Kullanıcıya Public Feedback (Bulunduğu kanala)
            const feedbackEmbed = new EmbedBuilder()
                .setColor(config.colors.success)
                .setTitle('DM Duyuru Raporu')
                .addFields(logDataFields)
                .setTimestamp();

            await interaction.followUp({
                embeds: [feedbackEmbed],
                ephemeral: false // Herkes görebilsin
            });

            // 2. Sistem Logu (Logger ile)
            await Logger.log(interaction.guild, 'announcement', {
                color: config.colors.success,
                title: 'DM Duyuru Raporu',
                fields: logDataFields
            });

        } catch (error) {
            console.error(error);
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp({
                    content: 'Bir hata oluştu.',
                    ephemeral: true
                });
            }
        }
    }
};
