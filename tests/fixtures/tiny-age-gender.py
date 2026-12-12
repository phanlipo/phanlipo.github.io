# Tiny stand-in for the age/gender model of "Alter & Geschlecht" (age-gender), with the same input and output
# as the real one, so the tests run the real worker pipeline (onnxruntime) without a 345 MB download:
#   pixel_values f32 [n,3,224,224] -> logits f32 [n,2]
#   logits[:,0] (age)      = mean of channel 0 (red, normalised) * 8 + 40
#   logits[:,1] (P female) = sigmoid(mean of channel 1 (green, normalised))
# Usage: pip install onnx, then: python tiny-age-gender.py <folder>
import sys, os, onnx
from onnx import helper, TensorProto

i64 = lambda n, v: helper.make_tensor(n, TensorProto.INT64, [len(v)], v)
f32 = lambda n, v: helper.make_tensor(n, TensorProto.FLOAT, [], [v])
nodes = [
    helper.make_node('ReduceMean', ['pixel_values'], ['m'], axes=[2, 3], keepdims=0),   # [n,3]
    helper.make_node('Slice', ['m', 's0', 'e0', 'ax'], ['r']),                          # [n,1] red
    helper.make_node('Mul', ['r', 'eight'], ['r8']),
    helper.make_node('Add', ['r8', 'forty'], ['age']),
    helper.make_node('Slice', ['m', 's1', 'e1', 'ax'], ['g']),                          # [n,1] green
    helper.make_node('Sigmoid', ['g'], ['p']),
    helper.make_node('Concat', ['age', 'p'], ['logits'], axis=1),
]
inits = [i64('s0', [0]), i64('e0', [1]), i64('s1', [1]), i64('e1', [2]), i64('ax', [1]), f32('eight', 8.0), f32('forty', 40.0)]
g = helper.make_graph(nodes, 'tiny-age-gender',
                      [helper.make_tensor_value_info('pixel_values', TensorProto.FLOAT, ['n', 3, 224, 224])],
                      [helper.make_tensor_value_info('logits', TensorProto.FLOAT, ['n', 2])], inits)
m = helper.make_model(g, opset_imports=[helper.make_opsetid('', 17)], producer_name='phanlipo-tests')
m.ir_version = 8
onnx.checker.check_model(m)
onnx.save(m, os.path.join(sys.argv[1], 'tiny-age-gender.onnx'))
