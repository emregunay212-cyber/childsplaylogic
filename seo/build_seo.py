#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SEO landing sayfa jeneratoru — bilnetoyun.com
Veri: data/games.json (GAMES; seo/games_data.py yukler) + seo/games_data.py (STATIC_PAGES). Bu dosya yalniz sablon + uretim.

Uretir:
  oyunlar/<slug>/index.html   her kayit (active=False -> noindex + "Cok yakinda", CTA yok)
  oyunlar/index.html          hub (yalniz aktif oyunlar; CollectionPage + ItemList)
  <slug>/index.html           STATIC_PAGES (gizlilik/hakkinda/iletisim; WebPage JSON-LD, CTA yok)
  sitemap.xml                 ana sayfa + hub + STATIC_PAGES + aktif oyunlar (lastmod git'ten)
  llms.txt                    aktif oyunlar, Turkce karakterler korunur

Calistir:  python seo/build_seo.py
Kurallar:  uretilen dosyalar ELLE DUZENLENMEZ; degisiklik veriye/sablona yapilir.
  * title <= 60, description <= 150 karakter (asim varsa uretim durur, sayfa basilir).
  * lastmod/dateModified: uretilen icerik HEAD'deki surumle ayniysa dosyanin son commit
    tarihi, degilse bugun. git yoksa / dosya izlenmiyorsa bugun.
"""
import datetime
import html
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from games_data import GAMES, STATIC_PAGES, SCHOOL_NAME, SCHOOL_URL, SCHOOL_SOCIAL, SHELVES, SECTIONS, shelves_of, newest_of  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://bilnetoyun.com"
ORG_ID = f"{SITE}/#org"
# Site geneli paylasim gorseli; oyun sayfasi kendi ekran goruntusunu kullanir (asagida EKRAN_*), yoksa buna duser.
OG_IMAGE = f"{SITE}/og-image.png"
OG_W, OG_H = 1200, 630
# Oyun ekran goruntuleri: tools/oyun-goruntuleri.js uretir (npm run goruntuler), 1200x630 JPEG.
# Dosyasi olmayan oyunda (yalniz-online, pasif) gorsel bolumu, VideoGame.screenshot ve ozel og:image basilmaz.
EKRAN_DIR = "assets/images/ekran"
EKRAN_W, EKRAN_H = 1200, 630
BENZER_ADET = 6            # oyun sayfasindaki "Benzer oyunlar" ic baglanti sayisi
# Ders anahtari -> gorunen ad (js/hub-ia.js SUBJECT_LABELS ile ayni)
SUBJECT_LABELS = {"turkce": "Türkçe", "ingilizce": "İngilizce", "matematik": "Matematik", "fen": "Fen",
                  "kodlama": "Kodlama", "strateji": "Strateji", "sanat": "Sanat", "spor": "Spor", "genel": "Genel"}
AGE_SPAN = "4-12"          # sitenin genel yas konumlandirmasi (llms.txt / hub metni)
TITLE_MAX = 60
DESC_MAX = 150
TODAY = datetime.date.today().isoformat()

# Yazi tipleri self-host (A9a): /css/fonts.css (Fredoka + Nunito, assets/fonts/*.woff2). Google Fonts istegi yok.
FONTS_HREF = "/css/fonts.css"

# egweblab marka imzasi — global kural: her sayfanin en altinda, metin ve baglanti degismez.
IMZA_HTML = """<div class="imza-band">
  <a class="imza" href="https://egweblab.com.tr" target="_blank" rel="noopener">
    <img class="imza__mark" src="/assets/logo-96.png" width="20" height="20" alt="" decoding="async">
    <span class="imza__ust">Tasarım ve yazılım</span>
    <span class="imza__ad">egweblab<span class="imza__tld">.com.tr</span></span>
  </a>
</div>"""


# ---------------------------------------------------------------- yardimcilar
def esc(s):
    return html.escape(s, quote=True)


def is_active(g):
    return g.get("active", True)


def page_url(g):
    return f"{SITE}/oyunlar/{g['slug']}/"


def build_title(g):
    """<= TITLE_MAX: once '– Ücretsiz {cat} Oyunu' parcasi, sonra 'Ücretsiz Oyun' dusurulur."""
    name = g["name"]
    if not is_active(g):
        return f"{name} – Çok Yakında | Bilnet Oyun"
    candidates = (
        f"{name} Oyna – Ücretsiz {g['cat']} Oyunu | Bilnet Oyun",
        f"{name} Oyna – Ücretsiz Oyun | Bilnet Oyun",
        f"{name} Oyna | Bilnet Oyun",
    )
    return next((t for t in candidates if len(t) <= TITLE_MAX), candidates[-1])


def truncate_words(text, limit):
    """Kelime sinirinda kes, '…' ekle; sonuc <= limit."""
    if len(text) <= limit:
        return text
    cut = text[:limit - 1].rsplit(" ", 1)[0].rstrip(" ,;:—–-")
    return cut + "…"


DESC_KISA = 110   # bundan kısa açıklamaya "ne öğretir" (teaches) cümlesi eklenir (sığarsa)


def build_description(g):
    suffix = f" {age_label(g)} yaş için ücretsiz, üyeliksiz."
    govde = g["short"].strip()
    teaches = (g.get("teaches") or "").strip().rstrip(".")
    if teaches and len(govde) + len(suffix) < DESC_KISA:
        # Kısa tanıtım cümlesi hub kartında da kullanılır, o yüzden uzatılmaz; arama sonucunda açıklama
        # yarım kalmasın diye oyunun kazanımı eklenir: "… Geliştirir: piksel sanatı ve yaratıcılık."
        ek = f" Geliştirir: {teaches[0].lower() + teaches[1:]}."
        if len(govde) + len(ek) + len(suffix) <= DESC_MAX:
            govde += ek
    return truncate_words(govde, DESC_MAX - len(suffix)) + suffix


def age_range(g):
    """(min, max) — data/games.json [min, max] listesi; eski 'min-max' metni de kabul edilir."""
    age = g["age"]
    if isinstance(age, (list, tuple)):
        if len(age) != 2 or not all(isinstance(x, int) for x in age) or age[0] >= age[1]:
            raise ValueError(f"{g['slug']}: age {age!r} [min, max] (min < max) biciminde degil")
        return int(age[0]), int(age[1])
    m = re.fullmatch(r"\s*(\d+)\s*-\s*(\d+)\s*", str(age))
    if not m:
        raise ValueError(f"{g['slug']}: age '{age}' 'min-max' biciminde degil")
    return int(m.group(1)), int(m.group(2))


def age_label(g):
    """Metin: '4-7' (meta description, landing kutusu, hub karti)."""
    amin, amax = age_range(g)
    return f"{amin}-{amax}"


def minutes_label(g):
    """Tipik tur suresi metni ('5 dk'); alan yoksa bos (eski kayit sekli)."""
    minutes = g.get("minutes")
    return f"{minutes} dk" if minutes else ""


def players_range(g):
    """(min, max) — max bilinmiyorsa None; turetilemiyorsa None doner."""
    if "players_range" in g:
        return tuple(g["players_range"])
    p = g["players"].lower()
    m = re.search(r"(\d+)\s*-\s*(\d+)", p)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = re.search(r"(\d+)\s*kişi", p)
    if m:
        return int(m.group(1)), int(m.group(1))
    if p.startswith("tek"):
        return 1, 1
    if "online" in p:
        return 2, None
    return None


def play_modes(g):
    p = g["players"].lower()
    online = "online" in p
    solo = p.startswith("tek") or "solo" in p or "bot" in p
    if online and solo:
        return ["SinglePlayer", "MultiPlayer"]
    return "MultiPlayer" if online else "SinglePlayer"


def screenshot_rel(g):
    """Oyunun ekran goruntusu (depo-goreli yol) ya da None — yalniz dosya gercekten varsa."""
    rel = f"{EKRAN_DIR}/{g['slug']}.jpg"
    return rel if os.path.isfile(os.path.join(ROOT, *rel.split("/"))) else None


def shelf_labels(g):
    """Oyunun girdigi yas raflarinin gorunen adlari ('Anaokulu', '1-2. Sınıf'); raf sirasi korunur."""
    ids = set(shelves_of(g))
    return [s["label"] for s in SHELVES if s["id"] in ids]


def section_of(g):
    """Hub bolumu: solo surumu olmayan oyun 'online' bolumundedir (hub_card ile ayni kural)."""
    return "online" if not g.get("module") else g.get("section", "")


def join_and(items):
    """['a', 'b', 'c'] -> 'a, b ve c'."""
    items = list(items)
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " ve " + items[-1]


def cat_tokens(g):
    return {t.strip().lower() for t in g["cat"].split("/") if t.strip()}


def similar_games(g, pool=None, limit=BENZER_ADET):
    """Benzer oyunlar (sayfalar arasi ic baglanti). Once AYNI COCUGUN oynayabilecegi oyunlar: yas uyumu en agir
    olcut (bu oyunun yas araliginin ne kadarini kapsadigi, 0-12 puan), sonra konu: ayni ders (+3), ayni bolum (+2),
    ortak tur (+2) — yani tam yas uyumu, tek yili kesisen ayni konulu oyunu gecer; yari yas uyumu + ayni konu ise
    konusuz tam uyumu gecer. Yasi hic kesismeyen oyun yalniz liste dolmuyorsa girer. Deterministik: once puan, esitlikte
    hub sirasi (data/games.json). Puanlar tam sayi kalsin diye yas araligi uzunluguyla carpilmis tutulur."""
    src = [o for o in (GAMES if pool is None else pool) if is_active(o) and o["slug"] != g["slug"]]
    amin, amax = age_range(g)
    span = amax - amin + 1                       # kapsanan tam yas sayisi (4-7 -> 4)
    mine = cat_tokens(g)
    ranked = []
    for i, o in enumerate(src):
        omin, omax = age_range(o)
        years = max(0, min(amax, omax) - max(amin, omin) + 1)
        topic = 0
        if o.get("subject") and o.get("subject") == g.get("subject"):
            topic += 3
        if section_of(o) and section_of(o) == section_of(g):
            topic += 2
        if mine & cat_tokens(o):
            topic += 2
        ranked.append((years == 0, -(topic * span + 12 * years), i, o))
    ranked.sort(key=lambda t: t[:3])
    return [o for _, _, _, o in ranked[:limit]]


def static_url(p):
    return f"{SITE}/{p['slug']}/"


def static_nav(p):
    return p.get("nav") or p["title"]


def static_links():
    return "".join(f' · <a href="/{p["slug"]}/">{esc(static_nav(p))}</a>' for p in STATIC_PAGES)


def total_games(active):
    """Sitede duyurulan toplam oyun sayisi: aktif sayfalar + ayni sayfada online surumu olanlar."""
    return len(active) + sum(1 for g in active if g.get("also_online"))


def fill(text, total):
    """Statik sayfa metnindeki yer tutucular (veri dosyasinda belgelenir)."""
    return text.replace("{toplam_oyun}", str(total))


# ---------------------------------------------------------------- git / tazelik
def git(*args):
    try:
        r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    except OSError:
        return None
    return r.stdout if r.returncode == 0 else None


def committed_text(rel):
    """HEAD'deki icerik (LF'e normalize) ya da None (izlenmiyor / git yok)."""
    out = git("show", f"HEAD:{rel}")
    return out.replace("\r\n", "\n") if out is not None else None


def last_commit_date(rel):
    out = (git("log", "-1", "--format=%cs", "--", rel) or "").strip()
    return out or None


def render_fresh(rel, render):
    """render(date) -> (metin, tarih, kaynak). HEAD'deki surumle birebir ayniysa dosyanin son
    commit tarihi ('git'), degilse bugun ('bugun')."""
    git_date = last_commit_date(rel)
    if git_date:
        candidate = render(git_date)
        if candidate == committed_text(rel):
            return candidate, git_date, "git"
    return render(TODAY), TODAY, "bugun"


# ---------------------------------------------------------------- JSON-LD
def jsonld_graph(*nodes):
    text = json.dumps({"@context": "https://schema.org", "@graph": list(nodes)}, ensure_ascii=False, indent=2)
    return text.replace("</", "<\\/")   # <script> icinde guvenli


def jsonld_org():
    """Bilnet Oyun + ust kurum. Okul URL'leri games_data.SCHOOL_* (sahip dogrulamali tek kaynak).
    sameAs sosyal hesaplar (@bilnetbalikesir) kampusun profilleri -> parentOrganization altinda;
    Bilnet Oyun'un kendi sosyal hesabi yok, uydurulmaz."""
    return {"@type": "Organization", "@id": ORG_ID, "name": "Bilnet Oyun",
            "url": SITE + "/", "logo": f"{SITE}/icon-512.png",
            "parentOrganization": {"@type": "EducationalOrganization", "name": SCHOOL_NAME, "url": SCHOOL_URL,
                                   "sameAs": [u for _, u in SCHOOL_SOCIAL]}}


