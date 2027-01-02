#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""给 xiangshanforum.com 的子页面补 BreadcrumbList + WebPage 结构化数据。

- 首页已有 WebSite/Organization，这里只补 #website / #organization 的 @id，供子页引用。
- 子页统一注入一条 JSON-LD（面包屑 + 网页），名称/描述/语言均取自页面现有 meta。
- 幂等：已含 BreadcrumbList 的页面跳过，可反复运行。
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://www.xiangshanforum.com"
SKIP = {"404.html"}

PAGES_ZH = ["about.html", "appeal.html", "archive.html", "gallery.html",
            "initiatives.html", "news.html", "organizations.html", "vision.html"]
PAGES_EN = ["about.html", "appeal.html", "archive.html", "gallery.html",
            "initiatives.html", "news.html", "organizations.html", "vision.html"]


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def grab(pattern, html, default=""):
    m = re.search(pattern, html, re.S | re.I)
    return m.group(1).strip() if m else default


def page_meta(path, html):
    title = grab(r"<title[^>]*>(.*?)</title>", html)
    desc = grab(r'<meta\s+name="description"\s+content="([^"]*)"', html)
    canonical = grab(r'<link\s+rel="canonical"\s+href="([^"]*)"', html)
    lang = grab(r'<html[^>]+lang="([^"]*)"', html, "zh-CN")
    if not canonical:
        rel = os.path.relpath(path, ROOT).replace(os.sep, "/")
        canonical = f"{SITE}/{rel}"
    return title, desc, canonical, lang


def build_jsonld(title, desc, canonical, lang):
    zh = lang.lower().startswith("zh")
    home_name = "共护世界和平" if zh else "Peace For All"
    home_url = f"{SITE}/" if zh else f"{SITE}/en/"
    crumb_name = title.split("·")[0].split("|")[0].strip()
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": home_name, "item": home_url},
                    {"@type": "ListItem", "position": 2, "name": crumb_name, "item": canonical},
                ],
            },
            {
                "@type": "WebPage",
                "@id": canonical + "#webpage",
                "url": canonical,
                "name": title,
                "description": desc,
                "inLanguage": "zh-CN" if zh else "en",
                "isPartOf": {"@type": "WebSite", "@id": f"{SITE}/#website"},
                "publisher": {"@type": "Organization", "@id": f"{SITE}/#organization"},
            },
        ],
    }
    return ('<script type="application/ld+json">\n'
            + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            + "\n</script>\n")


def patch_home_ids(html):
    changed = False
    if '"@type": "WebSite"' in html and '"@id": "https://www.xiangshanforum.com/#website"' not in html:
        html = html.replace(
            '"@type": "WebSite",',
            '"@type": "WebSite",\n          "@id": "https://www.xiangshanforum.com/#website",')
        changed = True
    if '"@type": "Organization"' in html and '"@id": "https://www.xiangshanforum.com/#organization"' not in html:
        html = html.replace(
            '"@type": "Organization",',
            '"@type": "Organization",\n          "@id": "https://www.xiangshanforum.com/#organization",')
        changed = True
    return html, changed


def main():
    dry = "--dry-run" in sys.argv
    done = 0
    for group, names in (("", PAGES_ZH), ("en", PAGES_EN)):
        for name in names:
            path = os.path.join(ROOT, group, name) if group else os.path.join(ROOT, name)
            if not os.path.exists(path) or os.path.basename(path) in SKIP:
                print("skip missing", path)
                continue
            html = read(path)
            if "BreadcrumbList" in html:
                print("already has breadcrumb:", os.path.relpath(path, ROOT))
                continue
            title, desc, canonical, lang = page_meta(path, html)
            block = build_jsonld(title, desc, canonical, lang)
            if "</head>" not in html:
                print("no </head>:", path)
                continue
            new = html.replace("</head>", block + "</head>", 1)
            if not dry:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(new)
            done += 1
            print(("would patch " if dry else "patched ") + os.path.relpath(path, ROOT))

    # 首页：补 @id
    home = os.path.join(ROOT, "index.html")
    html = read(home)
    new, changed = patch_home_ids(html)
    if changed:
        if not dry:
            with open(home, "w", encoding="utf-8") as f:
                f.write(new)
        print(("would add @id to " if dry else "added @id to ") + "index.html")
    else:
        print("index.html: no change needed")

    print(f"total pages patched: {done}")


if __name__ == "__main__":
    main()
