from pathlib import Path
import re
from urllib.parse import unquote
root=Path(__file__).resolve().parents[1]
assert (root/"LICENSE").is_file()
assert "no release, server or published site" in (root/"README.md").read_text()
for name in ("CHANGELOGS", "IMPLEMENTED FEATURES", "PLANNED FEATURES", "ROADMAP", "COMPETITIVE-OBJECTIVES", "INTEGRATIONS"):
    assert (root/"docs"/f"{name}.md").is_file(), name
for f in (f for f in root.rglob("*.md") if "node_modules" not in f.parts):
    t=f.read_text(encoding="utf-8")
    assert t.strip(), f
    for link in re.findall(r"\]\(([^)]+)\)", t):
        if "://" not in link and not link.startswith("#"):
            assert (f.parent/unquote(link.split("#")[0])).exists(), (f,link)
print("Documentation checks passed")
