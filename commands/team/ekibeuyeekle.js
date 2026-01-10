const { SlashCommandBuilder } = require('discord.js');
const Team = require('../../models/team');
const config = require('../../config');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekibeüyeekle')
        .setDescription('Ekibe üye ekler')
        .addStringOption(option =>
            option.setName('ekip')
                .setDescription('Ekip adı')
                .setRequired(true)
                .setAutocomplete(true))
        .addUserOption(option =>
            option.setName('üye')
                .setDescription('Eklenecek üye (Tekli)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('toplu_idler')
                .setDescription('Birden fazla ID (Boşluk veya virgülle ayırın)')
                .setRequired(false)),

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
        const singleUser = interaction.options.getUser('üye');
        const bulkIds = interaction.options.getString('toplu_idler');

        if (!singleUser && !bulkIds) {
            return interaction.editReply({ content: `${config.emojis.reject} Lütfen en az bir üye seçin veya ID listesi girin.` });
        }

        const team = await Team.findOne({ guildId: interaction.guild.id, teamName });
        if (!team) {
            return interaction.editReply({ content: `${config.emojis.reject} "${teamName}" adında bir ekip bulunamadı.` });
        }

        const targetIds = new Set();
        if (singleUser) targetIds.add(singleUser.id);
        if (bulkIds) {
            // ID'leri ayır (boşluk, virgül veya yeni satır ile)
            const ids = bulkIds.split(/[,\s]+/).filter(id => /^\d{17,19}$/.test(id));
            ids.forEach(id => targetIds.add(id));
        }

        if (targetIds.size === 0) {
            return interaction.editReply({ content: `${config.emojis.reject} Geçerli bir kullanıcı ID\\'si bulunamadı.` });
        }

        const result = {
            success: [],
            failed: [],
            alreadyIn: []
        };

        for (const userId of targetIds) {
            // Zaten üye mi?
            if (team.members.includes(userId)) {
                result.alreadyIn.push(userId);
                continue;
            }

            try {
                const member = await interaction.guild.members.fetch(userId).catch(() => null);
                if (!member) {
                    result.failed.push(`${userId} (Sunucuda yok)`);
                    continue;
                }

                // Database'e ekle
                team.members.push(userId);

                // Ekip rolünü ver
                if (team.roleId) {
                    await member.roles.add(team.roleId).catch(() => {
                        result.failed.push(`${userId} (Rol verilemedi)`);
                    });
                }

                result.success.push(`<@${userId}>`);

            } catch (error) {
                console.error(`Üye ekleme hatası (${userId}):`, error);
                result.failed.push(userId);
            }
        }

        // Değişiklik varsa kaydet
        if (result.success.length > 0) {
            await team.save();
        }

        // Sonuç Mesajı
        let replyMsg = `📊 **İşlem Özeti**\n`;
        if (result.success.length > 0) replyMsg += `${config.emojis.confirm} **Eklenenler:** ${result.success.join(', ')}\n`;
        if (result.alreadyIn.length > 0) replyMsg += `${config.emojis.info} **Zaten Ekipte:** ${result.alreadyIn.map(id => `<@${id}>`).join(', ')}\n`;
        if (result.failed.length > 0) replyMsg += `${config.emojis.reject} **Başarısız:** ${result.failed.join(', ')}\n`;

        // Mesaj çok uzunsa böl
        if (replyMsg.length > 1900) {
            const buffer = Buffer.from(replyMsg, 'utf-8');
            await interaction.editReply({ content: `${config.emojis.confirm} İşlem tamamlandı. Detaylar dosyada.`, files: [{ attachment: buffer, name: 'sonuc.txt' }] });
        } else {
            await interaction.editReply({ content: replyMsg });
        }

        if (result.success.length > 0) {
            Logger.log(interaction.guild, 'team', {
                color: config.colors.info,
                title: 'Ekibe Üye Eklendi',
                description: `${interaction.user} tarafından **${result.success.length}** kişi **${teamName}** ekibine eklendi. `,
                fields: [
                    { name: 'Eklenenler', value: result.success.join(', ').substring(0, 1024), inline: false }
                ]
            });
        }
    }
};

