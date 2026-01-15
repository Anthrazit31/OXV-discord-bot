const { EmbedBuilder, ChannelType, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const Ticket = require('../../models/ticket');
const Punishment = require('../../models/punishment');
const Team = require('../../models/team');
const Giveaway = require('../../models/Giveaway'); // Giveaway model eklendi
const config = require('../../config');
const Logger = require('../../utils/logger'); // Logger util eklendi
const ms = require('ms'); // ms paketi eklendi

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {
        const { isGuardEnabled } = require('../../utils/protectionManager');
        const { generateTranscript, createLogEmbed } = require('../../utils/transcriptGenerator');
        const { AttachmentBuilder, WebhookClient } = require('discord.js');

        // --- CHAT INPUT COMMANDS (SLASH COMMANDS) ---
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);
            if (!command) return;

            // --- GLOBAL & MODULE SYSTEM CHECK ---
            // 1. Sistem Komutu Her Zaman Çalışmalı
            if (command.data.name !== 'sistem') {
                const guildId = interaction.guild.id;

                // 1. GLOBAL CHECK
                if (!(await isGuardEnabled(client, guildId, 'system'))) {
                    return interaction.reply({ content: `${config.emojis.warning} **Bot sistemleri şu anda kapalıdır.** (Bakım veya Yönetici kararı)`, ephemeral: true });
                }

                // 2. MODULE CHECK
                // command.folder, commandHandler.js tarafından eklendi.
                if (command.folder) {
                    const moduleName = command.folder; // 'ticket', 'moderation', 'team', 'guard'

                    // Modül bazlı kontrol (sadece tanıdığımız modüller için)
                    if (['ticket', 'moderation', 'team'].includes(moduleName)) {
                        if (!(await isGuardEnabled(client, guildId, moduleName))) {
                            return interaction.reply({ content: `${config.emojis.warning} **${moduleName.charAt(0).toUpperCase() + moduleName.slice(1)} Sistemi** şu anda kapalıdır.`, ephemeral: true });
                        }
                    }
                }
            }

            try {
                if (command.execute) {
                    await command.execute(interaction, client);
                } else if (command.run) {
                    await command.run(interaction, client);
                } else {
                    console.error(`Komut yapısı hatalı: ${interaction.commandName}`);
                }

                // COMMAND LOGGING
                try {
                    const options = interaction.options.data.map(opt => {
                        let val = opt.value;
                        if (opt.user) val = `${opt.user.tag} (${opt.user.id})`;
                        else if (opt.role) val = `${opt.role.name} (${opt.role.id})`;
                        else if (opt.channel) val = `${opt.channel.name} (${opt.channel.id})`;
                        return `${opt.name}: ${val}`;
                    }).join(', ');

                    Logger.log(interaction.guild, 'command', {
                        color: config.colors.info,
                        title: 'Komut Kullanıldı',
                        description: `${interaction.user} tarafından **/${interaction.commandName}** komutu kullanıldı.`,
                        fields: [
                            { name: 'Kullanıcı', value: `${interaction.user.tag} (${interaction.user.id})`, inline: true },
                            { name: 'Kanal', value: `${interaction.channel.name}`, inline: true },
                            { name: 'Detaylar', value: options || 'Detay Yok', inline: false }
                        ]
                    });
                } catch (e) { console.error('Command Log Error:', e); }
            } catch (error) {
                console.error(error);
                if (error.code === 10062 || error.code === 40060) return; // Ignore unknown/already ack interactions

                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({ content: 'Komut çalıştırılırken bir hata oluştu!', ephemeral: true }).catch(() => { });
                } else {
                    await interaction.editReply({ content: 'Komut çalıştırılırken bir hata oluştu!' }).catch(() => { });
                }
            }
            return;
        }

        // --- AUTOCOMPLETE HANDLER ---
        if (interaction.isAutocomplete()) {
            const command = client.commands.get(interaction.commandName);

            // SYSTEM CHECK FOR AUTOCOMPLETE
            if (command && command.folder && command.data.name !== 'sistem') {
                if (!(await isGuardEnabled(client, interaction.guild.id, 'system'))) return; // Sessizce dön
                if (['ticket', 'moderation', 'team'].includes(command.folder)) {
                    if (!(await isGuardEnabled(client, interaction.guild.id, command.folder))) return;
                }
            }

            if (command && command.autocomplete) {
                try {
                    await command.autocomplete(interaction);
                } catch (error) {
                    console.error('Autocomplete hatası:', error);
                }
            }
            return;
        }

        // --- USER CONTEXT MENU COMMANDS ---
        if (interaction.isUserContextMenuCommand()) {
            const command = client.commands.get(interaction.commandName);
            if (!command) return;
            try {
                await command.execute(interaction, client);
            } catch (error) {
                console.error('Context Menu hatası:', error);
                if (!interaction.replied && !interaction.deferred)
                    await interaction.reply({ content: 'Komut çalıştırılırken bir hata oluştu!', ephemeral: true });
            }
            return;
        }

        // --- COMPONENT & MODAL INTERACTION GUARD ---
        if (interaction.customId) {
            const guildId = interaction.guild.id;

            // 1. GLOBAL CHECK
            if (!(await isGuardEnabled(client, guildId, 'system'))) {
                // Check if interaction supports reply (Modals and Components do)
                if (interaction.isRepliable()) {
                    return interaction.reply({ content: `${config.emojis.warning} **Bot sistemleri şu anda kapalıdır.**`, ephemeral: true });
                }
            }

            // 2. MODULE CHECKS
            if (interaction.customId.startsWith('ticket_')) {
                if (!(await isGuardEnabled(client, guildId, 'ticket'))) return interaction.reply({ content: `${config.emojis.warning} **Ticket Sistemi** kapalıdır.`, ephemeral: true });
            }
            if (interaction.customId.startsWith('team_')) {
                if (!(await isGuardEnabled(client, guildId, 'team'))) return interaction.reply({ content: `${config.emojis.warning} **Ekip Sistemi** kapalıdır.`, ephemeral: true });
            }
            if (interaction.customId.startsWith('punishment_') || interaction.customId.startsWith('whitelist_')) {
                if (!(await isGuardEnabled(client, guildId, 'moderation'))) return interaction.reply({ content: `${config.emojis.warning} **Moderasyon Sistemi** kapalıdır.`, ephemeral: true });
            }
        }

        // --- MASTER ROLE BYPASS CHECK ---
        // Eğer kullanıcı masterRole'e sahipse, aşağıda "yetkiniz yok" diyen kısımları geçmesi lazım.
        // Ancak kodun geri kalanında statik role checkleri var (if hasRole return).
        // Bu yüzden Interaction handlerlarının başındaki yetki kontrollerine "OR hasMasterRole" eklememiz lazım.
        // Bunu global bir flag olarak interaction objesine ekleyelim.
        const masterRoles = config.guard.masterRole;
        const hasMasterRole = masterRoles && (Array.isArray(masterRoles) ? masterRoles.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(masterRoles));

        // --- TICKET SİSTEMİ ---

        // 1. TICKET OLUŞTURMA İŞLEMLERİ (Select Menu: ticket_select)
        if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_select') {
            const selectedValue = interaction.values[0];

            if (selectedValue === 'reset') {
                const currentComponents = interaction.message.components;
                await interaction.update({ components: currentComponents });
                return;
            }

            const guild = interaction.guild;
            const user = interaction.user;
            const staffRoleID = config.ticket.staffRoleId;

            // Kategori ID Belirleme (Config'den çekiyoruz)
            // Eğer config'de categoryIds yoksa varsayılan categoryId'yi kullanır
            const categoryMap = config.ticket.categoryIds || {};
            let targetCategoryId = categoryMap[selectedValue] || config.ticket.categoryId;

            const ticketTypeNames = {
                ic: 'IC Destek',
                ooc: 'OOC Destek',
                tech: 'Teknik Destek',
                donate_buy: 'Donate Satın Alım',
                donate_question: 'Donate Soru-Cevap'
            };
            const ticketTypeName = ticketTypeNames[selectedValue] || 'Destek';

            // Kategori Kontrolü ve Otomatik Oluşturma
            let category = guild.channels.cache.get(targetCategoryId);

            // Eğer kategori ID ile bulunamadıysa
            if (!category) {
                try {
                    // İsimle eşleşen kategori var mı diye kontrol et (Duplicate önlemek için)
                    const existingCategoryByName = guild.channels.cache.find(c => c.name === ticketTypeName && c.type === ChannelType.GuildCategory);

                    if (existingCategoryByName) {
                        category = existingCategoryByName;
                        targetCategoryId = category.id;
                        console.log(`Mevcut kategori bulundu: ${category.name} (${category.id})`);
                    } else {
                        // Yoksa Yeni Kategori Oluştur
                        const fs = require('fs');
                        const path = require('path');

                        category = await guild.channels.create({
                            name: ticketTypeName, // Örn: IC Destek
                            type: ChannelType.GuildCategory
                        });
                        console.log(`Yeni kategori oluşturuldu: ${category.name}`);
                    }

                    targetCategoryId = category.id;

                    // Config dosyasını güncelle
                    const fs = require('fs');
                    const path = require('path');
                    const configPath = path.join(__dirname, '../../config.js');
                    let configContent = fs.readFileSync(configPath, 'utf8');

                    // Regex ile ilgili satırı bul ve değiştir
                    // Örnek: ic: '...' -> ic: 'YENI_ID'
                    // categoryIds objesi içindeki key'i bulmaya çalışıyoruz
                    if (config.ticket.categoryIds && config.ticket.categoryIds[selectedValue]) {
                        const regex = new RegExp(`(${selectedValue}\\s*:\\s*['"])(.*?)(['"])`);
                        if (regex.test(configContent)) {
                            configContent = configContent.replace(regex, `$1${targetCategoryId}$3`);
                            fs.writeFileSync(configPath, configContent);
                            console.log(`Config dosyası güncellendi: ${selectedValue} -> ${targetCategoryId}`);

                            // Runtime config'i de güncelle ki restart gerekmesin
                            config.ticket.categoryIds[selectedValue] = targetCategoryId;
                        }
                    } else if (targetCategoryId === config.ticket.categoryId) {
                        // Genel kategori ise
                        const regex = new RegExp(`(categoryId\\s*:\\s*['"])(.*?)(['"])`);
                        if (regex.test(configContent)) {
                            configContent = configContent.replace(regex, `$1${targetCategoryId}$3`);
                            fs.writeFileSync(configPath, configContent);
                            config.ticket.categoryId = targetCategoryId;
                        }
                    }

                } catch (err) {
                    console.error('Otomatik kategori oluşturma hatası:', err);
                }
            }

            // Halihazırda açık ticketi var mı kontrolü (Hayalet Ticket Kontrolü)
            const existingTicket = await Ticket.findOne({ guildId: guild.id, userId: user.id, status: 'active' });
            if (existingTicket) {
                // Kanal gerçekten var mı diye Discord'dan kontrol edelim
                let channelExists = false;
                try {
                    const ch = await guild.channels.fetch(existingTicket.channelId);
                    if (ch) channelExists = true;
                } catch (e) {
                    // Kanal bulunamadı (silinmiş)
                    channelExists = false;
                }

                if (channelExists) {
                    return interaction.reply({ content: `Zaten açık bir talebiniz var: <#${existingTicket.channelId}>`, ephemeral: true });
                } else {
                    // Kanal yoksa veritabanındaki kaydı kapatıp yenisini açmasına izin verelim
                    existingTicket.status = 'closed';
                    await existingTicket.save();
                }
            }

            // Kanal İsmi: kategori-kullaniciadi
            const sanitizedUsername = user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);

            // Kanal Ön Eki Haritalaması (Daha güzel görünmesi için)
            // Kanal Ön Eki Haritalaması (Daha güzel görünmesi için)
            // BURAYI DÜZENLEYEREK KANAL İSİMLERİNİ DEĞİŞTİREBİLİRSİNİZ
            const channelPrefixes = {
                ic: 'ic',                    // IC Destek -> #ic-isim
                ooc: 'ooc',                  // OOC Destek -> #ooc-isim
                tech: 'teknik',              // Teknik Destek -> #teknik-isim
                donate_buy: 'satin-alim',    // Donate Satın Alım -> #satin-alim-isim
                donate_question: 'destek',   // Donate Soru-Cevap -> #destek-isim
                staff_contact: 'yetkili',    // Yetkili İletişim -> #yetkili-isim
                reset: 'reset'
            };
            const prefix = channelPrefixes[selectedValue] || selectedValue;

            const channelName = `${prefix}-${sanitizedUsername}`;

            await interaction.deferReply({ ephemeral: true });

            try {
                // Permission Overwrites Hazırlama (Güvenli Yöntem)
                const permissionOverwrites = [
                    {
                        id: guild.id,
                        deny: [PermissionsBitField.Flags.ViewChannel]
                    },
                    {
                        id: user.id,
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory]
                    }
                ];

                // Staff Rolünü Doğrula ve Ekle
                if (staffRoleID && typeof staffRoleID === 'string') {
                    const cleanRoleID = staffRoleID.trim();
                    const role = guild.roles.cache.get(cleanRoleID);

                    if (role) {
                        permissionOverwrites.push({
                            id: cleanRoleID,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory]
                        });
                        console.log('Staff Rolü eklendi:', cleanRoleID);
                    } else {
                        console.warn(`[UYARI] Config'deki yetkili rolü (${cleanRoleID}) sunucuda bulunamadı! İzinlere eklenmiyor.`);
                    }
                }

                // Kanal Oluşturma
                const channel = await guild.channels.create({
                    name: channelName,
                    type: ChannelType.GuildText,
                    parent: targetCategoryId,
                    topic: `Ticket Sahibi: ${user.id} | Kategori: ${ticketTypeName}`,
                    permissionOverwrites: permissionOverwrites
                });

                // DB Kayıt (Sıralı ID için count kullanıyoruz)
                const totalTickets = await Ticket.countDocuments({ guildId: guild.id });
                const ticketID = (totalTickets + 1).toString();

                const newTicket = new Ticket({
                    guildId: guild.id,
                    userId: user.id,
                    channelId: channel.id,
                    ticketId: ticketID,
                    type: selectedValue
                });
                await newTicket.save();

                // --- TICKET ARAYÜZÜ (Kanal İçi) ---
                // Kullanıcının istediği "Zengin Tasarım" burası

                const iconUrl = guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL();

                // Mesaj İçeriği Belirleme (Donate vs Normal)
                const isDonate = selectedValue.startsWith('donate_');
                const descriptionText = isDonate
                    ? (config.ticket.descriptions?.donate || 'Donate talebiniz alınmıştır.')
                    : (config.ticket.descriptions?.default || 'Ticketınız başarıyla açılmıştır, yetkili ekibimiz en kısa sürede sizinle ilgilenecektir. Bu süre zarfında sabırla bekleyiniz.');

                const mainEmbed = new EmbedBuilder()
                    .setColor(config.colors.info)
                    .setTitle(`${config.ticket.titles.main} #${ticketID}`)
                    .setThumbnail(iconUrl)
                    .setDescription(`**${config.ticket.titles.main}**\n\n${user}, ${descriptionText}`)
                    .addFields(
                        { name: `${config.emojis.ticket} Ticket No`, value: `\`#${ticketID}\``, inline: true },
                        { name: `${config.emojis.member} Ticket Sahibi`, value: `${user}`, inline: true },
                        { name: `${config.emojis.cooldown} Açılış Tarihi`, value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
                        { name: `${config.emojis.home} Kategori`, value: ticketTypeName, inline: true },
                        { name: `${config.emojis.info} Durum`, value: '🟡 Beklemede', inline: true },
                        { name: `${config.emojis.shield} Yetkili`, value: 'Henüz atanmadı', inline: true }
                    )
                    .setFooter({ text: `${config.ticket.titles.footer} | Ticket ID: ${ticketID}`, iconURL: client.user.displayAvatarURL() });

                // Kontrol Butonları (Durum)
                const statusRow = new ActionRowBuilder().addComponents(
                    // Butonlar güncelleniyor: Devralındı (Disabled) + İşlem Butonları (Beklemeye Al / Çözüldü)
                    new ButtonBuilder().setCustomId('ticket_claim').setLabel('Devral').setStyle(ButtonStyle.Success).setEmoji(config.emojis.moderator),
                    new ButtonBuilder().setCustomId('ticket_status_hold').setLabel('Beklemede').setStyle(ButtonStyle.Secondary).setEmoji(config.emojis.idle),
                    new ButtonBuilder().setCustomId('ticket_status_examining').setLabel('İnceleniyor').setStyle(ButtonStyle.Primary).setEmoji(config.emojis.examining),
                    // new ButtonBuilder().setCustomId('ticket_status_close').setLabel('Kapat').setStyle(ButtonStyle.Danger).setEmoji('🔒'), // Kapat butonu zaten var
                    new ButtonBuilder().setCustomId('ticket_status_solved').setLabel('Çözüldü').setStyle(ButtonStyle.Success).setEmoji(config.emojis.confirm)
                );

                // İşlem Menüsü (Kontrol Paneli)
                const actionMenu = new StringSelectMenuBuilder()
                    .setCustomId('ticket_control_menu')
                    .setPlaceholder('Ticket İşlemleri')
                    .addOptions(
                        // { label: 'Ticketı Devral', value: 'claim', emoji: '🙋‍♂️', description: 'Bu ticketın sorumluluğunu al.' }, // Butona taşındı
                        { label: 'Üye Ekle', value: 'add_user', emoji: config.emojis.member, description: 'Ticketa başka birini ekle.' },
                        { label: 'Ticketı Sonlandır', value: 'close', emoji: config.emojis.deleteTicket, description: 'Ticketı kapat ve sil.' },
                        { label: 'İşlem İptal', value: 'cancel_action', emoji: config.emojis.close, description: 'Menüyü kapat.' }
                    );

                const menuRow = new ActionRowBuilder().addComponents(actionMenu);

                // Config'den mesaj içeriğini al ve placeholderları değiştir
                let contentRaw = isDonate
                    ? (config.ticket.contents?.donate || '<@&{staffRoleID}> | {user}')
                    : (config.ticket.contents?.default || '<@&{staffRoleID}> | {user}');

                const contentMsg = contentRaw
                    .replace('{staffRoleID}', staffRoleID)
                    .replace('{user}', user);

                await channel.send({
                    content: contentMsg,
                    embeds: [mainEmbed],
                    components: [statusRow, menuRow]
                });

                // Ephemeral Reply Message
                const replyPrefix = isDonate
                    ? (config.ticket.replies?.donate || 'Donate talebiniz oluşturuldu:')
                    : (config.ticket.replies?.default || 'Destek talebiniz oluşturuldu:');

                await interaction.editReply({ content: `${replyPrefix} ${channel}` });

                // Mesaj contentini güncellemek istemiyoruz, sadece reply
                // Ancak interaction.message (dropdown'ın olduğu mesaj) update edilmeli mi? Hayır, resetlemesine gerek yok.
                // await interaction.message.edit({ components: interaction.message.components }); // Gereksiz api call

                // TICKET LOG: OLUŞTURMA
                Logger.log(guild, 'ticket', {
                    color: config.colors.success,
                    title: 'Ticket Oluşturuldu',
                    description: `${user} tarafından **${ticketTypeName}** kategorisinde ticket açıldı.`,
                    fields: [
                        { name: 'Ticket No', value: `#${ticketID}`, inline: true },
                        { name: 'Kanal', value: `${channel}`, inline: true },
                        { name: 'Kullanıcı', value: `${user.tag}`, inline: true }
                    ],
                    footer: { text: `Ticket ID: ${ticketID}` }
                });

            } catch (error) {
                console.error('Ticket oluşturma hatası:', error);
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply({ content: 'Ticket oluşturulurken bir hata meydana geldi.' });
                }
            }
        }

        // 2. TICKET DURUM VE DEVRALMA BUTONLARI
        else if (interaction.isButton() && (interaction.customId.startsWith('ticket_status_') || interaction.customId === 'ticket_claim')) {
            // YETKİ KONTROLÜ
            if (config.ticket.staffRoleId && !hasMasterRole) {
                if (!interaction.member.roles.cache.has(config.ticket.staffRoleId)) {
                    return interaction.reply({ content: `${config.emojis.reject} Bu işlemi yapmak için yetkiniz yok.`, ephemeral: true });
                }
            }

            // Veritabanı kontrolü
            const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
            if (!ticket) return interaction.reply({ content: 'Bu kanal bir ticket kanalı değil veya veritabanında bulunamadı.', ephemeral: true });

            // DEVRALMA İŞLEMİ
            if (interaction.customId === 'ticket_claim') {
                if (ticket.claimedBy) return interaction.reply({ content: `Bu ticket zaten <@${ticket.claimedBy}> tarafından devralınmış.`, ephemeral: true });

                // Yetkili mi kontrolü (Basitçe, herkes basabilir mi? Genelde staff basar ama burada perm kontrolü ekleyebiliriz)
                // Şu anlık herkes basabiliyor varsayalım veya sadece mesajı görebilenler (zaten perm)

                ticket.claimedBy = interaction.user.id;
                await ticket.save();

                // İstatistik Ekle
                const StatsManager = require('../../utils/statsManager');
                StatsManager.addTicketClaim(interaction.user.id);

                // Embed Güncelle (Yetkili Ekle)
                const msg = interaction.message;
                const embed = EmbedBuilder.from(msg.embeds[0]);
                const fields = embed.data.fields;
                const authField = fields.find(f => f.name.includes('Yetkili'));
                if (authField) authField.value = `${interaction.user}`;
                embed.setFields(fields);

                // Butonu Devre Dışı Bırak
                const components = msg.components;
                const newComponents = components.map(row => {
                    const newRow = ActionRowBuilder.from(row);
                    newRow.components = newRow.components.map(btn => {
                        if (btn.data.custom_id === 'ticket_claim') {
                            btn.setDisabled(true);
                            btn.setLabel(`Devralındı (${interaction.user.username})`);
                        }
                        return btn;
                    });
                    return newRow;
                });

                await msg.edit({ embeds: [embed], components: newComponents });

                // TICKET LOG: DEVRALMA
                Logger.log(interaction.guild, 'staffTicket', {
                    color: config.colors.info,
                    title: 'Ticket Devralındı',
                    description: `${interaction.user} tarafından ticket devralındı.`,
                    fields: [
                        { name: 'Kanal', value: `${interaction.channel}`, inline: true },
                        { name: 'Yetkili', value: `${interaction.user.tag}`, inline: true }
                    ]
                });

                // Webhook ile Mesaj Gönder
                try {
                    const webhook = await interaction.channel.createWebhook({
                        name: interaction.member.displayName, // Sunucu ismi (Nickname)
                        avatar: interaction.user.displayAvatarURL()
                    });

                    await webhook.send(`Ben ${interaction.user} size nasıl yardımcı olabilirim?`);

                    // Webhook'u işi bitince silebiliriz veya kalabilir (limit var genelde)
                    setTimeout(() => webhook.delete().catch(() => { }), 5000);

                } catch (err) {
                    console.error('Webhook hatası:', err);
                    await interaction.channel.send(`${interaction.user} ticketı devraldı. (Webhook oluşturulamadı)`);
                }

                return interaction.reply({ content: 'Ticket başarıyla devralındı.', ephemeral: true });
            }

            let newStatus = 'Beklemede';
            let statusEmoji = config.emojis.idle;
            if (interaction.customId === 'ticket_status_examining') {
                newStatus = 'İnceleniyor'; statusEmoji = config.emojis.examining;
            } else if (interaction.customId === 'ticket_status_solved') {
                newStatus = 'Çözüldü'; statusEmoji = config.emojis.online;
            }

            // DB Güncelle
            ticket.status = newStatus;
            await ticket.save();

            // Embed Güncelle
            const msg = interaction.message;
            const embed = EmbedBuilder.from(msg.embeds[0]);
            const fields = embed.data.fields;
            const statusField = fields.find(f => f.name.includes('Durum'));
            if (statusField) statusField.value = `${statusEmoji} ${newStatus}`;

            embed.setFields(fields);
            await msg.edit({ embeds: [embed] });

            await interaction.reply({ content: `Ticket durumu **${newStatus}** olarak güncellendi.`, ephemeral: true });
        }

        // 3. TICKET KONTROL MENÜSÜ
        else if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_control_menu') {
            const action = interaction.values[0];

            if (action !== 'cancel_action') {
                // YETKİ KONTROLÜ (İptal hariç her şeyde sor)
                if (config.ticket.staffRoleId && !hasMasterRole) {
                    if (!interaction.member.roles.cache.has(config.ticket.staffRoleId)) {
                        return interaction.reply({ content: `${config.emojis.reject} Bu işlemi yapmak için yetkiniz yok.`, ephemeral: true });
                    }
                }
            }

            const ticket = await Ticket.findOne({ channelId: interaction.channel.id });

            if (action === 'cancel_action') {
                await interaction.update({ components: interaction.message.components });
                return;
            }

            if (!ticket) return interaction.reply({ content: 'Ticket veritabanında bulunamadı.', ephemeral: true });

            // A) Claim (Devral) - ARTIK BUTONDA

            // B) Close (Kapat)
            if (action === 'close') {
                await interaction.reply({ content: 'Ticket kapatılıyor, 5 saniye sonra silinecek...', ephemeral: true });

                // TICKET LOG: KAPATMA & TRANSCRIPT
                try {
                    // Mesajları Çek (Limit: 500)
                    const messages = await interaction.channel.messages.fetch({ limit: 100 });

                    // HTML Transcript
                    const html = await generateTranscript(interaction.channel, messages);
                    const buffer = Buffer.from(html, 'utf-8');
                    const transcriptFile = new AttachmentBuilder(buffer, { name: `transcript-ticket-${interaction.channel.name}.html` });

                    const logChannelId = config.logs.channels.ticket;
                    // Log config bir nesne olabilir { name: '', webhook: '' } veya string ID

                    const embed = createLogEmbed(
                        '🎫 Ticket Kapatıldı',
                        `${interaction.user} (\`${interaction.user.id}\`)`,
                        `Kanal: ${interaction.channel.name}`,
                        interaction.channel.name,
                        `Mesaj Sayısı: ${messages.size}`,
                        `Kapanış Tarihi: <t:${Math.floor(Date.now() / 1000)}:R>`
                    ).setColor(config.colors.error);

                    // Webhook Check
                    if (logChannelId && typeof logChannelId === 'object' && logChannelId.webhook) {
                        const webhookClient = new WebhookClient({ url: logChannelId.webhook });
                        await webhookClient.send({
                            username: interaction.client.user.username,
                            avatarURL: interaction.client.user.displayAvatarURL(),
                            embeds: [embed],
                            files: [transcriptFile]
                        });
                    }
                    // Fallback to Channel send if object has name or if it is a string ID (old config)
                    else {
                        let logChannel;
                        if (typeof logChannelId === 'object' && logChannelId.name) {
                            logChannel = interaction.guild.channels.cache.find(c => c.name === logChannelId.name);
                        } else if (typeof logChannelId === 'string') {
                            logChannel = interaction.guild.channels.cache.get(logChannelId) || interaction.guild.channels.cache.find(c => c.name === logChannelId);
                        }

                        if (logChannel) {
                            await logChannel.send({ embeds: [embed], files: [transcriptFile] });
                        }
                    }

                } catch (e) {
                    console.error('Transcript hatası:', e);
                }

                await Ticket.findOneAndUpdate({ channelId: interaction.channel.id }, { status: 'closed' });
                setTimeout(() => {
                    interaction.channel.delete().catch(() => { });
                }, 5000);
            }

            // C) Add User (Kullanıcı Ekle - Modal)
            if (action === 'add_user') {
                const modal = new ModalBuilder()
                    .setCustomId('ticket_add_user_modal')
                    .setTitle('Ticketa Üye Ekle');

                const userIdInput = new TextInputBuilder()
                    .setCustomId('target_user_id')
                    .setLabel('Kullanıcı ID')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('123456789...')
                    .setRequired(true);

                const row = new ActionRowBuilder().addComponents(userIdInput);
                modal.addComponents(row);
                await interaction.showModal(modal);
            }
        }

        // 4. MODAL SUBMIT (Kullanıcı Ekleme Sonucu)
        else if (interaction.isModalSubmit() && interaction.customId === 'ticket_add_user_modal') {
            const targetId = interaction.fields.getTextInputValue('target_user_id');
            try {
                await interaction.channel.permissionOverwrites.edit(targetId, {
                    ViewChannel: true,
                    SendMessages: true
                });
                await interaction.reply({ content: `<@${targetId}> başarıyla ticketa eklendi. ${config.emojis.confirm}` });
            } catch (error) {
                await interaction.reply({ content: 'Kullanıcı eklenirken hata oluştu. ID hatalı olabilir.', ephemeral: true });
            }
        }

        // 5. WHITELIST RED MODAL HANDLER
        else if (interaction.isModalSubmit() && interaction.customId.startsWith('whitelist_red_modal_')) {
            const targetUserId = interaction.customId.split('_')[3];
            const reason = interaction.fields.getTextInputValue('rejection_reason');

            try {
                const targetUser = await interaction.client.users.fetch(targetUserId);
                const targetMember = await interaction.guild.members.fetch(targetUserId);

                // Red rolü ver
                const rejectedRole = interaction.guild.roles.cache.get(config.moderation.whitelistRejectedRole);
                if (rejectedRole) {
                    await targetMember.roles.add(rejectedRole);
                }

                // Bildirim kanalına mesaj gönder
                if (logChannel) {
                    await logChannel.send({
                        content: `${targetUser} Whitelist başvurunuz **${reason}** nedeniyle reddedilmiştir, lütfen başvurunuzu gözden geçirerek tekrardan atınız. ${config.emojis.applicationDenied}`
                    });
                }

                // LOG TO WHITELIST CHANNEL
                const { createLogEmbed } = require('../../utils/transcriptGenerator');
                const { WebhookClient } = require('discord.js');
                const whitelistLogConfig = config.logs.channels.whitelist;

                if (whitelistLogConfig && whitelistLogConfig.webhook) {
                    const webhookClient = new WebhookClient({ url: whitelistLogConfig.webhook });
                    const logEmbed = createLogEmbed(
                        'Whitelist Reddedildi',
                        `${interaction.user} (\`${interaction.user.id}\`)`,
                        `${targetUser} (\`${targetUser.id}\`)`,
                        null,
                        `Sebep: ${reason}`
                    ).setColor(config.colors.error);

                    await webhookClient.send({
                        username: interaction.client.user.username,
                        avatarURL: interaction.client.user.displayAvatarURL(),
                        embeds: [logEmbed]
                    });
                }

                await interaction.reply({
                    content: `${config.emojis.confirm} ${targetUser} whitelist başvurusu reddedildi ve bildirim gönderildi.`,
                    ephemeral: true
                });

            } catch (error) {
                console.error('Whitelist Red Modal hatası:', error);
                await interaction.reply({
                    content: `${config.emojis.reject} Bir hata oluştu. Lütfen tekrar deneyin.`,
                    ephemeral: true
                });
            }
        }

        // 6. YASAKLAMA MODAL HANDLER
        else if (interaction.isModalSubmit() && interaction.customId.startsWith('punishment_modal_')) {
            const targetUserId = interaction.customId.split('_')[2];
            const punishmentType = interaction.fields.getTextInputValue('punishment_type').toUpperCase();
            const reason = interaction.fields.getTextInputValue('punishment_reason');

            try {
                const targetUser = await interaction.client.users.fetch(targetUserId);
                const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
                const punishmentChannel = interaction.guild.channels.cache.get(config.moderation.punishmentChannel);

                if (!punishmentChannel) {
                    return interaction.reply({ content: `${config.emojis.reject} Ceza kanalı bulunamadı. Config dosyasını kontrol edin.`, ephemeral: true });
                }

                // Hiyerarşi Kontrolü
                if (targetMember) {
                    const authorHighestRole = interaction.member.roles.highest.position;
                    const targetHighestRole = targetMember.roles.highest.position;

                    if (!hasMasterRole && targetHighestRole >= authorHighestRole) {
                        return interaction.reply({
                            content: `${config.emojis.reject} Kendinizden üst veya aynı yetkideki bir kişiyi yasaklayamazsınız.`,
                            ephemeral: true
                        });
                    }
                }

                // Veritabanından toplam ceza sayısını al ve ID oluştur - (Moved to below)

                // Yasaklama komutu kullanıldığında kişi her zaman banlanır
                try {
                    await interaction.guild.members.ban(targetUser.id, {
                        reason: `${reason} | Tür: ${punishmentType} | Yetkili: ${interaction.user.tag}`
                    });
                    console.log(`[CEZA${config.emojis.glass}] ${targetUser.tag} sunucudan yasaklandı.`);

                    // LOG: PENALTY (Logger ile Loglama)
                    Logger.log(interaction.guild, 'penalty', {
                        color: config.colors.error,
                        title: 'Ceza İşlemi Uygulandı',
                        description: `${targetUser} kullanıcısına ceza işlemi uygulandı.`,
                        fields: [
                            { name: `${config.emojis.discord} Ceza Alan`, value: `${targetUser.tag} (${targetUser.id})`, inline: true },
                            { name: `${config.emojis.shield} Yetkili`, value: `${interaction.user.tag}`, inline: true },
                            { name: `${config.emojis.warning} Tür`, value: punishmentType, inline: true },
                            { name: `${config.emojis.info} Sebep`, value: reason, inline: false }
                        ]
                    });

                } catch (banError) {
                    console.error('[CEZA] Ban hatası:', banError);
                }

                // --- CEZA ID OLUŞTURMA ---
                const totalPunishments = await Punishment.countDocuments({ guildId: interaction.guild.id });
                const punishmentId = (totalPunishments + 1).toString();

                const newPunishment = new Punishment({
                    guildId: interaction.guild.id,
                    punishmentId: punishmentId,
                    targetUserId: targetUser.id,
                    targetUserTag: targetUser.tag,
                    staffUserId: interaction.user.id,
                    staffUserTag: interaction.user.tag,
                    punishmentType: punishmentType,
                    reason: reason
                });
                await newPunishment.save();

                // Embed (Reference Screenshot'a göre)
                const punishmentEmbed = new EmbedBuilder()
                    .setColor('#2f3136')
                    .setAuthor({
                        name: targetUser.username,
                        iconURL: targetUser.displayAvatarURL({ dynamic: true })
                    })
                    .setDescription(` ${config.emojis.moderator} **${interaction.user}** tarafından bir kişi sunucuda <t:${Math.floor(Date.now() / 1000)}:R> yasaklandı.`)
                    .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
                    .addFields(
                        { name: `${config.emojis.glass} Ceza Türü:`, value: punishmentType, inline: false },
                        { name: `${config.emojis.member} Yasaklanan:`, value: `${config.emojis.member} <@${targetUser.id}>\n(${targetUser.id})`, inline: false },
                        { name: `${config.emojis.shield} Yasaklayan:`, value: `${config.emojis.moderator} <@${interaction.user.id}>`, inline: false },
                        { name: `${config.emojis.warning2} Sebep:`, value: reason || 'Belirtilmedi', inline: false },
                        { name: `${config.emojis.paper} Ceza ID:`, value: `\`#${punishmentId}\``, inline: true }
                    )
                    .setFooter({ text: `${interaction.client.user.username} | Ceza Sistemi | ID: #${punishmentId}` })
                    .setTimestamp();

                // Ceza ID butonuyla birlikte gönder
                const idButton = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`punishment_id_${punishmentId}`)
                        .setLabel(` Ceza ID: #${punishmentId}`)
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(true)
                );

                await punishmentChannel.send({
                    embeds: [punishmentEmbed],
                    components: [idButton]
                });

                await interaction.reply({
                    content: `${config.emojis.confirm} Ceza kaydı başarıyla ${punishmentChannel} kanalına gönderildi. (ID: #${punishmentId})`,
                    ephemeral: true
                });

            } catch (error) {
                console.error('Yasaklama modal hatası:', error);
                await interaction.reply({
                    content: `${config.emojis.reject} Bir hata oluştu. Lütfen tekrar deneyin.`,
                    ephemeral: true
                });
            }
        }

        else if (interaction.isButton() && interaction.customId.startsWith('team_')) {
            const parts = interaction.customId.split('_');
            const action = parts[1];
            const teamId = parts[parts.length - 1];

            // Modal açılacaksa defer yapma, diğerlerinde yap
            const isModalAction = action === 'add' && parts[2] === 'member';

            if (!isModalAction) {
                await interaction.deferReply();
            }

            const team = await Team.findById(teamId);
            if (!team) {
                const reply = { content: `${config.emojis.reject} Ekip bulunamadı.`, ephemeral: true };
                return isModalAction ? interaction.reply(reply) : interaction.editReply(reply);
            }

            // Yetki kontrolü (Blacklist dışındaki işlemler için Genel Ekip Yetkilisi kontrolü)
            if (action !== 'blacklist') {
                if (config.team && config.team.staffRole && !hasMasterRole) {
                    const allowedRoles = Array.isArray(config.team.staffRole)
                        ? config.team.staffRole
                        : [config.team.staffRole];
                    const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));
                    if (!hasPermission) {
                        const reply = { content: `${config.emojis.reject} Bu işlemi yapmak için yetkiniz yok.`, ephemeral: true };
                        return isModalAction ? interaction.reply(reply) : interaction.editReply(reply);
                    }
                }
            }

            // ÜYE EKLEME (MODAL AÇ)
            if (isModalAction) {
                const modal = new ModalBuilder()
                    .setCustomId(`team_add_member_modal_${teamId}`)
                    .setTitle(`Ekibe Üye Ekle: ${team.teamName.substring(0, 20)}`);

                const input = new TextInputBuilder()
                    .setCustomId('member_ids')
                    .setLabel('Kullanıcı IDleri (Boşluk/Virgül ile)')
                    .setStyle(TextInputStyle.Paragraph)
                    .setPlaceholder('123456789012345678 9876543210...')
                    .setRequired(true);

                const row = new ActionRowBuilder().addComponents(input);
                modal.addComponents(row);
                await interaction.showModal(modal);
                return;
            }

            // TOPLU WHITELIST
            if (action === 'whitelist' && parts[2] === 'all') {
                let success = 0, fail = 0;
                const whitelistRole = config.moderation.whitelistRole;
                const rolesToRemove = config.moderation.whitelistRemoveRoles || [];

                for (const memberId of team.members) {
                    try {
                        const member = await interaction.guild.members.fetch(memberId).catch(() => null);
                        if (member) {
                            const roleArray = Array.isArray(rolesToRemove) ? rolesToRemove : [rolesToRemove];
                            for (const roleId of roleArray) {
                                if (roleId && member.roles.cache.has(roleId)) await member.roles.remove(roleId);
                            }
                            await member.roles.add(whitelistRole);
                            success++;
                        } else fail++;
                    } catch { fail++; }
                }

                // TEAM LOG: WHITELIST
                Logger.log(interaction.guild, 'team', {
                    color: config.colors.success,
                    title: 'Ekip: Toplu Whitelist',
                    description: `**${team.teamName}** ekibi için toplu whitelist işlemi uygulandı.`,
                    fields: [
                        { name: 'Yönetici', value: `${interaction.user}`, inline: true },
                        { name: 'Sonuç', value: `Başarılı: ${success}, Başarısız: ${fail}`, inline: true }
                    ]
                });

                return interaction.editReply({ content: `${config.emojis.confirm} **${team.teamName.toUpperCase()}** - Toplu whitelist tamamlandı. Başarılı: ${success}, Başarısız: ${fail}` });
            }

            // TOPLU BLACKLIST
            if (action === 'blacklist' && parts[2] === 'all') {
                if (config.moderation && config.moderation.blacklistStaffRole) {
                    const allowedRoles = Array.isArray(config.moderation.blacklistStaffRole)
                        ? config.moderation.blacklistStaffRole
                        : [config.moderation.blacklistStaffRole];
                    if (!allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) && !hasMasterRole) {
                        return interaction.editReply({ content: `${config.emojis.reject} Bu işlem için BlacklistStaffRole yetkiniz yok.` });
                    }
                }

                let success = 0, fail = 0;
                const blacklistRole = config.moderation.blacklistRole;

                for (const memberId of team.members) {
                    try {
                        const member = await interaction.guild.members.fetch(memberId).catch(() => null);
                        if (member) {
                            await member.roles.set([blacklistRole]);
                            success++;
                        } else fail++;
                    } catch { fail++; }
                }

                // TEAM LOG: BLACKLIST
                Logger.log(interaction.guild, 'team', {
                    color: config.colors.error,
                    title: 'Ekip: Toplu Blacklist',
                    description: `**${team.teamName}** ekibi için toplu blacklist işlemi uygulandı.`,
                    fields: [
                        { name: 'Yönetici', value: `${interaction.user}`, inline: true },
                        { name: 'Sonuç', value: `Başarılı: ${success}, Başarısız: ${fail}`, inline: true }
                    ]
                });

                return interaction.editReply({ content: `${config.emojis.glass} **${team.teamName.toUpperCase()}** - Toplu blacklist tamamlandı. Başarılı: ${success}, Başarısız: ${fail}` });
            }

            // PERM ÇEK
            if (action === 'remove' && parts[2] === 'perm') {
                let success = 0, fail = 0;
                const permRoles = config.team.permRoles || [];
                const unregisteredRole = config.roles.unregisteredRole;

                for (const memberId of team.members) {
                    try {
                        const member = await interaction.guild.members.fetch(memberId).catch(() => null);
                        if (member) {
                            for (const roleId of permRoles) {
                                if (member.roles.cache.has(roleId)) await member.roles.remove(roleId);
                            }
                            if (team.roleId && member.roles.cache.has(team.roleId)) await member.roles.remove(team.roleId);
                            if (unregisteredRole) {
                                const unregArray = Array.isArray(unregisteredRole) ? unregisteredRole : [unregisteredRole];
                                for (const ur of unregArray) await member.roles.add(ur);
                            }
                            success++;
                        } else fail++;
                    } catch { fail++; }
                }

                // TEAM LOG: PERM ÇEK
                Logger.log(interaction.guild, 'team', {
                    color: config.colors.warning,
                    title: 'Ekip: Yetkiler Çekildi',
                    description: `**${team.teamName}** ekibinin yetkileri çekildi ve kayıtsıza atıldı.`,
                    fields: [
                        { name: 'Yönetici', value: `${interaction.user}`, inline: true },
                        { name: 'Sonuç', value: `Başarılı: ${success}, Başarısız: ${fail}`, inline: true }
                    ]
                });

                return interaction.editReply({ content: `${config.emojis.trash} **${team.teamName.toUpperCase()}** - Perm çekme tamamlandı. Başarılı: ${success}, Başarısız: ${fail}` });
            }

            // EKİBİ SİL
            if (action === 'delete') {
                try {
                    const isSameChannel = interaction.channelId === team.channelId;
                    const channel = interaction.guild.channels.cache.get(team.channelId);

                    // LOG VE TRANSCRIPT (Kanal silinmeden önce alınıp gönderilmeli)
                    try {
                        let transcriptFile = null;
                        let messageCount = 0;

                        // Transcript Oluşturma
                        if (channel && channel.isTextBased()) {
                            const messages = await channel.messages.fetch({ limit: 100 }).catch(() => new Map());
                            messageCount = messages.size;

                            if (messageCount > 0) {
                                const html = await generateTranscript(channel, messages);
                                const buffer = Buffer.from(html, 'utf-8');
                                transcriptFile = new AttachmentBuilder(buffer, { name: `transcript-team-${team.teamName}.html` });
                            }
                        }

                        // Log Embed Oluşturma
                        const logConfig = config.logs.channels.team;
                        const embed = createLogEmbed(
                            '🗑️ Ekip Silindi',
                            `${interaction.user} (\`${interaction.user.id}\`)`,
                            `Ekip: ${team.teamName}`,
                            channel ? channel.name : 'Bulunamadı/Silinmiş',
                            `Silinen Mesaj Sayısı: ${messageCount}`
                        ).setColor(config.colors.error);

                        // Log Gönderme
                        if (logConfig && logConfig.webhook) {
                            const webhookClient = new WebhookClient({ url: logConfig.webhook });
                            const payload = { embeds: [embed] };
                            if (transcriptFile) payload.files = [transcriptFile];

                            await webhookClient.send(payload);
                        } else {
                            // Fallback (opsiyonel, genelde webhook kullanılır ama config'de sadece isim varsa)
                            console.log('Team Log webhook tanımlı değil.');
                        }

                    } catch (err) {
                        console.error('Ekip silme transcript/log hatası:', err);
                    }

                    // SİLME İŞLEMLERİ
                    if (channel) await channel.delete().catch(() => { });

                    const role = interaction.guild.roles.cache.get(team.roleId);
                    if (role) await role.delete().catch(() => { });

                    await Team.deleteOne({ _id: team._id });

                    if (!isSameChannel) {
                        return interaction.editReply({ content: `${config.emojis.trash} **${team.teamName.toUpperCase()}** ekibi, odası ve rolü başarıyla silindi.` }).catch(() => { });
                    } else {
                        console.log(`[Ekip] ${team.teamName} silindi, kanal silindiği için cevap gönderilmedi.`);
                    }
                } catch (error) {
                    console.error('Ekip silme hatası:', error);
                    try {
                        if (!interaction.deferred && !interaction.replied) {
                            await interaction.reply({ content: `${config.emojis.reject} Ekip silinirken bir hata oluştu.`, ephemeral: true });
                        } else {
                            await interaction.editReply({ content: `${config.emojis.reject} Ekip silinirken bir hata oluştu.` });
                        }
                    } catch { /* İgnore if message is deleted */ }
                }
            }
        }

        // 7.5 TEAM ADD MEMBER MODAL SUBMIT
        else if (interaction.isModalSubmit() && interaction.customId.startsWith('team_add_member_modal_')) {
            await interaction.deferReply();
            const teamId = interaction.customId.replace('team_add_member_modal_', '');
            const rawInput = interaction.fields.getTextInputValue('member_ids');

            const team = await Team.findById(teamId);
            if (!team) return interaction.editReply({ content: 'Ekip bulunamadı.' });

            // ID'leri ayrıştır
            const targetIds = rawInput.split(/[,\s]+/).filter(id => /^\d{17,19}$/.test(id));
            if (targetIds.length === 0) return interaction.editReply({ content: 'Geçerli bir ID bulunamadı.' });

            const result = { success: [], failed: [], alreadyIn: [] };
            let changesMade = false;

            for (const userId of targetIds) {
                if (team.members.includes(userId)) {
                    result.alreadyIn.push(`<@${userId}>`);
                    continue;
                }

                try {
                    const member = await interaction.guild.members.fetch(userId).catch(() => null);
                    if (member) {
                        team.members.push(userId);
                        if (team.roleId) await member.roles.add(team.roleId).catch(() => { });
                        result.success.push(`<@${userId}>`);
                        changesMade = true;
                    } else {
                        result.failed.push(`ID: ${userId} (Sunucuda yok)`);
                    }
                } catch (e) {
                    result.failed.push(`ID: ${userId} (Hata)`);
                }
            }

            if (changesMade) await team.save();

            // Log
            if (result.success.length > 0) {
                Logger.log(interaction.guild, 'team', {
                    color: config.colors.success,
                    title: 'Ekibe Üye Eklendi (Panel)',
                    description: `${interaction.user} tarafından **${team.teamName}** ekibine üye eklendi.`,
                    fields: [
                        { name: 'Eklenenler', value: result.success.join(', ').substring(0, 1024), inline: false }
                    ]
                });
            }

            let reply = '';
            if (result.success.length > 0) reply += `${config.emojis.confirm} **Eklenenler:** ${result.success.join(', ')}\n`;
            if (result.alreadyIn.length > 0) reply += `${config.emojis.info} **Zaten Ekipte:** ${result.alreadyIn.join(', ')}\n`;
            if (result.failed.length > 0) reply += `${config.emojis.reject} **Başarısız:** ${result.failed.join(', ')}`;

            await interaction.editReply({ content: reply || 'İşlem tamamlandı ancak sonuç yok.' });
        }

        // 8. İSİM ONAY SİSTEMİ BUTONLARI
        else if (interaction.isButton() && (interaction.customId.startsWith('name_approve') || interaction.customId.startsWith('name_reject'))) {
            const action = interaction.customId;

            // ÖZEL DURUM: CUSTOM RED (MODAL)
            // deferUpdate yaparsan modal gösteremezsin. O yüzden bunu en başa alıyoruz.
            if (action === 'name_reject_custom') {
                const modal = new ModalBuilder()
                    .setCustomId('name_reject_custom_modal')
                    .setTitle('Red Sebebi Belirtin');

                const reasonInput = new TextInputBuilder()
                    .setCustomId('reject_reason')
                    .setLabel('Red Sebebi')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true);

                const row = new ActionRowBuilder().addComponents(reasonInput);
                modal.addComponents(row);
                await interaction.showModal(modal);
                return;
            }

            try {
                await interaction.deferUpdate();

                // YETKİ KONTROLÜ
                const staffRole = config.roles?.registerStaffRole || config.moderation?.whitelistRole; // Yedekli kontrol
                if (staffRole) {
                    if (!interaction.member.roles.cache.has(staffRole) && !interaction.member.permissions.has(PermissionsBitField.Flags.Administrator) && !hasMasterRole) {
                        return interaction.followUp({ content: `${config.emojis.reject} Bu işlemi yapmak için yetkiniz yok.`, ephemeral: true });
                    }
                }

                const message = interaction.message;
                const embed = message.embeds[0];

                if (!embed || !embed.fields || embed.fields.length < 2) {
                    return interaction.followUp({ content: `${config.emojis.reject} Embed verisi bozuk.`, ephemeral: true });
                }

                // Verileri çek
                const userId = embed.fields[0].value;
                // Field value genelde düz text ama bazen mention olabilir, temizleyelim
                const cleanUserId = userId.replace(/[^0-9]/g, '');

                const requestedName = embed.fields[1].value.replace(/`/g, '');

                const footerText = embed.footer?.text || '';
                const msgIdMatch = footerText.match(/MsgID:(\d+)/);
                const originalMsgId = msgIdMatch ? msgIdMatch[1] : null;

                const targetMember = await interaction.guild.members.fetch(cleanUserId).catch(() => null);

                // Orijinal mesaja tepki ekleme fonksiyonu
                const addReactionToOriginal = async (emoji) => {
                    if (originalMsgId) {
                        try {
                            const originalMsg = await interaction.channel.messages.fetch(originalMsgId);
                            if (originalMsg) await originalMsg.react(emoji);
                        } catch (e) { }
                    }
                };

                // --- ONAY ---
                if (action === 'name_approve') {
                    if (targetMember) {
                        // 1. İsim Değiştir
                        await targetMember.setNickname(requestedName).catch(err => console.error(`İsim değiştirme hatası: ${err.message}`));

                        // 2. Rolleri Ayarla (Approved Ver, Kayıtsız Al)
                        const approvedRole = config.roles?.approvedRole;
                        const unregisteredRole = config.roles?.unregisteredRole;

                        if (approvedRole && !targetMember.roles.cache.has(approvedRole)) {
                            await targetMember.roles.add(approvedRole).catch(() => { });
                        }
                        if (unregisteredRole && targetMember.roles.cache.has(unregisteredRole)) {
                            await targetMember.roles.remove(unregisteredRole).catch(() => { });
                        }
                    }

                    await addReactionToOriginal(config.emojis.confirm);
                    await message.delete();
                    await interaction.channel.send(`${interaction.user} Tarafından **${requestedName}** İsmi Onaylandı. (<@${cleanUserId}>) ${config.emojis.confirm}`);

                    // LOG
                    Logger.log(interaction.guild, 'nameChange', {
                        color: config.colors.success,
                        title: 'İsim Onaylandı',
                        description: `${interaction.user} tarafından <@${cleanUserId}> kullanıcısının ismi onaylandı.`,
                        fields: [
                            { name: 'Kullanıcı', value: `<@${cleanUserId}>`, inline: true },
                            { name: 'Yeni İsim', value: `\`${requestedName}\``, inline: true }
                        ]
                    });
                }

                // --- RED (DİĞER SEBEPLER) ---
                else if (action.startsWith('name_reject_')) {
                    let reason = 'Belirtilmedi';
                    if (action === 'name_reject_inappropriate') reason = 'Uygunsuz İsim';
                    else if (action === 'name_reject_famous') reason = 'Ünlü İsmi';
                    else if (action === 'name_reject_blacklist') reason = 'Blacklist İsim';

                    await addReactionToOriginal(config.emojis.reject);
                    await message.delete();
                    await interaction.channel.send(`${interaction.user} Tarafından **İsminiz Reddedildi.** ${config.emojis.reject} \`Sebep: ${reason} - Lütfen Tekrar Deneyiniz.\`${config.emojis.cooldown}`);

                    // LOG
                    Logger.log(interaction.guild, 'nameChange', {
                        color: config.colors.error,
                        title: 'İsim Reddedildi',
                        description: `${interaction.user} tarafından <@${cleanUserId}> kullanıcısının isim talebi reddedildi.`,
                        fields: [
                            { name: 'Kullanıcı', value: `<@${cleanUserId}>`, inline: true },
                            { name: 'İstenen İsim', value: `\`${requestedName}\``, inline: true },
                            { name: 'Sebep', value: reason, inline: true }
                        ]
                    });
                }

            } catch (error) {
                console.error('İsim onaylama hatası:', error);
                // Eğer hata olursa ve mesaj silinmemişse kullanıcıya bildir
                if (!interaction.deferred) {
                    await interaction.reply({ content: `${config.emojis.reject} İşlem sırasında bir hata oluştu.`, ephemeral: true });
                }
            }
        }

        // B) Özel Sebep Modal Submit
        else if (interaction.isModalSubmit() && interaction.customId === 'name_reject_custom_modal') {
            const reason = interaction.fields.getTextInputValue('reject_reason');
            const message = interaction.message;
            const embed = message.embeds[0];
            const userId = embed.fields[0].value;
            // Field 1: İstediği İsim
            const requestedName = embed.fields[1].value.replace(/`/g, '');
            const targetUser = await interaction.guild.members.fetch(userId).catch(() => null);

            // Mesaj ID'sini Çek
            const footerText = embed.footer?.text || '';
            const msgIdMatch = footerText.match(/MsgID:(\d+)/);
            const originalMsgId = msgIdMatch ? msgIdMatch[1] : null;

            // Reaction Ekle
            if (originalMsgId) {
                try {
                    const originalMsg = await interaction.channel.messages.fetch(originalMsgId);
                    if (originalMsg) await originalMsg.react(config.emojis.reject);
                } catch (e) { }
            }

            const replyMessage = `${interaction.user} Tarafından **İsminiz Reddedildi.** ${config.emojis.reject} \`Sebep: ${reason} - Lütfen Tekrar Deneyiniz. ${config.emojis.cooldown}\``;

            // Embed Mesajını SİL
            try {
                await interaction.message.delete(); // Modal'dan gelen message referansını siler
            } catch (err) {
                // Modal reply'i beklendiği için, eğer silersek reply atamayız. 
                // Ancak update veya reply yapmak zorundayız.
                // interaction.message.delete() modal contextinde çalışmayabilir veya hata verebilir, 
                // çünkü Discord modal submit sonrası bir cevap bekler.
                // En temizi: interaction.update({ content: '...', components: [], embeds: [] }) diyip sonra silmek veya deferUpdate.
            }

            // Modal submit sonrası interaction'ı sonlandırmamız lazım.
            // Mesajı sildiğimiz için `deferUpdate` veya `update` kullanamayabiliriz eğer mesaj yoksa.
            // Ama flow gereği: Botun attığı embed silinecek.
            // Şöyle yapalım: önce replyMessage'ı atalım, sonra orijinal mesajı silelim (veya tam tersi).

            // NOT: Modal submit'te interaction.message o butona basılan mesajdır.

            await interaction.deferUpdate(); // İşlemi onayla ama bir şey yapma
            await message.delete().catch(() => { }); // Mesajı sil
            await interaction.channel.send({ content: replyMessage }); // Yeni mesajı at

            // LOG: İSİM ONAY RED (ÖZEL SEBEP)
            Logger.log(interaction.guild, 'nameChange', {
                color: config.colors.error,
                title: 'İsim Reddedildi',
                description: `${interaction.user} tarafından <@${userId}> kullanıcısının isim talebi reddedildi.`,
                fields: [
                    { name: 'Kullanıcı', value: `<@${userId}>`, inline: true },
                    { name: 'İstenen İsim', value: `\`${requestedName}\``, inline: true },
                    { name: 'Sebep', value: reason, inline: true }
                ]
            });
        }


        // 9. ÇEKİLİŞ (GIVEAWAY) BUTON HANDLER
        else if (interaction.isButton() && interaction.customId.startsWith('giveaway_join_')) {
            const giveawayId = interaction.customId.replace('giveaway_join_', '');

            try {
                const giveaway = await Giveaway.findOne({ messageId: giveawayId });
                if (!giveaway) {
                    return interaction.reply({ content: `${config.emojis.error} Bu çekiliş bulunamadı veya silinmiş.`, ephemeral: true });
                }

                if (giveaway.ended) {
                    return interaction.reply({ content: `${config.emojis.warning} Bu çekiliş sona ermiş.`, ephemeral: true });
                }

                if (giveaway.participants.includes(interaction.user.id)) {
                    // Kullanıcı zaten katılmış, çıkmak ister mi?
                    giveaway.participants = giveaway.participants.filter(id => id !== interaction.user.id);
                    await giveaway.save();
                    return interaction.reply({ content: `${config.emojis.info} Çekilişten ayrıldınız.`, ephemeral: true });
                } else {
                    giveaway.participants.push(interaction.user.id);
                    await giveaway.save();
                    return interaction.reply({ content: `${config.emojis.confirm} Çekilişe başarıyla katıldınız! (${giveaway.prize})`, ephemeral: true });
                }

                // Opsiyonel: Katılımcı sayısını butonda güncellemek istersek buradan mesajı editleriz.
                // Ancak rate limit yememek için bunu her tıklamada yapmamak daha iyi.

            } catch (error) {
                console.error('Giveaway Join Error:', error);
                interaction.reply({ content: 'Bir hata oluştu.', ephemeral: true });
            }
        }

        // 10. ÇEKİLİŞ (GIVEAWAY) MODAL HANDLERS
        // Giveaway Start
        else if (interaction.isModalSubmit() && interaction.customId === 'giveaway_start_modal') {
            const prize = interaction.fields.getTextInputValue('prize');
            const durationRaw = interaction.fields.getTextInputValue('duration');
            const winnersRaw = interaction.fields.getTextInputValue('winners');

            const duration = ms(durationRaw);
            const winnerCount = parseInt(winnersRaw);

            if (!duration || isNaN(duration)) {
                return interaction.reply({ content: `${config.emojis.reject} Geçersiz süre formatı! (Örn: 1h, 1d, 30m)`, ephemeral: true });
            }
            if (isNaN(winnerCount) || winnerCount < 1) {
                return interaction.reply({ content: `${config.emojis.reject} Kazanan sayısı en az 1 olmalıdır.`, ephemeral: true });
            }

            try {
                const endAt = Date.now() + duration;

                const embed = new EmbedBuilder()
                    .setTitle(`${config.emojis.gift} Çekiliş: ${prize}`)
                    .setDescription(`Katılmak için aşağıdaki butona tıkla!\n\n${config.emojis.time || '⏰'} Süre: <t:${Math.floor(endAt / 1000)}:R>\n${config.emojis.member || '👥'} Kazanan Sayısı: ${winnerCount}\n${config.emojis.moderator || '👑'} Başlatan: ${interaction.user}`)
                    .setColor(config.colors.primary || '#5865F2')
                    .setFooter({ text: `Bitiş: ${new Date(endAt).toLocaleString()}` })
                    .setTimestamp(endAt);

                const joinButton = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('giveaway_join_temp') // Mesaj atıldıktan sonra ID ile güncelleyeceğiz
                        .setLabel('Çekilişe Katıl')
                        .setStyle(ButtonStyle.Success)
                        .setEmoji('🎉')
                );

                const message = await interaction.channel.send({ embeds: [embed], components: [joinButton] });

                // Veritabanına Kaydet
                const newGiveaway = new Giveaway({
                    guildId: interaction.guild.id,
                    channelId: interaction.channel.id,
                    messageId: message.id,
                    hostId: interaction.user.id,
                    prize: prize,
                    winnerCount: winnerCount,
                    endAt: new Date(endAt),
                    ended: false,
                    participants: []
                });

                await newGiveaway.save();

                // Butonun Custom ID'sini güncelle (Mesaj ID'sini içerir)
                const updatedRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`giveaway_join_${message.id}`)
                        .setLabel('Çekilişe Katıl')
                        .setStyle(ButtonStyle.Success)
                        .setEmoji('🎉')
                );

                await message.edit({ components: [updatedRow] });

                // Loop/Timer Sistemi için Not:
                // Şu an sadece veritabanına kaydettik. Botun restart olması durumunda bile süresi bitenleri kontrol edecek
                // bir mekanizmaya ihtiyaç var (örn: ready.js içinde setInterval).
                // Ancak "modal hatası" çözümü için bu yeterli, başlattık ve veri oluştu.

                await interaction.reply({ content: `${config.emojis.confirm} Çekiliş başarıyla başlatıldı!`, ephemeral: true });

            } catch (error) {
                console.error('Giveaway Start Error:', error);
                await interaction.reply({ content: 'Çekiliş başlatılırken bir hata oluştu.', ephemeral: true });
            }
        }

        // Giveaway End
        else if (interaction.isModalSubmit() && interaction.customId === 'giveaway_end_modal') {
            const messageId = interaction.fields.getTextInputValue('message_id');
            // ... (End logic here similar to start but finding and finishing)
            try {
                const giveaway = await Giveaway.findOne({ messageId: messageId });
                if (!giveaway) return interaction.reply({ content: 'Çekiliş bulunamadı.', ephemeral: true });
                if (giveaway.ended) return interaction.reply({ content: 'Çekiliş zaten bitmiş.', ephemeral: true });

                // Bitiş Fonksiyonunu Çağır (Burada inline yazıyorum)
                // Kazananları seç
                const participants = giveaway.participants;
                const winnerCount = giveaway.winnerCount;
                const winners = [];

                if (participants.length > 0) {
                    for (let i = 0; i < winnerCount; i++) {
                        if (participants.length === 0) break;
                        const randomIndex = Math.floor(Math.random() * participants.length);
                        winners.push(participants[randomIndex]);
                        participants.splice(randomIndex, 1); // Aynı kişi iki kere çıkmasın
                    }
                }

                giveaway.ended = true;
                giveaway.winners = winners;
                giveaway.endAt = Date.now(); // Erken bitirildiği için
                await giveaway.save();

                // Mesajı Güncelle
                try {
                    const channel = await interaction.guild.channels.fetch(giveaway.channelId);
                    const message = await channel.messages.fetch(giveaway.messageId);

                    const embed = EmbedBuilder.from(message.embeds[0]);
                    embed.setTitle(`${config.emojis.gift} Çekiliş Sona Erdi: ${giveaway.prize}`);
                    embed.setColor('#36393F'); // Gri

                    let description = `**Kazananlar:**\n`;
                    if (winners.length > 0) {
                        description += winners.map(w => `<@${w}>`).join(', ');
                    } else {
                        description += 'Katılım yetersiz olduğu için kazanan yok.';
                    }
                    description += `\n\n${config.emojis.moderator} Bitiren: ${interaction.user}`;

                    embed.setDescription(description);

                    // Butonu disabled yap
                    const row = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId('giveaway_ended')
                            .setLabel('Sona Erdi')
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(true)
                            .setEmoji('🏁')
                    );

                    await message.edit({ embeds: [embed], components: [row] });

                    if (winners.length > 0) {
                        await channel.send(`${config.emojis.gift} Tebrikler ${winners.map(w => `<@${w}>`).join(', ')}! **${giveaway.prize}** kazandınız!`);
                    }

                } catch (e) { console.error('Giveaway Message Edit Error:', e); }

                await interaction.reply({ content: 'Çekiliş başarıyla sonlandırıldı.', ephemeral: true });

            } catch (error) {
                console.error('Giveaway End Error:', error);
                interaction.reply({ content: 'Hata oluştu.', ephemeral: true });
            }
        }

        // Giveaway Reroll
        else if (interaction.isModalSubmit() && interaction.customId === 'giveaway_reroll_modal') {
            const messageId = interaction.fields.getTextInputValue('message_id');
            try {
                const giveaway = await Giveaway.findOne({ messageId: messageId });
                if (!giveaway || !giveaway.ended) return interaction.reply({ content: 'Geçersiz veya bitmemiş çekiliş ID.', ephemeral: true });

                if (giveaway.participants.length === 0) return interaction.reply({ content: 'Katılımcı olmadığı için reroll yapılamaz.', ephemeral: true });

                const randomIndex = Math.floor(Math.random() * giveaway.participants.length);
                const newWinner = giveaway.participants[randomIndex];

                await interaction.channel.send(`🎉 Yeni Kazanan: <@${newWinner}>! (**${giveaway.prize}**)`);
                await interaction.reply({ content: 'Reroll yapıldı.', ephemeral: true });

            } catch (error) {
                interaction.reply({ content: 'Hata oluştu.', ephemeral: true });
            }
        }
    }
};
