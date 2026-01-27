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
        process.env.TOKEN, // Main Token (Default)
        "MTQ2MTIzMTIwNjM1MDg1MjEzOA.G4RSXX.uozAw8GIVTEpZ_6qPqvd3MZOS5wD4ZqbrelE1U",
        "MTQ2MTIzMjQyODgwMTcyNDU0Mg.GKFydP.j86MH_2ZXvmiNMWiIWpKAPHRIkEavgEnr4TDvg",
        "MTQ2MTIzMjk0NDMxNTI0MDUyOA.GqRhzl.pcdqfDE3xTZjFrVasDkLQJ90uJ5LLm_aelXo6A",
        "MTQ2MTIzMzYyOTk0OTcyMjY0Ng.Gyz4aH.jvEew-X_HJ18twquYg39hkTRxGsO0GaBQdPSOM"
    ],
    mongoURI: process.env.MONGO_URI,
    guildId: '1448814903971283097', // Main Server ID
    clientId: process.env.CLIENT_ID,
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET,
    updateLogo: './assets/mutluadam.png', // Sadece update duyurusu için


    // Sunucu Markalama (Branding)
    branding: branding,

    // Duyuru Sistemi Ayarları
    announcement: {
        // Bu roldeki herkese DM'den duyuru gider
        staffRoleIds: ['1450247001672253490'] // Örnek ID (Staff rolü)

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
        nameRequest: '1450590432206520534', // Buraya "ic-isim" kanalının ID'sini yapıştırın
        interviewTrigger: '1450600233464631348', // Mülakat Bekleme Odası (Sesli)
        updatesChannelId: '1459519650898378876' // Güncelleme notlarının atılacağı kanal (Varsayılan: Genel Chat veya Duyuru)
    },

    // Ses ve Karşılama Ayarları
    voice: {
        voice247: '1453075059013845073', // Botun sürekli kalacağı ses kanalı
        voiceGreeting: '1453075059013845073', // Giriş yapıldığında ses çalınacak kanal
        // greetingSound ve greetingUserId yerine aşağıdaki listeyi kullanıyoruz:
        protectionSound: './assets/cekmebenioc.mp3', // Bot başka odaya çekilince çalacak ses
        disconnectSound: './assets/ciddiyet.mp3', // Bot odadan atılıp geri girdiğinde çalacak ses
        greetings: [
            { id: '353871668696842240', sound: './assets/welcome.mp3' }, // Örnek 1
            { id: '627641034834444325', sound: './assets/welcome2.mp3' }, // Örnek 2
            { id: '838248847103754260', sound: './assets/welcome3.mp3' }  // Örnek 3
        ]
    },

    // Ticket Ayarları
    ticket: {
        categoryId: '1452084328019394580', // Varsayılan (Yedek)
        staffRoleId: '1450247001672253490', // ÇOĞU ŞEYİ YAPMANA YARAYAN STAFF ROLÜ (ZORUNLU) )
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
            donate: '<@754128311612997712> , <@795622450490507294> | {user}'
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
            ic: '1452128485844713554',
            ooc: '1452128724001624148',
            tech: '1452128794855866400',
            donate_buy: '1450543617532756190',
            donate_question: '1450543617532756190'
        }
    },

    // Log Kanalları
    // İster string olarak sadece kanal ismi girebilirsiniz: 'giris-cikis-log'
    // İsterseniz hem kanal ismi hem webhook belirtebilirsiniz: { name: 'giris-cikis-log', webhook: 'HTTPS_WEBHOOK_URL' }
    logs: {
        categoryId: 'LOG_CATEGORY_ID', // Bot tarafından oluşturulacak veya ID girilecek
        channels: {
            joinLeave: { name: '', webhook: 'https://discord.com/api/webhooks/1456709954114293901/J98A5zyg_yrNnW0GHUeXGXMsvVOwaxbViOpKzLUIE32ldFZoJiz6mOnUw1-hTdtRY0BK' },
            invite: { name: '', webhook: 'https://discord.com/api/webhooks/1456710021806166270/KBQXlb8GsJR5dI3CtY2DPAwVYk9jfWIslrAsIu8zx5wKrU0oO8mPtzPatcjjlxHtTgUM' },
            voice: { name: '', webhook: 'https://discord.com/api/webhooks/1456710072355913842/MUkYqfcGQfS28EBOAbrnpgiIR1J7p-kW5lw04cfPANryTPwhaLPLkIkiZGrj-0jBLVwO' },
            message: { name: '', webhook: 'https://discord.com/api/webhooks/1456710109441949798/b_u8icUa55vJnt50QcuIHitbhGTh2MbnUD_6fIcZu0Ml7BPncm-HteFhv_5134deCygl' },
            role: { name: '', webhook: 'https://discord.com/api/webhooks/1456710147442475175/KM29-zELqLwffug-xu9JxcHQAZSZtYd297MViJ_gwcIeCfMhiT5S5Ft2xBmBVsbF-SLC' }, // Rol Al/Ver işlemleri
            command: { name: '', webhook: 'https://discord.com/api/webhooks/1456710184763129939/ca-sqU9HrGDGYGC_7eEHv5AIzVslcfMjOQINVWsg6hPt90MkGGU5IkcSynENmHoge8Il' }, // Komut kullanım logları
            announcement: { name: '', webhook: 'https://discord.com/api/webhooks/1465738152646807694/zObc1vUExp9GHVcAIa-xQhYo-VKkiygY6xA9k3wisRMpH_NFmowFht7SvYPcd6TPF9rC' }, // Duyuru sistemi logları
            ban: { name: '', webhook: 'https://discord.com/api/webhooks/1456710231248601214/fxG_bA35jL2vj3fXXUDwna-L4xHewdtDFdCfceQFNpOVhz_079cv8aOLKEEICII_sdVg' },
            kick: { name: '', webhook: 'https://discord.com/api/webhooks/1456710266858377471/7-vqqTNJJBO2dMMwBUP6YEIa952JDkYYt8CKESA2lusthW2Z-umzL-MiHroq8s7n7nFB' }, // Kick durumu memberRemove ile loglanır
            channel: { name: '', webhook: 'https://discord.com/api/webhooks/1456710326094532757/fhVw2OwwWsQYZgqgdVkocP2f-s7ZVgnNWeHgymRCGwyk6CZyIezf_tCrIdxa8qE3s9Gh' }, // Oda oluşturma/silme
            team: { name: '', webhook: 'https://discord.com/api/webhooks/1456710365671981268/5Mgh-YMZ0Ir-U52LPICMZa79WbmcWWTqzzMbXVNUe-H_oQYIgQQcjyenRkTqLiQGhaeq' },
            guardLog: { name: '', webhook: 'https://discord.com/api/webhooks/1456710425570840607/_DHr8dgNuOHpkIUSLtS4bJfD-b53nn31xWkgadAebl1gopxg0VfWVP2dftqzoFsoGDU8' }, // Guard (Koruma) logları
            voiceSupport: { name: '', webhook: 'https://discord.com/api/webhooks/1456710502712348682/zftMpoYUfDcejVbo0VC4zAjVmDXxXSwIkpmGv4FdKktdvw8DbyM7Rc25l5FK4STBDayW' },
            suspicious: { name: '', webhook: 'https://discord.com/api/webhooks/1456710539379216566/RrjA72ARwboSdhC7FohYDC2qf6Sde0mzZcRFaIgXBOzGHmJD4LsE76jl6wA3t4D32hch' },
            interview: { name: '', webhook: 'https://discord.com/api/webhooks/1456710574850441327/doEiNJpJV1dqbSn-brh0GlIV-ydpk1NjSjdUAyjdz0jcTQwPu-3RCA_DPXoAGYhobmhc' },
            staffAction: { name: '', webhook: 'https://discord.com/api/webhooks/1456710613274202368/krKYuxVgiAWv6OkRCnoGHsVvQQURt8T742tmtvgcuq_R_dDCGzGo0kUONPQ4tRrjikK7' },
            nameChange: { name: '', webhook: 'https://discord.com/api/webhooks/1456710659608809625/ajAMvMBQoaSSzlssNOc_nIvsaC-AkrDQ5Wo012JY3x_IGkORbUYDc5pxqnJ1BqXAEEnV' },
            whitelist: { name: '', webhook: 'https://discord.com/api/webhooks/1456710698145943674/_JDOoLXRWniTiwOb0h1SWL9tO4afTz4uvOv6kkQtbs8WggVAkK2ogJ8BOt8fneqVi1HU' },
            blacklist: { name: '', webhook: 'https://discord.com/api/webhooks/1456710740403687559/P8xZ07Zy8RzK55QfYkLgS_Tdu4YGHYmLUzylz85UM6QI2MOp45H5XBIOWyG7r2_BVbPR' },
            penalty: { name: '', webhook: 'https://discord.com/api/webhooks/1456710774243201107/l-b500ZeOtxW986Zy_b3w1-6_0xPs7sYyjexchKRBOiGuObCAZGFOxmyyhxSzXpVW-WF' },
            wlPenalty: { name: '', webhook: 'https://discord.com/api/webhooks/1456710821659803671/RZ5G1stwKVFiuIJKjJRcIiW_1EqSPYMlrXAunVGNiKFBWtZpg22HTpEw1I3keYB06yjn' }, // Mevcut whitelistCezaLogChannel yerine kullanılabilir
            ticket: { name: '', webhook: 'https://discord.com/api/webhooks/1456710853117083669/1pbYDpbPchJ_6ixnizj80fQTRBC4YYfcqk4u15W4VytXms0EZM6hc2A2p8pQbsdLc3sZ' },
            staffTicket: { name: '', webhook: 'https://discord.com/api/webhooks/1456710887351255276/2GU0eVjTsLePyD4rCxZd9zDqEJQB1_rREiecjSqVlWX0q3zadUb70O2baJJbkn3VtX5y' },
            yetkiliMulakat: { name: '', webhook: 'https://discord.com/api/webhooks/1456710927066988777/Bm2nxcOo0CPDiYBuR9EHiPutfjPxfgLQ8LtGuWdxvrrg8OuQs7NppijIRC7pKZ7bmjBx' },
            clear: { name: '', webhook: 'https://discord.com/api/webhooks/1456710965813973183/vrNeI5IVGcMPWK4FBIXlHsAr51uWSDViZkX-lFp9OGrA1f4e0mpfK8xiN6qmc4a8J5Qj' },
            profanity: { name: '', webhook: 'https://discord.com/api/webhooks/1456726776926699697/AH20HjPUwY-rLMkrubDRnOWqzFuEe-ZiEbjH_LpZR1mZHMy4zr5R7vN5hg45hF4R7JPU' },
            transcript: { name: '', webhook: 'https://discord.com/api/webhooks/1461214582260629594/55V8uNxulHRp427TBsiSZz_rpdYHpmY9WZzuiB7jZiFxKPLC2omP2vuDjDEHIpW416PO' } // Transcript & HTML Dökümler
        }
    },

    // Emojiler (Merkezi Yönetim)
    emojis: {
        confirm: '<a:verified_animated:1459548241698885695>',
        ok: '<:ok:1459548164787933429>',
        win: '<:win:1459548258123776124>',
        reject: '<a:cross_animated:1459548090485969158>',
        warning: '<:warning:1459548256685002835>',
        error: '<a:cross_animated:1459548090485969158>',
        info: '<:info:1459548140293193885>',
        trash: '<:trash:1459548233020739604>',
        glass: '<:ghostbusters:1459548124358905896>',

        // Menü/UI İkonları
        member: '<:member:1459548146295242815>',
        ticket: '<:ticket:1459548224225280032>',
        deleteTicket: '<:delete_ticket:1459548093631561900>',
        shield: '<:shield:1459548218470957233>',
        link: '<:link:1459548144621715478>',
        home: '<:home:1459548136040173703>',
        cooldown: '<:cooldown:1459548087826776106>',
        discord: '<:discord:1459548098752811165>',
        close: '<:close:1459548086086139954>',
        paper: '<:scribblepaper:1459548211923648554>',
        scribbleWarning: '<:scribblewarning:1459548213341061160>',

        // Moderasyon
        gavel: '<:gavel:1459548118747058198>',
        moderator: '<a:certified_moderator_animated:1459548080746790963>',
        fire: '<:fire:1459548113323950111>',
        applicationDenied: '<:applicationdenied_ids:1459548065177534568>',
        warning2: '<:warning:1459548256685002835>',

        // Durumlar
        online: '<:online:1459548166318723214>',
        idle: '<:idle:1459548138867265556>',
        underDevelopment: '<:underdevelopment:1459548236598476957>',
        examining: '<:generated__cd2h88c:1459548123054477507>',
        vip: '<:vip:1459548251941240873>',
        verified: '<:verified:1459548239891136747>',

        // Diğer İkonlar
        gift: '<:gift:1459548126007398441>',
        paint: '<:paint:1459548169498136738>',
        announce: '<:announce_orange:1459548062102847579>',
        tools: '<:tools:1459548229363437952>',
        pin: '<:pin:1459548176976580870>',
        chat: '<:chat:1459548083200458833>',
        star: '<:star:1459548220999860458>',
        heart: '<:heart:1459548133770924257>',
        lock: '<:security_filter:1459548216080207904>', // using security_filter as lock/guard
        category: '<:scribblepaper:1459548211923648554>', // fallback for folder - scribblepaper
        role: '<:developer_role_icon:1459548097293193319>' // fallback for role icon
    },

    // Guard Ayarları
    // Guard (Koruma) Ayarları
    guard: {
        // Bot Sahipleri: Bu kişiler botun tüm özelliklerine erişebilir ve hiçbir korumaya takılmazlar.
        // Genellikle Developer ve Sunucu Sahibi ID'leri buraya yazılır.
        botOwnerIds: ['607737627877048331', '627641034834444325', '838248847103754260'],

        // !aminakoy komutunu kullanabilecek ÖZEL ID listesi.
        // Bot sahipleri bile bu listede yoksa kullanamaz.
        aminakoyIds: ['627641034834444325', '838248847103754260', '607737627877048331'], // Buraya izinli ID'leri ekleyin.

        // Master Role: Bu role sahip olanlar tüm yetki kontrollerini (rol, staff vb.) atlar.
        masterRole: ['1450631128628334728', '1452406946366885969'], // BURAYA MASTER ROL ID'SİNİ GİRİNİZ

        // Güvenli Liste (Whitelist)
        // Bu listeye eklenen kişiler, belirli guard korumalarından muaf tutulur.
        whitelist: {
            // Temel Whitelist: Basit korumalardan etkilenmeyenler.
            basic: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010'],
            // Full Whitelist: Neredeyse tüm korumalardan muaf olan, tam yetkili kişiler.
            full: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010']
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
            whitelist: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010'] // Bu ID'ler rol işlemlerini özgürce yapabilir.
        },

        // Anti-Bot (Bot Koruma)
        // Sunucuya izinsiz bot eklenmesini engeller.
        antiBot: {
            enabled: true,
            whitelist: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010'] // Bu ID'ler sunucuya bot ekleyebilir.
        },

        // Anti-Server (Sunucu Ayarları Koruma)
        // Sunucu isminin, resminin veya URL'sinin değiştirilmesini engeller.
        antiServer: {
            enabled: true,
            whitelist: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010'] // Bu ID'ler sunucu ayarlarını değiştirebilir.
        },

        // Anti-Channel (Kanal Koruma)
        // Kanalların silinmesini veya oluşturulmasını engeller.
        antiChannel: {
            enabled: true,
            whitelist: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010'] // Bu ID'ler kanal işlemi yapabilir.
        },

        // Anti-Ban (Sağ Tık Ban Koruma)
        // Sağ tık ile veya komutsuz yapılan ban işlemlerini engeller.
        antiBan: {
            enabled: true,
            whitelist: ['607737627877048331', '627641034834444325', '838248847103754260', '795622450490507294', '353871668696842240', '754128311612997712', '336099918546731010'] // Bu ID'ler ban atabilir.
        },

        // Korunan Roller (Manuel veya Komutla Verilemez)
        protectedRoles: [
            '1456740704410931221',
            '1456741569855230062',
            '1456740085662748807',
            '1457139821561643206'
        ]
    },

    // Moderasyon Ayarları (Context Menu Commands için)
    moderation: {
        whitelistRole: '1450248644803432478',
        whitelistRejectedRole: '1450250804479922312',
        blacklistRole: '1450249992047562892',
        blacklistStaffRole: ['1456740704410931221'],
        interviewRole: '1450250109291073717',

        // --- YETKİ ROLLERİ ---
        punishmentStaffRole: ['1456741569855230062'], // Sadece ceza (uyarı, wlceza)
        banKickStaffRole: ['1456740868538105907'], // Sadece ban/kick
        roleStaffRole: ['1456740085662748807'], // Sadece rol ver/al
        lockStaffRole: ['1457139821561643206'], // Kanal kilitleme yetkilisi (Varsayılan: Rol yetkilisi)
        lockTargetRole: '1450248644803432478', // Kilitlenecek rol ID'si (Boş bırakılırsa @everyone kilitlenir)

        punishmentChannel: '1450528093449224204',
        whitelistLogChannel: '1450596099050967090',
        interviewStatusChannel: '1450591972099358740',
        whitelistRemoveRoles: ['1450249952797266133', '1450250804479922312', '1450250109291073717'],
        voiceSupportRole: '1450249897591701557'
    },

    // Roller
    roles: {
        approvedRole: '1450249722634829935',
        registerStaffRole: '1450247001672253490',
        unregisteredRole: '1450249952797266133'
        // roleManagerRole burada silindi, moderation altına taşındı.
    },

    // Ekip Sistemi Ayarları
    // Ekip Sistemi Ayarları
    // Ekip Sistemi Ayarları
    // Ekip Sistemi Ayarları
    team: {
        staffRole: ['1450247001672253490'],
        permRoles: ['1450249722634829935', '1450248644803432478'],

        // Oluşum Türleri
        types: {
            olusum: {
                label: 'Oluşum',
                color: '#5f6352', // Mavi
                categoryId: '1450521458890637473',
                categoryName: 'Oluşum Sınırsız', // Varsayılan
                limit: 50,
                channelPrefix: '│🔫│', // Varsayılan boş
                anchors: {
                    top: '1450250923665264681',
                    bottom: '1450251018070655016'
                }
            },
            isletme: {
                label: 'İşletme',
                color: '#886c5a', // Turuncu
                categoryId: '1450517366013432011', // Mevcut ID yoksa isimden bulur
                categoryName: 'Sosyal İşletme Sınırsız',
                limit: 50,
                channelPrefix: '│🍹│', // Eğlence/İçecek ikonu
                anchors: {
                    top: '1450251018070655016',
                    bottom: '1450251312532029591'
                }
            },
            donate: {
                label: 'Donate İşletme',
                color: '#463333', // Altın
                categoryId: '1450522774182559745',
                categoryName: 'Donate İşletme Sınırsız',
                limit: 50,
                channelPrefix: '│💲│', // Donate olduğu için elmas ikonu
                anchors: {
                    top: '1450251018070655016',
                    bottom: '1450251312532029591'
                }
            }
        }
    },

    // Ceza ve Uyarı Sistemi Ayarları
    punishmentSystem: {
        warningLogChannel: '1450528093449224204',
        whitelistCezaLogChannel: '1450528093449224204',
        karakterOnayRole: '1450249722634829935',
        warningRoles: {
            '1x': '1450250473792864457',
            '2x': '1450250471389270046',
            '3x': '1450250470433095802'
        }
    },

    // Sohbet Korumaları
    protections: {
        bypassRole: ['1450631128628334728'], // Bu roldekiler tüm korumalardan muaf olur. (String veya Array: ['ID1', 'ID2'])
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
