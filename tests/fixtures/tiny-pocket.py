# Tiny stand-ins for Pocket TTS (voice-clone): the five ONNX models with the real input and output names,
# a bundle.json with two small state tensors, bos_before_voice.npy and a small SentencePiece model.
# Behaviour (checked in tests/voice-clone.spec.mjs):
#   flow_lm_main: counts generated frames in state_1; end-of-speech logit > -4 from the 6th frame on
#   flow_lm_flow: flow_dir = 0.5 - x, so every latent becomes 0.5 whatever the noise
#   mimi_decoder: 1920 samples per frame, each the mean of the latent (0.5)
#   mimi_encoder: one 1024-vector per 1920 samples; text_conditioner: one 1024-vector per token
# Usage: pip install onnx numpy sentencepiece; python tiny-pocket.py <out-dir>
import sys, os, json, numpy as np, onnx, sentencepiece as spm
from onnx import helper as h, TensorProto as T

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
F = T.FLOAT
def const(name, dtype, dims, vals): return h.make_tensor(name, dtype, dims, vals)
def save(graph, name):
    m = h.make_model(graph, opset_imports=[h.make_opsetid('', 18)], producer_name='phanlipo-tests')
    m.ir_version = 8
    onnx.checker.check_model(m)
    onnx.save(m, os.path.join(out, name + '.onnx'))

# mimi_encoder: audio [1,1,N] → latents [1,N/1920,1024]
save(h.make_graph([
    h.make_node('Reshape', ['audio', 'shp'], ['r']),
    h.make_node('ReduceMean', ['r', 'ax'], ['m'], keepdims=1),
    h.make_node('Expand', ['m', 'wide'], ['latents']),
], 'enc', [h.make_tensor_value_info('audio', F, [1, 1, 'n'])], [h.make_tensor_value_info('latents', F, [1, 'f', 1024])],
   [const('shp', T.INT64, [3], [1, -1, 1920]), const('ax', T.INT64, [1], [2]), const('wide', T.INT64, [3], [1, 1, 1024])]), 'mimi_encoder_int8')

# text_conditioner: token_ids [1,T] → embeddings [1,T,1024] (token id / 1000)
save(h.make_graph([
    h.make_node('Cast', ['token_ids'], ['f'], to=F),
    h.make_node('Mul', ['f', 'k'], ['g']),
    h.make_node('Unsqueeze', ['g', 'ax'], ['u']),
    h.make_node('Expand', ['u', 'wide'], ['embeddings']),
], 'cond', [h.make_tensor_value_info('token_ids', T.INT64, [1, 't'])], [h.make_tensor_value_info('embeddings', F, [1, 't', 1024])],
   [const('k', F, [], [0.001]), const('ax', T.INT64, [1], [2]), const('wide', T.INT64, [3], [1, 1, 1024])]), 'text_conditioner_int8')

# flow_lm_main: state_0 += positions of text/voice, state_1 += frames; eos_logit = 100 * (state_1 - 5.5)
def length(inp, axis, outname):
    return [h.make_node('Shape', [inp], [outname + '_s']),
            h.make_node('Gather', [outname + '_s', outname + '_i'], [outname + '_g'], axis=0),
            h.make_node('Cast', [outname + '_g'], [outname], to=F)]
save(h.make_graph(length('sequence', 1, 'S') + length('text_embeddings', 1, 'Tn') + [
    h.make_node('Add', ['state_0', 'Tn'], ['out_state_0']),
    h.make_node('Add', ['state_1', 'S'], ['out_state_1']),
    h.make_node('Sub', ['out_state_1', 'five'], ['d']),
    h.make_node('Mul', ['d', 'hundred'], ['e']),
    h.make_node('Reshape', ['e', 'one1'], ['eos_logit']),
    h.make_node('ConstantOfShape', ['cshape'], ['conditioning'], value=const('z', F, [1], [0.0])),
], 'main', [h.make_tensor_value_info('sequence', F, [1, 's', 32]), h.make_tensor_value_info('text_embeddings', F, [1, 't', 1024]),
            h.make_tensor_value_info('state_0', F, [1]), h.make_tensor_value_info('state_1', F, [1])],
   [h.make_tensor_value_info('conditioning', F, [1, 1024]), h.make_tensor_value_info('eos_logit', F, [1, 1]),
    h.make_tensor_value_info('out_state_0', F, [1]), h.make_tensor_value_info('out_state_1', F, [1])],
   [const('S_i', T.INT64, [], [1]), const('Tn_i', T.INT64, [], [1]), const('five', F, [], [5.5]), const('hundred', F, [], [100.0]),
    const('one1', T.INT64, [2], [1, 1]), const('cshape', T.INT64, [2], [1, 1024])]), 'flow_lm_main_int8')

