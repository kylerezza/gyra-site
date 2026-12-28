#!/usr/bin/env python3
"""Builds the gyra.io static site into docs/ (for GitHub Pages or any static host).

Run:  python3 build.py            -> docs/
      python3 build.py --preview  -> preview/ (gitignored)
Standard library only.

Design: "Nightfall". The home page, the Outnerd page and the Play page are hand-made pages in static/
(static/home.html, static/<slug>/index.html, static/play/index.html); they share static/assets/
(site.css, field.js = the raw WebGL2 grass field, sil.js = her silhouettes, the font and images).
Text pages (privacy, support, terms, every app's support/privacy/rules) are generated here from the
HTML fragments in apps/<slug>/, wrapped in the same design.
"""
from __future__ import annotations

import html
import json
import re
import shutil
import sys
from pathlib import Path

SITE = "gyra"
DOMAIN = "gyra.io"
PUBLISHER = "gyra"  # shown on the site; the owner asked not to show his personal name
EMAIL = "hello@gyra.io"
EFFECTIVE_DATE = "November 11, 2026"
APPLE_EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"

# Per-app pages, written as HTML fragments in apps/<slug>/{index,support,privacy,rules}.html.
# App pages (privacy, support) live before an app is released, because App Review needs them.
# This repo may be public: an unreleased app is never linked from the home page (static/home.html);
# add its card there only once it is live. colour/ink: the app's page band.
APP_PAGES = [
    {"slug": "outnerd", "name": "Outnerd", "colour": "#2563c9", "ink": "#fbf1dc"},
    {"slug": "stitchwell", "name": "Stitchwell", "colour": "#9a3413", "ink": "#fbf1dc"},
]

PREVIEW = "--preview" in sys.argv
ROOT = Path(__file__).resolve().parent
APP_DIR = ROOT / "apps"
OUT = ROOT / ("preview" if PREVIEW else "docs")
STATIC = ROOT / "static"
e = html.escape

DESCRIPTION = "gyra is a one-person iOS studio making free games: Vuxa, Outnerd and Stitchwell."
# Search descriptions for the generated text pages, by output path. Pages not listed use DESCRIPTION.
DESCRIPTIONS = {
    "privacy/": "How the gyra.io website handles data: no cookies, no analytics, no trackers.",
    "support/": "Get help with a gyra app: bugs, purchases, refunds and subscriptions.",
    "terms/": "Terms of use for gyra apps: Apple's standard licence agreement.",
    "outnerd/support/": "Help with Outnerd, the 1v1 trivia duel for iPhone: duels, leagues, Pro, credits and your account.",
    "outnerd/privacy/": "What data the Outnerd app collects, why, and your choices.",
    "outnerd/rules/": "Community rules for Outnerd: fair play, reports, bans, credits and Pro.",
    "outnerd/built/": "Studio notes on building Outnerd solo: recorded rivals, fair play and the live grass field on gyra.io.",
    "stitchwell/": "Stitchwell is a calm cross stitch game for iPhone and iPad. Stitch a new Daily Hoop, or turn your own photo into a pattern.",
    "stitchwell/support/": "Help with Stitchwell, the cross stitch game: patterns, photo patterns, plans, ads and your progress.",
    "stitchwell/privacy/": "What data the Stitchwell app collects, why, and your choices.",
}
FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' "
           "fill='%2316110f'/%3E%3Cellipse cx='11' cy='16' rx='3.6' ry='2.6' fill='%23d9ff3b'/%3E%3Cellipse cx='21' cy='16' rx='3.6' ry='2.6' "
           "fill='%23d9ff3b'/%3E%3C/svg%3E")
NAV_HIDE = ('<script>{let y=scrollY,n=document.querySelector(".nav");addEventListener("scroll",()=>{const d=scrollY-y;'
            'if(Math.abs(d)>6){n.classList.toggle("nav-hide",d>0&&scrollY>120);y=scrollY}},{passive:true})}</script>')


