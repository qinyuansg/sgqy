#!/usr/bin/env python3
"""
Cuts the three typefaces of the interface down to the characters the game really uses.

    python -I tools/ui/build_fonts.py --fonts <dir>    build minigame/art/fold_{sans,serif,brush}.ttf
    python -I tools/ui/build_fonts.py --check          only test that the built files cover every text

<dir> holds the unpacked npm packages @fontsource/noto-sans-sc, @fontsource/noto-serif-sc and
@fontsource/ma-shan-zheng as <dir>/<name>/package/. All three are under the SIL Open Font License 1.1, which allows
subsetting and embedding; a changed version may not keep a reserved name, hence FoldSans, FoldSerif and FoldBrush.
Needs fonttools and brotli; node reads the texts (font-chars.js). Run it again whenever a text gains a new character, and in the
merged tree: messages in game.js or loader.js count as well. check-texts.js fails as long as a character is missing.
"""
import argparse, json, os, subprocess, sys
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, '..', '..', 'minigame')
LIMIT = 800 * 1024
OFL = 'This Font Software is licensed under the SIL Open Font License, Version 1.1. https://openfontlicense.org'

FACES = {
    'sans': dict(package='noto-sans-sc', weight=500, family='FoldSans',
                 copyright='Subset of Noto Sans SC. (c) 2014-2021 Adobe (http://www.adobe.com/).'),
    'serif': dict(package='noto-serif-sc', weight=700, family='FoldSerif',
                  copyright='Subset of Noto Serif SC. (c) 2017-2024 Adobe (http://www.adobe.com/).'),
    'brush': dict(package='ma-shan-zheng', weight=400, family='FoldBrush',
                  copyright='Subset of Ma Shan Zheng. Copyright 2018 The MaShanZheng Project Authors (https://github.com/googlefonts/mashanzheng).'),
}

ASCII = ''.join(chr(c) for c in range(32, 127))


def used_characters():
    """What each face needs: tools/ui/font-chars.js reads every script of the package, check-texts.js tests against the same list."""
    out = subprocess.run(['node', os.path.join(HERE, 'font-chars.js')], check=True, capture_output=True, text=True, encoding='utf8').stdout
    need = {name: set(chars) for name, chars in json.loads(out).items()}
    need['sans'] |= set(ASCII)
    need['serif'] |= set(ASCII)
    return need


def slim_quotes(font):
    """The sources give curly quotes the width of a Chinese character; in this game only the English texts use them."""
    cmap, glyf, widths, side = font.getBestCmap(), font['glyf'], font['hmtx'], round(font['head'].unitsPerEm * 0.045)
    for code in (0x2018, 0x2019, 0x201c, 0x201d):
        if code in cmap:
            glyph = glyf[cmap[code]]
            glyph.coordinates.translate((side - glyph.xMin, 0))
            glyph.recalcBounds(glyf)
            widths[cmap[code]] = (glyph.xMax + side, side)


def cut(path, chars, tmp):
    opt = subset.Options()
    opt.layout_features = ['kern']
    opt.hinting = False
    opt.desubroutinize = True
    opt.notdef_outline = True
    opt.glyph_names = False
    opt.name_IDs = [1, 2]
    opt.drop_tables += ['vhea', 'vmtx', 'VORG', 'BASE', 'DSIG', 'STAT', 'meta']
    opt.recalc_timestamp = False
    font = subset.load_font(path, opt)
    have = set(font.getBestCmap())
    sub = subset.Subsetter(opt)
    sub.populate(unicodes=[ord(c) for c in chars if ord(c) in have])
    sub.subset(font)
    cmap = font.getBestCmap()
    if not cmap:                      # none of the characters is in this file
        return set()
    font.flavor = None
    font.save(tmp)
    return set(chr(c) for c in cmap)


def build(name, chars, fonts, out):
    face = FACES[name]
    files = os.path.join(fonts, face['package'], 'package', 'files')
    left, parts = set(chars), []
    # Latin letters, digits and punctuation live in a file of their own
    for script in ('latin', 'latin-ext', 'chinese-simplified'):
        src = os.path.join(files, '%s-%s-%d-normal.woff2' % (face['package'], script, face['weight']))
        if not left or not os.path.exists(src):
            continue
        tmp = out + '.' + script + '.tmp'
        got = cut(src, left, tmp)
        if got:
            parts.append(tmp)
            left -= got
    font = Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0], recalcTimestamp=False)
    for tag in ('vhea', 'vmtx', 'GDEF', 'GSUB'):
        if tag in font:
            del font[tag]
    slim_quotes(font)
    font['head'].created = font['head'].modified = 3600000000        # the same input gives the same file
    font.recalcTimestamp = False
    table = font['name']
    table.names = []
    for ident, text in ((0, face['copyright']), (1, face['family']), (2, 'Regular'), (3, face['family'] + ' subset'), (4, face['family']),
                        (5, 'Version 1.0'), (6, face['family']), (13, OFL), (14, 'https://openfontlicense.org')):
        table.setName(text, ident, 3, 1, 0x409)
    font.save(out)
    for p in parts:
        os.remove(p)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--fonts')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    if not a.check and not a.fonts:
        ap.error('--fonts <dir> or --check')
    need, total, bad = used_characters(), 0, 0
    for name in ('sans', 'serif', 'brush'):
        out = os.path.join(GAME, 'art', 'fold_%s.ttf' % name)
        if not a.check:
            build(name, need[name], a.fonts, out)
        have = set(chr(c) for c in TTFont(out).getBestCmap())
        # some letters in the names of people (the L with a stroke, for one) are not in these typefaces: the device draws them with its own font
        gone = sorted(c for c in need[name] - have if not 0x100 <= ord(c) < 0x250)
        size = os.path.getsize(out)
        total += size
        bad += len(gone)
        print('%-6s %5d characters %7.1f KB %s' % (name, len(have), size / 1024, 'missing: ' + ''.join(gone) if gone else ''))
    print('total %.1f KB' % (total / 1024))
    if total > LIMIT or bad:
        sys.exit('fonts are too large or incomplete')


main()
