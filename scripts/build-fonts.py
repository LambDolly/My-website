"""Regenerate the two display fonts from a trusted copy of the original Font directory.
Requires fonttools with WOFF2 support, lxml and Pillow with libraqm.
"""
import hashlib
from io import BytesIO
from pathlib import Path
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from lxml import html
from PIL import ImageFont, features

ROOT = Path(__file__).resolve().parents[1]


def text(page, xpath):
    doc = html.fromstring((ROOT / page).read_text(encoding="utf-8"))
    return [' '.join(s.split()) for s in doc.xpath(xpath) if s.strip()]


def export(raw, strings, name, logo=False):
    font = TTFont(BytesIO(raw), recalcTimestamp=False, lazy=True)
    chars = set(' '.join(strings))
    missing = {c for c in chars if ord(c) not in font.getBestCmap()}
    if missing:
        raise ValueError(f'{name} missing {sorted(missing)}')
    if logo:
        # This exact legacy export has broken coverage offsets in nine kern
        # subtables. Do not apply its workaround to another font version.
        if hashlib.sha256(raw).hexdigest() != '7b48f4925434ba16a5af416173e4dbe840335937282545b3269a871bbf5d62c6':
            raise ValueError("Use the original Edu OTF from d4304ae")
        lookup = font['GPOS'].table.LookupList.Lookup[0]
        bad = {2, 10, 12, 13, 14, 16, 17, 20, 27}
        lookup.SubTable = [s for i, s in enumerate(lookup.SubTable) if i not in bad]
        lookup.SubTableCount = len(lookup.SubTable)
    options = subset.Options()
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.name_legacy = True
    builder = subset.Subsetter(options=options)
    builder.populate(text=' '.join(strings))
    builder.subset(font)
    if logo:
        # Retain horizontal kerning. Remove invalid, legacy per-size device data.
        for lookup in font['GPOS'].table.LookupList.Lookup:
            for sub in lookup.SubTable:
                pair = getattr(sub, 'ExtSubTable', sub)
                if getattr(pair, 'ValueFormat1', 0) != 68:
                    continue
                pair.ValueFormat1 = 4
                for pairs in pair.PairSet:
                    for rec in pairs.PairValueRecord:
                        if hasattr(rec.Value1, 'XAdvDevice'):
                            del rec.Value1.XAdvDevice
    woff = BytesIO()
    font.flavor = 'woff2'
    font.save(woff)
    test = TTFont(BytesIO(woff.getvalue()), recalcTimestamp=False)
    test.flavor = None
    rebuilt = BytesIO()
    test.save(rebuilt)
    count = 0
    sizes = [15, 20, 22, 24, 26, 28, 30, 31, 32, 33, 36, 40, 45, 48, 54, 60, 66, 72, 75, 90, 99, 120]
    for px in (sizes if logo else [14, 15, 16, 17, 19, 20, 32, 35, 40, 45, 55, 80, 180, 250]):
        original = ImageFont.truetype(BytesIO(raw), px)
        result = ImageFont.truetype(BytesIO(rebuilt.getvalue()), px)
        for line in strings:
            if (px >= 40 and len(line) > 35) or (px >= 180 and len(line) > 1):
                continue
            def signature(f):
                return f.getlength(line), f.getbbox(line), bytes(f.getmask(line))
            if signature(original) != signature(result):
                raise ValueError(f'{name} changed at {px}px on {line!r}')
            count += 1
    outfile = ROOT / 'assets' / 'fonts' / (name + '.woff2')
    outfile.parent.mkdir(exist_ok=True, parents=True)
    outfile.write_bytes(woff.getvalue())
    print(name, len(raw), '->', outfile.stat().st_size, 'bytes,', count, 'raster checks passed')


if __name__ == '__main__':
    if not features.check('raqm'):
        raise RuntimeError("Pillow with RAQM is required to test font shaping")
    source = Path(sys.argv[1])
    labels = sum((text(p, '//a[@class="logo"]/text()') for p in ['index.html', 'aboutme.html']), [])
    body = text('index.html', '//section//text()')
    export((source / 'EduAUVICWANTPre-VariableFont_wght.otf').read_bytes(), labels, 'edu', True)
    export((source / 'SpecialElite-Regular.otf').read_bytes(), body, 'special')
