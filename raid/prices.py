#!/usr/bin/env python3
"""Write prices.json: today's lowest auction for every piece in or near a best set.

The page reads live prices from the market watch repository by itself. This file is
what it falls back to when GitHub cannot be reached. Standard library only.

    python3 raid/prices.py [snapshot.csv.gz]
"""

import csv
import gzip
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
TREE = "https://api.github.com/repos/physixtential/wowforever-tsm-public/git/trees/data?recursive=1"
RAW = "https://raw.githubusercontent.com/physixtential/wowforever-tsm-public/data/"


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def main():
    if len(sys.argv) > 1:
        name, raw = sys.argv[1], Path(sys.argv[1]).read_bytes()
    else:
        paths = [x["path"] for x in json.loads(get(TREE))["tree"]]
        name = max(p for p in paths if re.fullmatch(r"realm/normal-alliance/\d+\.csv\.gz", p))
        raw = get(RAW + name)
    updated = int(re.search(r"(\d+)\.csv\.gz$", name).group(1))
    wanted = {
        i
        for b in json.loads((HERE.parent / "bis-data.json").read_text())["builds"]
        for g in b["gear"]
        for i in [g["itemId"]] + [n["itemId"] for n in g["nextBest"]]
    }
    rows = csv.DictReader(io.StringIO(gzip.decompress(raw).decode("utf-8")))
    items = sorted(
        [int(r["itemId"]), int(float(r["minBuyout"]))]
        for r in rows
        if int(r["itemId"]) in wanted and r["minBuyout"] and float(r["minBuyout"]) > 0
    )
    (HERE / "prices.json").write_text(json.dumps({"updated": updated, "items": items}, separators=(",", ":")) + "\n")
    print(f"{len(items)} items, snapshot {updated}")


if __name__ == "__main__":
    main()
