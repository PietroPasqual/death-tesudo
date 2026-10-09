'use strict';

window.PanelDesktopIntro = {
  prepare(animate) {
    const overlay = document.getElementById('desktopIntro');
    const shell = document.getElementById('appShell');
    const eye = document.getElementById('desktopIntroEye');
    const title = document.getElementById('desktopIntroTitle');
    const progress = document.getElementById('desktopIntroProgress');
    const skip = document.getElementById('desktopIntroSkip');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    let closed = !animate || motion.matches;
    let frameRequest = null;
    let deadline = null;
    const escape = event => { if (event.key === 'Escape') close(); };
    function close() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frameRequest);
      clearTimeout(deadline);
      controller.abort();
      overlay.hidden = true;
      shell.inert = false;
      skip.removeEventListener('click', close);
      document.removeEventListener('keydown', escape);
      motion.removeEventListener('change', close);
      document.getElementById('mainContent').focus({ preventScroll: true });
    }
    if (!closed) {
      overlay.hidden = false;
      shell.inert = true;
      skip.addEventListener('click', close);
      document.addEventListener('keydown', escape);
      motion.addEventListener('change', close);
      skip.focus();
      deadline = setTimeout(close, 12000);
    }
    return {
      close,
      async play() {
        if (closed) return;
        try {
          const response = await fetch('/api/desktop-intro', { credentials: 'same-origin', signal: controller.signal });
          if (!response.ok) throw new Error('Introdução indisponível');
          const data = await response.json();
          if (closed) return;
          const started = performance.now();
          let previous = -1;
          function draw(now) {
            if (closed) return;
            const index = Math.min(data.frames.length - 1, Math.floor((now - started) / data.frame_ms));
            if (index !== previous) {
              const frame = data.frames[index];
              eye.textContent = frame.eye;
              title.textContent = frame.title;
              progress.value = frame.progress;
              previous = index;
            }
            if (index === data.frames.length - 1) {
              document.getElementById('desktopIntroStatus').textContent = 'Sua central está pronta.';
              clearTimeout(deadline);
              deadline = setTimeout(close, 180);
            } else frameRequest = requestAnimationFrame(draw);
          }
          clearTimeout(deadline);
          deadline = setTimeout(close, 9000);
          frameRequest = requestAnimationFrame(draw);
        } catch { close(); }
      },
    };
  },
};
