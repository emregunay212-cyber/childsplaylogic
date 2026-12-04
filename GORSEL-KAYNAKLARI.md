# Görsel kaynakları ve lisansları

Sitede kullanılan ikon, illüstrasyon ve arayüz görselleri **hazır kaynaklardan** alınır; elle çizilmez, emoji setleri ikon olarak kullanılmaz.
Yeni bir görsel eklenmeden önce lisansı birincil kaynaktan okunur ve buraya kaydedilir. Depo herkese açık olduğu için lisans,
dosyaların açık depoda durmasına izin vermelidir (tercih: CC0 / MIT / Apache; atıf gerekiyorsa atıf burada ve sitede verilir).

| Görsel | Kaynak | Lisans | Sürüm / tarih | Yükümlülük | Depodaki yer |
|---|---|---|---|---|---|
| Hub oyun ikonları (64) | [with icons](https://github.com/withevergrow/withicons) — "Plush" stili, npm `@withicons/static` | MIT | 0.6.0 · 4 Ara 2026 | Lisans metni depoda durur | `assets/images/hub/<slug>.svg`, lisans `assets/images/hub/LICENSE-withicons.txt`, eşleme `data/icons.json` |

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
Bölüm ikonları (`assets/images/categories/`), maskot (`assets/maskot/`), paylaşım görseli (`og-image.png`), ana ekran sahnesi (CSS)
ve oyunların kendi içindeki grafikler hâlâ eski elle çizimdir; sırayla değiştirilecek.
