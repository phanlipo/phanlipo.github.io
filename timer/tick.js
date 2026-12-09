// Clock for the timer page: posts a tick 4 times a second while the page says so.
// Timers in a dedicated worker keep running when the page is hidden (Chrome slows the page's own
// timers down to once a minute after a few minutes in the background – the mini window would freeze).
'use strict';
let id = 0;
self.onmessage = e => {
  clearInterval(id);
  id = e.data === 'start' ? setInterval(() => self.postMessage(0), 250) : 0;
};
