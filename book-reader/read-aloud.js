/* Reading aloud – what is read, and where it stands in the text. window.ReadAloud, no app state (see README.md).
     ReadAloud.items(root, blockSel) → [{ text, pause, el, range() }]  sentences of a chapter in reading order;
                                       el = the block it belongs to, range() = its place in the text (DOM Range)
     ReadAloud.mark(item | null)       highlights a sentence (CSS highlight "reading", older browsers: the block)
   Footnote and verse numbers (<sup>1</sup>) are not read. */
window.ReadAloud = (() => {
  'use strict';
  const NUMBER = /^[\s\d*†‡()[\].,–-]+$/;
  const isSpace = c => /\s/.test(c);

  // Text nodes in a row that belong to the same block (a list item goes on after its nested list as a new group)
  function groups(root, blockSel) {
    const sel = blockSel + ',div,section,aside,td,th', out = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: n => (n.nodeName.toLowerCase() === 'sup' && NUMBER.test(n.textContent) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let g = null;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 1) { if (g && n.nodeName.toLowerCase() === 'br') g.text += ' '; continue; }
      const near = n.parentElement.closest(sel), el = near && root.contains(near) ? near : root;
      if (!g || g.el !== el) { g = { el, nodes: [], text: '' }; out.push(g); }
      g.nodes.push(n); g.text += n.data;
    }
    return out.filter(x => x.text.trim());
  }

  // The range of the characters from…to (counted without white space, which splitting into sentences changes)
  function rangeOf(nodes, from, to) {
    const range = document.createRange();
    let k = 0, started = false;
    for (const n of nodes) {
      for (let i = 0; i < n.data.length; i++) {
        if (isSpace(n.data[i])) continue;
        if (k === from) { range.setStart(n, i); started = true; }
        k++;
        if (k === to && started) { range.setEnd(n, i + 1); return range; }
      }
    }
    return range;
  }

  function items(root, blockSel) {
    const out = [];
    for (const g of groups(root, blockSel)) {
      let at = 0;
      for (const p of Speech.splitText(g.text, 200)) {
        const from = at, to = at += p.text.replace(/\s/g, '').length;
        out.push({ text: p.text, pause: p.pause, el: g.el, range: () => rangeOf(g.nodes, from, to) });
      }
    }
    return out;
  }

  let marked = null;
  function mark(item) {
    if (marked) { marked.classList.remove('reading-now'); marked = null; }
    const css = window.Highlight && window.CSS && CSS.highlights;
    if (css) { if (item) css.set('reading', new Highlight(item.range())); else css.delete('reading'); }
    else if (item) { marked = item.el; marked.classList.add('reading-now'); }
  }
  return { items, mark };
})();