def jsonld_breadcrumb(*items):
    """items: (ad, url|None) — son oge url'siz olabilir (sayfanin kendisi)."""
    elements = []
    for i, (name, url) in enumerate(items, 1):
        el = {"@type": "ListItem", "position": i, "name": name}
        if url:
            el["item"] = url
        elements.append(el)
    return {"@type": "BreadcrumbList", "itemListElement": elements}


def jsonld_game(g, url, date):
    amin, amax = age_range(g)
    game = {
        "@type": "VideoGame",
        "@id": url + "#game",
        "name": g["name"],
        "url": url,
        "image": OG_IMAGE,
        "description": g["about"],
    }
    shot = screenshot_rel(g)
    if shot:   # oyunun kendi ekrani: hem gorsel hem screenshot (SoftwareApplication)
        game["image"] = f"{SITE}/{shot}"
        game["screenshot"] = {"@type": "ImageObject", "url": f"{SITE}/{shot}", "width": EKRAN_W, "height": EKRAN_H,
                              "caption": f"{g['name']} oyununun ekran görüntüsü"}
    game.update({
        "inLanguage": "tr",
        "genre": g["cat"],
        "gamePlatform": "Web Browser",
        "applicationCategory": "GameApplication",
        "operatingSystem": "Any",
        "playMode": play_modes(g),
    })
    rng = players_range(g)
    if rng:
        qty = {"@type": "QuantitativeValue", "minValue": rng[0]}
        if rng[1] is not None:
            qty["maxValue"] = rng[1]
        game["numberOfPlayers"] = qty
    game.update({
        "isAccessibleForFree": True,
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TRY"},
        "audience": {"@type": "EducationalAudience", "educationalRole": "student",
                     "suggestedMinAge": amin, "suggestedMaxAge": amax},
        "educationalUse": "practice",
        "teaches": g["teaches"],
    })
    game["typicalAgeRange"] = f"{amin}-{amax}"
    levels = shelf_labels(g)
    if levels:
        game["educationalLevel"] = levels
    if g.get("minutes"):
        game["timeRequired"] = f"PT{int(g['minutes'])}M"
    game.update({
        "dateModified": date,
        "publisher": {"@id": ORG_ID},
    })
    return game


