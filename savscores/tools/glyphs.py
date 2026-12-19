import sys, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
src, out = sys.argv[1], sys.argv[2]
f = TTFont(src)
gs = f.getGlyphSet()
SS = 250.0  # one staff space in font units (design size 20pt: staff 20pt high, 1000 units = 20pt)
names = sys.argv[3].split(',')
res = {}
for n in names:
    if n not in gs: print('missing', n, file=sys.stderr); continue
    g = gs[n]
    pen = SVGPathPen(gs, ntos=lambda v: ('%.3f' % v).rstrip('0').rstrip('.') if '.' in ('%.3f' % v) else '%.3f' % v)
    g.draw(TransformPen(pen, (1/SS, 0, 0, -1/SS, 0, 0)))
    bp = BoundsPen(gs); g.draw(bp)
    b = bp.bounds or (0,0,0,0)
    res[n] = {'d': pen.getCommands(), 'w': round(g.width/SS, 3), 'b': [round(b[0]/SS,3), round(-b[3]/SS,3), round(b[2]/SS,3), round(-b[1]/SS,3)]}
lines = []
for k, v in res.items():
    lines.append('  %s: [%s, %s, %s],' % (json.dumps(k), json.dumps(v['d']), v['w'], json.dumps(v['b'])))
head = '''/**
 * The music symbols, as SVG paths in units of the staff space (y down, the origin on the line the symbol sits on). They are
 * the outlines of Emmentaler, the music font of LilyPond (Copyright (c) 1996-2013 The LilyPond authors, lilypond.org),
 * licensed under the SIL Open Font License 1.1 (assets/LICENSE-emmentaler.txt), turned into paths by
 * tools/glyphs.py. Each one is [path, advance, [x0, y0, x1, y1]].
 */
export const G = {
'''
open(out, 'w').write(head + '\n'.join(lines) + '\n};\n')
print(len(res), 'glyphs')
