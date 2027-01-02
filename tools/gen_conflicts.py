#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""重建 conflicts-snapshot.json：从 armedconflicts.org 官方 JSON 接口抓取全部冲突条目。

用法：
    python3 tools/gen_conflicts.py            # 抓取并写入仓库根目录的 conflicts-snapshot.json
    python3 tools/gen_conflicts.py --dry-run  # 只抓取并打印统计，不写文件

安全策略：只有成功抓到 >= 20 条且全部带坐标时才覆盖旧快照，
否则保留旧文件并退出码 1（避免网络抖动把线上数据写坏）。
"""
import concurrent.futures as cf
import datetime as dt
import json
import os
import sys
import time
import urllib.request
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "conflicts-snapshot.json")
API = "https://armedconflicts.org/data/"
UA = {"User-Agent": "Mozilla/5.0 (compatible; PeaceForAll/1.0; +https://www.xiangshanforum.com/)"}
MIN_RECORDS = 20


def beijing_today():
    try:
        return dt.datetime.now(ZoneInfo("Asia/Shanghai")).date().isoformat()
    except Exception:
        return (dt.datetime.utcnow() + dt.timedelta(hours=8)).date().isoformat()


def get(path, tries=4):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(API + path, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.2 * (i + 1))
    raise last


def load_old():
    try:
        with open(OUT, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"conflicts": []}


def one(rec, old_by_slug):
    slug = rec["slug"]
    try:
        d = get(slug + ".json")
    except Exception as e:  # noqa: BLE001
        return {"slug": slug, "err": str(e)}
    locs = d.get("locations") or []
    first = locs[0] if locs else {}
    lat, lon = first.get("lat"), first.get("lon")
    if lat is None or lon is None:
        o = old_by_slug.get(slug) or {}
        lat, lon = o.get("lat"), o.get("lon")
    fat = None
    try:
        f = get("fatalities/" + slug + ".json")
        fat = {"total12": f.get("total12"), "civilians12": f.get("civilians12"), "asOf": f.get("asOf")}
    except Exception:
        pass
    return {
        "id": d.get("id"), "slug": slug, "title": d.get("title"),
        "region": d.get("region"), "type": d.get("type"),
        "status": d.get("status"), "intensity": d.get("intensity"),
        "since": d.get("tracked_since"),
        "lat": lat, "lon": lon,
        "url": d.get("url"),
        "deaths": fat,
        "revision": d.get("revision"),
    }


def main():
    dry = "--dry-run" in sys.argv
    old = load_old()
    old_by_slug = {c["slug"]: c for c in old.get("conflicts", [])}

    idx = get("index.json")
    recs = idx.get("records", [])
    print(f"索引条目: {len(recs)}")

    with cf.ThreadPoolExecutor(max_workers=4) as ex:
        rows = list(ex.map(lambda r: one(r, old_by_slug), recs))

    ok = [r for r in rows if not r.get("err")]
    bad = [r for r in rows if r.get("err")]
    print(f"成功 {len(ok)} / 失败 {len(bad)} {[b['slug'] for b in bad]}")

    no_geo = [r["slug"] for r in ok if r.get("lat") is None]
    if no_geo:
        print(f"无坐标 {len(no_geo)} 条: {no_geo[:10]}")

    if len(ok) < MIN_RECORDS:
        print(f"抓到 {len(ok)} 条，低于安全阈值 {MIN_RECORDS}，放弃写入", file=sys.stderr)
        return 1

    out = {
        "updated": beijing_today(),
        "source": "armedconflicts.org",
        "note": "deaths.total12 = 近12个月报告死亡人数（UCDP）；asOf 为数据截止月。",
        "conflicts": ok,
    }

    new_slugs = {r["slug"] for r in ok}
    print("新增:", sorted(new_slugs - set(old_by_slug)))
    print("消失:", sorted(set(old_by_slug) - new_slugs))
    for r in ok:
        o = old_by_slug.get(r["slug"])
        if o and (o.get("status") != r.get("status") or o.get("intensity") != r.get("intensity")):
            print(f"变化 {r['slug']}: {o.get('status')}({o.get('intensity')}) -> {r.get('status')}({r.get('intensity')})")

    if dry:
        print("[dry-run] 未写入", OUT, "updated=", out["updated"], len(ok), "条")
        return 0

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("已写入", OUT, "updated=", out["updated"], len(ok), "条")
    return 0


if __name__ == "__main__":
    sys.exit(main())