def jsonld_page(g, url, date):
    crumbs = jsonld_breadcrumb(("Ana Sayfa", SITE + "/"), ("Oyunlar", SITE + "/oyunlar/"), (g["name"], None))
    return jsonld_graph(jsonld_game(g, url, date), jsonld_org(), crumbs)


def jsonld_hub(active, desc, date):
    items = [{"@type": "ListItem", "position": i, "url": page_url(g), "name": g["name"]}
             for i, g in enumerate(active, 1)]
    page = {
        "@type": "CollectionPage",
        "@id": f"{SITE}/oyunlar/#page",
        "name": "Tüm Eğitici Oyunlar",
        "url": f"{SITE}/oyunlar/",
        "description": desc,
        "inLanguage": "tr",
        "dateModified": date,
        "publisher": {"@id": ORG_ID},
        "mainEntity": {"@type": "ItemList", "numberOfItems": len(items), "itemListElement": items},
    }
    return jsonld_graph(page, jsonld_org(), jsonld_breadcrumb(("Ana Sayfa", SITE + "/"), ("Oyunlar", None)))


def jsonld_static(p, url, desc, date):
    page = {
        "@type": p.get("schema_type", "WebPage"),
        "@id": url + "#page",
        "name": p["title"],
        "url": url,
        "description": desc,
        "inLanguage": "tr",
        "dateModified": date,
        "publisher": {"@id": ORG_ID},
    }
    if page["@type"] == "AboutPage":
        page["mainEntity"] = {"@id": ORG_ID}
    return jsonld_graph(page, jsonld_org(), jsonld_breadcrumb(("Ana Sayfa", SITE + "/"), (p["title"], None)))


