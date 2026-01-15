const { SlashCommandBuilder, ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Team = require('../../models/team');
const config = require('../../config');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekipekle')
        .setDescription('Yeni bir ekip veya işletme oluşturur')
        .addStringOption(option =>
            option.setName('isim')
                .setDescription('Oluşum adı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('tur')
                .setDescription('Oluşum türü')
                .setRequired(true)
                .addChoices(
                    { name: 'Oluşum', value: 'olusum' },
                    { name: 'İşletme', value: 'isletme' },
                    { name: 'Donate İşletme', value: 'donate' }
                )),

    async execute(interaction) {
        await interaction.deferReply();

        // Yetki kontrolü
        if (config.team && config.team.staffRole) {
            const allowedRoles = Array.isArray(config.team.staffRole)
                ? config.team.staffRole
                : [config.team.staffRole];

            const hasPermission =
                allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
                config.guard.botOwnerIds.includes(interaction.user.id) ||
                (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
                (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

            if (!hasPermission) {
                return interaction.editReply({ content: `${config.emojis.reject} Bu komutu kullanmak için yetkiniz yok.` });
            }
        }

        const teamName = interaction.options.getString('isim');
        const teamTypeKey = interaction.options.getString('tur');

        const typeConfig = config.team.types[teamTypeKey];
        if (!typeConfig) {
            return interaction.editReply({ content: `${config.emojis.reject} Geçersiz oluşum türü yapılandırması.` });
        }

        // 1. LIMIT KONTROLÜ
        if (typeConfig.limit) {
            const currentCount = await Team.countDocuments({
                guildId: interaction.guild.id,
                type: teamTypeKey
            });

            if (currentCount >= typeConfig.limit) {
                return interaction.editReply({
                    content: `${config.emojis.reject} **${typeConfig.label}** türünde maksimum ekip sınırına (${typeConfig.limit}) ulaşıldı.`
                });
            }
        }

        // Aynı isimde ekip var mı kontrol et
        const existingTeam = await Team.findOne({
            guildId: interaction.guild.id,
            teamName: teamName.toLowerCase()
        });

        if (existingTeam) {
            return interaction.editReply({ content: `${config.emojis.reject} "${teamName}" adında bir oluşum zaten mevcut.` });
        }

        try {
            // 2. KATEGORİ AYARLAMA (Bul veya Oluştur)
            let parentId = typeConfig.categoryId;
            let category = interaction.guild.channels.cache.get(parentId);

            // ID ile bulunamadıysa isimle ara veya oluştur
            if (!category && typeConfig.categoryName) {
                // İsimle ara
                category = interaction.guild.channels.cache.find(c =>
                    c.type === ChannelType.GuildCategory &&
                    c.name.toLowerCase() === typeConfig.categoryName.toLowerCase()
                );

                // Hala yoksa ve categoryName tanımlıysa oluştur
                if (!category) {
                    category = await interaction.guild.channels.create({
                        name: typeConfig.categoryName,
                        type: ChannelType.GuildCategory
                    });
                    console.log(`[TEAM] Yeni kategori oluşturuldu: ${category.name}`);
                }

                parentId = category.id;
            }

            // 3. ROL POZİSYONU HESAPLAMA (Türe Özel Anchors)
            // Her türün kendi anchors ayarı var (config.team.types[key].anchors)
            const anchors = typeConfig.anchors;
            let bottomAnchorId = anchors ? anchors.bottom : null;

            if (!bottomAnchorId) {
                console.warn(`[TEAM] ${teamTypeKey} türü için alt sınır rolü (anchors.bottom) tanımlanmamış.`);
            }

            const bottomRole = bottomAnchorId ? interaction.guild.roles.cache.get(bottomAnchorId) : null;

            let newRolePosition = 0;
            if (bottomRole) {
                newRolePosition = bottomRole.position + 1;
            } else {
                console.warn(`[TEAM] ${teamTypeKey} türü için alt sınır rolü bulunamadı, varsayılan pozisyon kullanılıyor.`);
            }

            // Ekip rolü oluştur
            const teamRole = await interaction.guild.roles.create({
                name: teamName,
                color: typeConfig.color,
                reason: `${typeConfig.label} oluşturuldu: ${teamName}`,
                position: newRolePosition
            });

            // Eğer oluştururken pozisyon tutmazsa, tekrar set edelim
            if (bottomRole && teamRole.position <= bottomRole.position) {
                await teamRole.setPosition(bottomRole.position + 1).catch(e => console.error('Rol taşıma hatası:', e));
            }

            // Kanal oluştur
            const prefix = typeConfig.channelPrefix || '';
            const channelName = `${prefix}${teamName}`;

            const channel = await interaction.guild.channels.create({
                name: channelName,
                type: ChannelType.GuildText,
                parent: parentId,
                permissionOverwrites: [
                    {
                        id: interaction.guild.id,
                        deny: [PermissionFlagsBits.ViewChannel]
                    },
                    {
                        id: teamRole.id,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                    },
                    // Yetkili Rolü Erişimi
                    ...(config.team && config.team.staffRole ? (Array.isArray(config.team.staffRole) ? config.team.staffRole : [config.team.staffRole]).map(roleId => ({
                        id: roleId,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                    })) : [])
                ]
            });

            // Database'e kaydet
            const newTeam = new Team({
                guildId: interaction.guild.id,
                teamName: teamName.toLowerCase(),
                channelId: channel.id,
                roleId: teamRole.id,
                createdBy: interaction.user.id,
                members: [],
                type: teamTypeKey
            });
            await newTeam.save();

            // İstatistik Ekle
            const StatsManager = require('../../utils/statsManager');
            StatsManager.addTeamCreation(interaction.user.id, teamName);

            // KONTROL PANELİNİ KANALA GÖNDER
            try {
                const memberList = 'Ekipte henüz üye yok.';

                const controlEmbed = new EmbedBuilder()
                    .setColor(typeConfig.color)
                    .setTitle(`${config.emojis.paper} ${teamName.toUpperCase()} Ekibi`)
                    .setDescription(memberList)
                    .addFields(
                        { name: `${config.emojis.member} Toplam Üye`, value: '0', inline: true },
                        { name: `${config.emojis.link} Kanal`, value: `${channel}`, inline: true },
                        { name: `${config.emojis.shield} Oluşturan`, value: `${interaction.user}`, inline: true }
                    )
                    .setFooter({ text: 'Otomatik Oluşturulan Kontrol Paneli' })
                    .setTimestamp();

                const buttons = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`team_add_member_${newTeam._id}`)
                        .setLabel('Üye Ekle')
                        .setEmoji(config.emojis.member)
                        .setStyle(ButtonStyle.Primary),
                    new ButtonBuilder()
                        .setCustomId(`team_whitelist_all_${newTeam._id}`)
                        .setLabel('Toplu Whitelist')
                        .setEmoji(config.emojis.confirm)
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId(`team_blacklist_all_${newTeam._id}`)
                        .setLabel('Toplu Blacklist')
                        .setEmoji(config.emojis.fire)
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId(`team_remove_perm_${newTeam._id}`)
                        .setLabel('Perm Çek')
                        .setEmoji(config.emojis.warning2)
                        .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                        .setCustomId(`team_delete_${newTeam._id}`)
                        .setLabel('Ekibi Sil')
                        .setEmoji(config.emojis.trash)
                        .setStyle(ButtonStyle.Danger)
                );

                await channel.send({ content: `${interaction.user}`, embeds: [controlEmbed], components: [buttons] });
            } catch (err) {
                console.error('Ekip paneli gönderilemedi:', err);
            }

            await interaction.editReply({
                content: `${config.emojis.confirm} **${teamName}** (${typeConfig.label}) başarıyla oluşturuldu!\n${config.emojis.category} Kategori: ${category ? category.name : (parentId ? 'Mevcut Kategori' : 'Bulunamadı')}\n${config.emojis.link} Kanal: ${channel}\n${config.emojis.role} Rol: ${teamRole}\n${config.emojis.paint} Renk: ${typeConfig.color}`
            });

            Logger.log(interaction.guild, 'team', {
                color: config.colors.success,
                title: 'Yeni Oluşum Açıldı',
                description: `${interaction.user} tarafından yeni bir oluşum açıldı.`,
                fields: [
                    { name: 'İsim', value: teamName, inline: true },
                    { name: 'Tür', value: typeConfig.label, inline: true },
                    { name: 'Kategori', value: category ? category.name : (parentId ? 'ID: ' + parentId : 'Yok'), inline: true },
                    { name: 'Kanal', value: `${channel}`, inline: true },
                    { name: 'Rol', value: `${teamRole}`, inline: true }
                ]
            });

        } catch (error) {
            console.error('Ekip oluşturma hatası:', error);
            await interaction.editReply({
                content: `${config.emojis.reject} Oluşum oluşturulurken bir hata oluştu.`
            });
        }
    }
};