def page(title: str, body: str, depth: int, crumbs: list[tuple[str, str]], colour: str = "#e0461f", ink: str = "#16110f",
         description: str = DESCRIPTION) -> str:
    """A text page: colour band with the page's own <h1>, then the fragment as calm prose."""
    up = "../" * depth
    m = re.search(r"<h1[^>]*>(.*?)</h1>", body, re.S)
    h1 = m.group(1).strip() if m else e(title)
    body = re.sub(r"<h1[^>]*>.*?</h1>", "", body, count=1, flags=re.S).replace('<p class="meta">', '<p class="eff">').strip()
    plain = re.sub(r"<[^>]+>", "", h1)
    trail = "".join(f'<a href="{up}{h}">{e(t)}</a> / ' for t, h in [("gyra", "index.html"), *crumbs])
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(description)}">
<meta name="theme-color" content="#16110f">
<link rel="icon" href="{FAVICON}">
<link rel="stylesheet" href="{up}assets/site.css">
</head>
<body class="page">
<a class="skip" href="#main">Skip to content</a>
<header class="nav">
  <a class="mark" href="{up}index.html" aria-label="gyra home"><i></i>gyra</a>
  <a class="l" href="{up}index.html#apps">Apps</a>
  <a class="l" href="{up}index.html#meet"><span class="lg">Meet gyra</span><span class="sm">Meet</span></a>
  <a class="l" href="{up}index.html#play">Play</a>
  <a class="l" href="{up}index.html#hello">Hello</a>
</header>
<main id="main">
  <section class="page-hero" style="--pc:{colour};--pi:{ink}">
    <div class="wrap">
      <p class="crumb">{trail}<span aria-current="page">{e(plain)}</span></p>
      <h1 class="disp">{h1}</h1>
    </div>
    <img class="page-cat" src="{up}assets/sit.svg" alt="" width="120" height="159">
  </section>
  <article class="prose">
{body}
  </article>
</main>
<footer class="foot-s">
  <nav aria-label="Footer">
    <div><a href="{up}index.html#apps">Games</a><a href="{up}outnerd/index.html">Outnerd</a><a href="{up}stitchwell/index.html">Stitchwell</a><a href="https://joinvuxa.com/welcome">Vuxa</a><a href="{up}index.html#play">Play</a><a href="{up}support/index.html">Support</a><a href="{up}privacy/index.html">Privacy</a><a href="{up}terms/index.html">Terms</a><a href="{up}outnerd/built/index.html">Studio notes</a></div>
    <small>&copy; 2026 {e(PUBLISHER)}. Named for the black-footed cat. Made by hand: no cookies, no trackers.</small>
  </nav>
</footer>
{NAV_HIDE}
</body>
</html>
"""


def privacy() -> str:
    return f"""
<h1>Privacy</h1>
<p class="meta">Effective {e(EFFECTIVE_DATE)}</p>
<p>This page covers the gyra.io website. Each gyra app has its own privacy policy, linked from its App Store page and listed here when it is released.</p>
<h2>This website</h2>
<p>gyra.io does not use cookies, analytics, advertising or tracking of any kind, and it loads nothing from other companies’ servers. The grass, the sky and the cat on the home page run entirely in your browser and remember nothing after you leave.</p>
<p>Like every website, the company that hosts the site may keep standard server logs (such as IP address and the page requested) for security and reliability. We don’t use them to identify you.</p>
<h2>Contact</h2>
<p><a href="mailto:{EMAIL}">{EMAIL}</a></p>
"""


def support() -> str:
    return f"""
<h1>Support</h1>
<p>Questions, bugs or ideas? Email <a href="mailto:{EMAIL}">{EMAIL}</a>. Tell us which app, your device and iOS version, and what happened. A real person reads every message.</p>
<h2>Purchases and refunds</h2>
<p>Purchases are handled by Apple. To restore one, use <em>Restore Purchases</em> in the app’s settings. Refunds go through <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a>.</p>
<h2>Subscriptions</h2>
<p>On iPhone or iPad: Settings › [your name] › Subscriptions.</p>
"""


def terms() -> str:
    return f"""
