#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Birim testleri — seo/build_seo.py (saf fonksiyonlar; dosya yazmaz, git cagirmaz).
Calistir:  python seo/test_build_seo.py
"""
import json
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_seo as b  # noqa: E402
import games_data as gd  # noqa: E402

SAMPLE = dict(slug="ornek-oyun", name="Örnek Oyun", cat="Matematik", age="7-10", players="Tek kişilik",
              teaches="Toplama ve çıkarma", short="Kısa bir tanıtım cümlesi.", about="Uzun açıklama metni.")


def game(**over):
    return {**SAMPLE, **over}


class TitleTests(unittest.TestCase):
    def test_full_template_when_it_fits(self):
        self.assertEqual(b.build_title(game()), "Örnek Oyun Oyna – Ücretsiz Matematik Oyunu | Bilnet Oyun")

    def test_drops_category_part_first_when_too_long(self):
        t = b.build_title(game(cat="Çok Uzun Bir Kategori Adı Buraya"))
        self.assertEqual(t, "Örnek Oyun Oyna – Ücretsiz Oyun | Bilnet Oyun")

    def test_falls_back_to_brand_only_for_very_long_names(self):
        t = b.build_title(game(name="Otuz Karakterden Uzun Bir Oyun Adı X"))
        self.assertEqual(t, "Otuz Karakterden Uzun Bir Oyun Adı X Oyna | Bilnet Oyun")

    def test_inactive_title_says_coming_soon(self):
        self.assertEqual(b.build_title(game(active=False)), "Örnek Oyun – Çok Yakında | Bilnet Oyun")

    def test_all_real_titles_within_limit(self):
        for g in b.GAMES:
            self.assertLessEqual(len(b.build_title(g)), b.TITLE_MAX, g["slug"])


class DescriptionTests(unittest.TestCase):
    def test_appends_age_and_free_suffix(self):
        self.assertEqual(b.build_description(game(teaches="")), "Kısa bir tanıtım cümlesi. 7-10 yaş için ücretsiz, üyeliksiz.")

    def test_caps_at_limit_on_word_boundary_and_keeps_suffix(self):
        d = b.build_description(game(short="kelime " * 40))
        self.assertLessEqual(len(d), b.DESC_MAX)
        self.assertTrue(d.endswith("… 7-10 yaş için ücretsiz, üyeliksiz."))
        self.assertNotIn("kelim…", d)   # kelime ortasindan kesilmedi

    def test_all_real_descriptions_within_limit(self):
        for g in b.GAMES:
            self.assertLessEqual(len(b.build_description(g)), b.DESC_MAX, g["slug"])

    def test_short_description_gets_teaches(self):
        d = b.build_description(game(short="Kısa.", teaches="Toplama ve çıkarma"))
        self.assertEqual(d, "Kısa. Geliştirir: toplama ve çıkarma. 7-10 yaş için ücretsiz, üyeliksiz.")

    def test_long_description_has_no_teaches(self):
        uzun = "Uzun bir tanıtım cümlesi " * 4
        self.assertNotIn("Geliştirir", b.build_description(game(short=uzun.strip())))

    def test_all_real_descriptions_not_too_short(self):
        # arama sonucunda yarım/ince görünmesin (SEO denetimi, Ara 2026: en kısa 67 karakterdi)
        for g in b.GAMES:
            self.assertGreaterEqual(len(b.build_description(g)), 90, g["slug"])


class IframeNoindexTests(unittest.TestCase):
    def test_every_iframe_game_page_is_noindex(self):
        # games/<slug>/index.html yalnız iframe içinde açılır; aranabilir sayfa oyunlar/<slug>/ — kopya/ince
        # sayfa dizine girmesin (SEO denetimi: obur-delik ve ritim-kosusu'nda eksikti)
        kok = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "games")
        eksik = []
        for ad in sorted(os.listdir(kok)):
            p = os.path.join(kok, ad, "index.html")
            if not os.path.isfile(p):
                continue
            with open(p, encoding="utf-8") as f:
                html = f.read()
            if not re.search(r'<meta\s+name="robots"\s+content="[^"]*noindex', html):
                eksik.append(ad)
        self.assertEqual(eksik, [], "noindex eksik iframe oyun sayfaları")


class ParsingTests(unittest.TestCase):
    def test_age_range(self):
        self.assertEqual(b.age_range(game(age="7-10")), (7, 10))
        with self.assertRaises(ValueError):
            b.age_range(game(age="7+"))

    def test_players_range_derivations(self):
        self.assertEqual(b.players_range(game(players="Tek kişilik (AI'ya karşı)")), (1, 1))
        self.assertEqual(b.players_range(game(players="Online (5-30 kişi)")), (5, 30))
        self.assertEqual(b.players_range(game(players="Online 2 kişilik")), (2, 2))
        self.assertEqual(b.players_range(game(players="2 kişilik / online")), (2, 2))
        self.assertEqual(b.players_range(game(players="Online çok oyunculu")), (2, None))
        self.assertEqual(b.players_range(game(players="belirsiz")), None)

    def test_players_range_override_wins(self):
        self.assertEqual(b.players_range(game(players="online 2-4 kişi", players_range=(1, 4))), (1, 4))

    def test_play_modes(self):
        self.assertEqual(b.play_modes(game(players="Tek kişilik")), "SinglePlayer")
        self.assertEqual(b.play_modes(game(players="Online 2 kişilik")), "MultiPlayer")
        self.assertEqual(b.play_modes(game(players="Tek kişilik (bota karşı) ya da online 2-4 kişi")),
                         ["SinglePlayer", "MultiPlayer"])


class JsonLdTests(unittest.TestCase):
    def graph(self, g):
        return json.loads(b.jsonld_page(g, b.page_url(g), "2026-09-15"))["@graph"]

    def test_graph_has_game_org_breadcrumb(self):
        nodes = self.graph(game())
        self.assertEqual([n["@type"] for n in nodes], ["VideoGame", "Organization", "BreadcrumbList"])

    def test_game_node_fields(self):
        vg = self.graph(game(players="Online (5-30 kişi)"))[0]
        self.assertEqual(vg["name"], "Örnek Oyun")            # "- Bilnet Oyun" eki yok
        self.assertEqual(vg["@id"], "https://bilnetoyun.com/oyunlar/ornek-oyun/#game")
        self.assertEqual(vg["publisher"], {"@id": "https://bilnetoyun.com/#org"})
        self.assertEqual(vg["audience"]["suggestedMinAge"], 7)
        self.assertEqual(vg["audience"]["suggestedMaxAge"], 10)
        self.assertEqual(vg["numberOfPlayers"], {"@type": "QuantitativeValue", "minValue": 5, "maxValue": 30})
        self.assertEqual(vg["dateModified"], "2026-09-15")
        self.assertEqual(vg["applicationCategory"], "GameApplication")

    def test_org_node_has_parent_school_and_social_sameas(self):
        org = self.graph(game())[1]
        self.assertEqual(org["@id"], "https://bilnetoyun.com/#org")
        parent = org["parentOrganization"]
        self.assertEqual(parent["@type"], "EducationalOrganization")
        self.assertEqual(parent["name"], "Bilnet Okulları Balıkesir Kampüsü")
        self.assertEqual(parent["url"], "https://balikesir.bilnetokullari.com/")
        self.assertEqual(parent["sameAs"], ["https://www.instagram.com/bilnetbalikesir/",
                                            "https://www.facebook.com/bilnetbalikesir",
                                            "https://twitter.com/bilnetbalikesir"])
        self.assertNotIn("sameAs", org)            # Bilnet Oyun'un kendi sosyal hesabi yok
        self.assertNotIn("email", json.dumps(org))  # e-posta yayimlanmamis

    def test_breadcrumb_last_item_has_no_url(self):
        crumbs = self.graph(game())[2]["itemListElement"]
        self.assertEqual([c["name"] for c in crumbs], ["Ana Sayfa", "Oyunlar", "Örnek Oyun"])
        self.assertNotIn("item", crumbs[-1])

    def test_script_close_tag_is_escaped(self):
        out = b.jsonld_page(game(about="kötü </script> metin"), b.page_url(game()), "2026-09-15")
        self.assertNotIn("</script>", out)
        self.assertIn("kötü <\\/script> metin", out)


class PageTests(unittest.TestCase):
    def test_active_page(self):
        html = b.build_page(game(), "2026-09-15")
        self.assertIn('<a class="play" href="/?oyun=ornek-oyun">', html)
        self.assertIn('content="index, follow, max-image-preview:large"', html)
        for needle in ("imza-band", "/css/landing.css", "/css/imza.css", '"@graph"', "/css/fonts.css"):
            self.assertIn(needle, html)
        self.assertNotIn("fonts.googleapis.com", html)   # A9a: yazı tipleri self-host
        self.assertTrue(html.rstrip().endswith("</div>\n</body>\n</html>"))
        self.assertLess(html.index("</footer>"), html.index("imza-band"))   # imza en altta

    def test_inactive_page(self):
        html = b.build_page(game(active=False), "2026-09-15")
        self.assertIn('content="noindex, follow"', html)
        self.assertNotIn("Hemen Oyna", html)
        self.assertIn("Çok yakında", html)
        self.assertIn("<h1>Örnek Oyun</h1>", html)

    def test_no_apostrophe_typo(self):
        html = b.build_page(game(), "2026-09-15") + b.build_hub([game()], "2026-09-15") + b.build_llms([game()])
        self.assertNotIn("Oyun'te", html)


def jpeg_size(path):
    """(genislik, yukseklik) — JPEG SOF baslığından; ek kutuphane istemez (CI'da Pillow yok)."""
    with open(path, "rb") as f:
        data = f.read()
    if data[:2] != b"\xff\xd8":
        return None
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    return None


def real(slug):
    return next(g for g in b.GAMES if g["slug"] == slug)


class GamePageContentTests(unittest.TestCase):
    """Oyun sayfasi icerigi (SEO 2. asama): ekran goruntusu, soru basliklari, kunye, benzer oyunlar.
    Icerik data/games.json'dan gelir; verisi olmayan satir / gorseli olmayan oyun BASILMAZ."""

    def test_headings_one_h1_and_question_h2s(self):
        html = b.build_page(real("harf-tanima"), "2026-12-04")
        self.assertEqual(html.count("<h1>"), 1)
        self.assertEqual(re.findall(r"<h2[^>]*>(.*?)</h2>", html),
                         ["Harf Tanıma ne öğretir?", "Kimler için uygun?", "Nasıl oynanır?",
                          "Harf Tanıma oyununa benzer oyunlar"])
        self.assertIn("<p>Harf tanıma ve okuma hazırlığı.</p>", html)        # teaches -> cumle
        self.assertIn("Harf Tanıma, 4–7 yaş arası çocuklar için hazırlandı. "
                      "Anaokulu ve 1-2. Sınıf düzeyindeki öğrencilere uygundur.", html)

    def test_facts_come_from_data(self):
        self.assertEqual(b.page_facts(real("harf-tanima")), [
            ("Yaş", "4–7 yaş"), ("Sınıf düzeyi", "Anaokulu, 1-2. Sınıf"), ("Ders / alan", "Türkçe"),
            ("Tür", "Okul Öncesi"), ("Tur süresi", "Yaklaşık 5 dk"), ("Seviye", "3 seviye"),
            ("Oyuncu", "Tek kişilik"), ("Ücret", "Ücretsiz, üyelik gerekmez")])

    def test_facts_skip_missing_fields(self):
        # SAMPLE: minutes / levels / subject yok -> o satirlar ve "dakika" cumlesi yok
        labels = [k for k, _ in b.page_facts(game(age=[7, 10]))]
        self.assertEqual(labels, ["Yaş", "Sınıf düzeyi", "Tür", "Oyuncu", "Ücret"])
        self.assertNotIn("dakika", b.page_howto(game(), True))
        # levels = 1 "tek seviye" demek degildir (iframe oyunlarinda kademeler oyunun icinde) -> basilmaz
        self.assertNotIn("Seviye", [k for k, _ in b.page_facts(game(levels=1))])
        self.assertNotIn("seviye", b.page_howto(game(levels=1), True))
        self.assertIn("Oyunda 4 seviye vardır.", b.page_howto(game(levels=4), True))
        self.assertIn("Bir tur yaklaşık 3 dakika sürer.", b.page_howto(game(minutes=3), True))
        # ders adi turle ayniysa (Strateji / Strateji) tek satir
        self.assertEqual([k for k, _ in b.page_facts(game(age=[7, 10], subject="matematik"))],
                         ["Yaş", "Sınıf düzeyi", "Tür", "Oyuncu", "Ücret"])
        self.assertIn(("Ders / alan", "Matematik"), b.page_facts(game(age=[7, 10], subject="matematik", cat="Bulmaca")))

    def test_howto_online_notes_only_where_true(self):
        solo, both, online = real("harf-tanima"), real("satranc"), real("ates-buz")
        self.assertTrue(both["also_online"] and not online.get("module"))
        self.assertNotIn("çevrim içi", b.page_howto(solo, True))
        self.assertIn("Online Çok Oyunculu", b.page_howto(both, True))
        self.assertNotIn("en az bir oyuncu gerekir", b.page_howto(both, True))
        self.assertIn("en az bir oyuncu gerekir", b.page_howto(online, True))
        self.assertNotIn("Online Çok Oyunculu", b.page_howto(online, True))

    def test_no_emoji_chip_row(self):
        html = b.build_page(real("harf-tanima"), "2026-12-04")
        self.assertNotIn('class="meta"', html)
        for emoji in ("👤", "🎯", "🏷️", "🧠"):
            self.assertNotIn(emoji, html)

    def test_screenshot_used_only_when_file_exists(self):
        with_shot = without = 0
        for g in b.GAMES:
            html = b.build_page(g, "2026-12-04")
            vg = json.loads(b.jsonld_page(g, b.page_url(g), "2026-12-04"))["@graph"][0]
            url = f"{b.SITE}/{b.EKRAN_DIR}/{g['slug']}.jpg"
            if b.screenshot_rel(g) and b.is_active(g):
                with_shot += 1
                self.assertIn(f'<figure class="ekran"><img src="/{b.EKRAN_DIR}/{g["slug"]}.jpg" '
                              f'alt="{b.esc(g["name"])} oyununun ekran görüntüsü" width="1200" height="630"', html, g["slug"])
                self.assertIn(f'<meta property="og:image" content="{url}">', html, g["slug"])
                self.assertIn(f'<meta name="twitter:image" content="{url}">', html, g["slug"])
                self.assertEqual(vg["image"], url)
                self.assertEqual(vg["screenshot"]["url"], url)
                self.assertNotIn('loading="lazy"', html.split("</figure>")[0])      # LCP gorseli tembel yuklenmez
            else:
                without += 1
                self.assertNotIn('class="ekran"', html, g["slug"])
                self.assertIn(f'<meta property="og:image" content="{b.OG_IMAGE}">', html, g["slug"])
                self.assertNotIn("screenshot", vg)
                self.assertEqual(vg["image"], b.OG_IMAGE)
        self.assertGreater(with_shot, 40)
        self.assertGreater(without, 0)      # yalniz-online / pasif oyunlar gorselsiz kalir

    def test_inactive_page_has_no_screenshot_even_if_file_exists(self):
        g = dict(real("harf-tanima"), active=False)
        self.assertNotIn('class="ekran"', b.build_page(g, "2026-12-04"))

    def test_screenshot_files_match_catalog(self):
        folder = os.path.join(b.ROOT, *b.EKRAN_DIR.split("/"))
        files = sorted(f for f in os.listdir(folder) if not f.startswith("."))
        solo = sorted(g["slug"] + ".jpg" for g in b.GAMES if b.is_active(g) and g.get("module"))
        # Solo surumu olan her aktif oyunun goruntusu vardir; fazlasi (silinen / kapanan oyun) yoktur.
        # Yeni oyun eklendiyse: npm run goruntuler  (tools/oyun-goruntuleri.js), sonra python seo/build_seo.py
        self.assertEqual(files, solo)
        for f in files:
            path = os.path.join(folder, f)
            self.assertEqual(jpeg_size(path), (b.EKRAN_W, b.EKRAN_H), f)
            self.assertLess(os.path.getsize(path), 200 * 1024, f)

    def test_jsonld_extra_fields(self):
        vg = json.loads(b.jsonld_page(real("harf-tanima"), "u", "2026-12-04"))["@graph"][0]
        self.assertEqual(vg["typicalAgeRange"], "4-7")
        self.assertEqual(vg["educationalLevel"], ["Anaokulu", "1-2. Sınıf"])
        self.assertEqual(vg["timeRequired"], "PT5M")
        self.assertNotIn("timeRequired", json.loads(b.jsonld_page(game(), "u", "2026-12-04"))["@graph"][0])


class SimilarGamesTests(unittest.TestCase):
    def test_real_lists_are_valid_and_deterministic(self):
        slugs = {g["slug"] for g in b.GAMES if b.is_active(g)}
        for g in b.GAMES:
            sim = b.similar_games(g)
            got = [o["slug"] for o in sim]
            self.assertEqual(len(got), b.BENZER_ADET, g["slug"])
            self.assertEqual(len(set(got)), len(got), g["slug"])
            self.assertNotIn(g["slug"], got)
            self.assertTrue(set(got) <= slugs, g["slug"])            # pasif oyuna baglanti yok
            self.assertEqual(got, [o["slug"] for o in b.similar_games(g)])

    def test_age_fit_outranks_topic(self):
        me = game(slug="ben", age=[4, 7], subject="turkce", section="harf", module="X")
        pool = [
            game(slug="ayni-konu-buyuk-yas", age=[7, 12], subject="turkce", section="harf", module="X"),
            game(slug="ayni-yas-baska-konu", age=[4, 7], subject="spor", section="strateji", cat="Spor", module="X"),
            game(slug="yasi-kesismeyen-ayni-konu", age=[9, 12], subject="turkce", section="harf", module="X"),
            game(slug="kapali", age=[4, 7], subject="turkce", section="harf", module="X", active=False),
            me,
        ]
        self.assertEqual([o["slug"] for o in b.similar_games(me, pool)],
                         ["ayni-yas-baska-konu", "ayni-konu-buyuk-yas", "yasi-kesismeyen-ayni-konu"])

    def test_tie_breaks_by_catalog_order(self):
        me = game(slug="ben", age=[6, 9], module="X")
        pool = [game(slug=s, age=[6, 9], module="X") for s in ("b", "a", "c")]
        self.assertEqual([o["slug"] for o in b.similar_games(me, pool, limit=2)], ["b", "a"])

    def test_page_cards_are_h3_and_link_to_game_pages(self):
        g = real("harf-tanima")
        html = b.build_page(g, "2026-12-04")
        block = html.split('<section class="benzer"')[1].split("</section>")[0]
        self.assertEqual(re.findall(r'<a class="g" href="(/oyunlar/[a-z0-9-]+/)"', block),
                         [f"/oyunlar/{o['slug']}/" for o in b.similar_games(g)])
        self.assertEqual(block.count("<h3>"), b.BENZER_ADET)
        self.assertNotIn("<h2>", block.split("</h2>", 1)[1])          # kart adlari h3 (bolum basligi h2)
        self.assertIn("<h2>", b.build_hub([g], "2026-12-04"))         # /oyunlar/ listesinde kart adi h2 kalir

    def test_every_page_keeps_link_to_hub(self):
        for g in b.GAMES:
            self.assertIn('<a href="/oyunlar/">Tüm eğitici oyunları gör</a>', b.build_page(g, "2026-12-04"), g["slug"])


class HubSitemapLlmsTests(unittest.TestCase):
    def test_hub_lists_only_given_games_and_itemlist(self):
        active = [game(), game(slug="ikinci", name="İkinci")]
        html = b.build_hub(active, "2026-09-15")
        self.assertEqual(html.count('class="g"'), 2)
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S).group(1))["@graph"]
        self.assertEqual(graph[0]["@type"], "CollectionPage")
        self.assertEqual(graph[0]["mainEntity"]["numberOfItems"], 2)
        self.assertEqual(graph[0]["mainEntity"]["itemListElement"][1]["url"], "https://bilnetoyun.com/oyunlar/ikinci/")
        self.assertIn("imza-band", html)

    def test_hub_title_and_description_within_limits(self):
        n = sum(1 for g in b.GAMES if b.is_active(g))
        self.assertLessEqual(len(b.hub_title(n)), b.TITLE_MAX)
        self.assertLessEqual(len(b.hub_description(n)), b.DESC_MAX)

    def test_sitemap_has_only_loc_and_lastmod(self):
        xml = b.build_sitemap([("https://bilnetoyun.com/", "2026-06-17"), ("https://bilnetoyun.com/oyunlar/", "2026-09-15")])
        self.assertEqual(xml.count("<loc>"), 2)
        self.assertIn("<lastmod>2026-06-17</lastmod>", xml)
        self.assertNotIn("changefreq", xml)
        self.assertNotIn("priority", xml)

    def test_llms_one_line_per_game_with_turkish_chars(self):
        txt = b.build_llms([game(short="Çğışöü korunur.")])
        self.assertIn("- [Örnek Oyun](https://bilnetoyun.com/oyunlar/ornek-oyun/): Çğışöü korunur.", txt)
        self.assertIn("https://bilnetoyun.com/sitemap.xml", txt)
        self.assertIn("https://bilnetoyun.com/oyunlar/", txt)

    def test_llms_total_counts_also_online(self):
        txt = b.build_llms([game(also_online=True), game(slug="b", name="B")])
        self.assertIn("3 oyun", txt)
        self.assertIn("2 sayfa; Örnek Oyun için", txt)


