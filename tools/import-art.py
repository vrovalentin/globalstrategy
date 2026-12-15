"""Import the author's previously downloaded concept PNGs. No network or Git calls."""
import json
from pathlib import Path
import sys

art = Path(__file__).resolve().parents[1] / "art"
if len(sys.argv) != 2 or not Path(sys.argv[1]).is_dir():
    sys.exit("Usage: python tools/import-art.py DIRECTORY")
dest = art / "originals"
dest.mkdir(exist_ok=True)
images = [p for p in Path(sys.argv[1]).iterdir() if p.is_file() and p.suffix.lower() == ".png"]
manifest = json.loads((art / "manifest.json").read_text(encoding="utf-8"))
ok = 0
for entry in manifest:
    out = dest / entry["file"]
    candidates = [p for p in images if p.stat().st_size == entry["bytes"]]
    if out.exists():
        candidates = [out] if out.stat().st_size == entry["bytes"] else []
    if len(candidates) != 1:
        print("Missing, conflicting or ambiguous:", entry["file"])
        continue
    data = candidates[0].read_bytes()
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        print("Invalid PNG:", entry["file"])
        continue
    if not out.exists():
        with out.open("xb") as target:
            target.write(data)
    print("OK", out.name)
    ok += 1
print(f"{ok}/{len(manifest)}")
sys.exit(int(ok != len(manifest)))