# ---------------------------------------------------------------- sablonlar
HEAD_COMMON = f"""<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="stylesheet" href="{FONTS_HREF}">
<link rel="stylesheet" href="/css/tokens.css">
<link rel="stylesheet" href="/css/landing.css">
<link rel="stylesheet" href="/css/imza.css">"""

PAGE_TMPL = """<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#4AABE0">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="author" content="Bilnet Oyun">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
<meta property="og:type" content="website">
<meta property="og:title" content="{ogt}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:site_name" content="Bilnet Oyun">
<meta property="og:image" content="{og_image}">
<meta property="og:image:width" content="{og_w}">
<meta property="og:image:height" content="{og_h}">
<meta property="og:image:alt" content="{og_alt}">
<meta property="og:locale" content="tr_TR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{ogt}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{og_image}">
{head_common}
<script type="application/ld+json">
{jsonld}
</script>
</head>
<body>
<div class="wrap">
<header><a href="/">🎮 Bilnet Oyun</a></header>
<nav class="crumb" aria-label="Sayfa yolu"><a href="/">Ana Sayfa</a> › <a href="/oyunlar/">Oyunlar</a> › {name}</nav>
<main class="card oyun">
<h1>{h1}</h1>
<p class="tagline">{short}</p>
{cta}
{figure}<p class="about">{about}</p>
<section aria-labelledby="ogretir">
<h2 id="ogretir">{name} ne öğretir?</h2>
<p>{teaches_p}</p>
</section>
<section aria-labelledby="kimler">
<h2 id="kimler">Kimler için uygun?</h2>
<p>{kimler}</p>
<dl class="kunye">
{kunye}
</dl>
</section>
<section aria-labelledby="nasil">
<h2 id="nasil">Nasıl oynanır?</h2>
<p>{howto}</p>
</section>
</main>
{benzer}<p class="more">▸ <a href="/oyunlar/">Tüm eğitici oyunları gör</a></p>
<footer>Bilnet Oyun — Bilnet Okulları Eğitici Oyun Platformu · <a href="/">Ana Sayfa</a> · <a href="/oyunlar/">Oyunlar</a>{static_links}</footer>
</div>
{imza}
</body>
</html>
"""

HUB_TMPL = """<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#4AABE0">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="author" content="Bilnet Oyun">
<link rel="canonical" href="{site}/oyunlar/">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:title" content="Tüm Oyunlar | Bilnet Oyun">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{site}/oyunlar/">
<meta property="og:site_name" content="Bilnet Oyun">
<meta property="og:image" content="{og_image}">
<meta property="og:image:width" content="{og_w}">
<meta property="og:image:height" content="{og_h}">
<meta property="og:locale" content="tr_TR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Tüm Oyunlar | Bilnet Oyun">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{og_image}">
{head_common}
<script type="application/ld+json">
{jsonld}
</script>
</head>
<body>
<div class="wrap wrap--hub">
<header><a class="home" href="/">Bilnet Oyun</a></header>
<nav class="crumb" aria-label="Sayfa yolu"><a href="/">Ana Sayfa</a> › Oyunlar</nav>
<main>
<h1>Tüm Eğitici Oyunlar</h1>
<p class="lead">Anaokulu, ilkokul ve ortaokul çocukları için {n} ücretsiz, üyeliksiz eğitici oyun. Yaş rafını ve kategoriyi seç, bir oyuna dokun, tarayıcıda hemen oyna.</p>
<div class="hub-duzen">
<form class="suzgec" aria-label="Oyun süzgeci">
{filters}
</form>
<div class="grid">
{cards}
</div>
<p class="bos" role="status"><strong>Burada bir oyun yok.</strong> Bu yaş ve kategori birleşiminde henüz oyun eklenmedi. Başka bir raf dene.</p>
</div>
</main>
<footer>Bilnet Oyun, Bilnet Okulları Eğitici Oyun Platformu · <a href="/">Ana Sayfa</a>{static_links}</footer>
</div>
{imza}
</body>
</html>
"""

