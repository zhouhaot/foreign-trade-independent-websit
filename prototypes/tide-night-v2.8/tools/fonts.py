"""Build only the Chinese glyphs required by this static demo (Debian fonts-noto-cjk)."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
import re, logging
logging.getLogger('fontTools').setLevel(logging.ERROR)
D=Path(__file__).resolve().parents[1]/'dist'
text=''.join(p.read_text() for p in D.rglob('*') if p.suffix in ('.js','.html','.css'))
used={ord(c) for c in text if ord(c)>0x7F and (0x3000<=ord(c)<0x9fff or 0xff01<=ord(c)<0xffee or c in '。…、')}
print('Chinese glyphs used:',len(used))
for kind,alias in [('Sans','Tide Sans SC'),('Serif','Tide Song SC')]:
 for weight,style in [(400,'Regular'),(700,'Bold')]:
    target=D/'fonts'/f'{kind.lower()}-sc-{weight}.woff2'
    if target.exists():
        old=TTFont(target);missing=used-set(old.getBestCmap())
        print(target.name,'new characters:',len(missing))
        old.close()
    font=TTFont(f'/usr/share/fonts/opentype/noto/Noto{kind}CJK-{style}.ttc',fontNumber=2)
    assert 'SC' in font['name'].getDebugName(1),font['name'].getDebugName(1)
    opts=subset.Options()
    opts.layout_features=['kern','locl','ccmp','mark','mkmk']
    opts.name_IDs=[0,1,2,3,4,5,6,13,14]
    opts.desubroutinize=True
    sub=subset.Subsetter(options=opts);sub.populate(unicodes=used);sub.subset(font)
    full=alias+' '+style
    ps=alias.replace(' ','')+'-'+style
    names={1:alias,2:style,3:ps+';2.8',4:full,6:ps}
    for n in font['name'].names:
        if n.nameID in names:n.string=names[n.nameID].encode(n.getEncoding())
    for k,value in names.items():font['name'].setName(value,k,3,1,0x409)
    if 'CFF ' in font:
        cff=font['CFF '].cff
        cff.fontNames[0]=ps
        top=cff.topDictIndex[0]
        top.FullName=full
        top.FamilyName=alias
    font.flavor='woff2'
    font.save(target)
    coded=set(TTFont(target).getBestCmap())
    assert used<=coded, ''.join(map(chr,used-coded))
