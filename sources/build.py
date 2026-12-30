"""Fabrique le site à la racine du dépôt : index.html (tout compris) et net.js (Firebase).
Usage, dans ce dossier : npm install && npm run build. Le fichier ../config.js n'est jamais touché."""
import subprocess, sys
from pathlib import Path

S = Path(__file__).resolve().parent
D = S.parent
h = (S / "index.html").read_text(encoding="utf-8")
for cle, f in {"__CSS__": "style.css", "__PAIRES__": "paires.json", "__LIEUX__": "lieux.json", "__APP__": "app.js", "__CHAT__": "chat.js", "__TAVLO__": "tavlo.js", "__ONLINE__": "online.js"}.items():
    t = (S / f).read_text(encoding="utf-8")
    assert "</script" not in t.lower() and "</style" not in t.lower(), f
    assert h.count(cle) == 1, cle
    h = h.replace(cle, t)
(D / "index.html").write_text(h, encoding="utf-8")
if "--sans-net" not in sys.argv:
    subprocess.run(["npx", "esbuild", "net.js", "--bundle", "--minify", "--format=iife", "--global-name=Net", "--target=es2020", "--legal-comments=none", f"--outfile={D / 'net.js'}", "--log-level=warning"], check=True, cwd=S)