STATIC_TMPL = """<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#4AABE0">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="author" content="Bilnet Oyun">
<link rel="canonical" href="{url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:title" content="{ogt}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:site_name" content="Bilnet Oyun">
<meta property="og:image" content="{og_image}">
<meta property="og:image:width" content="{og_w}">
<meta property="og:image:height" content="{og_h}">
<meta property="og:locale" content="tr_TR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{ogt}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{og_image}">
{head_common}
<script type="application/ld+json">
{jsonld}
</script>
</head>
<body>
<div class="wrap wrap--doc">
<header><a href="/">🎮 Bilnet Oyun</a></header>
<nav class="crumb" aria-label="Sayfa yolu"><a href="/">Ana Sayfa</a> › {nav}</nav>
<main class="card doc">
<h1>{h1}</h1>
<p class="tagline">{lead}</p>
{note}{toc}{sections}
<div class="more">▸ <a href="/oyunlar/">Tüm eğitici oyunları gör</a></div>
</main>
<footer>Bilnet Oyun — Bilnet Okulları Eğitici Oyun Platformu · <a href="/">Ana Sayfa</a> · <a href="/oyunlar/">Oyunlar</a>{static_links}</footer>
</div>
{imza}
</body>
</html>
"""

TOC_MIN_SECTIONS = 5      # bu kadar ve daha cok bolumu olan sayfaya "Bu sayfada" atlama menusu

CTA_ACTIVE = '<a class="play" href="/?oyun={slug}">▶ Hemen Oyna (Ücretsiz)</a>'
CTA_SOON = '<p class="soon" role="status"><span aria-hidden="true">⏳</span> Çok yakında — bu oyun hazırlanıyor</p>'
HOWTO_ACTIVE = ("“Hemen Oyna” butonuna dokun — kurulum, indirme veya üyelik gerekmez. "
                "{name}, telefon, tablet ve bilgisayarda tarayıcıda ücretsiz çalışır.")
# Kosullu ekler (yalniz verisi olan oyunda basilir; sablon dolgusu degil, data/games.json alanlarindan):
HOWTO_SURE = " Bir tur yaklaşık {minutes} dakika sürer."
HOWTO_SEVIYE = " Oyunda {levels} seviye vardır."
HOWTO_ONLINE = " Bu oyun çevrim içi oynanır; internet bağlantısı ve birlikte oynayacağın en az bir oyuncu gerekir."
HOWTO_IKISI = (" Tek başına oynayabilirsin; arkadaşınla oynamak istersen ana sayfadaki “Online Çok Oyunculu” "
               "bölümünden oyunun çevrim içi sürümünü açabilirsin.")
FIGURE_TMPL = ('<figure class="ekran"><img src="/{rel}" alt="{name} oyununun ekran görüntüsü" '
               'width="{w}" height="{h}" fetchpriority="high" decoding="async"></figure>\n')
BENZER_TMPL = """<section class="benzer" aria-labelledby="benzer">
<h2 id="benzer">{name} oyununa benzer oyunlar</h2>
<div class="grid">
{cards}
</div>
</section>
"""
HOWTO_SOON = ("{name} şu anda hazırlanıyor; yayına girdiğinde bu sayfadan kurulum ve üyelik olmadan, "
              "tarayıcıda ücretsiz oynayabileceksin. O zamana kadar <a href=\"/oyunlar/\">diğer eğitici oyunlara</a> göz at.")


# ---------------------------------------------------------------- ureticiler
def sentence(text):
    """Cumle sonu noktasi yoksa ekler ('Toplama ve çıkarma' -> 'Toplama ve çıkarma.')."""
    text = text.strip()
    return text if not text or text[-1] in ".!?…" else text + "."


def page_facts(g):
    """Kunye satirlari [(etiket, deger)] — yalniz verisi olan alanlar (kosullu icerik)."""
    amin, amax = age_range(g)
    facts = [("Yaş", f"{amin}–{amax} yaş")]
    levels = shelf_labels(g)
    if levels:
        facts.append(("Sınıf düzeyi", ", ".join(levels)))
    subject = SUBJECT_LABELS.get(g.get("subject"))
    if subject and subject != g["cat"]:          # "Strateji / Strateji" gibi ayni bilgiyi iki kez basma
        facts.append(("Ders / alan", subject))
    facts.append(("Tür", g["cat"]))
    if g.get("minutes"):
        facts.append(("Tur süresi", f"Yaklaşık {g['minutes']} dk"))
    if (g.get("levels") or 0) > 1:
        facts.append(("Seviye", f"{g['levels']} seviye"))
    facts.append(("Oyuncu", g["players"]))
    facts.append(("Ücret", "Ücretsiz, üyelik gerekmez"))
    return facts


def page_audience(g):
    """'Kimler icin uygun?' cumlesi: yas + girdigi raflar (veriden)."""
    amin, amax = age_range(g)
    levels = shelf_labels(g)
    where = f" {join_and(levels)} düzeyindeki öğrencilere uygundur." if levels else ""
    return f"{g['name']}, {amin}–{amax} yaş arası çocuklar için hazırlandı.{where}"


