# Test drawings for the DWG viewer (tests/dwg-viewer.spec.mjs). Run: python3 tests/fixtures/cad/make.py
# Needs ezdxf (pip install ezdxf, MIT). Units: millimetres. Everything except the stray line lies in
# 0…5000 × 0…4000, so the fit is known: the room outline from (0,0) to (5000,4000).
import pathlib
import ezdxf
from ezdxf.enums import TextEntityAlignment

HERE = pathlib.Path(__file__).parent
doc = ezdxf.new('R2018', setup=True)  # setup: standard linetypes (DASHED …) and text styles
doc.header['$INSUNITS'] = 4
doc.header['$MEASUREMENT'] = 1
doc.layers.add('Wände', color=1)
doc.layers.add('Möbel', color=3)
doc.layers.add('Beschriftung', color=7)
doc.layers.add('Schraffur', color=8)
doc.layers.add('Hilfslinien', color=4).off()
doc.layers.add('Haustechnik', color=5, linetype='DASHED')
msp = doc.modelspace()

# Room: outer and inner wall outline, door swing
msp.add_lwpolyline([(0, 0), (5000, 0), (5000, 4000), (0, 4000)], close=True, dxfattribs={'layer': 'Wände'})
msp.add_lwpolyline([(240, 240), (4760, 240), (4760, 3760), (240, 3760)], close=True, dxfattribs={'layer': 'Wände'})
msp.add_arc((1000, 240), 900, 0, 90, dxfattribs={'layer': 'Wände'})
msp.add_line((1000, 240), (1000, 1140), dxfattribs={'layer': 'Wände'})
# Wall hatch between the outlines (pattern) and a solid floor area
h = msp.add_hatch(color=256, dxfattribs={'layer': 'Schraffur'})
h.set_pattern_fill('ANSI31', scale=20)
h.paths.add_polyline_path([(0, 0), (5000, 0), (5000, 4000), (0, 4000)], is_closed=True)
h.paths.add_polyline_path([(240, 240), (4760, 240), (4760, 3760), (240, 3760)], is_closed=True)
s = msp.add_hatch(color=2, dxfattribs={'layer': 'Schraffur'})
s.paths.add_polyline_path([(3800, 2800), (4600, 2800), (4600, 3600), (3800, 3600)], is_closed=True)

# Furniture block "Tisch" inserted twice (second one rotated), with a circle and an ellipse
tisch = doc.blocks.new('Tisch', base_point=(0, 0))
tisch.add_lwpolyline([(0, 0), (1200, 0), (1200, 800), (0, 800)], close=True)
tisch.add_circle((600, 400), 150)
msp.add_blockref('Tisch', (1500, 1500), dxfattribs={'layer': 'Möbel'})
msp.add_blockref('Tisch', (3500, 600), dxfattribs={'layer': 'Möbel', 'rotation': 30})
msp.add_ellipse((800, 3000), major_axis=(400, 0), ratio=0.5, dxfattribs={'layer': 'Möbel'})
msp.add_spline([(2600, 3200), (2900, 3500), (3200, 3100), (3500, 3400)], dxfattribs={'layer': 'Möbel'})

# Texts: room name, area (MTEXT, two lines)
msp.add_text('Wohnzimmer', height=200, dxfattribs={'layer': 'Beschriftung'}).set_placement((2500, 2200), align=TextEntityAlignment.MIDDLE_CENTER)
msp.add_mtext('Fläche\\P20,0 m²', dxfattribs={'layer': 'Beschriftung', 'char_height': 120, 'insert': (2000, 1300), 'attachment_point': 1})

# Dimension of the room width (rendered into a dimension block)
dim = msp.add_linear_dim(base=(0, -600), p1=(0, 0), p2=(5000, 0), dxfattribs={'layer': 'Beschriftung'},
                         override={'dimtxt': 150, 'dimasz': 120, 'dimlfac': 1, 'dimexe': 60, 'dimexo': 60, 'dimgap': 40})
dim.render()

# Dashed pipe and a helper line on a layer that is switched off
msp.add_line((300, 3500), (4700, 3500), dxfattribs={'layer': 'Haustechnik'})
msp.add_line((0, 2000), (5000, 2000), dxfattribs={'layer': 'Hilfslinien'})
# A stray line far away (e.g. forgotten in the CAD file): must not shrink the fitted view
msp.add_line((900000, 900000), (900100, 900000), dxfattribs={'layer': 'Wände'})

doc.saveas(HERE / 'plan.dxf')

# Not a drawing, and a damaged DWG (valid header, then garbage)
(HERE / 'not-cad.dxf').write_text('Das ist keine Zeichnung.\n', encoding='utf-8')
(HERE / 'broken.dwg').write_bytes(b'AC1032' + bytes(range(256)) * 8)
print('ok')
