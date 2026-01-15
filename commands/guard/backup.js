const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const Backup = require('../../models/backup');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('backup')
        .setDescription('Sunucu yedeği işlemleri')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('create')
                .setDescription('Sunucu yedeği alır'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('load')
                .setDescription('Yedek yükler')
                .addStringOption(option =>
                    option.setName('id')
                        .setDescription('Yedek ID (Opsiyonel)')
                        .setRequired(false))),

    async execute(interaction) {
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({ content: '❌ Bu komutu sadece bot sahipleri kullanabilir.', flags: MessageFlags.Ephemeral });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'create') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            try {
                await this.createBackup(interaction.guild, 'manual');
                await interaction.editReply({ content: '✅ Sunucu yedeği başarıyla alındı.' });
            } catch (error) {
                console.error('Backup error:', error);
                await interaction.editReply({ content: '❌ Yedek alma sırasında hata oluştu.' });
            }
        } else if (subcommand === 'load') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const backupId = interaction.options.getString('id');
            try {
                await this.loadBackup(interaction, backupId);
            } catch (error) {
                console.error('Backup load error:', error);
                await interaction.editReply({ content: `❌ Yedek yükleme sırasında hata oluştu: ${error.message}` });
            }
        }
    },

    async createBackup(guild, type = 'auto') {
        const roles = guild.roles.cache.map(role => ({
            id: role.id,
            name: role.name,
            color: role.color,
            hoist: role.hoist,
            permissions: role.permissions.bitfield.toString(),
            position: role.position,
            mentionable: role.mentionable,
            isEveryone: role.id === guild.id,
            managed: role.managed
        }));

        const channels = guild.channels.cache.map(channel => ({
            id: channel.id,
            name: channel.name,
            type: channel.type,
            parentId: channel.parentId,
            permissionOverwrites: channel.permissionOverwrites.cache.map(perm => ({
                id: perm.id,
                type: perm.type,
                allow: perm.allow.bitfield.toString(),
                deny: perm.deny.bitfield.toString()
            })),
            rateLimitPerUser: channel.rateLimitPerUser,
            topic: channel.topic,
            position: channel.position
        }));

        const members = await guild.members.fetch();
        const memberData = members.map(member => ({
            id: member.id,
            roles: member.roles.cache.map(r => r.id).filter(id => id !== guild.id)
        }));

        const backup = new Backup({
            guildId: guild.id,
            botId: guild.client.user.id,
            type: type,
            data: {
                roles,
                channels,
                members: memberData
            }
        });

        await backup.save();
        console.log(`[Backup] ${type} backup created for guild ${guild.name}`);

        if (type === 'auto') {
            const backups = await Backup.find({ guildId: guild.id, botId: guild.client.user.id, type: 'auto' }).sort({ timestamp: -1 });
            if (backups.length > 5) {
                const toDelete = backups.slice(5);
                for (const b of toDelete) {
                    await Backup.findByIdAndDelete(b._id);
                }
            }
        }
    },

    async loadBackup(interaction, backupId) {
        const guild = interaction.guild;
        let backup;

        if (backupId) {
            // ID ile ararken de botId kontrolü yapmak güvenlik için iyidir ama şart değildir. 
            // Ancak kullanıcının diğer botun yedeğini ID ile zorla yüklemesini engellemek için ekliyoruz.
            backup = await Backup.findOne({ _id: backupId, botId: guild.client.user.id });
        } else {
            backup = await Backup.findOne({ guildId: guild.id, botId: guild.client.user.id, type: 'manual' }).sort({ timestamp: -1 });
        }

        if (!backup) {
            return interaction.editReply({ content: '❌ Belirtilen kriterlere uygun yedek bulunamadı.' });
        }

        await interaction.editReply({ content: '⏳ Yedek yükleniyor... Bu işlem biraz zaman alabilir.' });

        const roleMap = new Map();
        const categoryMap = new Map();

        // --- ROLLER ---
        const ClientManager = require('../../utils/clientManager');

        // --- ROLLER (DISTRIBUTED) ---
        // Rolleri, mevcut client sayısına göre bölüyoruz.
        const sortedRoles = backup.data.roles.sort((a, b) => b.position - a.position);

        // İş dağılımını hazırla
        const workload = ClientManager.distributeWorkload(sortedRoles);

        console.log(`[Backup] Roller ${workload.length} farklı client tarafından işlenecek.`);

        // Her client kendi listesini işler (Promise.all ile paralel)
        await Promise.all(workload.map(async (task) => {
            const { client: workerClient, items: roleChunk } = task;
            if (!roleChunk || roleChunk.length === 0) return;

            // Worker client için guild instance'ı al
            const workerGuild = await workerClient.guilds.fetch(guild.id).catch(() => null);
            if (!workerGuild) {
                console.log(`[Backup] Worker ${workerClient.user.tag} sunucuda olmadığı için atlandı.`);
                return;
            }

            for (const roleData of roleChunk) {
                // @everyone
                if (roleData.id === guild.id || roleData.isEveryone) {
                    const everyoneRole = workerGuild.roles.everyone;
                    try {
                        await everyoneRole.setPermissions(BigInt(roleData.permissions));
                    } catch (e) {
                        console.log(`[Backup] Everyone rolü yetkileri ayarlanamadı: ${e.message}`);
                    }
                    roleMap.set(roleData.id, everyoneRole.id);
                    continue;
                }

                // Managed roller (Bot rolleri vs) atla
                if (roleData.managed) {
                    // Managed rol ID değiştiremeyiz, sadece map'e eklemeye çalışırız
                    const existingManaged = workerGuild.roles.cache.get(roleData.id);
                    if (existingManaged) roleMap.set(roleData.id, existingManaged.id);
                    continue;
                }

                // 1. Rolü ID ile bulmaya çalış
                let candidateRole = workerGuild.roles.cache.get(roleData.id);

                // 2. ID ile bulunamazsa, İsim ile bulmaya çalış
                if (!candidateRole) {
                    candidateRole = workerGuild.roles.cache.find(r => r.name === roleData.name && !r.managed);
                }

                if (candidateRole) {
                    // Rol bulundu
                    const currentPerms = candidateRole.permissions.bitfield;
                    const targetPerms = BigInt(roleData.permissions);

                    if (currentPerms === targetPerms) {
                        // Yetkiler aynı, sadece güncelle
                        if (candidateRole.editable) {
                            try {
                                await candidateRole.edit({
                                    name: roleData.name,
                                    color: roleData.color,
                                    hoist: roleData.hoist,
                                    mentionable: roleData.mentionable,
                                    position: roleData.position
                                });
                            } catch (e) { }
                        }
                        roleMap.set(roleData.id, candidateRole.id);
                    } else {
                        // Yetkiler farklı, sil ve yeniden oluştur (Worker bunu güvenle yapabilir)
                        // Üye transferi için üyeleri çek
                        /* Not: Worker botlar member fetch yetkisine sahip olmalı. */
                        /* Şimdilik basitçe silip oluşturuyoruz, üyeler bir sonraki adımda işlenecek */

                        // Eski Rolü Sil
                        if (candidateRole.editable) {
                            try {
                                await candidateRole.delete('Backup restore: Permission mismatch cleanup');
                            } catch (e) { console.log(`[Worker] Rol silme hatası: ${e.message}`); }
                        }

                        // Yeni Rol Oluştur
                        try {
                            const newRole = await workerGuild.roles.create({
                                name: roleData.name,
                                color: roleData.color,
                                permissions: BigInt(roleData.permissions),
                                hoist: roleData.hoist,
                                mentionable: roleData.mentionable,
                                position: roleData.position
                            });
                            roleMap.set(roleData.id, newRole.id);
                        } catch (e) {
                            console.log(`[Worker] Rol recreate hatası (${roleData.name}): ${e.message}`);
                            // Fallback to original ID just in case
                            roleMap.set(roleData.id, roleData.id);
                        }
                    }

                } else {
                    // Rol yok, oluştur
                    try {
                        const newRole = await workerGuild.roles.create({
                            name: roleData.name,
                            color: roleData.color,
                            permissions: BigInt(roleData.permissions),
                            hoist: roleData.hoist,
                            mentionable: roleData.mentionable,
                            position: roleData.position
                        });
                        roleMap.set(roleData.id, newRole.id);
                    } catch (e) {
                        console.log(`[Worker] Rol oluşturulamadı (${roleData.name}): ${e.message}`);
                    }
                }
            }
        }));


        // --- KANALLAR ---
        const getOverwrites = (overwrites) => {
            return overwrites
                .map(perm => {
                    const newId = roleMap.get(perm.id) || perm.id; // Rol ID mapping
                    // Eğer type Rol ise ve map'de yoksa, ve sunucuda da yoksa, geçersizdir.
                    if (perm.type === 0 && !roleMap.has(perm.id) && !guild.roles.cache.has(perm.id)) {
                        return null;
                    }

                    return {
                        id: newId,
                        type: perm.type,
                        allow: BigInt(perm.allow),
                        deny: BigInt(perm.deny)
                    };
                })
                .filter(o => o !== null);
        };

        const categories = backup.data.channels.filter(c => c.type === 4).sort((a, b) => a.position - b.position);
        const otherChannels = backup.data.channels.filter(c => c.type !== 4).sort((a, b) => a.position - b.position);

        // Kategoriler
        for (const catData of categories) {
            let channel = guild.channels.cache.get(catData.id);
            if (channel) {
                // Varolanı güncellemek yerine sadece izinleri vs. kontrol edebiliriz
                // Ancak kategori yapısını korumak için, eğer silindiyse oluşturuyoruz.
                // Varolan kanalları çok ellememek daha güvenli olabilir, ama tam backup dönüşü için edit iyidir.
                // Şimdilik sadece permission sync yapalım veya basit edit.
                categoryMap.set(catData.id, channel.id);
            } else {
                try {
                    channel = await guild.channels.create({
                        name: catData.name,
                        type: 4,
                        permissionOverwrites: getOverwrites(catData.permissionOverwrites),
                        position: catData.position
                    });
                    categoryMap.set(catData.id, channel.id);
                } catch (e) {
                    console.log(`[Backup] Kategori hatası: ${e.message}`);
                }
            }
        }

        // Diğer Kanallar
        for (const chanData of otherChannels) {
            let channel = guild.channels.cache.get(chanData.id);
            const parentId = chanData.parentId ? categoryMap.get(chanData.parentId) : null;

            if (channel) {
                // Kanal varsa pozisyon ve parent güncelle
                try {
                    if (channel.parentId !== parentId && parentId) {
                        await channel.setParent(parentId, { lockPermissions: false });
                    }
                    if (chanData.position !== undefined && channel.position !== chanData.position) {
                        await channel.setPosition(chanData.position);
                    }
                } catch (e) { }
            } else {
                try {
                    await guild.channels.create({
                        name: chanData.name,
                        type: chanData.type,
                        topic: chanData.topic,
                        parent: parentId,
                        permissionOverwrites: getOverwrites(chanData.permissionOverwrites),
                        position: chanData.position
                    });
                } catch (e) {
                    console.log(`[Backup] Kanal oluşturma hatası (${chanData.name}): ${e.message}`);
                }
            }
        }

        // --- ÜYELER --- 
        // Üye rolleri geri yükleme (isteğe bağlı ama members array varsa yapalım)
        if (backup.data.members) {
            for (const memberData of backup.data.members) {
                const member = await guild.members.fetch(memberData.id).catch(() => null);
                if (member) {
                    const rolesToAdd = memberData.roles
                        .map(oldRoleId => roleMap.get(oldRoleId))
                        .filter(newId => newId && guild.roles.cache.has(newId)); // Geçerli bir rol ID'si mi?

                    if (rolesToAdd.length > 0) {
                        try {
                            // Botun verebileceği rolleri filtrele (managed olmayan, botun rolünden düşük)
                            const botHighest = guild.members.me.roles.highest.position;
                            const safeRoles = rolesToAdd.filter(rid => {
                                const r = guild.roles.cache.get(rid);
                                return r && !r.managed && r.position < botHighest;
                            });

                            if (safeRoles.length > 0) await member.roles.add(safeRoles);
                        } catch (e) {
                            // Sessiz geç, çok spam olmasın
                        }
                    }
                }
            }
        }

        await interaction.editReply({ content: '✅ Yedek yükleme işlemi tamamlandı!' });
    }
};