def page_howto(g, active):
    name = esc(g["name"])
    if not active:
        return HOWTO_SOON.format(name=name)
    text = HOWTO_ACTIVE.format(name=name)
    if g.get("minutes"):
        text += HOWTO_SURE.format(minutes=g["minutes"])
    if (g.get("levels") or 0) > 1:
        text += HOWTO_SEVIYE.format(levels=g["levels"])
    if g.get("also_online"):
        text += HOWTO_IKISI
    elif "module" in g and not g.get("module"):
        text += HOWTO_ONLINE
    return text


def build_page(g, date, pool=None):
    url = page_url(g)
    active = is_active(g)
    name = esc(g["name"])
    shot = screenshot_rel(g) if active else None
    benzer = similar_games(g, pool)
    return PAGE_TMPL.format(
        title=esc(build_title(g)), desc=esc(build_description(g)), url=url,
        robots="index, follow, max-image-preview:large" if active else "noindex, follow",
        ogt=esc(g["name"] + (" Oyna" if active else " – Çok Yakında") + " | Bilnet Oyun"),
        og_image=f"{SITE}/{shot}" if shot else OG_IMAGE, og_w=EKRAN_W if shot else OG_W, og_h=EKRAN_H if shot else OG_H,
        og_alt=esc(f"{g['name']} oyununun ekran görüntüsü" if shot else "Bilnet Oyun"),
        head_common=HEAD_COMMON, jsonld=jsonld_page(g, url, date),
        name=name, h1=name + (" Oyna" if active else ""), short=esc(g["short"]),
        cta=CTA_ACTIVE.format(slug=g["slug"]) if active else CTA_SOON,
        figure=FIGURE_TMPL.format(rel=shot, name=name, w=EKRAN_W, h=EKRAN_H) if shot else "",
        about=esc(g["about"]),
        teaches_p=esc(sentence(g["teaches"])),
        kimler=esc(page_audience(g)),
        kunye="\n".join(f"<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>" for k, v in page_facts(g)),
        howto=page_howto(g, active),
        benzer=BENZER_TMPL.format(name=name, cards="\n".join(hub_card(o, "h3") for o in benzer)) if benzer else "",
        static_links=static_links(), imza=IMZA_HTML)


def static_title(p):
    return p.get("page_title") or f"{p['title']} | Bilnet Oyun"


def static_description(p, total):
    return fill(p["description"], total)


def render_block(text, total):
    """Paragraf metni <p> icine alinir; '<' ile baslayan blok (liste, yorum) oldugu gibi basilir."""
    text = fill(text, total)
    return text if text.lstrip().startswith("<") else f"<p>{text}</p>"


def render_sections(p, total):
    out = []
    for h2, sid, blocks in p["sections"]:
        body = "\n".join(render_block(b, total) for b in blocks)
        out.append(f'<section id="{sid}">\n<h2>{esc(h2)}</h2>\n{body}\n</section>')
    return "\n".join(out)


def render_toc(p):
    if len(p["sections"]) < TOC_MIN_SECTIONS:
        return ""
    links = "\n".join(f'<a href="#{sid}">{esc(h2)}</a>' for h2, sid, _ in p["sections"])
    return f'<nav class="toc" aria-label="Bu sayfada">\n{links}\n</nav>\n'


def build_static(p, date, total):
    url = static_url(p)
    desc = static_description(p, total)
    note = f'<p class="note" role="note">{esc(p["note"])}</p>\n' if p.get("note") else ""
    return STATIC_TMPL.format(
        title=esc(static_title(p)), desc=esc(desc), url=url, ogt=esc(f"{p['title']} | Bilnet Oyun"),
        og_image=OG_IMAGE, og_w=OG_W, og_h=OG_H, head_common=HEAD_COMMON,
        jsonld=jsonld_static(p, url, desc, date), nav=esc(static_nav(p)), h1=esc(p["title"]),
        lead=esc(fill(p["lead"], total)), note=note, toc=render_toc(p), sections=render_sections(p, total),
        static_links=static_links(), imza=IMZA_HTML)


def hub_title(n):
    return f"Tüm Oyunlar – {n} Ücretsiz Eğitici Çocuk Oyunu | Bilnet Oyun"


def hub_description(n):
    return (f"Bilnet Oyun'da {n} ücretsiz eğitici çocuk oyunu: satranç, matematik, kodlama, kelime ve "
            f"online oyunlar. {AGE_SPAN} yaş, üyeliksiz, tarayıcıda oynanır.")


# Kategori simgeleri v2 (assets/images/categories/<icon>.svg; js/app.js categoryIcons ile ayni dosyalar)
def category_icon(section):
    return f'/assets/images/categories/{section.get("icon", "strategy")}.svg'


