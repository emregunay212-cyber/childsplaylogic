/* ============================================
   OYUN BAHÇESİ - Türkçe Dil Dosyası
   ============================================ */

const TR = {
    appName: 'Bilnet Oyun',
    splashSubtitle: 'Öğrenmeye Hazır Mısın?',
    splashStart: 'Oynamaya Başla!',

    // Oyun adları: data/games.json → js/catalog.js (GAME_CATALOG; ÜRETİLMİŞ, npm run catalog).
    // Ad değişikliği JSON'a yapılır; bu nesnenin arayüzü aynı (TR.games[slug] → ad).
    games: GAME_CATALOG.reduce((names, g) => { names[g.slug] = g.name; return names; }, {}),

    // Multiplayer strings
    multiplayerTitle: 'Çok Oyunculu Oyunlar',
    mp: {
        yourName: 'Adın:',
        createRoom: 'Oda Oluştur',
        joinRoom: 'Lobiye Katıl',
        quickPlay: 'Hızlı Oyun',
        back: 'Geri',
        roomSettings: 'Oda Ayarları',
        letterCount: 'Harf Sayısı:',
        turnCount: 'Tur Sayısı:',
        create: 'Oluştur ✓',
        waitingRoom: 'Bekleme Odası',
        roomCode: 'Oda Kodu:',
        waitingForOpponent: 'Rakip bekleniyor...',
        cancel: 'İptal',
        availableRooms: 'Mevcut Odalar',
        loading: 'Yükleniyor...',
        noRooms: 'Şu an açık oda yok. Yeni bir oda oluşturabilirsin!',
        refresh: 'Yenile ↻',
        join: 'Katıl',
        searching: 'Rakip aranıyor...',
        connecting: 'Bağlanıyor...',
        connectionError: 'Sunucuya bağlanılamadı!',
        writeWord: 'Kelimeni Yaz!',
        writeWordDesc: 'Rakibinin tahmin edeceği {n} harfli bir kelime yaz!',
        opponent: 'Rakip',
        send: 'Gönder ✓',
        waiting: 'Bekleniyor...',
        wordAccepted: 'Kelimen kabul edildi! Rakip bekleniyor...',
        opponentReady: 'Rakip hazır!',
        opponentLeft: 'Rakip oyundan ayrıldı!',
        yourTurn: '🟢 Senin Sıran!',
        opponentTurn: '⏳ Rakibin Sırası...',
        guess: 'Tahmin Et',
        opponentGuesses: 'Rakip tahmin',
        opponentWordTitle: 'Rakibin Kelimesi',
        yourWordTitle: 'Senin Kelimen',
        found: 'Bulunan',
        youWin: 'Kazandın!',
        youLose: 'Kaybettin!',
        draw: 'Berabere!',
        yourWord: 'Senin kelimen',
        opponentWord: 'Rakibin kelimesi',
        you: 'Sen',
        opponentLabel: 'Rakip',
        guesses: 'tahmin',
        playAgain: 'Tekrar Oyna',
        backToHub: 'Ana Sayfa',
    },

    // Seviye tamamlama
    complete: {
        perfect: 'Mükemmel!',
        great: 'Harika!',
        good: 'Aferin!',
        tryAgain: 'Tekrar Dene!',
    },

    // Butonlar
    buttons: {
        replay: 'Tekrar Oyna',
        next: 'Sonraki Seviye',
        hub: 'Oyunlar',
        back: 'Geri',
    },

    // Oyun yönergeleri
    instructions: {
        'hafiza-kartlari': 'Eşleşen kartları bul!',
        'renk-eslestirme': '{color} rengindeki nesneye dokun!',
        'sayi-sayma': 'Kaç tane {object} var? Say ve doğru sayıya bas!',
        'harf-tanima': '"{letter}" harfi ile başlayan resmi bul!',
        'klavye-kasifi': 'Ekrandaki harfi, kelimeyi ya da cümleyi klavyede yaz; takılırsan yanan tuşa bak!',
        'on-parmak': 'Parmaklarını orta sıraya koy, yanan tuşa yanan parmakla bas!',
        'sekil-bulmaca': 'Şekilleri doğru yerlere sürükle!',
        'boyama': 'Bir renk seç ve resmi boya!',
        'siralama': 'Nesneleri küçükten büyüğe sırala!',
        'kod-macerasi': 'Robotu yıldıza götür!',
        'satranc': 'Bilgisayarı mat et!',
        'matematik': 'Topla ve çıkar!',
        'hece-birlestirme': 'Heceleri birleştir!',
        'jigsaw': 'Parçaları birleştir!',
        'desen': 'Deseni tamamla!',
        'lego-macerasi': 'Parça topla, inşa et!',
        'lego-world': '3D dünyayı keşfet!',
        'penalti': 'Kaleye şut çek!',
        'penalti-mp': 'Rakibine penaltı at!',
        'tuval': 'Hayal et ve boya!',
        'sayilarla-boyama': 'Numarayı seç, aynı numaralı kutuları boya!',
        'emoji-yapici': 'Parçaları seç, kendi emoji yüzünü yarat!',
        'altin-avi': 'Soruyu cevapla, akıllı seç, en çok altın topla!',
        'tetris': 'Blokları döndür, satırları doldur ve temizle!',
        'kelimelik': 'Arkadaşınla 1v1: harfleri diz, kelime kur, en çok puanı topla!',
        'son-kart': 'Renk ve sayıları eşleştir, elini ilk bitiren kazanır! Bota karşı ya da 2-4 kişi online.',
        'zindan-okcusu': 'Ok at, düşmanları yen, ekipman topla, zindanı temizle!',
        'hava-hokeyi': 'Tokmağı kaydır, diski rakibin kalesine sok — ilk 7 golü atan kazanır!',
        'ritim-kosusu': 'Tek tuşla müziğin ritmine zıpla, uç, yerçekimini çevir — bitişe ilk sen ulaş!',
        'bil-ve-fethet': 'Soruları cevapla, komşu ülkeleri fethet, tüm dünyayı ele geçir!',
        'kelime-madeni-3d': 'Kaz, üret, derine in — cevherler İngilizce soru sorar!',
        'bilgi-madencisi': 'Soruyu çöz, kancayı doğru taşa bırak, altını topla!',
        'matematik-patlatma': 'Komşu taşları sürükle, hedef sayıyı tuttur, zinciri patlat!',
        'kelime-balonu': 'İngilizce kelimenin harflerini balonlardan vur, kelimeyi tamamla!',
        'bilgi-takimi': 'Görevleri bitir, XP topla, takımına yeni karakterler kat!',
        'matematik-kafe': 'Siparişin hesabını yap, hızlı servisle bahşişi kap!',
        'bilim-dedektifi': 'Sahnedeki bilimsel nesneleri bul, vaka quizini çöz, yıldızları topla!',
        'bilgi-ciftligi': 'Soru çöz, tohum kazan, ek — bitkiler gerçek zamanda büyür!',
        'kelime-canavarlari': 'İngilizce kelimelerle canavarını besle, evrimleştir, birleştir!',
        'eslestirme-ustasi': 'İlişkili kartları eşleştir: 7×8 kartının eşi 56!',
        'kelime-kurtarma': 'Harfleri tahmin et, balonları koru, kelimeyi kurtar!',
        'bilgi-yilani': 'Yılanı doğru cevap yemine sür — uza ve puanı kap!',
        'ritim-sorulari': 'Düşen karolardan doğru cevaba bas, melodini kur!',
        'kesir-2048': 'Kaydır ve birleştir: 1/8+1/8=1/4 → hedef 1 TAM!',
        'gunluk-kelime': 'Bugünün kelimesini 6 denemede bul — tüm okul aynı kelimeyi çözüyor!',
        'lingo': 'İlk harf verildi, kelimeyi 5 denemede bul! 2 harfle başla, her bölümde bir harf artsın, 10 harfte puanını gör.',
        'sayi-ninja': 'Havadaki sayılardan kurala uyanları kes, combo yap!',
        'bilgi-kulesi': '12 soruluk kuleyi tırman — jokerler ve güvenli katlar seninle!',
        'labirent-avcisi': 'Labirentteki harfleri sırayla topla, buluttan kaç!',
        'cevap-kosusu': 'Koş, engellerden kaç, yol ayrımında doğru tabelaya gir!',
        'bilgi-savunmasi': 'Soru çözerek enerji üret, kulelerini dik, bahçeni koru!',
        'fizik-firlatma': 'Açıyı ve kuvveti ayarla, sapanla yıldız kutularını vur!',
        'yercekimi-yolculugu': '← → ile roketi yönlendir, gezegenlerin çekim halkasından kaç, enerji şimşeklerini topla!',
        'kardan-adam-bahcesi': 'Kar topunu yuvarlayıp büyüt, üst üste koy, kardan adamını kur ve süsle!',
        'balon-labirenti': 'Topu geri çek, bırak: sekerek tüm balonları tek atışta patlat!',
    },

    // Kod Macerasi stringleri
    kodMacerasi: {
        up: 'Yukarı',
        down: 'Aşağı',
        left: 'Sola',
        right: 'Sağa',
        repeat: 'Tekrarla',
        play: 'Çalıştır',
        ready: 'Hazır',
        reset: 'Sıfırla',
        building: 'Kod yazılıyor...',
        executing: 'Çalıştırılıyor...',
        reached: 'Hedefe Ulaştı!',
        crashed: 'Engele Çarptı!',
        outOfBounds: 'Izgaradan Çıktı!',
        notReached: 'Hedefe Ulaşamadı!',
        blocksUsed: 'Blok',
        round: 'Tur',
        optimal: 'En Az',
        gridSize: 'Izgara Boyutu',
        program: 'Programın',
    },

    // Renkler
    colors: {
        kirmizi: { name: 'Kırmızı', hex: '#E74C3C' },
        mavi: { name: 'Mavi', hex: '#3498DB' },
        sari: { name: 'Sarı', hex: '#F1C40F' },
        yesil: { name: 'Yeşil', hex: '#2ECC71' },
        turuncu: { name: 'Turuncu', hex: '#E67E22' },
        mor: { name: 'Mor', hex: '#9B59B6' },
        pembe: { name: 'Pembe', hex: '#FF69B4' },
        kahverengi: { name: 'Kahverengi', hex: '#8B4513' },
        beyaz: { name: 'Beyaz', hex: '#FFFFFF' },
        siyah: { name: 'Siyah', hex: '#2C3E50' },
    },

    // Türk Alfabesi
    alphabet: [
        'A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'Ğ', 'H',
        'I', 'İ', 'J', 'K', 'L', 'M', 'N', 'O', 'Ö', 'P',
        'R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z'
    ],

    // Harf-resim eşleştirmeleri
    letterImages: {
        'A': [
            { word: 'Araba', emoji: '🚗' },
            { word: 'Ayı', emoji: '🐻' },
            { word: 'Armut', emoji: '🍐' },
        ],
        'B': [
            { word: 'Balık', emoji: '🐟' },
            { word: 'Balon', emoji: '🎈' },
            { word: 'Böcek', emoji: '🐛' },
        ],
        'C': [
            { word: 'Ceylan', emoji: '🦌' },
            { word: 'Cam', emoji: '🪟' },
        ],
        'Ç': [
            { word: 'Çiçek', emoji: '🌸' },
            { word: 'Çilek', emoji: '🍓' },
            { word: 'Çanta', emoji: '🎒' },
        ],
        'D': [
            { word: 'Deniz', emoji: '🌊' },
            { word: 'Dondurma', emoji: '🍦' },
            { word: 'Dünya', emoji: '🌍' },
        ],
        'E': [
            { word: 'Elma', emoji: '🍎' },
            { word: 'Ev', emoji: '🏠' },
            { word: 'Ekmek', emoji: '🍞' },
        ],
        'F': [
            { word: 'Fil', emoji: '🐘' },
            { word: 'Fare', emoji: '🐭' },
        ],
        'G': [
            { word: 'Güneş', emoji: '☀️' },
            { word: 'Gül', emoji: '🌹' },
            { word: 'Gemi', emoji: '🚢' },
        ],
        'Ğ': [
            { word: 'Dağ', emoji: '⛰️' },
        ],
        'H': [
            { word: 'Havuç', emoji: '🥕' },
            { word: 'Hayvan', emoji: '🐾' },
        ],
        'I': [
            { word: 'Irmak', emoji: '🏞️' },
        ],
        'İ': [
            { word: 'İnek', emoji: '🐄' },
            { word: 'İğne', emoji: '🪡' },
        ],
        'J': [
            { word: 'Jimnastik', emoji: '🤸' },
        ],
        'K': [
            { word: 'Kedi', emoji: '🐱' },
            { word: 'Kuş', emoji: '🐦' },
            { word: 'Kelebek', emoji: '🦋' },
        ],
        'L': [
            { word: 'Lale', emoji: '🌷' },
            { word: 'Limon', emoji: '🍋' },
        ],
        'M': [
            { word: 'Muz', emoji: '🍌' },
            { word: 'Masa', emoji: '🪑' },
            { word: 'Maymun', emoji: '🐒' },
        ],
        'N': [
            { word: 'Nar', emoji: '🍎' },
        ],
        'O': [
            { word: 'Okul', emoji: '🏫' },
            { word: 'Otobüs', emoji: '🚌' },
        ],
        'Ö': [
            { word: 'Ördek', emoji: '🦆' },
        ],
        'P': [
            { word: 'Panda', emoji: '🐼' },
            { word: 'Portakal', emoji: '🍊' },
        ],
        'R': [
            { word: 'Robot', emoji: '🤖' },
            { word: 'Roket', emoji: '🚀' },
        ],
        'S': [
            { word: 'Sincap', emoji: '🐿️' },
            { word: 'Sepet', emoji: '🧺' },
        ],
        'Ş': [
            { word: 'Şemsiye', emoji: '☂️' },
            { word: 'Şeker', emoji: '🍬' },
        ],
        'T': [
            { word: 'Tavşan', emoji: '🐰' },
            { word: 'Tren', emoji: '🚂' },
            { word: 'Top', emoji: '⚽' },
        ],
        'U': [
            { word: 'Uçak', emoji: '✈️' },
            { word: 'Uzay', emoji: '🌌' },
        ],
        'Ü': [
            { word: 'Üzüm', emoji: '🍇' },
        ],
        'V': [
            { word: 'Vapur', emoji: '⛴️' },
        ],
        'Y': [
            { word: 'Yıldız', emoji: '⭐' },
            { word: 'Yılan', emoji: '🐍' },
        ],
        'Z': [
            { word: 'Zürafa', emoji: '🦒' },
            { word: 'Zebra', emoji: '🦓' },
        ],
    },

    // Sayma nesneleri
    countingObjects: [
        { name: 'elma', emoji: '🍎' },
        { name: 'yıldız', emoji: '⭐' },
        { name: 'çiçek', emoji: '🌸' },
        { name: 'balık', emoji: '🐟' },
        { name: 'kelebek', emoji: '🦋' },
        { name: 'kalp', emoji: '❤️' },
        { name: 'balon', emoji: '🎈' },
        { name: 'araba', emoji: '🚗' },
        { name: 'kuş', emoji: '🐦' },
        { name: 'portakal', emoji: '🍊' },
    ],

    // Hafıza kartı emojileri
    memoryEmojis: [
        '🐶', '🐱', '🐰', '🦊', '🐻', '🐼',
        '🦁', '🐸', '🐧', '🦋', '🐢', '🐝',
        '🌸', '🌻', '⭐', '🍎', '🍌', '🚗',
        '✈️', '🚀', '🎈', '🌈', '🍓', '🎵',
    ],
    memoryImages: [
        'dog', 'cat', 'rabbit', 'fox', 'bear', 'panda',
        'lion', 'frog', 'penguin', 'butterfly', 'turtle', 'bee',
        'flower', 'sunflower', 'star', 'apple', 'banana', 'car',
        'airplane', 'rocket', 'balloon', 'rainbow', 'strawberry', 'music',
    ],

    // Şekiller
    shapes: {
        daire: 'Daire',
        kare: 'Kare',
        ucgen: 'Üçgen',
        dikdortgen: 'Dikdörtgen',
        yildiz: 'Yıldız',
        kalp: 'Kalp',
        oval: 'Oval',
        eskenar: 'Eşkenar Dörtgen',
    },
};
