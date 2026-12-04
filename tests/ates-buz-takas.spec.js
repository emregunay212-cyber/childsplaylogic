/* ============================================
   Ateş & Buz — onaylı karakter takası testi (iki oyuncu, tek sayfada iki iframe).
   --------------------------------------------
   Kural: bir taraf "Karakter değiştir" der → karşı tarafa soru gider → Evet derse karakterler yer değiştirir;
   Hayır derse ya da yanıt gelmezse hiçbir şey değişmez. Takas tek taraflı YAPILAMAZ.
   Denetlenen: soru yalnız karşı tarafta açılır, ret eşleşmeyi değiştirmez, onaydan sonra her oyuncunun tuşları
   YENİ karakterini yürütür (host-otoriter fizik: `hostState`'ten okunur), yanıtsız istek kendiliğinden kalkar.
   Canlı RTDB'ye DOKUNULMAZ: gstatic engellenir, tests/helpers/fake-rtdb.js sahte veritabanı kurar; oyun
   iframe'i `window.parent.firebase` kullandığından iki iframe aynı sahte ağacı paylaşır.
   Çalıştırma: npm run test:ates-buz  ·  yalnız bu: npx playwright test tests/ates-buz-takas.spec.js
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');

const LOBBY = 'TESTA';
const AB = `lobbies/${LOBBY}/ab`;

const test = base.extend({
    context: async ({ context }, use) => {
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await context.addInitScript(fakeFirebaseScript());
        await use(context);
    },
    errors: [async ({ page }, use) => {
        const pageErrors = [];
        const consoleErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.stack || String(err)));
        page.on('console', (msg) => {
            if (msg.type() !== 'error') return;
            const text = msg.text();
            if (/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(text)) return;
            consoleErrors.push(text);
        });
        await use();
        expect.soft(pageErrors, 'yakalanmamış JS hatası').toEqual([]);
        expect.soft(consoleErrors, 'console.error').toEqual([]);
    }, { auto: true }],
});

// Kurucu + misafir aynı sayfada iki iframe; üst pencere sahte Firebase'i taşır.
async function openTwoPlayers(page) {
    await page.goto('/robots.txt');
    await page.evaluate((lobby) => {
        document.body.textContent = '';
        for (const [role, name] of [['host', 'Zeynep'], ['guest', 'Ali']]) {
            const f = document.createElement('iframe');
            f.id = role;
            f.name = role;
            f.style.cssText = 'width:640px;height:480px;border:0;display:inline-block';
            // name = RAKİBİN adı (hub böyle verir): kurucunun rakibi Zeynep, misafirin rakibi Ali
            f.src = `/games/ates-buz/index.html?role=${role}&lobbyId=${lobby}&name=${name}`;
            document.body.appendChild(f);
        }
    }, LOBBY);
    const host = page.frameLocator('#host');
    const guest = page.frameLocator('#guest');
    await expect(host.locator('.ab-takas-ben')).toHaveText('Sen: Ateş');
    await expect(guest.locator('.ab-takas-ben')).toHaveText('Sen: Buz');
    // Kurucu durum yayınlamaya başladı mı (oyun döngüsü dönüyor)
    await expect.poll(() => page.evaluate((p) => !!window.__rtdb.get(p + '/hostState'), AB)).toBe(true);
    return { host, guest };
}

const rtdb = (page, sub) => page.evaluate((p) => window.__rtdb.get(p), sub ? `${AB}/${sub}` : AB);

async function key(page, role, type, k) {
    await page.frame({ name: role }).evaluate(([t, kk]) => {
        window.dispatchEvent(new KeyboardEvent(t, { key: kk, bubbles: true }));
    }, [type, k]);
}

// `role` oyuncusu yürüme tuşuna basınca hangi karakter yer değiştiriyor? (sağ duvara yaslıysa sola dener)
async function whoMoves(page, role) {
    const out = { fire: 0, water: 0 };
    for (const k of ['ArrowRight', 'ArrowLeft']) {
        const before = await rtdb(page, 'hostState');
        await key(page, role, 'keydown', k);
        await page.waitForTimeout(500);
        await key(page, role, 'keyup', k);
        await page.waitForTimeout(250);
        const after = await rtdb(page, 'hostState');
        out.fire = Math.max(out.fire, Math.abs(after.fire.x - before.fire.x));
        out.water = Math.max(out.water, Math.abs(after.water.x - before.water.x));
        if (out.fire > 5 || out.water > 5) break;
    }
    return out;
}

test('Ateş & Buz takas: soru karşı tarafa gider; Hayır değiştirmez, Evet karakterleri ve tuşları değiştirir', async ({ page }) => {
    test.setTimeout(60000);
    const { host, guest } = await openTwoPlayers(page);

    // Başlangıç: kurucu ateşi, misafir buzu yürütür
    let m = await whoMoves(page, 'host');
    expect(m.fire, 'takas öncesi kurucu ateşi yürütür').toBeGreaterThan(5);
    expect(m.water, 'takas öncesi kurucu buzu yürütmez').toBe(0);
    m = await whoMoves(page, 'guest');
    expect(m.water, 'takas öncesi misafir buzu yürütür').toBeGreaterThan(5);
    expect(m.fire, 'takas öncesi misafir ateşi yürütmez').toBe(0);

    // Kurucu ister → soru YALNIZ misafirde; kurucu bekler
    await host.locator('.ab-takas-btn').click();
    await expect(guest.locator('.ab-takas-soru')).toBeVisible();
    await expect(guest.locator('.ab-takas-soru-metin')).toHaveText('Ali karakter değiştirmek istiyor. Sen Ateş olacaksın. Kabul ediyor musun?');
    await expect(host.locator('.ab-takas-soru')).toBeHidden();
    await expect(host.locator('.ab-takas-btn')).toBeDisabled();
    await expect(host.locator('.ab-takas-btn')).toHaveText('Yanıt bekleniyor…');
    expect(await rtdb(page, 'guestEl'), 'onay gelmeden eşleşme değişmez').toBeNull();

    // Misafir reddeder → hiçbir şey değişmez, kurucuya bildirilir
    await guest.locator('.ab-takas-hayir').click();
    await expect(guest.locator('.ab-takas-soru')).toBeHidden();
    await expect(host.locator('.ab-takas-bildirim')).toHaveText('Zeynep karakter değiştirmek istemedi.');
    await expect(host.locator('.ab-takas-ben')).toHaveText('Sen: Ateş');
    await expect(guest.locator('.ab-takas-ben')).toHaveText('Sen: Buz');
    await expect.poll(() => rtdb(page, 'swapReq'), 'ret sonrası istek temizlenir').toBeNull();
    expect(await rtdb(page, 'guestEl')).toBeNull();
    await expect(host.locator('.ab-takas-btn'), 'ret sonrası kısa bekleme (soru yağmuru yok)').toBeDisabled();

    // Misafir ister → soru kurucuda; kurucu kabul eder → karakterler değişir
    await guest.locator('.ab-takas-btn').click();
    await expect(host.locator('.ab-takas-soru-metin')).toHaveText('Zeynep karakter değiştirmek istiyor. Sen Buz olacaksın. Kabul ediyor musun?');
    await expect(guest.locator('.ab-takas-soru')).toBeHidden();
    await host.locator('.ab-takas-evet').click();
    await expect(host.locator('.ab-takas-ben')).toHaveText('Sen: Buz');
    await expect(guest.locator('.ab-takas-ben')).toHaveText('Sen: Ateş');
    await expect(host.locator('.ab-takas-bildirim')).toHaveText('Karakterler değişti! Artık Buz sensin.');
    await expect(guest.locator('.ab-takas-bildirim')).toHaveText('Karakterler değişti! Artık Ateş sensin.');
    await expect(host.locator('.ab-takas-soru')).toBeHidden();
    expect(await rtdb(page, 'guestEl')).toBe('fire');
    expect(await rtdb(page, 'swapReq')).toBeNull();
    await expect(guest.locator('.ab-takas-btn')).toBeEnabled();

    // Takas sonrası tuşlar yeni karakteri yürütür
    m = await whoMoves(page, 'host');
    expect(m.water, 'takas sonrası kurucu buzu yürütür').toBeGreaterThan(5);
    expect(m.fire, 'takas sonrası kurucu ateşi yürütmez').toBe(0);
    m = await whoMoves(page, 'guest');
    expect(m.fire, 'takas sonrası misafir ateşi yürütür').toBeGreaterThan(5);
    expect(m.water, 'takas sonrası misafir buzu yürütmez').toBe(0);

    // Geri takas da çalışır (kurucunun ret beklemesi bitti)
    await expect(host.locator('.ab-takas-btn')).toBeEnabled();
    await host.locator('.ab-takas-btn').click();
    await guest.locator('.ab-takas-evet').click();
    await expect(host.locator('.ab-takas-ben')).toHaveText('Sen: Ateş');
    await expect(guest.locator('.ab-takas-ben')).toHaveText('Sen: Buz');
    expect(await rtdb(page, 'guestEl')).toBe('water');
});

test('Ateş & Buz takas: basılı tuş takasla yeni karaktere taşınmaz', async ({ page }) => {
    test.setTimeout(60000);
    const { host, guest } = await openTwoPlayers(page);

    // Misafir yürüme tuşunu basılı tutarken takas onaylanır. Kurucu, misafirin son girdisini buz karakterinde
    // saklar; takasla buz kurucuya geçer → sıfırlanmazsa buz, kurucu tuşa dokunana kadar kendi kendine yürür.
    let held = null;
    for (const k of ['ArrowRight', 'ArrowLeft']) {
        const before = await rtdb(page, 'hostState');
        await key(page, 'guest', 'keydown', k);
        await page.waitForTimeout(300);
        const after = await rtdb(page, 'hostState');
        if (Math.abs(after.water.x - before.water.x) > 5) { held = k; break; }
        await key(page, 'guest', 'keyup', k);
    }
    expect(held, 'misafir buzu yürütebiliyor (testin ön koşulu)').not.toBeNull();

    await host.locator('.ab-takas-btn').click();
    await guest.locator('.ab-takas-evet').click();
    await expect(host.locator('.ab-takas-ben')).toHaveText('Sen: Buz');
    await page.waitForTimeout(400);
    const a = await rtdb(page, 'hostState');
    await page.waitForTimeout(500);
    const b = await rtdb(page, 'hostState');
    expect(b.water.x, 'takas sonrası buz kendiliğinden yürümez').toBe(a.water.x);
    expect(b.fire.x, 'takas sonrası ateş kendiliğinden yürümez').toBe(a.fire.x);
    await key(page, 'guest', 'keyup', held);
});

test('Ateş & Buz takas: yanıtsız istek kendiliğinden kalkar, eşleşme değişmez', async ({ page }) => {
    test.setTimeout(60000);
    const { host, guest } = await openTwoPlayers(page);

    await host.locator('.ab-takas-btn').click();
    await expect(guest.locator('.ab-takas-soru')).toBeVisible();
    // İsteyen 20 sn bekler
    await expect(host.locator('.ab-takas-bildirim')).toHaveText('Zeynep yanıt vermedi.', { timeout: 25000 });
    await expect(guest.locator('.ab-takas-soru')).toBeHidden();
    expect(await rtdb(page, 'swapReq')).toBeNull();
    expect(await rtdb(page, 'guestEl')).toBeNull();
    await expect(host.locator('.ab-takas-ben')).toHaveText('Sen: Ateş');
});