def hub_filters():
    """/oyunlar/ suzgeci (sozlesme §3.11): yas rafi × kategori, radio + etiket; CSS :has() ile JS'siz suzer
    (css/landing.css). Cip metinleri data/games.json shelves/sections'tan; 'Hepsi'/'Tümü' varsayilan."""
    def chip(name, value, label, checked=False, icon=None, sub=None):
        cid = f"{name}-{value}"
        ico = f'<img src="{icon}" alt="" width="24" height="24" loading="lazy" decoding="async">' if icon else ""
        small = f' <small>{esc(sub)}</small>' if sub else ""
        return (f'<input class="suzgec-radio" type="radio" name="{name}" id="{cid}" value="{esc(value)}"{" checked" if checked else ""}>'
                f'<label class="cip" for="{cid}">{ico}{esc(label)}{small}</label>')
    yas = [chip("yas", "hepsi", "Hepsi", True)] + [chip("yas", s["id"], s["label"], sub=f'{s["yas"]} yaş') for s in SHELVES]
    # "Yeni Oyunlar" bolum degil (sections'ta yok): data-yeni kartlari suzer (css/landing.css #kat-yeni kurallari)
    yeni = [chip("kat", "yeni", "Yeni Oyunlar", icon="/assets/images/categories/new.svg")] if newest_of() else []
    kat = [chip("kat", "hepsi", "Tümü", True)] + yeni + [chip("kat", s["id"], s["title"].replace(" & ", " ve "), icon=category_icon(s)) for s in SECTIONS]
    return "\n".join([
        '<fieldset class="suzgec-grup"><legend>Yaş rafı</legend><div class="suzgec-cipler">', *yas, '</div></fieldset>',
        '<fieldset class="suzgec-grup"><legend>Kategori</legend><div class="suzgec-cipler">', *kat, '</div></fieldset>',
    ])


def hub_card(g, tag="h2"):
    """Kart anatomisi hub ile ayni (sozlesme §3.11): kategori seridi (data-section), gorsel, ad, kazanim satiri
    hep acik, yas/sure/oyuncu; online rozet. data-raf = girdigi raflar (suzgec). tag = ad basligi duzeyi
    (/oyunlar/ listesinde h2; oyun sayfasinin "benzer oyunlar" bolumunde h3)."""
    section = section_of(g)
    rafs = " ".join(shelves_of(g))
    online_attr = ' data-online=""' if (g.get("also_online") or section == "online") else ""
    if g["slug"] in newest_of():
        online_attr += ' data-yeni=""'      # "Yeni Oyunlar" suzgeci (hub kartiyla ayni ad)
    badge = ""
    if section == "online":
        badge = '<span class="g-rozet">2 Oyuncu</span>'
    elif g.get("also_online"):
        badge = '<span class="g-rozet">Solo + Online</span>'
    meta = [f'<span class="g-yas">{esc(age_label(g))} yaş</span>']
    if minutes_label(g):
        meta.append(f'<span>{esc(minutes_label(g))}</span>')
    meta.append(f'<span>{esc(g["players"])}</span>')
    return (f'<a class="g" href="/oyunlar/{g["slug"]}/" data-section="{esc(section)}" data-raf="{esc(rafs)}"{online_attr}>'
            f'{badge}<img class="g-ikon" src="/assets/images/hub/{g["slug"]}.svg" alt="" width="128" height="128" loading="lazy" decoding="async">'
            f'<{tag}>{esc(g["name"])}</{tag}><p class="g-kazanim">{esc(g["teaches"])}</p>'
            f'<span class="g-meta">{"".join(meta)}</span></a>')


def build_hub(active, date):
    cards = "\n".join(hub_card(g) for g in active)
    n = total_games(active)   # duyurulan oyun sayisi (ayni sayfada online surumu olanlar +1); ana sayfa ile ayni
    desc = hub_description(n)
    return HUB_TMPL.format(
        title=esc(hub_title(n)), desc=esc(desc), site=SITE, og_image=OG_IMAGE, og_w=OG_W, og_h=OG_H,
        head_common=HEAD_COMMON, jsonld=jsonld_hub(active, desc, date), n=n, cards=cards, filters=hub_filters(),
        static_links=static_links(), imza=IMZA_HTML)


