"""Inline the compiled Vite assets into an offline HTML preview."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
html=(dist/'index.html').read_text()
def script(m):
    js=(dist/m.group(1)).read_text().replace('</script','<\\/script')
    return '<script type="module">'+js+'</script>'
def css(m):
    return '<style>'+(dist/m.group(1)).read_text()+'</style>'
html=re.sub(r'<script type="module" crossorigin src="\./([^"]+)"></script>',script,html)
html=re.sub(r'<link rel="stylesheet" crossorigin href="\./([^"]+)">',css,html)
(root/'preview.html').write_text(html)
