"""Build the archived V2.4 menu comparison from the same release used by the live page."""
from pathlib import Path
import base64,json,re,sys
root=Path(__file__).resolve().parents[1]/'dist'
out=Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'release'
src=(out/'night-v2.4.html').read_text()
template=(root/'compare.html').read_text()
def uri(name,mime):
    return 'data:'+mime+';base64,'+base64.b64encode((root/name).read_bytes()).decode()
for name,mime in [('solid.svg','image/svg+xml'),('inter.ttf','font/ttf'),('fonts/sans-sc-400.woff2','font/woff2')]:
    template=template.replace('./'+name,uri(name,mime))
src=src.replace("const navPref=preferences.get('nav');","const navPref='___MODE___';")
src=src.replace("const isMenuStudio=window.parent!==window&&new URLSearchParams(location.search).get('studio')==='1';","const isMenuStudio=true;")
assert src.count('___MODE___')==1 and 'const isMenuStudio=true;' in src
payload=json.dumps(src,ensure_ascii=False).replace('<',r'\u003c')
dest=out/'navigation-compare.html'
dest.write_text(template.replace('<script>',f'<script type="application/json" id="srcData">{payload}</script>\n<script>',1))
read=dest.read_text()
assert json.loads(read.split('id="srcData">')[1].split('</script>')[0])==src
assert not re.search(r'(?:src|href)="(?:https?:|\./)',read)
print('Embedded three modes, no external resources.',dest.stat().st_size)
