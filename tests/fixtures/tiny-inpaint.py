# Tiny stand-ins for the two models of "Personen & Gegenstände entfernen" (photo-editor), with the same inputs
# and outputs as the real ones – they paint every marked pixel in one known colour instead of inventing it:
#   tiny-migan.onnx: image uint8 [1,3,h,w], mask uint8 [1,1,h,w] (255 = keep) -> result uint8, marked = blue (0,0,255)
#   tiny-lama.onnx:  image float 0..1 [1,3,512,512], mask float (1 = remove) -> output float 0..255, marked = magenta (255,0,255)
# Usage: pip install onnx, then: python tiny-inpaint.py <folder>
import sys, os, onnx
from onnx import helper, TensorProto

def save(model, name):
    model.ir_version = 8
    onnx.checker.check_model(model)
    onnx.save(model, os.path.join(sys.argv[1], name))

# MI-GAN
img = helper.make_tensor_value_info('image', TensorProto.UINT8, ['batch_size', 3, 'height', 'width'])
mask = helper.make_tensor_value_info('mask', TensorProto.UINT8, ['batch_size', 1, 'height', 'width'])
out = helper.make_tensor_value_info('result', TensorProto.UINT8, ['batch_size', 3, 'height', 'width'])
zero = helper.make_tensor('zero', TensorProto.UINT8, [], [0])
blue = helper.make_tensor('blue', TensorProto.UINT8, [1, 3, 1, 1], [0, 0, 255])
nodes = [
    helper.make_node('Equal', ['mask', 'zero'], ['hole']),
    helper.make_node('Where', ['hole', 'blue', 'image'], ['result']),
]
save(helper.make_model(helper.make_graph(nodes, 'tiny_migan', [img, mask], [out], [zero, blue]),
                       opset_imports=[helper.make_opsetid('', 17)], producer_name='phanlipo-tests'), 'tiny-migan.onnx')

# LaMa
img = helper.make_tensor_value_info('image', TensorProto.FLOAT, ['batch', 3, 512, 512])
mask = helper.make_tensor_value_info('mask', TensorProto.FLOAT, ['batch', 1, 512, 512])
out = helper.make_tensor_value_info('output', TensorProto.FLOAT, ['batch', 3, 512, 512])
one = helper.make_tensor('one', TensorProto.FLOAT, [], [1.0])
k = helper.make_tensor('k', TensorProto.FLOAT, [], [255.0])
magenta = helper.make_tensor('magenta', TensorProto.FLOAT, [1, 3, 1, 1], [255.0, 0.0, 255.0])
nodes = [
    helper.make_node('Sub', ['one', 'mask'], ['keep']),
    helper.make_node('Mul', ['image', 'k'], ['scaled']),
    helper.make_node('Mul', ['scaled', 'keep'], ['kept']),
    helper.make_node('Mul', ['mask', 'magenta'], ['filled']),
    helper.make_node('Add', ['kept', 'filled'], ['output']),
]
save(helper.make_model(helper.make_graph(nodes, 'tiny_lama', [img, mask], [out], [one, k, magenta]),
                       opset_imports=[helper.make_opsetid('', 17)], producer_name='phanlipo-tests'), 'tiny-lama.onnx')
