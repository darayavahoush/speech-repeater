"""Builds app/data keyword index for OpenMoji (CC BY-SA 4.0, openmoji.org).

    python scripts/build_openmoji_index.py [path/to/openmoji.json]

Without an argument the data file is downloaded from the OpenMoji repo.
Output: data/openmoji_index.json
  { "exact": {word: hexcode}, "tag": {word: hexcode} }
exact = the emoji's own name ("dog", "angry face"), safe to trust.
tag   = looser keywords, only kept when few emoji share them.
"""
import json
import sys
import urllib.request
from pathlib import Path

URL = "https://raw.githubusercontent.com/hfg-gmuend/openmoji/master/data/openmoji.json"
OUT = Path(__file__).resolve().parent.parent / "data" / "openmoji_index.json"
GROUP_RANK = {"animals-nature": 0, "food-drink": 1, "smileys-emotion": 2, "activities": 3, "objects": 4,
              "travel-places": 5, "extras-openmoji": 6, "people-body": 7, "symbols": 8}
MAX_TAG_SHARE = 8
# looser keywords only for concrete things; people/symbol tags are too noisy ("mother" -> Mrs. Claus)
TAG_GROUPS = {"animals-nature", "food-drink", "smileys-emotion", "activities", "objects", "travel-places"}
BANNED = {"F8FF"}  # the Apple logo, not the fruit
STOP = {"face", "person", "man", "woman", "people", "sign", "symbol", "button", "mark", "other", "thing"}


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    data = json.load(open(src)) if src else json.load(urllib.request.urlopen(URL))
    rows = [d for d in data if d["group"] in GROUP_RANK and not d["skintone"]
            and d["skintone_combination"] != "multiple" and d["hexcode"] not in BANNED]
    rows.sort(key=lambda d: (GROUP_RANK[d["group"]], len(d["annotation"]), d["order"]))

    exact = {}
    for d in rows:
        name = d["annotation"].strip().lower()
        if name and name not in exact:
            exact[name] = d["hexcode"]
        # "dog face" also answers to "dog" when nothing is simply called "dog"
    for d in rows:
        parts = d["annotation"].lower().split()
        if len(parts) == 2 and parts[1] == "face" and parts[0] not in exact:
            exact[parts[0]] = d["hexcode"]

    share, names = {}, {}
    for d in (r for r in rows if r["group"] in TAG_GROUPS):
        names[d["hexcode"]] = set(d["annotation"].lower().split())
        words = {t.strip().lower() for t in (d["tags"] + "," + d["openmoji_tags"]).split(",") if t.strip()}
        words.add(d["annotation"].lower().split()[-1])  # "open book" is also a "book"
        for w in words:
            share.setdefault(w, []).append(d["hexcode"])
    def best(w, hexes):  # an emoji *named* after the word beats one that merely mentions it
        return next((h for h in hexes if w in names[h]), hexes[0])

    tag = {w: best(w, hx) for w, hx in share.items() if w not in exact and w not in STOP and len(hx) <= MAX_TAG_SHARE}

    OUT.parent.mkdir(parents=True, exist_ok=True)
    json.dump({"exact": exact, "tag": tag}, open(OUT, "w"), separators=(",", ":"), sort_keys=True)
    print(f"exact={len(exact)} tag={len(tag)} -> {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
