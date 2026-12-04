#!/usr/bin/env node
/* ============================================
   Hub ikonları — HAZIR ikon seti (elle çizim yok, emoji seti yok)
   --------------------------------------------
   data/icons.json her oyunun (data/games.json slug) hazır ikon setindeki adını tutar. İkon dosyaları kaynaktan
   DEĞİŞTİRİLMEDEN alınır ve assets/images/hub/<slug>.svg olarak depoda barındırılır (CSP: dış adresten canlı
   çekilmez). Zemin karosu CSS'ten gelir (css/hub.css .card-icon, css/landing.css .g-ikon).

   Kullanım:
     node tools/build-icons.js --check    # CI: her oyunun ikonu var, dosya kaynaktaki haliyle aynı (sha256), güvenli
     node tools/build-icons.js --fetch    # eksik/değişen ikonları sabit sürümlü kaynaktan indirir, sha256'yı yazar
     node tools/build-icons.js --fetch --all   # hepsini yeniden indirir (set sürümü değişince)

   Yeni oyun: data/icons.json "ikonlar"a { "<slug>": { "ad": "<ikon adı>" } } ekle → npm run icons.
   İkon adları: kaynak.taban adresindeki dosya adları (uzantısız); liste için kaynak.adres.
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const ICONS_REL = 'data/icons.json';
const GAMES_REL = 'data/games.json';
const HUB_REL = 'assets/images/hub';
const AD_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DOSYA_RE = /^assets\/images\/[a-z0-9/_-]+\.svg$/;   // yalnız assets/images altı, üst dizine çıkış yok

function fail(msg) {
    console.error(`[icons] HATA: ${msg}`);
    process.exit(1);
}

function readJson(rel) {
    try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) { return fail(`${rel} okunamadı: ${e.message}`); }
}

// git autocrlf çalışma kopyasında CRLF üretebilir; özet LF'ye indirgenmiş içerikten alınır (CI Linux = LF)
function sha256(text) {
    return crypto.createHash('sha256').update(text.replace(/\r\n/g, '\n'), 'utf8').digest('base64');
}

// <img> içinde betik çalışmaz; yine de depoya yalnız "düz çizim" SVG girsin
function unsafeReason(svg) {
    if (!/^\s*<svg[\s>]/i.test(svg)) return '<svg> ile başlamıyor';
    if (/<script[\s>]/i.test(svg)) return '<script> içeriyor';
    if (/<foreignObject[\s>]/i.test(svg)) return '<foreignObject> içeriyor';
    if (/\son[a-z]+\s*=/i.test(svg)) return 'olay özniteliği (on*=) içeriyor';
    if (/(?:href|src)\s*=\s*["'](?!#)/i.test(svg)) return 'dış bağlantı (href/src) içeriyor';
    if (/url\(\s*["']?(?!#)/i.test(svg)) return 'dış url() içeriyor';
    return null;
}

function get(url) {
    return new Promise((resolve, reject) => {
        https.get(url, { headers: { 'User-Agent': 'build-icons' } }, (res) => {
            if (res.statusCode !== 200) { res.resume(); reject(new Error(`${url} → HTTP ${res.statusCode}`)); return; }
            const parts = [];
            res.on('data', (c) => parts.push(c));
            res.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
        }).on('error', reject);
    });
}

function load() {
    const icons = readJson(ICONS_REL);
    const games = readJson(GAMES_REL).games;
    const k = icons.kaynak || {};
    if (!/^https:\/\/[^\s]+\/$/.test(k.taban || '')) fail(`${ICONS_REL}: kaynak.taban https ile başlayıp / ile bitmeli`);
    if (!k.lisans || !k.lisansDosyasi) fail(`${ICONS_REL}: kaynak.lisans ve kaynak.lisansDosyasi zorunlu`);
    return { icons, games, k };
}

function check() {
    const { icons, games, k } = load();
    const errors = [];
    const slugs = new Set(games.map((g) => g.slug));
    for (const g of games) {
        const rec = icons.ikonlar[g.slug];
        const rel = `${HUB_REL}/${g.slug}.svg`;
        if (!rec) { errors.push(`${g.slug}: ${ICONS_REL} "ikonlar"da kayıt yok (yeni oyun? ikon adı ekle → npm run icons)`); continue; }
        if (!AD_RE.test(rec.ad || '')) { errors.push(`${g.slug}: ikon adı geçersiz (${rec.ad})`); continue; }
        const file = path.join(ROOT, rel);
        if (!fs.existsSync(file)) { errors.push(`${g.slug}: ${rel} yok (npm run icons)`); continue; }
        const svg = fs.readFileSync(file, 'utf8');
        const why = unsafeReason(svg);
        if (why) errors.push(`${rel}: ${why}`);
        if (!rec.sha256) errors.push(`${g.slug}: sha256 boş (npm run icons)`);
        else if (sha256(svg) !== rec.sha256) errors.push(`${rel}: içerik kaynaktakinden farklı (elle düzenlenmiş? npm run icons)`);
    }
    // Arayüz ve bölüm ikonları: "dosyalar" { "<depo yolu>.svg": { ad, sha256 } } — aynı set, aynı denetim
    for (const [rel, rec] of Object.entries(icons.dosyalar || {})) {
        if (!DOSYA_RE.test(rel)) { errors.push(`${ICONS_REL} dosyalar: geçersiz yol (${rel})`); continue; }
        if (!AD_RE.test(rec.ad || '')) { errors.push(`${rel}: ikon adı geçersiz (${rec.ad})`); continue; }
        const file = path.join(ROOT, rel);
        if (!fs.existsSync(file)) { errors.push(`${rel} yok (npm run icons)`); continue; }
        const svg = fs.readFileSync(file, 'utf8');
        const why = unsafeReason(svg);
        if (why) errors.push(`${rel}: ${why}`);
        if (!rec.sha256) errors.push(`${rel}: sha256 boş (npm run icons)`);
        else if (sha256(svg) !== rec.sha256) errors.push(`${rel}: içerik kaynaktakinden farklı (elle düzenlenmiş? npm run icons)`);
    }
    for (const slug of Object.keys(icons.ikonlar)) if (!slugs.has(slug)) errors.push(`${ICONS_REL}: "${slug}" ${GAMES_REL}'da yok`);
    for (const f of fs.readdirSync(path.join(ROOT, HUB_REL))) {
        if (f.endsWith('.svg') && !slugs.has(f.slice(0, -4))) errors.push(`${HUB_REL}/${f}: hiçbir oyuna ait değil`);
    }
    if (!fs.existsSync(path.join(ROOT, k.lisansDosyasi))) errors.push(`${k.lisansDosyasi} yok (ikon setinin lisans metni depoda durmalı)`);
    if (errors.length) {
        for (const e of errors) console.error(`[icons] ${e}`);
        fail(`${errors.length} sorun`);
    }
    const ek = Object.keys(icons.dosyalar || {}).length;
    console.log(`[icons] check OK — ${games.length} oyun + ${ek} arayüz/bölüm ikonu (${k.ad} ${k.stil}, ${k.lisans}); dosyalar kaynakla aynı`);
}

async function fetchAll(all) {
    const { icons, games, k } = load();
    let written = 0;
    for (const g of games) {
        const rec = icons.ikonlar[g.slug];
        if (!rec) fail(`${g.slug}: ${ICONS_REL} "ikonlar"da kayıt yok`);
        if (!AD_RE.test(rec.ad || '')) fail(`${g.slug}: ikon adı geçersiz (${rec.ad})`);
        const file = path.join(ROOT, HUB_REL, `${g.slug}.svg`);
        const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
        if (!all && have !== null && rec.sha256 && sha256(have) === rec.sha256) continue;
        const svg = await get(`${k.taban}${rec.ad}.svg`);
        const why = unsafeReason(svg);
        if (why) fail(`${rec.ad}.svg: ${why}`);
        fs.writeFileSync(file, svg);
        rec.sha256 = sha256(svg);
        written += 1;
        console.log(`[icons] ${g.slug} ← ${rec.ad}`);
    }
    for (const [rel, rec] of Object.entries(icons.dosyalar || {})) {
        if (!DOSYA_RE.test(rel)) fail(`${ICONS_REL} dosyalar: geçersiz yol (${rel})`);
        if (!AD_RE.test(rec.ad || '')) fail(`${rel}: ikon adı geçersiz (${rec.ad})`);
        const file = path.join(ROOT, rel);
        const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
        if (!all && have !== null && rec.sha256 && sha256(have) === rec.sha256) continue;
        const svg = await get(`${k.taban}${rec.ad}.svg`);
        const why = unsafeReason(svg);
        if (why) fail(`${rec.ad}.svg: ${why}`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, svg);
        rec.sha256 = sha256(svg);
        written += 1;
        console.log(`[icons] ${rel} ← ${rec.ad}`);
    }
    const lic = path.join(ROOT, k.lisansDosyasi);
    if (k.lisansAdresi && (all || !fs.existsSync(lic))) {
        fs.writeFileSync(lic, await get(k.lisansAdresi));
        console.log(`[icons] lisans ← ${k.lisansAdresi}`);
    }
    fs.writeFileSync(path.join(ROOT, ICONS_REL), `${JSON.stringify(icons, null, 2)}\n`);
    console.log(`[icons] ${written} ikon yazıldı (${games.length} oyun)`);
}

const args = process.argv.slice(2);
if (args.includes('--fetch')) fetchAll(args.includes('--all')).catch((e) => fail(e.message));
else check();