class DataTests(unittest.TestCase):
    def test_real_data_validates(self):
        b.validate_data()

    def test_inactive_set_and_new_records_present(self):
        # Kapalı oyunlar burada TEK TEK yazılır: bir oyun sessizce kapanmasın (kapatma bilinçli karardır).
        slugs = {g["slug"] for g in b.GAMES}
        self.assertTrue({"son-kart", "hava-hokeyi", "zipla-topla-coop"} <= slugs)
        self.assertEqual(
            sorted(g["slug"] for g in b.GAMES if not b.is_active(g)),
            sorted(["kelime-madeni-3d"]),
        )

    def test_fresh_render_falls_back_to_today_for_untracked_file(self):
        text, date, source = b.render_fresh("oyunlar/boyle-bir-dosya-yok/index.html", lambda d: "x" + d)
        self.assertEqual((text, date, source), ("x" + b.TODAY, b.TODAY, "bugun"))


STATIC_SAMPLE = dict(
    slug="ornek-sayfa", title="Örnek Sayfa Başlığı", nav="Örnek", description="Kısa açıklama {toplam_oyun} oyun.",
    lead="Giriş cümlesi.", note="Uyarı <notu>.",
    sections=[("Birinci Bölüm", "birinci", ["Düz paragraf {toplam_oyun}.", "<ul>\n<li>madde</li>\n</ul>"]),
              ("İkinci Bölüm", "ikinci", ["<!-- yorum -->", "Son paragraf."])])


