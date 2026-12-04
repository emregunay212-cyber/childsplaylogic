# Görsel kaynakları ve lisansları

Sitede kullanılan ikon, illüstrasyon ve arayüz görselleri **hazır kaynaklardan** alınır; elle çizilmez, emoji setleri ikon olarak kullanılmaz.
Yeni bir görsel eklenmeden önce lisansı birincil kaynaktan okunur ve buraya kaydedilir. Depo herkese açık olduğu için lisans,
dosyaların açık depoda durmasına izin vermelidir (tercih: CC0 / MIT / Apache; atıf gerekiyorsa atıf burada ve sitede verilir).

| Görsel | Kaynak | Lisans | Sürüm / tarih | Yükümlülük | Depodaki yer |
|---|---|---|---|---|---|
| Hub oyun ikonları (64) | [with icons](https://github.com/withevergrow/withicons) — "Plush" stili, npm `@withicons/static` | MIT | 0.6.0 · 4 Ara 2026 | Lisans metni depoda durur | `assets/images/hub/<slug>.svg`, lisans `assets/images/hub/LICENSE-withicons.txt`, eşleme `data/icons.json` |
| Üst çubuk ikonları (7) ve bölüm ikonları (7) | Aynı set (with icons Plush) | MIT | 0.6.0 · 4 Ara 2026 | Aynı | `assets/images/ui/*.svg`, `assets/images/categories/*.svg`; eşleme `data/icons.json` "dosyalar" |
| Oyun kartı tasarımı (3B cam kart) | [Uiverse.io](https://uiverse.io) "smart-liger-5", Smit-Prajapati — [kaynak](https://github.com/uiverse-io/galaxy/blob/main/Cards/Smit-Prajapati_smart-liger-5.html) | MIT (uiverse-io/galaxy) | 4 Ara 2026 | Telif ve lisans notu korunur (bu tablo + CSS başlığı) | `css/hub.css` "3B cam kart" (ölçek ve renkler uyarlandı), `js/app.js` `.kart-halka` |
| Üst çip tasarımı (jöle düğme) | [Uiverse.io](https://uiverse.io) "horrible-husky-70" (Jelly Button), vinodjangid07 — [kaynak](https://github.com/uiverse-io/galaxy/blob/main/Buttons/vinodjangid07_horrible-husky-70.html) | MIT (uiverse-io/galaxy) | 4 Ara 2026 | Aynı | `css/hub.css` "Jöle çip" |
| Raf ve çip satırı kaydırma çubuğu, dokunmatik raf göstergesi | Aynı jöle düğmeden türetildi (aynı renkler ve iç gölgeler; ayrı bir hazır çubuk tasarımı kullanılmadı) | MIT (uiverse-io/galaxy) | 4 Ara 2026 | Aynı | `css/hub.css` "Jöle kaydırma çubuğu", `js/hub-hareket.js` `.raf-gosterge` |
| Oyun kartı tür renkleri (17 renk ailesi) | [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) v3 varsayılan paleti — [`src/public/colors.js`](https://github.com/tailwindlabs/tailwindcss/blob/v3.4.17/src/public/colors.js), 300 / 400 / 500 basamakları, değerler değiştirilmeden | MIT (Tailwind Labs, Inc.) | 3.4.17 · 4 Ara 2026 | Telif ve lisans notu korunur (bu tablo + CSS başlığı) | `css/hub.css` "Tür rengi" |

## Kurallar
- İkon dosyaları kaynaktan **değiştirilmeden** alınır (`npm run icons`); `data/icons.json` her dosyanın sha256 özetini tutar ve
  `npm run icons:check` (CI) dosyanın kaynaktakiyle aynı olduğunu, betik ya da dış bağlantı içermediğini denetler.
- Zemin, renk ve boyut CSS'ten verilir; görsel dosyasının içi düzenlenmez.
- Dış adresten canlı görsel çekilmez (site CSP'si): her görsel depoda barındırılır.

## Değerlendirilip seçilmeyenler (4 Ara 2026)
- Emoji setleri (Fluent Emoji, Twemoji, OpenMoji, Noto): ikon olarak istenmiyor.
- Icons8: ücretsiz katman 100 px ve değiştirme yasağıyla sınırlı; ücretli lisansta da dosyalar açık depoya konamıyor.
- Freepik / Flaticon / Storyset, Vecteezy, IconScout: ücretsiz katmanda yeniden dağıtım yasağı açık depoyla çatışıyor.
- GCompris etkinlik ikonları (çoğu CC BY-SA 4.0): uygun ama atıf + aynı-lisans koşullu ve her oyunu karşılamıyor.

## Henüz hazır kaynağa geçmeyenler
Maskot (`assets/maskot/`), paylaşım görseli (`og-image.png`), ana ekran sahnesi (CSS gökyüzü/güneş/bulut/çim), oyun içi araç çubuğu ikonları
ve oyunların kendi içindeki grafikler hâlâ eski elle çizimdir; sırayla değiştirilecek. `/oyunlar/` liste kartları henüz eski kart düzeninde.