# flow_lm_flow: flow_dir = 0.5 - x (+ 0 * c, s, t)
save(h.make_graph([
    h.make_node('Sub', ['half', 'x'], ['flow_dir']),
], 'flow', [h.make_tensor_value_info('c', F, ['b', 1024]), h.make_tensor_value_info('s', F, ['b', 1]),
            h.make_tensor_value_info('t', F, ['b', 1]), h.make_tensor_value_info('x', F, ['b', 32])],
   [h.make_tensor_value_info('flow_dir', F, ['b', 32])], [const('half', F, [], [0.5])]), 'flow_lm_flow_int8')

# mimi_decoder: latent [1,K,32] → audio_frame [1,1,K*1920]; state_0 (bool) passes through
save(h.make_graph([
    h.make_node('ReduceMean', ['latent', 'ax'], ['m'], keepdims=1),
    h.make_node('Expand', ['m', 'wide'], ['w']),
    h.make_node('Reshape', ['w', 'flat'], ['audio_frame']),
    h.make_node('Identity', ['state_0'], ['out_state_0']),
], 'dec', [h.make_tensor_value_info('latent', F, [1, 'k', 32]), h.make_tensor_value_info('state_0', T.BOOL, [1])],
   [h.make_tensor_value_info('audio_frame', F, [1, 1, 'n']), h.make_tensor_value_info('out_state_0', T.BOOL, [1])],
   [const('ax', T.INT64, [1], [2]), const('wide', T.INT64, [3], [1, 1, 1920]), const('flat', T.INT64, [3], [1, 1, -1])]), 'mimi_decoder_int8')

st = lambda i, dtype, fill: {'dtype': dtype, 'fill': fill, 'index': i, 'input_name': f'state_{i}', 'output_name': f'out_state_{i}', 'key': f'k{i}', 'module': 'tiny', 'path': f'tiny/k{i}', 'shape': [1]}
json.dump({'bos_before_voice_file': 'bos_before_voice.npy', 'bundle_name': 'tiny', 'conditioning_dim': 1024, 'frame_rate': 12.5,
           'flow_lm_state_manifest': [st(0, 'float32', 'zeros'), st(1, 'float32', 'zeros')], 'insert_bos_before_voice': True,
           'language': 'tiny', 'latent_dim': 32, 'max_token_per_chunk': 50, 'mimi_state_manifest': [st(0, 'bool', 'ones')],
           'model_recommended_frames_after_eos': None, 'pad_with_spaces_for_short_inputs': False, 'predefined_voices': [],
           'remove_semicolons': True, 'sample_rate': 24000, 'samples_per_frame': 1920, 'schema_version': 2, 'tokenizer_file': 'tokenizer.model'},
          open(os.path.join(out, 'bundle.json'), 'w'), indent=1)
np.save(os.path.join(out, 'bos_before_voice.npy'), np.zeros((1, 1, 1024), dtype=np.float32))

# SentencePiece unigram model with the settings of the Pocket TTS tokenizers (identity, byte fallback)
corpus = os.path.join(out, 'corpus.txt')
with open(corpus, 'w') as f:
    f.write('\n'.join([
        'Hallo Welt. Das ist ein kleiner Test für die Stimme.',
        'Guten Morgen! Heute ist ein schöner Tag, um etwas Neues auszuprobieren.',
        'Der frische Wind weht über die Felder, und am Himmel ziehen helle Wolken vorbei.',
        'Könnten Sie mir bitte sagen, wie spät es ist? Ich möchte den Zug nicht verpassen.',
        'The quick brown fox jumps over the lazy dog. Good morning, how are you today?',
    ] * 20))
spm.SentencePieceTrainer.train(input=corpus, model_prefix=os.path.join(out, 'tokenizer'), vocab_size=340, model_type='unigram',
                               normalization_rule_name='identity', byte_fallback=True, add_dummy_prefix=True,
                               remove_extra_whitespaces=False, character_coverage=1.0, unk_id=0, bos_id=1, eos_id=2, pad_id=3)
os.remove(corpus)
os.remove(os.path.join(out, 'tokenizer.vocab'))