def static(**over):
    return {**STATIC_SAMPLE, **over}


class StaticPageTests(unittest.TestCase):
    def graph(self, html):
        return json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S).group(1))["@graph"]

    def test_title_defaults_to_brand_suffix_and_page_title_wins(self):
        self.assertEqual(b.static_title(static()), "Örnek Sayfa Başlığı | Bilnet Oyun")
        self.assertEqual(b.static_title(static(page_title="Özel Başlık")), "Özel Başlık")

    def test_placeholder_filled_in_description_lead_and_body(self):
        html = b.build_static(static(lead="Toplam {toplam_oyun} oyun."), "2026-09-15", 57)
        self.assertIn('content="Kısa açıklama 57 oyun."', html)
        self.assertIn('<p class="tagline">Toplam 57 oyun.</p>', html)
        self.assertIn("<p>Düz paragraf 57.</p>", html)

    def test_page_skeleton_canonical_robots_imza(self):
        html = b.build_static(static(), "2026-09-15", 57)
        self.assertIn('<html lang="tr">', html)
        self.assertIn('<link rel="canonical" href="https://bilnetoyun.com/ornek-sayfa/">', html)
        self.assertIn('content="index, follow, max-image-preview:large"', html)
        self.assertIn("<h1>Örnek Sayfa Başlığı</h1>", html)
        self.assertIn('<a href="/">Ana Sayfa</a> › Örnek</nav>', html)
        self.assertNotIn('class="play"', html)                                  # CTA yok
        for needle in ("imza-band", "/css/landing.css", "/css/imza.css", 'class="card doc"'):
            self.assertIn(needle, html)
        self.assertLess(html.index("</footer>"), html.index("imza-band"))       # imza en altta
        self.assertTrue(html.rstrip().endswith("</div>\n</body>\n</html>"))

    def test_sections_note_and_raw_blocks(self):
        html = b.build_static(static(), "2026-09-15", 57)
        self.assertIn('<section id="birinci">\n<h2>Birinci Bölüm</h2>\n<p>Düz paragraf 57.</p>\n<ul>\n<li>madde</li>\n</ul>\n</section>', html)
        self.assertIn("<!-- yorum -->", html)                                    # ham blok oldugu gibi
        self.assertIn('<p class="note" role="note">Uyarı &lt;notu&gt;.</p>', html)  # not escape'lenir
        self.assertNotIn('class="note"', b.build_static(static(note=None), "2026-09-15", 57))

    def test_toc_only_for_long_pages(self):
        self.assertNotIn('class="toc"', b.build_static(static(), "2026-09-15", 57))
        long_page = static(sections=[(f"Bölüm {i}", f"b{i}", ["p"]) for i in range(b.TOC_MIN_SECTIONS)])
        html = b.build_static(long_page, "2026-09-15", 57)
        self.assertIn('<nav class="toc" aria-label="Bu sayfada">', html)
        self.assertIn('<a href="#b0">Bölüm 0</a>', html)

    def test_jsonld_webpage_org_breadcrumb(self):
        nodes = self.graph(b.build_static(static(), "2026-09-15", 57))
        self.assertEqual([n["@type"] for n in nodes], ["WebPage", "Organization", "BreadcrumbList"])
        page = nodes[0]
        self.assertEqual(page["@id"], "https://bilnetoyun.com/ornek-sayfa/#page")
        self.assertEqual(page["publisher"], {"@id": "https://bilnetoyun.com/#org"})
        self.assertEqual(page["dateModified"], "2026-09-15")
        self.assertEqual(page["description"], "Kısa açıklama 57 oyun.")
        crumbs = nodes[2]["itemListElement"]
        self.assertEqual([c["name"] for c in crumbs], ["Ana Sayfa", "Örnek Sayfa Başlığı"])
        self.assertNotIn("item", crumbs[-1])

    def test_jsonld_about_page_points_to_org(self):
        page = self.graph(b.build_static(static(schema_type="AboutPage"), "2026-09-15", 57))[0]
        self.assertEqual(page["@type"], "AboutPage")
        self.assertEqual(page["mainEntity"], {"@id": "https://bilnetoyun.com/#org"})

    def test_footers_everywhere_link_static_pages_by_short_label(self):
        links = b.static_links()
        for p in b.STATIC_PAGES:
            self.assertIn(f'<a href="/{p["slug"]}/">{b.static_nav(p)}</a>', links)
        for html in (b.build_page(game(), "2026-09-15"), b.build_hub([game()], "2026-09-15"),
                     b.build_static(static(), "2026-09-15", 57)):
            self.assertIn('<a href="/gizlilik/">Gizlilik</a>', html)
            self.assertIn('<a href="/iletisim/">İletişim</a>', html)

    def test_real_static_pages_present_valid_and_within_limits(self):
        self.assertEqual([p["slug"] for p in b.STATIC_PAGES], ["gizlilik", "hakkinda", "iletisim"])
        b.validate_static_pages()
        total = b.total_games([g for g in b.GAMES if b.is_active(g)])
        for p in b.STATIC_PAGES:
            self.assertLessEqual(len(b.static_title(p)), b.TITLE_MAX, p["slug"])
            self.assertLessEqual(len(b.static_description(p, total)), b.DESC_MAX, p["slug"])
            html = b.build_static(p, "2026-09-15", total)
            self.assertNotIn("{toplam_oyun}", html)
            json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S).group(1))

    def test_real_static_content_facts(self):
        by = {p["slug"]: b.build_static(p, "2026-09-15", 57) for p in b.STATIC_PAGES}
        self.assertIn("Son güncelleme: 15 Eylül 2026", by["gizlilik"])
        self.assertIn("okul yönetiminin onayıyla güncellenir", by["gizlilik"])
        self.assertIn("europe-west1", by["gizlilik"])
        self.assertNotIn("TODO", by["iletisim"])                              # sahip bilgileri geldi
        self.assertIn('href="https://egweblab.com.tr"', by["hakkinda"])
        self.assertIn("57 oyun", by["hakkinda"])
        for html in by.values():
            self.assertNotRegex(html, r"[\w.+-]+@[\w-]+\.[\w.]+")        # e-posta yayımlanmamış, uydurulmaz
            # Yalnız yayımlı çağrı merkezi numarası; başka telefon uydurulmaz
            rest = html.replace(gd.SCHOOL_PHONE, "").replace("tel:+908502601245", "")
            self.assertNotRegex(rest, r"\+?\d[\d ]{9,}\d")

    def test_real_static_school_links_and_kvkk_sections(self):
        by = {p["slug"]: b.build_static(p, "2026-09-15", 57) for p in b.STATIC_PAGES}
        contact = 'href="https://balikesir.bilnetokullari.com/tr/kampus-iletisim"'
        for slug in ("gizlilik", "iletisim"):
            self.assertIn(contact, by[slug], slug)
            self.assertIn('<a href="tel:+908502601245">0 850 260 12 45</a>', by[slug], slug)
        self.assertIn('href="https://balikesir.bilnetokullari.com/"', by["hakkinda"])
        self.assertIn('href="https://bilnetokullari.com/"', by["hakkinda"])
        for _, url in gd.SCHOOL_SOCIAL:
            self.assertIn(f'href="{url}"', by["iletisim"])
        # KVKK md. 10 zorunlu basliklari: veri sorumlusu, amac/hukuki sebep, aktarim, haklar (md. 11)
        for sid in ("veri-sorumlusu", "hukuki-sebep", "aktarim", "saklama", "haklar", "cocuk-verisi"):
            self.assertIn(f'<section id="{sid}">', by["gizlilik"], sid)
        self.assertIn("Bilnet Okulları Balıkesir Kampüsü", by["gizlilik"])
        self.assertIn("md. 9", by["gizlilik"])                                 # yurt disi aktarim durustce
        self.assertIn("24 saat", by["gizlilik"])                               # oda kayitlari saklama
        # Okunabilirlik: <= 1400 kelime (etiketler ve HTML varliklari sayilmaz)
        gizlilik = [p for p in b.STATIC_PAGES if p["slug"] == "gizlilik"][0]
        text = gizlilik["lead"] + " " + gizlilik.get("note", "") + " " + " ".join(
            h2 + " " + " ".join(blocks) for h2, _, blocks in gizlilik["sections"])
        words = re.sub(r"&\w+;", " ", re.sub(r"<[^>]+>", " ", text)).split()
        self.assertLessEqual(len(words), 1400)

    def test_validate_static_rejects_bad_slug_and_duplicate_ids(self):
        good = b.STATIC_PAGES
        try:
            b.STATIC_PAGES = [static(slug="oyunlar")]
            with self.assertRaises(ValueError):
                b.validate_static_pages()
            b.STATIC_PAGES = [static(sections=[("A", "ayni", ["p"]), ("B", "ayni", ["p"])])]
            with self.assertRaises(ValueError):
                b.validate_static_pages()
        finally:
            b.STATIC_PAGES = good

    def test_sitemap_counts_static_pages(self):
        active = [g for g in b.GAMES if b.is_active(g)]
        entries = [("https://bilnetoyun.com/", "2026-09-15"), ("https://bilnetoyun.com/oyunlar/", "2026-09-15")]
        entries += [(b.static_url(p), "2026-09-15") for p in b.STATIC_PAGES]
        entries += [(b.page_url(g), "2026-09-15") for g in active]
        xml = b.build_sitemap(entries)
        self.assertEqual(xml.count("<loc>"), 2 + len(b.STATIC_PAGES) + len(active))
        self.assertIn("<loc>https://bilnetoyun.com/gizlilik/</loc>", xml)

    def test_llms_lists_static_pages(self):
        txt = b.build_llms([game()])
        self.assertIn("## Sayfalar", txt)
        self.assertIn("- [Gizlilik ve Kişisel Verilerin Korunması](https://bilnetoyun.com/gizlilik/)", txt)


if __name__ == "__main__":
    unittest.main(verbosity=1)
