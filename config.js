require('dotenv').config();

const branding = {
    name: 'OX Roleplay',
    footer: 'OX Roleplay Destek',
    url: 'https://discord.gg/miluwv',
    logCategoryName: '< / OX System Logs / >'
};

module.exports = {
    token: process.env.TOKEN,
    tokens: [
        process.env.TOKEN
    ],
    mongoURI: process.env.MONGO_URI,
    guildId: process.env.GUILD_ID,
    clientId: process.env.CLIENT_ID,
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET,
    updateLogo: './assets/mutluadam.png', // Sadece update duyurusu için


    // Sunucu Markalama (Branding)
    branding: branding,

    // Duyuru Sistemi Ayarları
    announcement: {
        // Bu roldeki herkese DM'den duyuru gider
        staffRoleIds: []

    },

    // Bot Renkleri
    colors: {
        success: '#2ecc71',
        error: '#e74c3c',
        warning: '#f1c40f',
        info: '#3498db',
        primary: '#5865F2'
    },

    // Kanal İsimleri (User Interaction Kanalları)
    channels: {
        nameRequest: '',
        interviewTrigger: '',
        updatesChannelId: ''
    },

    // Ses ve Karşılama Ayarları
    voice: {
        voice247: '',
        voiceGreeting: '',
        // greetingSound ve greetingUserId yerine aşağıdaki listeyi kullanıyoruz:
        protectionSound: './assets/cekmebenioc.mp3', // Bot başka odaya çekilince çalacak ses
        disconnectSound: './assets/ciddiyet.mp3', // Bot odadan atılıp geri girdiğinde çalacak ses
        greetings: []
    },

    // Ticket Ayarları
    ticket: {
        categoryId: '',
        staffRoleId: '',
        guildId: process.env.GUILD_ID,
        titles: {
            main: `${branding.name} Ticket Sistemi`,
            footer: branding.footer
        },
        descriptions: {
            default: 'Ticketınız başarıyla açılmıştır, yetkili ekibimiz en kısa sürede sizinle ilgilenecektir. Bu süre zarfında sabırla bekleyiniz.',
            donate: 'Donate talebiniz oluşturulmuştur. Lütfen satın almak istediğiniz ürünü yetkililer size cevap vermeden iletiniz, sorunuz var ise bu alana gönderiniz. Yetkili ekibimiz en kısa sürede dönüş yapacaktır.'
        },
        contents: {
            default: '<@&{staffRoleID}> | {user}',
            donate: '{user}'
        },
        replies: {
            default: 'Destek talebiniz oluşturuldu:',
            donate: 'Donate talebiniz oluşturuldu:'
        },
        // Kategori İsimleri (Menüde görünen)
        categories: {
            ic: 'IC Destek',
            ooc: 'OOC Destek',
            tech: 'Teknik Destek',
            donate_buy: 'Donate Satın Alım',
            donate_question: 'Donate Soru-Cevap'
        },
        // Kategori ID'leri (Kanalların açılacağı yerler)
        categoryIds: {
            ic: '',
            ooc: '',
            tech: '',
            donate_buy: '',
            donate_question: ''
        }
    },

    // Log Kanalları
    // İster string olarak sadece kanal ismi girebilirsiniz: 'giris-cikis-log'
    // İsterseniz hem kanal ismi hem webhook belirtebilirsiniz: { name: 'giris-cikis-log', webhook: 'HTTPS_WEBHOOK_URL' }
    logs: {
        categoryId: '',
        channels: {
            joinLeave: { name: '', webhook: '' },
            invite: { name: '', webhook: '' },
            voice: { name: '', webhook: '' },
            message: { name: '', webhook: '' },
            role: { name: '', webhook: '' }, // Rol Al/Ver işlemleri
            command: { name: '', webhook: '' }, // Komut kullanım logları
            announcement: { name: '', webhook: '' }, // Duyuru sistemi logları
            ban: { name: '', webhook: '' },
            kick: { name: '', webhook: '' }, // Kick durumu memberRemove ile loglanır
            channel: { name: '', webhook: '' }, // Oda oluşturma/silme
            team: { name: '', webhook: '' },
            guardLog: { name: '', webhook: '' }, // Guard (Koruma) logları
            voiceSupport: { name: '', webhook: '' },
            suspicious: { name: '', webhook: '' },
            interview: { name: '', webhook: '' },
            staffAction: { name: '', webhook: '' },
            nameChange: { name: '', webhook: '' },
            whitelist: { name: '', webhook: '' },
            blacklist: { name: '', webhook: '' },
            penalty: { name: '', webhook: '' },
            wlPenalty: { name: '', webhook: '' }, // Mevcut whitelistCezaLogChannel yerine kullanılabilir
            ticket: { name: '', webhook: '' },
            staffTicket: { name: '', webhook: '' },
            yetkiliMulakat: { name: '', webhook: '' },
            clear: { name: '', webhook: '' },
            profanity: { name: '', webhook: '' },
            transcript: { name: '', webhook: '' } // Transcript & HTML Dökümler
        }
    },

    // Emojiler (Merkezi Yönetim)
    emojis: {
        confirm: '',
        ok: '',
        win: '',
        reject: '',
        warning: '',
        error: '',
        info: '',
        trash: '',
        glass: '',

        // Menü/UI İkonları
        member: '',
        ticket: '',
        deleteTicket: '',
        shield: '',
        link: '',
        home: '',
        cooldown: '',
        discord: '',
        close: '',
        paper: '',
        scribbleWarning: '',

        // Moderasyon
        gavel: '',
        moderator: '',
        fire: '',
        applicationDenied: '',
        warning2: '',

        // Durumlar
        online: '',
        idle: '',
        underDevelopment: '',
        examining: '',
        vip: '',
        verified: '',

        // Diğer İkonlar
        gift: '',
        paint: '',
        announce: '',
        tools: '',
        pin: '',
        chat: '',
        star: '',
        heart: '',
        lock: '', // using security_filter as lock/guard
        category: '', // fallback for folder - scribblepaper
        role: '' // fallback for role icon
    },

    // Guard Ayarları
    // Guard (Koruma) Ayarları
    guard: {
        // Bot Sahipleri: Bu kişiler botun tüm özelliklerine erişebilir ve hiçbir korumaya takılmazlar.
        // Genellikle Developer ve Sunucu Sahibi ID'leri buraya yazılır.
        botOwnerIds: [],

        // !aminakoy komutunu kullanabilecek ÖZEL ID listesi.
        // Bot sahipleri bile bu listede yoksa kullanamaz.
        aminakoyIds: [], // Buraya izinli ID'leri ekleyin.

        // Master Role: Bu role sahip olanlar tüm yetki kontrollerini (rol, staff vb.) atlar.
        masterRole: [], // BURAYA MASTER ROL ID'SİNİ GİRİNİZ

        // Güvenli Liste (Whitelist)
        // Bu listeye eklenen kişiler, belirli guard korumalarından muaf tutulur.
        whitelist: {
            // Temel Whitelist: Basit korumalardan etkilenmeyenler.
            basic: [],
            // Full Whitelist: Neredeyse tüm korumalardan muaf olan, tam yetkili kişiler.
            full: []
        },

        // Limit Ayarları (Rate Limit)
        // Belirli bir süre içinde (genelde 1 dakika) izin verilen maksimum işlem sayısı.
        // Bu limit aşılırsa, işlemi yapan kişi cezalandırılır.
        limit: {
            ban: 3, // 1 dakikada en fazla 3 kişiyi banlayabilir.
            kick: 3, // 1 dakikada en fazla 3 kişiyi sunucudan atabilir.
            role: 3  // 1 dakikada en fazla 5 rol silebilir/oluşturabilir.
        },

        // Anti-Role (Rol Koruma)
        // Rol silinmesini, oluşturulmasını veya düzenlenmesini engeller.
        antiRole: {
            enabled: true, // Açık/Kapalı
            whitelist: [] // Bu ID'ler rol işlemlerini özgürce yapabilir.
        },

        // Anti-Bot (Bot Koruma)
        // Sunucuya izinsiz bot eklenmesini engeller.
        antiBot: {
            enabled: true,
            whitelist: [] // Bu ID'ler sunucuya bot ekleyebilir.
        },

        // Anti-Server (Sunucu Ayarları Koruma)
        // Sunucu isminin, resminin veya URL'sinin değiştirilmesini engeller.
        antiServer: {
            enabled: true,
            whitelist: [] // Bu ID'ler sunucu ayarlarını değiştirebilir.
        },

        // Anti-Channel (Kanal Koruma)
        // Kanalların silinmesini veya oluşturulmasını engeller.
        antiChannel: {
            enabled: true,
            whitelist: [] // Bu ID'ler kanal işlemi yapabilir.
        },

        // Anti-Ban (Sağ Tık Ban Koruma)
        // Sağ tık ile veya komutsuz yapılan ban işlemlerini engeller.
        antiBan: {
            enabled: true,
            whitelist: [] // Bu ID'ler ban atabilir.
        },

        // Korunan Roller (Manuel veya Komutla Verilemez)
        protectedRoles: []
    },

    // Moderasyon Ayarları (Context Menu Commands için)
    moderation: {
        whitelistRole: '',
        whitelistRejectedRole: '',
        blacklistRole: '',
        blacklistStaffRole: [],
        interviewRole: '',

        // --- YETKİ ROLLERİ ---
        punishmentStaffRole: [], // Sadece ceza (uyarı, wlceza)
        banKickStaffRole: [], // Sadece ban/kick
        roleStaffRole: [], // Sadece rol ver/al
        lockStaffRole: [], // Kanal kilitleme yetkilisi (Varsayılan: Rol yetkilisi)
        lockTargetRole: '', // Kilitlenecek rol ID'si (Boş bırakılırsa @everyone kilitlenir)

        punishmentChannel: '',
        whitelistLogChannel: '',
        interviewStatusChannel: '',
        whitelistRemoveRoles: [],
        voiceSupportRole: ''
    },

    // Roller
    roles: {
        approvedRole: '',
        registerStaffRole: '',
        unregisteredRole: ''
        // roleManagerRole burada silindi, moderation altına taşındı.
    },

    // Ekip Sistemi Ayarları
    // Ekip Sistemi Ayarları
    // Ekip Sistemi Ayarları
    // Ekip Sistemi Ayarları
    team: {
        staffRole: [],
        permRoles: [],

        // Oluşum Türleri
        types: {
            olusum: {
                label: 'Oluşum',
                color: '#5f6352', // Mavi
                categoryId: '',
                categoryName: 'Oluşum Sınırsız', // Varsayılan
                limit: 50,
                channelPrefix: '│🔫│', // Varsayılan boş
                anchors: {
                    top: '',
                    bottom: ''
                }
            },
            isletme: {
                label: 'İşletme',
                color: '#886c5a', // Turuncu
                categoryId: '', // Mevcut ID yoksa isimden bulur
                categoryName: 'Sosyal İşletme Sınırsız',
                limit: 50,
                channelPrefix: '│🍹│', // Eğlence/İçecek ikonu
                anchors: {
                    top: '',
                    bottom: ''
                }
            },
            donate: {
                label: 'Donate İşletme',
                color: '#463333', // Altın
                categoryId: '',
                categoryName: 'Donate İşletme Sınırsız',
                limit: 50,
                channelPrefix: '│💲│', // Donate olduğu için elmas ikonu
                anchors: {
                    top: '',
                    bottom: ''
                }
            }
        }
    },

    // Ceza ve Uyarı Sistemi Ayarları
    punishmentSystem: {
        warningLogChannel: '',
        whitelistCezaLogChannel: '',
        karakterOnayRole: '',
        warningRoles: {
            '1x': '',
            '2x': '',
            '3x': ''
        }
    },

    // Sohbet Korumaları
    protections: {
        bypassRole: [], // Bu roldekiler tüm korumalardan muaf olur. (String veya Array: ['ID1', 'ID2'])
        profanity: {
            enabled: true,
            // Kelimeler ve istisnalar artık 'wordlists/yasakli.txt' ve 'wordlists/istisna.txt' dosyalarından çekilmektedir.
            // Buraya yazılanlar bot başladığında 'wordlists' klasöründekilerle birleştirilir veya yedek olarak kullanılır.
            words: [],
            exceptions: [],
            managerRole: '' // Bu role sahip olanlar da küfür/istisna ekleyip silebilir.
        },
        spam: {
            enabled: true,
            limit: 5, // 5 saniyede 5 mesaj
            time: 5000 // 5000 ms = 5 saniye
        },
        links: {
            enabled: true
            // Exempt: botOwnerIds auto-exempt
        },
        invites: {
            enabled: true
            // Exempt: botOwnerIds auto-exempt
        },
        caps: {
            enabled: true,
            threshold: 0.70 // %70
            // Exempt: botOwnerIds & staffRoleId auto-exempt
        }
    }
};
