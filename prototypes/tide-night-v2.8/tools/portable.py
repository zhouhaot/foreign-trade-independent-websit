from pathlib import Path
import base64,re,json,zipfile,hashlib,sys
root=Path(__file__).resolve().parents[1]/'dist'
dest=Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'release'
dest.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(dest/'tide-v2.8.zip','w', compression=zipfile.ZIP_DEFLATED, compresslevel=8) as z:
    for p in sorted(root.rglob('*')):
        if p.is_file():
            z.write(p,p.relative_to(root).as_posix())
with zipfile.ZipFile(dest/'tide-v2.8.zip') as z:
    assert len(z.namelist())==len([f for f in root.rglob('*') if f.is_file()])
    assert z.testzip() is None
    for f in z.namelist():
        assert z.read(f)==(root/f).read_bytes()
    print('Archive verified,',len(z.namelist()),'files equal to the release')
mime={'.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'}
used=set()
def local_data(name):
    name=name.split('?')[0]
    p=root/name
    used.add(p.relative_to(root).as_posix())
    uri='data:'+mime[p.suffix]+';base64,'+base64.b64encode(p.read_bytes()).decode()
    if p.suffix=='.svg': uri+='#'+p.name
    return uri
def standalone(base,filename):
    used.clear()
    def css_link(m):
        css=(base/m[1]).read_text() if (base/m[1]).exists() else (root/m[1]).read_text()
        css=re.sub(r'url\(\s*["\x27]?([^\x27")]+)["\x27]?\s*\)',lambda r:'url("'+local_data(r[1])+'")',css)
        return '<style>\n'+css+'\n</style>'
    html=(base/'index.html').read_text().replace('../','./')
    html=re.sub(r'<link rel="preload"[^>]+>\s*','',html)
    html=re.sub(r'<link rel="stylesheet" href="\./([^\?"]+)(?:\?v=\d+)?">',css_link,html)
    html=html.replace('./solid.svg',local_data('solid.svg'))
    resources={name:local_data(name+'.svg') for name in ('solid','line','original','wide')}
    resources.update({'cargo'+str(i):local_data('img/cargo'+str(i)+'.webp') for i in (1,2,3)})
    scripts=['const tideOffline='+json.dumps(resources,separators=(',',':'))+';']
    def add_script(m):
        js=(base/m[1]).read_text().replace('../compare.html','compare.html').replace('../','./')
        js=js.replace("'./'+symbol+'.svg'",'tideOffline[symbol]')
        for variable in ['symbol','key']:
            js=js.replace('./${'+variable+'}.svg','${tideOffline['+variable+']}')
        js=js.replace('./img/cargo${1+Math.floor(k/3)}.webp',"${tideOffline['cargo'+(1+Math.floor(k/3))]}")
        assert not re.search(r'\./[^ \n]*\.(svg|webp)',js)
        assert '</script>' not in js
        scripts.append(js)
        return ''
    html=re.sub(r'<script defer src="\./([^?"]+)(?:\?v=\d+)?"></script>',add_script,html)
    assert len(scripts)==1+len(list(base.glob('*.js'))), 'A release script is missing from the single file'
    scripts_text='\n'.join('<script>\n'+s+'\n</script>' for s in scripts)
    licences='\n'.join(p.read_text() for p in sorted(root.rglob('*OFL.txt')))
    html=html.replace('</body>',scripts_text+'\n<script type="text/plain" id="font-licenses">'+licences+'</script>\n</body>')
    out=dest/filename
    out.write_text(html)
    assert not re.search(r'(src|href)="(?:https?:|\./)',html)
    assert used=={p.relative_to(root).as_posix() for p in root.rglob('*') if p.suffix in mime}
    actual={hashlib.sha256(base64.b64decode(m[1],validate=True)).hexdigest() for m in re.finditer(r'data:[\w\-+./]+;base64,([A-Za-z0-9+/=]+)',out.read_text())}
    expected={hashlib.sha256((root/name).read_bytes()).hexdigest() for name in used}
    assert actual==expected
    print('Self-contained HTML verified, all',len(used),'image and font assets included')

standalone(root,'night-v2.8.html')
standalone(root/'previous','night-v2.4.html')
