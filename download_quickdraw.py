"""Collect balanced real drawings from Google's official simplified NDJSON."""
import argparse
import hashlib
import json
import random
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import quote

BASE = "https://storage.googleapis.com/quickdraw_dataset/full/simplified/"
CATEGORIES = "https://raw.githubusercontent.com/googlecreativelab/quickdraw-dataset/master/categories.txt"

def collect(category, count, output, seed):
    rng = random.Random(seed)
    reservoir = []
    seen = 0
    ids = set()
    shapes = set()
    with urlopen(BASE + quote(category, safe="") + ".ndjson", timeout=120) as response:
        for line in response:
            row = json.loads(line)
            if not row.get("recognized") or row.get("word") != category:
                continue
            key = str(row["key_id"])
            drawing = [list(map(list, zip(*s))) for s in row["drawing"] if len(s[0])]
            if not drawing or not any(len(s)>1 for s in drawing):
                continue
            digest = hashlib.sha256(json.dumps(drawing, separators=(",", ":")).encode()).digest()
            if key in ids or digest in shapes:
                continue
            ids.add(key)
            shapes.add(digest)
            seen += 1
            item = [key, drawing]
            if len(reservoir) < count:
                reservoir.append(item)
            else:
                j = rng.randrange(seen)
                if j < count:
                    reservoir[j] = item
    if len(reservoir) != count:
        raise RuntimeError(f"{category}: only {seen} eligible unique drawings")
    target = output / (category + ".jsonl")
    temp = target.with_suffix(".tmp")
    with temp.open("w", encoding="utf-8") as f:
        for item in reservoir:
            f.write(json.dumps(item, separators=(",", ":")) + "\n")
    temp.replace(target)
    return {"category": category, "eligible": seen, "selected": count,
            "sha256": hashlib.sha256(target.read_bytes()).hexdigest()}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--per-class", type=int, default=10000)
    p.add_argument("--all", action="store_true")
    p.add_argument("--output", type=Path, default=Path("quickdraw_data"))
    p.add_argument("--seed", type=int, default=42)
    a = p.parse_args()
    if a.per_class < 1:
        p.error("--per-class must be positive")
    cats = ["bicycle", "cat", "fish", "flower", "house", "sun", "tree", "umbrella"]
    if a.all:
        with urlopen(CATEGORIES, timeout=60) as r:
            cats = r.read().decode().splitlines()
    a.output.mkdir(parents=True, exist_ok=True)
    manifest = {"source": BASE, "license": "CC BY 4.0", "seed": a.seed, "classes": []}
    for cat in cats:
        result = collect(cat, a.per_class, a.output, a.seed)
        manifest["classes"].append(result)
        print(result, flush=True)
    (a.output / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

if __name__ == "__main__":
    main()
