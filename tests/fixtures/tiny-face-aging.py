# Tiny stand-ins for the three SAM models of "Gesicht altern lassen" (face-aging), with the same inputs and outputs
# as the real ones, so the tests run the real worker pipeline (onnxruntime) without a 700 MB download:
#   tiny-sam-psp.onnx: image f32 [1,3,256,256] -> w f32 [1,18,512], every value = mean of the image
#   tiny-sam-age.onnx: image, age f32 [1] -> delta f32 [1,18,512], every value = age (target years / 100)
#   tiny-sam-dec.onnx: w f32 [1,18,512] -> image f32 [1,3,512,512], every pixel and channel = w[0,0,0]
# So the picture comes out grey with the value mean(input) + years/100 (in -1..1).
# Usage: pip install onnx, then: python tiny-face-aging.py <folder>
import sys, os, onnx
from onnx import helper, TensorProto

def save(nodes, name, inputs, outputs, inits):
    m = helper.make_model(helper.make_graph(nodes, name, inputs, outputs, inits),
                          opset_imports=[helper.make_opsetid('', 17)], producer_name='phanlipo-tests')
    m.ir_version = 8
    onnx.checker.check_model(m)
    onnx.save(m, os.path.join(sys.argv[1], name + '.onnx'))

f = lambda n, shape: helper.make_tensor_value_info(n, TensorProto.FLOAT, shape)
w_shape = helper.make_tensor('w_shape', TensorProto.INT64, [3], [1, 18, 512])
img_shape = helper.make_tensor('img_shape', TensorProto.INT64, [4], [1, 3, 512, 512])
one3 = helper.make_tensor('one3', TensorProto.INT64, [3], [1, 1, 1])

save([helper.make_node('ReduceMean', ['image'], ['m'], keepdims=0),
      helper.make_node('Reshape', ['m', 'one3'], ['m3']),
      helper.make_node('Expand', ['m3', 'w_shape'], ['w'])],
     'tiny-sam-psp', [f('image', [1, 3, 256, 256])], [f('w', [1, 18, 512])], [w_shape, one3])

save([helper.make_node('Reshape', ['age', 'one3'], ['a3']),
      helper.make_node('Expand', ['a3', 'w_shape'], ['delta'])],
     'tiny-sam-age', [f('image', [1, 3, 256, 256]), f('age', [1])], [f('delta', [1, 18, 512])], [w_shape, one3])

starts = helper.make_tensor('starts', TensorProto.INT64, [3], [0, 0, 0])
ends = helper.make_tensor('ends', TensorProto.INT64, [3], [1, 1, 1])
one4 = helper.make_tensor('one4', TensorProto.INT64, [4], [1, 1, 1, 1])
save([helper.make_node('Slice', ['w', 'starts', 'ends'], ['v']),
      helper.make_node('Reshape', ['v', 'one4'], ['v4']),
      helper.make_node('Expand', ['v4', 'img_shape'], ['image'])],
     'tiny-sam-dec', [f('w', [1, 18, 512])], [f('image', [1, 3, 512, 512])], [starts, ends, one4, img_shape])
