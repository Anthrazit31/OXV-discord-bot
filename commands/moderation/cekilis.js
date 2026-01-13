const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("çekiliş")
        .setDescription("Çekiliş yönetim komutları."),

    async execute(interaction) {
        // Role Check
        const hasPermission =
            interaction.member.roles.cache.has('1457139821561643206') ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission) {
            return interaction.reply({ content: 'Bu komutu kullanmak için gerekli yetkiye sahip değilsiniz.', ephemeral: true });
        }

        const firstEmbed = new EmbedBuilder()
            .setTitle(`${config.emojis.gift} Çekiliş İşlemleri`)
            .setDescription("Aşağıdaki menüden bir çekiliş işlemi seçiniz!")
            .setColor("#add8e6")
            .setFooter({
                text: `${(config.branding.footer || 'Miluw V').split(' | ')[0]} | Çekiliş Sistemi`,
                iconURL: interaction.client.user.displayAvatarURL()
            });

        const files = [];

        const selectMenu = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId("çekiliş_menu")
                    .setPlaceholder("Çekiliş İşlemini Seçiniz!")
                    .addOptions([
                        {
                            label: "Çekiliş Başlat",
                            description: "Yeni bir çekiliş başlatır.",
                            value: "başlat",
                            emoji: config.emojis.confirm
                        },
                        {
                            label: "Çekiliş Bitir",
                            description: "Devam eden bir çekilişi bitirir.",
                            value: "bitir",
                            emoji: config.emojis.warning2
                        },
                        {
                            label: "Çekilişi Yeniden Çek",
                            description: "Kazananları yeniden belirler.",
                            value: "yeniden",
                            emoji: config.emojis.gavel // Using gavel for reroll or just use literal if not in config? config.emojis.gavel is okay, or maybe I should check if I added 'win' emoji.
                            // I didn't add 'win' emoji to config yet. Let me verify config add.
                            // I added: confirm, reject, warning, error, info, trash, glass...
                            // I missed 'win' (<:6467win:1459496105535471617>) and 'ok' (<:4569ok:1459496094416502910>).
                            // Wait, I mapped 'confirm' to the Gemini image one ? No, wait.
                            // In config.js I added: confirm: '<:Gemini_Generated_Image_21i44e21i:1459530964874297396>'
                            // The user's 'ok' emoji is different: <:4569ok:1459496094416502910>
                            // I should add 'ok' and 'win' to config.js first.
                        }
                    ])
            );

        const response = await interaction.reply({ embeds: [firstEmbed], components: [selectMenu], files: files, ephemeral: true, fetchReply: true });

        // Collection handling
        const filter = i => i.customId === 'çekiliş_menu' && i.user.id === interaction.user.id;
        const collector = response.createMessageComponentCollector({ filter, time: 60000 });

        collector.on('collect', async i => {
            if (i.values[0] === 'başlat') {
                const modal = new ModalBuilder()
                    .setCustomId('giveaway_start_modal')
                    .setTitle('Çekiliş Başlat');

                const prizeInput = new TextInputBuilder()
                    .setCustomId('prize')
                    .setLabel("Ödül Nedir?")
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Örn: Nitro Classic')
                    .setRequired(true);

                const durationInput = new TextInputBuilder()
                    .setCustomId('duration')
                    .setLabel("Süre (Örn: 1h, 1d)")
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('1h')
                    .setRequired(true);

                const winnersInput = new TextInputBuilder()
                    .setCustomId('winners')
                    .setLabel("Kazanan Sayısı")
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('1')
                    .setRequired(true);

                const row1 = new ActionRowBuilder().addComponents(prizeInput);
                const row2 = new ActionRowBuilder().addComponents(durationInput);
                const row3 = new ActionRowBuilder().addComponents(winnersInput);

                modal.addComponents(row1, row2, row3);
                await i.showModal(modal);
            }
            else if (i.values[0] === 'bitir') {
                const modal = new ModalBuilder()
                    .setCustomId('giveaway_end_modal')
                    .setTitle('Çekiliş Bitir');

                const msgIdInput = new TextInputBuilder()
                    .setCustomId('message_id')
                    .setLabel("Çekiliş Mesaj ID")
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder().addComponents(msgIdInput));
                await i.showModal(modal);
            }
            else if (i.values[0] === 'yeniden') {
                const modal = new ModalBuilder()
                    .setCustomId('giveaway_reroll_modal')
                    .setTitle('Yeniden Çek');

                const msgIdInput = new TextInputBuilder()
                    .setCustomId('message_id')
                    .setLabel("Çekiliş Mesaj ID")
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder().addComponents(msgIdInput));
                await i.showModal(modal);
            }
        });

        collector.on('end', () => {
            // Optional: Disable components after timeout
            const disabledRow = new ActionRowBuilder()
                .addComponents(
                    selectMenu.components[0].setDisabled(true)
                );
            interaction.editReply({ components: [disabledRow] }).catch(() => { });
        });
    }
};