<h1>Terms of use</h1>
<p>gyra apps are licensed to you under Apple’s standard <a href="{APPLE_EULA}">Licensed Application End User License Agreement</a>. No separate terms apply.</p>
<p>How we handle data is described in our <a href="../privacy/index.html">privacy page</a>.</p>
"""


def write(rel: str, html_text: str) -> None:
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html_text, encoding="utf-8")


def structured_data() -> str:
    """Schema.org data for the home page: the studio and its released games."""
    studio = f"https://{DOMAIN}/#studio"

    def game(name: str, url: str, store: str, systems: str) -> dict:
        return {"@type": "SoftwareApplication", "name": name, "url": url, "applicationCategory": "GameApplication",
                "operatingSystem": systems, "downloadUrl": f"https://apps.apple.com/app/id{store}",
                "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}, "creator": {"@id": studio}}

    graph = [
        {"@type": "Organization", "@id": studio, "name": SITE, "url": f"https://{DOMAIN}/", "email": EMAIL},
        {"@type": "WebSite", "@id": f"https://{DOMAIN}/#website", "name": SITE, "url": f"https://{DOMAIN}/", "publisher": {"@id": studio}},
        game("Vuxa", "https://joinvuxa.com/welcome", "6760774335", "Web, iOS"),
        game("Outnerd", f"https://{DOMAIN}/outnerd/", "6832088052", "iOS"),
        game("Stitchwell", f"https://{DOMAIN}/stitchwell/", "6834041120", "iOS"),
    ]
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/ld+json">{data}</script>\n'


def finish_for_search() -> None:
    """Every page gets one canonical address and share tags; the site gets robots.txt and sitemap.xml."""
    urls = []
    for path in sorted(OUT.rglob("*.html")):
        rel = path.relative_to(OUT).as_posix()
        if rel == "404.html":
            continue
        url = f"https://{DOMAIN}/{rel.removesuffix('index.html')}"
        urls.append(url)
        text = path.read_text(encoding="utf-8")
        title = re.search(r"<title>(.*?)</title>", text, re.S).group(1)
        description = re.search(r'<meta name="description" content="([^"]*)">', text)
        tags = (f'<link rel="canonical" href="{url}">\n<meta property="og:url" content="{url}">\n<meta property="og:type" content="website">\n'
                f'<meta property="og:site_name" content="{SITE}">\n<meta property="og:title" content="{title}">\n')
        if description:
            tags += f'<meta property="og:description" content="{description.group(1)}">\n'
        if rel == "index.html":
            tags += structured_data()
        path.write_text(text.replace("</head>", tags + "</head>", 1), encoding="utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: https://{DOMAIN}/sitemap.xml\n")
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                     + "".join(f"  <url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n")


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(STATIC / "assets", OUT / "assets")
    shutil.copytree(STATIC / "play", OUT / "play")
    shutil.copy(STATIC / "home.html", OUT / "index.html")
    shutil.copy(STATIC / "404.html", OUT / "404.html")
    # Ad files read by machines, served as-is: AdMob's seller list at the root (https://gyra.io/app-ads.txt, the domain
    # on every app's App Store page), and each app's remote switches (e.g. stitchwell/ads.json and
    # stitchwell/levels.json, read by the app).
    shutil.copy(STATIC / "app-ads.txt", OUT / "app-ads.txt")
    for switch in [*STATIC.glob("*/ads.json"), *STATIC.glob("*/levels.json")]:
        (OUT / switch.parent.name).mkdir(parents=True, exist_ok=True)
        shutil.copy(switch, OUT / switch.parent.name / switch.name)
    for asset in [*STATIC.glob("*/*.jpg"), *STATIC.glob("*/*.png"), *STATIC.glob("*/*.webp")]:
        if asset.parent.name == "assets":
            continue
        (OUT / asset.parent.name).mkdir(parents=True, exist_ok=True)
        shutil.copy(asset, OUT / asset.parent.name / asset.name)
    (OUT / "CNAME").write_text(DOMAIN + "\n")
    (OUT / ".nojekyll").write_text("")
    write("privacy/index.html", page("Privacy · gyra", privacy(), 1, [], description=DESCRIPTIONS["privacy/"]))
    write("support/index.html", page("Support · gyra", support(), 1, [], description=DESCRIPTIONS["support/"]))
    write("terms/index.html", page("Terms · gyra", terms(), 1, [], description=DESCRIPTIONS["terms/"]))
    for app in APP_PAGES:
        slug, name = app["slug"], app["name"]
        custom = STATIC / slug / "index.html"
        if custom.exists():  # a hand-made app page wins over the fragment
            (OUT / slug).mkdir(parents=True, exist_ok=True)
            shutil.copy(custom, OUT / slug / "index.html")
        for part, title in (("index", name), ("support", f"{name} support"), ("privacy", f"{name} privacy policy"),
                            ("rules", f"{name} community rules"), ("built", f"How {name} was built")):
            src = APP_DIR / slug / f"{part}.html"
            if not src.exists() or (part == "index" and custom.exists()):
                continue
            rel = f"{slug}/index.html" if part == "index" else f"{slug}/{part}/index.html"
            crumbs = [] if part == "index" else [(name, f"{slug}/index.html")]
            body = src.read_text(encoding="utf-8")
            # fragments link with directory paths (support/, ../privacy/); make them explicit so any host serves them
            body = re.sub(r'href="((?:\.\./)*[a-z-]+/)"', r'href="\1index.html"', body).replace('href="../"', 'href="../index.html"')
            write(rel, page(f"{title} · gyra", body, rel.count("/"), crumbs, app["colour"], app["ink"],
                            DESCRIPTIONS.get(rel.removesuffix("index.html"), DESCRIPTION)))
    finish_for_search()
    print(f"Built {sum(1 for _ in OUT.rglob('*.html'))} pages into {OUT}")


if __name__ == "__main__":
    main()
