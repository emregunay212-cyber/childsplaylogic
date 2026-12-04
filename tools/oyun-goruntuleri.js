/* ============================================
   Oyun ekran görüntüleri — data/games.json → assets/images/ekran/<slug>.jpg (1200×630)
   ============================================
   Oyun sayfalarında (/oyunlar/<slug>/, seo/build_seo.py) görsel, VideoGame.image ve og:image olarak kullanılır.
   Görüntü oyunun KENDİ ekranıdır (elle çizim / hazır görsel değil): yerel sunucudan /?oyun=<slug> açılır, misafir
   tohumu ile giriş atlanır, oyun alanı (#game-area) çekilir. Firebase CDN engellenir (canlı veriye dokunulmaz).

   Kullanım:
     npm run goruntuler                 # eksik görüntüleri çeker
     npm run goruntuler -- --all        # hepsini yeniden çeker (oyun görselleri değişince)
     npm run goruntuler -- --only harf-tanima,penalti
   Sonra: python seo/build_seo.py  (sayfalar görüntüyü yalnız dosya varsa kullanır)

   Yalnız solo sürümü olan (module'lü) aktif oyunlar çekilir: yalnız-online oyunlar iki oyuncu ister, tek başına
   açılınca hepsi aynı lobi ekranını gösterir → görüntü üretilmez, sayfa görselsiz kalır.
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');
const { chromium } = require('@playwright/test');
const { seedGuest } = require('../tests/helpers/guest-seed.js');

const ROOT = path.resolve(__dirname, '..');
const OUT_REL = 'assets/images/ekran';
const PORT = Number(process.env.PORT || 8791);
// Çıktı 1200×630 (og:image oranı). Sayfa 800×420 CSS pikselinde 1,5 ölçekle çizilir: oyun arayüzü kadrajı doldurur,
// yazılar net kalır (1200 px genişlikte küçük oyunlar boş alanda kayboluyordu).
const W = 800;
const H = 420;
const OLCEK = 1.5;
const KALITE = 78;

// Açılışta menü/seviye ekranı gösteren oyunlar: oyunun kendisi görünsün diye sırayla tıklanacak seçiciler
// (oyun iframe içindeyse seçici iframe'de aranır; bulunamayan seçici atlanır) ve beklemeler (ms):
//   once = ilk tıklamadan önce, sonra = son tıklamadan sonra. Yeni oyun eklenince görüntü menüde kalıyorsa buraya yazılır.
// Kaydı olmayan oyunda VARSAYILAN denenir: games/<slug>/ "Bilgi serisi" oyunlarının ortak başlat düğmesi.
const VARSAYILAN = { tikla: ['#bPlay'] };
const ADIMLAR = {
    'bil-ve-fethet': { tikla: ['#btnSingle'] },
    'bilim-dedektifi': { tikla: ['.caseCard'] },
    'boyama': { tikla: ['.boyama-gallery-card >> nth=2'] },
    'klavye-kasifi': { tikla: ['.kk-picker__bolum'] },
    'fizik-firlatma': { tikla: ['.lvlBtn:not(.lockedL)'] },
    'satranc': { tikla: ['.chess-diff-card >> nth=1'] },
    'obur-delik': { tikla: ['.bolum-kart'], sonra: 8500 },      // 3B sahne + geri sayım
    'on-parmak': { tikla: ['.op-picker__bolum'] },
    'ritim-kosusu': { tikla: ['.bolum-kart'], sonra: 700 },     // koşu kendiliğinden başlar; ilk engelden önce
    'zindan-okcusu': { tikla: ['#goEndlessBtn'], sonra: 3500 },
    // Unity derlemeleri: açılış logosu geçsin
    'kardan-adam-bahcesi': { once: 16000 },
    'yercekimi-yolculugu': { once: 16000 },
    // geri sayım bitsin (space-waves: ilk çarpışmadan önce)
    'space-waves': { once: 3700 },
    'tetris': { once: 5500 },
};

const args = process.argv.slice(2);
const all = args.includes('--all');
const onlyArg = args.includes('--only') ? (args[args.indexOf('--only') + 1] || '') : '';
const only = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim()).filter(Boolean)) : null;

function reachable(url) {
    return new Promise((resolve) => {
        const req = http.get(url, (res) => { res.resume(); resolve(res.statusCode === 200); });
        req.on('error', () => resolve(false));
        req.setTimeout(1500, () => { req.destroy(); resolve(false); });
    });
}

async function main() {
    const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games;
    const active = games.filter((g) => g.active);
    const targets = active.filter((g) => g.module && (!only || only.has(g.slug)));
    const lockKeys = active.filter((g) => g.module).map((g) => g.slug);
    fs.mkdirSync(path.join(ROOT, OUT_REL), { recursive: true });

    const server = spawn(process.execPath, ['tests/static-server.js', '--port', String(PORT), '--root', '.'], { cwd: ROOT, stdio: 'ignore' });
    const base = `http://localhost:${PORT}`;
    try {
        let up = false;
        for (let i = 0; i < 40 && !up; i += 1) { up = await reachable(base + '/'); if (!up) await new Promise((r) => setTimeout(r, 250)); }
        if (!up) throw new Error('yerel sunucu açılmadı (port ' + PORT + ')');

        const browser = await chromium.launch();
        let done = 0; let skipped = 0; const failed = [];

        // Oyun alanı tam W×H olsun diye pencere yüksekliği bir kez ölçülür: araç çubuğu vb. pay = pencere − oyun alanı.
        // Böylece oyun kadraja göre yerleşir (tuval ölçeklenir, alt düğmeler kesilmez).
        let pay = 120;
        if (targets.length) {
            const context = await browser.newContext({ viewport: { width: W, height: H + pay }, deviceScaleFactor: OLCEK, locale: 'tr-TR' });
            await seedGuest(context, lockKeys);
            await context.route(/gstatic\.com\/firebasejs\//, (route) => route.abort());
            const page = await context.newPage();
            await page.goto(`${base}/?oyun=${targets[0].slug}`, { waitUntil: 'load' });
            await page.waitForSelector('#game-area > *', { state: 'attached', timeout: 20000 });
            const box = await page.locator('#game-area').boundingBox();
            pay = Math.round(H + pay - box.height);
            await context.close();
        }
        for (const g of targets) {
            const file = path.join(ROOT, OUT_REL, g.slug + '.jpg');
            if (!all && !only && fs.existsSync(file)) { skipped += 1; continue; }
            const context = await browser.newContext({ viewport: { width: W, height: H + pay }, deviceScaleFactor: OLCEK, locale: 'tr-TR' });
            await seedGuest(context, lockKeys);
            await context.route(/gstatic\.com\/firebasejs\//, (route) => route.abort());
            const page = await context.newPage();
            try {
                await page.goto(`${base}/?oyun=${g.slug}`, { waitUntil: 'load' });
                await page.waitForSelector('#game-area > *', { state: 'attached', timeout: 20000 });
                await page.waitForSelector('#game-area .game-loading', { state: 'detached', timeout: 30000 }).catch(() => {});
                const plan = ADIMLAR[g.slug] || VARSAYILAN;
                await page.waitForTimeout(plan.once || 2500);
                const kok = (await page.locator('#game-area iframe').count()) ? page.frameLocator('#game-area iframe').first() : page;
                let tiklandi = false;
                for (const sel of plan.tikla || []) {
                    const el = kok.locator(sel).first();
                    if (!(await el.count())) continue;
                    await el.click({ timeout: 3000 }).then(() => { tiklandi = true; }).catch(() => {});
                    await page.waitForTimeout(plan.ara || 900);
                }
                if (tiklandi) await page.waitForTimeout(plan.sonra || 2500);
                // Geçici bildirimler (günlük giriş, hata şeridi) oyunun parçası değil: görüntüye girmesin
                await page.evaluate(() => { for (const id of ['meta-toast', 'app-toast']) { const t = document.getElementById(id); if (t) t.remove(); } });
                const box = await page.locator('#game-area').boundingBox();
                if (!box || box.width < W - 2 || box.height < H - 2) throw new Error('oyun alanı beklenen boyutta değil: ' + JSON.stringify(box));
                await page.screenshot({ path: file, type: 'jpeg', quality: KALITE, clip: { x: box.x, y: box.y, width: W, height: Math.min(H, Math.floor(box.height)) } });
                done += 1;
                console.log(`[goruntu] ${g.slug} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
            } catch (e) {
                failed.push(g.slug + ': ' + String(e.message).split('\n')[0]);
            } finally {
                await context.close();
            }
        }
        await browser.close();
        console.log(`[goruntu] çekilen ${done}, atlanan (zaten var) ${skipped}, hata ${failed.length}`);
        for (const f of failed) console.log('  HATA ' + f);
        if (failed.length) process.exitCode = 1;
    } finally {
        server.kill();
    }
}

main().catch((e) => { console.error('[goruntu] ' + e.message); process.exit(1); });
