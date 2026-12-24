/* pdf-lib (creating and changing PDFs), loaded on first use – cached offline by sw.js.
     const lib = await PdfLib.load();      rejects with .code 'pdfLib' (first use without internet); the next call tries again */
(function () {
  'use strict';
  let loading = null;
  const fail = msg => Object.assign(new Error(msg), { code: 'pdfLib' });
  window.PdfLib = {
    load: () => loading || (loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '../assets/vendor/pdf-lib/pdf-lib.min.js';
      s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(fail('PDFLib missing')));
      s.onerror = () => { loading = null; s.remove(); reject(fail('pdf-lib could not be loaded')); };
      document.head.append(s);
    })),
  };
})();
