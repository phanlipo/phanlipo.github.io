"""Test books for tests/book-reader.spec.mjs, written by hand with Python's zipfile (independent of the app's
own EPUB writer). Run: python3 tests/fixtures/book-reader/make.py – writes the .epub files next to this script.

sample.epub   EPUB 3: nav document with a nested contents list, cover picture (PNG), a picture in the text,
              a footnote link into another section, an external link, a script and an onclick (must vanish),
              a chapter with HTML entities (not well-formed XML → HTML parser), the word "Leuchtturm" three
              times (once split by <em>), a long chapter for turning pages.
epub2.epub    EPUB 2: only an NCX table of contents, no nav, no cover.
drm.epub      META-INF/encryption.xml with a non-font algorithm (copy protection).
broken.epub   Not a ZIP at all."""
import base64, os, struct, zipfile, zlib

HERE = os.path.dirname(os.path.abspath(__file__))

def png(w, h, rgb):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')

def write(name, files):
    with zipfile.ZipFile(os.path.join(HERE, name), 'w') as z:
        z.writestr(zipfile.ZipInfo('mimetype'), 'application/epub+zip', compress_type=zipfile.ZIP_STORED)
        for n, d in files:
            z.writestr(n, d, compress_type=zipfile.ZIP_DEFLATED)

CONTAINER = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="{}" media-type="application/oebps-package+xml"/></rootfiles></container>'

def xhtml(title, body):
    return f'<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="de"><head><title>{title}</title></head><body>{body}</body></html>'

long_paras = ''.join(f'<p>Absatz {i}: Der Wind wehte über die Dünen, und die Möwen kreisten über dem Wasser, während die Wellen gleichmäßig an den Strand schlugen und der Abend langsam näher kam.</p>' for i in range(1, 121))

sample = [
    ('META-INF/container.xml', CONTAINER.format('OPS/package.opf')),
    ('OPS/package.opf', '''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:test-sample-1</dc:identifier><dc:title>Das Testbuch</dc:title>
<dc:creator>Erika Muster</dc:creator><dc:creator>Max Probe</dc:creator><dc:language>de</dc:language><dc:description>&lt;p&gt;Ein &lt;b&gt;Buch&lt;/b&gt; für Tests.&lt;/p&gt;&lt;img src="x" onerror="alert(1)"&gt;</dc:description></metadata>
<manifest>
<item id="nav" href="text/nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="cover" href="images/cover.png" media-type="image/png" properties="cover-image"/>
<item id="pic" href="images/bild%20eins.png" media-type="image/png"/>
<item id="c0" href="text/titel.xhtml" media-type="application/xhtml+xml"/>
<item id="c1" href="text/kapitel1.xhtml" media-type="application/xhtml+xml"/>
<item id="c2" href="text/kapitel2.xhtml" media-type="application/xhtml+xml"/>
<item id="c3" href="text/anmerkungen.xhtml" media-type="application/xhtml+xml"/>
</manifest>
<spine><itemref idref="c0"/><itemref idref="c1"/><itemref idref="c2"/><itemref idref="c3"/></spine>
</package>'''),
    ('OPS/text/nav.xhtml', xhtml('Inhalt', '<nav epub:type="toc"><h1>Inhalt</h1><ol>'
        '<li><a href="titel.xhtml">Titelseite</a></li>'
        '<li><a href="kapitel1.xhtml">Erstes Kapitel</a><ol><li><a href="kapitel1.xhtml#mitte">Am Leuchtturm</a></li></ol></li>'
        '<li><a href="kapitel2.xhtml">Zweites Kapitel</a></li>'
        '<li><a href="anmerkungen.xhtml">Anmerkungen</a></li></ol></nav>')),
    ('OPS/images/cover.png', png(60, 90, (200, 30, 30))),
    ('OPS/images/bild eins.png', png(40, 20, (30, 90, 200))),
    ('OPS/text/titel.xhtml', xhtml('Titel', '<h1 class="center">Das Testbuch</h1><p style="text-align:center">von Erika Muster</p>')),
    ('OPS/text/kapitel1.xhtml', xhtml('Erstes Kapitel',
        '<h2>Erstes Kapitel</h2><p onclick="alert(1)" id="start">Es war einmal ein Leuchtturm am Meer.<a epub:type="noteref" href="anmerkungen.xhtml#fn1"><sup>1</sup></a></p>'
        '<script>window.__bad = 1</script><p>Ein Bild: <img src="../images/bild%20eins.png" alt="Blaues Bild"/></p>'
        '<p>Mehr unter <a href="https://example.org/mehr">example.org</a>.</p>'
        '<h3 id="mitte">Am Leuchtturm</h3><p>Der Leucht<em>turm</em> leuchtete hell.</p><iframe src="https://example.org/"></iframe>' + long_paras)),
    # Not well-formed XML (HTML entities): read with the HTML parser
    ('OPS/text/kapitel2.xhtml', '<html><head><title>Zweites Kapitel</title></head><body><h2>Zweites&nbsp;Kapitel</h2><p>Am Ende stand der Leuchtturm noch immer &mdash; wie seit hundert Jahren.<br></p></body></html>'),
    ('OPS/text/anmerkungen.xhtml', xhtml('Anmerkungen', '<h2>Anmerkungen</h2><aside epub:type="footnote" id="fn1"><p>1 Eine Fußnote zum Turm.</p></aside>')),
]
write('sample.epub', sample)

write('epub2.epub', [
    ('META-INF/container.xml', CONTAINER.format('content.opf')),
    ('content.opf', '''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:isbn:0000</dc:identifier><dc:title>Altes Format</dc:title><dc:creator>Anna Alt</dc:creator><dc:language>en</dc:language></metadata>
<manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="a" href="a.html" media-type="application/xhtml+xml"/><item id="b" href="b.html" media-type="application/xhtml+xml"/></manifest>
<spine toc="ncx"><itemref idref="a"/><itemref idref="b"/></spine></package>'''),
    ('toc.ncx', '''<?xml version="1.0" encoding="utf-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><navMap>
<navPoint id="p1"><navLabel><text>Part One</text></navLabel><content src="a.html"/>
<navPoint id="p11"><navLabel><text>Section 1.1</text></navLabel><content src="a.html#s11"/></navPoint></navPoint>
<navPoint id="p2"><navLabel><text>Part Two</text></navLabel><content src="b.html"/></navPoint></navMap></ncx>'''),
    ('a.html', xhtml('One', '<h1>Part One</h1><p>First words.</p><h2 id="s11">Section 1.1</h2><p>Inner words.</p>')),
    ('b.html', xhtml('Two', '<h1>Part Two</h1><p>Last words.</p>')),
])

write('drm.epub', [
    ('META-INF/container.xml', CONTAINER.format('content.opf')),
    ('META-INF/encryption.xml', '<?xml version="1.0"?><encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:enc="http://www.w3.org/2001/04/xmlenc#"><enc:EncryptedData><enc:EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/><enc:CipherData><enc:CipherReference URI="a.html"/></enc:CipherData></enc:EncryptedData></encryption>'),
    ('content.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Geschützt</dc:title></metadata><manifest><item id="a" href="a.html" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>'),
    ('a.html', b'\x00\x01garbage'),
])

with open(os.path.join(HERE, 'broken.epub'), 'wb') as f:
    f.write(b'Dies ist keine EPUB-Datei, nur Text.\n')