def build_sitemap(entries):
    """entries: [(url, lastmod)] — changefreq/priority bilerek yok (Google yok sayar)."""
    items = "\n".join(f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{d}</lastmod>\n  </url>" for u, d in entries)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + items + "\n</urlset>\n")


def games_heading(active):
    dual = [g["name"] for g in active if g.get("also_online")]
    if not dual:
        return f"## Oyunlar ({len(active)})"
    return (f"## Oyunlar ({len(active)} sayfa; {' ve '.join(dual)} için 2 kişilik online sürüm de var, "
            "ayrı sayfası yok)")


def build_llms(active):
    total = total_games(active)
    lines = [
        "# Bilnet Oyun",
        "",
        f"> Bilnet Okulları'nın {AGE_SPAN} yaş çocuklar için ücretsiz, üyeliksiz eğitici oyun platformu. "
        f"{total} oyun doğrudan tarayıcıda çalışır; kurulum, indirme ve hesap gerekmez. "
        "Türkçe arayüz; telefon, tablet ve bilgisayarda oynanır. Dersler: matematik, Türkçe, İngilizce, fen, "
        "kodlama, strateji, hafıza ve sanat; tek kişilik ve online çok oyunculu modlar.",
        "",
        f"- Ana sayfa: {SITE}/",
        f"- Tüm oyunlar: {SITE}/oyunlar/",
        f"- Site haritası: {SITE}/sitemap.xml",
        "",
        games_heading(active),
        "",
    ]
    lines += [f"- [{g['name']}]({page_url(g)}): {g['short']}" for g in active]
    if STATIC_PAGES:
        lines += ["", "## Sayfalar", ""]
        lines += [f"- [{p['title']}]({SITE}/{p['slug']}/)" for p in STATIC_PAGES]
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- dogrulama
def validate_data():
    slugs = [g["slug"] for g in GAMES]
    dupes = sorted({s for s in slugs if slugs.count(s) > 1})
    if dupes:
        raise ValueError(f"Tekrarlayan slug: {dupes}")
    for g in GAMES:
        age_range(g)
        if not re.fullmatch(r"[a-z0-9-]+", g["slug"]):
            raise ValueError(f"Gecersiz slug: {g['slug']}")
    validate_static_pages()


STATIC_REQUIRED = ("slug", "title", "description", "lead", "sections")
STATIC_RESERVED = {"oyunlar", "games", "css", "js", "assets", "admin", "seo", "docs", "plans", "fabrika"}


def validate_static_pages():
    slugs = [p["slug"] for p in STATIC_PAGES]
    if len(set(slugs)) != len(slugs):
        raise ValueError(f"Tekrarlayan statik slug: {slugs}")
    for p in STATIC_PAGES:
        missing = [k for k in STATIC_REQUIRED if not p.get(k)]
        if missing:
            raise ValueError(f"Statik sayfa {p.get('slug')}: eksik alan {missing}")
        if not re.fullmatch(r"[a-z0-9-]+", p["slug"]) or p["slug"] in STATIC_RESERVED:
            raise ValueError(f"Gecersiz statik slug: {p['slug']}")
        ids = [sid for _, sid, _ in p["sections"]]
        if len(set(ids)) != len(ids) or not all(re.fullmatch(r"[a-z0-9-]+", i) for i in ids):
            raise ValueError(f"Statik sayfa {p['slug']}: bolum id'leri benzersiz ve [a-z0-9-] olmali: {ids}")


def limit_problems(label, title, desc):
    out = []
    if len(title) > TITLE_MAX:
        out.append(f"  {label}: title {len(title)} > {TITLE_MAX}: {title}")
    if len(desc) > DESC_MAX:
        out.append(f"  {label}: description {len(desc)} > {DESC_MAX}: {desc}")
    return out


def write(rel, text):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


# ---------------------------------------------------------------- ana akis
def main():
    validate_data()
    active = [g for g in GAMES if is_active(g)]
    inactive = [g for g in GAMES if not is_active(g)]

    pages, problems, longest = [], [], (0, 0)
    for g in GAMES:
        rel = f"oyunlar/{g['slug']}/index.html"
        text, date, source = render_fresh(rel, lambda d, g=g: build_page(g, d))
        title, desc = build_title(g), build_description(g)
        longest = (max(longest[0], len(title)), max(longest[1], len(desc)))
        problems += limit_problems(g["slug"], title, desc)
        pages.append((rel, text, date, source, g))

    hub_rel = "oyunlar/index.html"
    hub_text, hub_date, _ = render_fresh(hub_rel, lambda d: build_hub(active, d))
    problems += limit_problems("oyunlar/", hub_title(len(active)), hub_description(len(active)))

    total = total_games(active)
    statics = []
    for p in STATIC_PAGES:
        rel = f"{p['slug']}/index.html"
        text, date, _ = render_fresh(rel, lambda d, p=p: build_static(p, d, total))
        problems += limit_problems(f"{p['slug']}/", static_title(p), static_description(p, total))
        statics.append((rel, text, date, p))

    if problems:
        print(f"HATA: title > {TITLE_MAX} / description > {DESC_MAX} karakter — hicbir dosya yazilmadi:")
        print("\n".join(problems))
        sys.exit(1)

    entries = [(SITE + "/", last_commit_date("index.html") or TODAY), (SITE + "/oyunlar/", hub_date)]
    entries += [(static_url(p), date) for _, _, date, p in statics]
    entries += [(page_url(g), date) for _, _, date, _, g in pages if is_active(g)]

    for rel, text, _, _, _ in pages:
        write(rel, text)
    write(hub_rel, hub_text)
    for rel, text, _, _ in statics:
        write(rel, text)
    write("sitemap.xml", build_sitemap(entries))
    write("llms.txt", build_llms(active))

    fresh = sum(1 for _, _, _, source, _ in pages if source == "bugun")
    print(f"OK: {len(pages)} landing ({len(active)} aktif, {len(inactive)} pasif/noindex) + hub + "
          f"{len(statics)} statik sayfa ({', '.join(p['slug'] for p in STATIC_PAGES)}) + "
          f"sitemap.xml ({len(entries)} URL) + llms.txt ({len(active)} oyun) uretildi.")
    print(f"Kontrol: title en uzun {longest[0]}/{TITLE_MAX}, description en uzun {longest[1]}/{DESC_MAX}, sinir asimi 0.")
    print(f"lastmod: {fresh} sayfa degisti -> bugun ({TODAY}); {len(pages) - fresh} sayfa HEAD ile ayni -> son commit tarihi.")
    if inactive:
        print("Pasif (noindex, hub/sitemap/llms disi):", ", ".join(g["slug"] for g in inactive))
    print("Slug listesi:", ", ".join(g["slug"] for g in GAMES))


if __name__ == "__main__":
    main()
