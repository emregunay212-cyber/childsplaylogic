# Kardan Adam Bahçesi — kaynak ve lisanslar

- Oyun: Halil İbrahim Eriş — https://github.com/Halilibrahimeris/kardan-adam-bahcesi
  (derleme `3f75082`, 25 Kas 2026). Depoda yalnız Unity WebGL derleme çıktısı vardır; Unity kaynak projesi burada değil.
- 3D modeller, efekt dokuları ve sesler: Kenney (https://kenney.nl) — CC0.
- Yazı tipi: Fredoka — SIL Open Font License.

Siteye alırken yapılanlar:
- `Build/*` dosyaları sabit adlarla kopyalandı (`kardan-adam-bahcesi.*`); içerikleri değiştirilmedi.
- Özgün `index.html`'deki satır içi betik `boot.js`'e taşındı (site CSP kuralı); tam ekran düğmesi ve `?debug=1` paneli çıkarıldı.
- `style.css` özgün `TemplateData/style.css`'tir (değiştirilmedi).
- `boot.js` fare kilidi yedeği: tarayıcı kilidi reddederse oyun "Devam etmek için tıkla"da takılıyordu; yazılımsal kilide geçilir.
