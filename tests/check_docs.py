from pathlib import Path
import re
from urllib.parse import unquote
root=Path(__file__).resolve().parents[1]
assert (root/"LICENSE").is_file()
assert "documentation-only planning baseline" in (root/"README.md").read_text()
for f in root.rglob("*.md"):
    t=f.read_text(encoding="utf-8")
    assert t.strip(), f
    for link in re.findall(r"\]\(([^)]+)\)", t):
        if "://" not in link and not link.startswith("#"):
            assert (f.parent/unquote(link.split("#")[0])).exists(), (f,link)
print("Documentation checks passed")
