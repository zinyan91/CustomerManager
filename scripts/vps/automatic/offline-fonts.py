import re
import shutil
from pathlib import Path

app = Path('app')
layout = app/'src/app/layout.tsx'
source = layout.read_text()
if source.count("from 'next/font/google'") != 1:
    raise ValueError('Unexpected font imports')
styles = set()
media = app/'.next/static/media'
dest = layout.parent/'offline-media'
dest.mkdir()
for css in (app/'.next/static/chunks').glob('*.css'):
    for rule in re.findall(r'@font-face\{[^}]*\}', css.read_text()):
        if not re.search(r'font-family:(Plus Jakarta Sans|JetBrains Mono);', rule):
            continue
        name = re.search(r'url\(\.\./media/([a-zA-Z0-9_.-]+\.woff2)\)', rule)[1]
        shutil.copyfile(media/name, dest/name)
        styles.add(rule.replace('../media/', './offline-media/'))
for family in ('Plus Jakarta Sans', 'JetBrains Mono'):
    if not any('font-family:'+family+';' in rule and 'U+102-103' in rule for rule in styles):
        raise ValueError('Missing Vietnamese subset for '+family)
styles.add('.fcc-jakarta{--font-jakarta:"Plus Jakarta Sans",sans-serif}')
styles.add('.fcc-mono{--font-jb-mono:"JetBrains Mono",monospace}')
(layout.parent/'offline-fonts.css').write_text('\n'.join(sorted(styles))+'\n')
source = source.replace("import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';", "import './offline-fonts.css';")
for var, call, cls in [('plusJakarta','Plus_Jakarta_Sans','fcc-jakarta'),('jetbrainsMono','JetBrains_Mono','fcc-mono')]:
    source, n = re.subn(r'const '+var+r' = '+call+r'\(\{.*?\}\);', "const "+var+" = { variable: '"+cls+"' };", source, flags=re.S)
    if n != 1:
        raise ValueError('Unexpected font configuration')
layout.write_text(source)
print('Local WOFF2 files:', len(list(dest.glob('*.woff2'))))
