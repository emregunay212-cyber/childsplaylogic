/* Canlı hub — hareket yardımcıları (stiller: css/hub.css "Canlı hub").
   Bağımsız modül: app.js'e dokunmaz, #hub-grid'i izler.
   - Raf ilk kez görününce .goruldu (kademeli giriş bir kez oynar).
   - Kart ekrandayken .ekranda (ikon süzülmesi YALNIZ ekrandaki kartta: yatay rafın ekran dışındaki kartları da durur).
   - Hub ilk çizimden sonra yeniden çizilirse (yaş/bölüm çipi, arama) yeni raflar .aninda gelir: giriş animasyonu yok.
   - Yıldız/jeton sayacı ARTINCA kısa "pop" (WAAPI). Açılıştaki ilk değer yazımı ve azalma tepkisizdir.
   IntersectionObserver yoksa hiçbir sınıf eklenmez: içerik durağan ve görünür kalır.
   Dosya sonunda ayrı bir bölüm: dokunmatik cihazda raf kaydırma göstergesi (.raf-gosterge). */
(function () {
    'use strict';

    if (!('IntersectionObserver' in window) || !('MutationObserver' in window)) return;
    const izgara = document.getElementById('hub-grid');
    if (!izgara) return;

    const kok = document.documentElement;
    const azalt = window.matchMedia('(prefers-reduced-motion: reduce)');
    const baslangic = performance.now();
    kok.classList.add('hareket', 'hareket-ilk');

    const izlenen = new Set();
    let ilkCizim = true;

    let ilkGorus = true;
    const gozcu = new IntersectionObserver((kayitlar) => {
        for (const k of kayitlar) {
            if (!k.isIntersecting) continue;
            k.target.classList.add('goruldu');
            if (ilkGorus) {      // hub ilk kez ekranda: çip kademesi bir kez oynasın, sonra sınıf kalksın
                ilkGorus = false;
                window.setTimeout(() => kok.classList.remove('hareket-ilk'), 1600);
            }
        }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

    // Kart gözcüsü: ikon süzülmesi yalnız ekrandaki kartta çalışır. Raf düzeyinde açılınca yatay rafın ekran dışındaki
    // onlarca ikonu da sürekli canlanıyordu (ölçüm: 74 ikon, yavaş telefonda ana iş parçacığı ~4 kat yük).
    // Gözcü, rafın yatay taşma kırpmasını da hesaba katar (kök: görünüm alanı).
    const kartlar = new Set();
    const kartGozcu = new IntersectionObserver((kayitlar) => {
        for (const k of kayitlar) k.target.classList.toggle('ekranda', k.isIntersecting);
    });
    function kartlariIzle() {
        for (const kart of kartlar) {
            if (!kart.isConnected) { kartGozcu.unobserve(kart); kartlar.delete(kart); }
        }
        for (const kart of izgara.querySelectorAll('.raf .game-card')) {
            if (kartlar.has(kart)) continue;
            kartlar.add(kart);
            kartGozcu.observe(kart);
        }
    }

    function raflariIzle() {
        kartlariIzle();
        for (const raf of izlenen) {
            if (!raf.isConnected) { gozcu.unobserve(raf); izlenen.delete(raf); }
        }
        const raflar = izgara.querySelectorAll('.raf');
        let yeni = 0;
        for (const raf of raflar) {
            if (izlenen.has(raf)) continue;
            if (!ilkCizim) raf.classList.add('goruldu', 'aninda');
            izlenen.add(raf);
            gozcu.observe(raf);
            yeni += 1;
        }
        if (yeni) ilkCizim = false;
    }
    new MutationObserver(raflariIzle).observe(izgara, { childList: true, subtree: true });
    raflariIzle();

    // Yedek: gözcü bildirimi gecikir ya da gelmezse (ör. sekme arka plandayken kaydırma) ekrandaki raf elle işaretlenir —
    // kartlar hiçbir koşulda gizli kalmamalı. Kaydırma hangi kapta olursa olsun yakalanır (capture).
    let bekleyen = 0;
    function elleBak() {
        bekleyen = 0;
        const h = window.innerHeight;
        for (const raf of izlenen) {
            if (raf.classList.contains('goruldu')) continue;
            const r = raf.getBoundingClientRect();
            if (r.height > 0 && r.top < h && r.bottom > 0) raf.classList.add('goruldu');
        }
    }
    function elleBakSonra() { if (!bekleyen) bekleyen = window.setTimeout(elleBak, 150); }
    document.addEventListener('scroll', elleBakSonra, { passive: true, capture: true });
    window.addEventListener('resize', elleBakSonra, { passive: true });

    function sayacTepkisi(id) {
        const el = document.getElementById(id);
        if (!el || !el.parentElement || typeof el.parentElement.animate !== 'function') return;
        let onceki = parseInt(el.textContent, 10) || 0;
        new MutationObserver(() => {
            const simdi = parseInt(el.textContent, 10) || 0;
            const artti = simdi > onceki;
            onceki = simdi;
            if (!artti || azalt.matches || performance.now() - baslangic < 2500) return;
            el.parentElement.animate(
                [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
                { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
            );
        }).observe(el, { childList: true, characterData: true, subtree: true });
    }
    sayacTepkisi('total-stars');
    sayacTepkisi('total-coins');
})();

/* Raf kaydırma göstergesi (stiller: css/hub.css "Jöle kaydırma çubuğu").
   Dokunmatikte tarayıcının kendi çubuğu kaydırma bitince kaybolur; yatay rafın kaydırılabildiği anlaşılsın diye her
   .raf-ray'in altına küçük, kalıcı bir gösterge konur. Yalnız gösterir: dokunma almaz (parmak rafı kaydırır), ekran
   okuyucudan gizlidir (raf zaten yerel olarak kaydırılıyor). İmleçli cihazda CSS gizler, burada da hesap yapılmaz. */
(function () {
    'use strict';

    if (!('MutationObserver' in window) || typeof window.matchMedia !== 'function') return;
    // Raflar iki kapta çizilir: "Devam et" (#hub-continue, en çok 3 geniş kart → telefonda taşar) ve #hub-grid
    const kaplar = ['hub-continue', 'hub-grid'].map((id) => document.getElementById(id)).filter(Boolean);
    if (!kaplar.length) return;
    const raylar = () => kaplar.flatMap((kap) => Array.from(kap.querySelectorAll('.raf-ray')));

    const kaba = window.matchMedia('(pointer: coarse)');
    const kayit = new WeakMap();      // .raf-ray → { iz, tutamak, bekliyor }

    function guncelle(ray) {
        const k = kayit.get(ray);
        if (!k) return;
        k.bekliyor = false;
        const tasma = ray.scrollWidth - ray.clientWidth;
        if (tasma <= 4 || !ray.clientWidth) { k.iz.hidden = true; return; }
        k.iz.hidden = false;
        const en = Math.max(24, Math.min(100, (ray.clientWidth / ray.scrollWidth) * 100));      // tutamak eni (izin yüzdesi)
        const oran = Math.max(0, Math.min(1, ray.scrollLeft / tasma));
        k.tutamak.style.width = en + '%';
        // translateX yüzdesi tutamağın kendi enine göredir: izin boşta kalan (100 - en)% kısmı = tutamak eninin şu katı
        k.tutamak.style.transform = 'translateX(' + (oran * (100 - en) / en * 100).toFixed(2) + '%)';
    }
    function iste(ray) {
        const k = kayit.get(ray);
        if (!k || k.bekliyor || !kaba.matches) return;
        k.bekliyor = true;
        window.requestAnimationFrame(() => guncelle(ray));
    }
    function bagla() {
        for (const ray of raylar()) {
            if (kayit.has(ray)) { iste(ray); continue; }      // içerik değişmiş olabilir (kart eklendi/çıktı)
            const iz = document.createElement('div');
            iz.className = 'raf-gosterge';
            iz.setAttribute('aria-hidden', 'true');
            iz.hidden = true;
            const tutamak = document.createElement('i');
            iz.appendChild(tutamak);
            ray.insertAdjacentElement('afterend', iz);
            kayit.set(ray, { iz, tutamak, bekliyor: false });
            ray.addEventListener('scroll', () => iste(ray), { passive: true });
            iste(ray);
        }
    }
    function hepsi() { for (const ray of raylar()) iste(ray); }

    const gozlemci = new MutationObserver(bagla);
    for (const kap of kaplar) gozlemci.observe(kap, { childList: true, subtree: true });
    if (typeof kaba.addEventListener === 'function') kaba.addEventListener('change', hepsi);
    window.addEventListener('resize', hepsi, { passive: true });
    // Hub gizliyken çizilen raylar 0 en ölçer (açılışta #hub .hidden; oyundan dönüş). Hub görünür olunca HEPSİ birden
    // yeniden ölçülür — ray ekrana kaydırılınca değil: gösterge sonradan belirip alttaki rafları itmesin.
    // Tek gözcü hub kabında; ray başına gözlemci ve ResizeObserver YOK (hub kalıcı boyut gözlemcisi tutmaz:
    // tests/on-parmak.spec.js oyun dışında 0 bekler; pencere boyutu `resize`, içerik değişimi MutationObserver ile gelir).
    const hub = document.getElementById('hub');
    if (hub && 'IntersectionObserver' in window) {
        new IntersectionObserver((girdiler) => { if (girdiler.some((g) => g.isIntersecting)) hepsi(); }).observe(hub);
    }
    bagla();
})();
