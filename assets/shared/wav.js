/* WAV files (16-bit PCM) from samples −1 … 1.
     Wav.encode([left, right], rate)   one Float32Array per channel → Uint8Array
     Wav.blob([mono], rate)            the same as a Blob (audio/wav) */
(function () {
  'use strict';
  function encode(channels, rate) {
    const ch = channels.length, n = channels[0].length, bytes = n * ch * 2;
    const v = new DataView(new ArrayBuffer(44 + bytes));
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); str(8, 'WAVE');
    str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, bytes, true);
    let o = 44;
    for (let i = 0; i < n; i++) for (const c of channels) {
      v.setInt16(o, Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), true); o += 2;
    }
    return new Uint8Array(v.buffer);
  }
  window.Wav = { encode, blob: (channels, rate) => new Blob([encode(channels, rate)], { type: 'audio/wav' }) };
})();
