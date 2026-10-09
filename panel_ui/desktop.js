'use strict';

function renderIntroAscii(target, text, kind) {
  const fragment = document.createDocumentFragment();
  const lines = text.split('\n');
  for (let row = 0; row < lines.length; row++) {
    let group = '';
    let previous = null;
    function flush() {
      if (!group) return;
      if (previous) {
        const span = document.createElement('span');
        span.className = previous;
        span.textContent = group;
        fragment.append(span);
      } else fragment.append(document.createTextNode(group));
      group = '';
    }
    for (const char of lines[row]) {
      let tone = null;
      if (kind === 'title') {
        if ('░▒▓'.includes(char)) tone = 'ascii-noise';
        else if ('╔╗╚╝╠╣╦╩╬═║─│┐┌└┘'.includes(char)) tone = 'ascii-shadow';
        else if ('.net▌'.includes(char)) tone = 'ascii-suffix';
      } else if (row === 2 || row === lines.length - 2) {
        tone = char === '●' ? 'ascii-rec' : 'ascii-hud';
      } else if ('#oO0@'.includes(char)) tone = 'ascii-iris';
      else if (char === '*') tone = 'ascii-glint';
      else if ('[┼]'.includes(char)) tone = 'ascii-target';
      if (tone !== previous) { flush(); previous = tone; }
      group += char;
    }
    flush();
    if (row < lines.length - 1) fragment.append(document.createTextNode('\n'));
  }
  target.replaceChildren(fragment);
}

window.PanelDesktopIntro = {
  prepare(animate) {
    const overlay = document.getElementById('desktopIntro');
    const shell = document.getElementById('appShell');
    const progress = document.getElementById('desktopIntroProgress');
    const status = document.getElementById('desktopIntroStatus');
    const skip = document.getElementById('desktopIntroSkip');
    const eye = document.getElementById('desktopIntroEye');
    const title = document.getElementById('desktopIntroTitle');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    let closed = !animate || motion.matches;
    let panelReady = false;
    let animationDone = false;
    let leaving = false;
    let frameRequest = null;
    let deadline = null;
    let exitTimer = null;
    let previousFrame = -1;
    const escape = event => { if (event.key === 'Escape') close(); };
    const containFocus = event => { if (event.key === 'Tab') { event.preventDefault(); skip.focus(); } };

    function close() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frameRequest);
      clearTimeout(deadline);
      clearTimeout(exitTimer);
      controller.abort();
      overlay.hidden = true;
      overlay.classList.remove('is-playing', 'is-leaving');
      document.body.classList.remove('intro-active', 'intro-reveal');
      shell.inert = false;
      skip.removeEventListener('click', close);
      overlay.removeEventListener('keydown', containFocus);
      document.removeEventListener('keydown', escape);
      motion.removeEventListener('change', close);
      document.getElementById('mainContent').focus({ preventScroll: true });
    }

    function finish() {
      if (closed || leaving || !animationDone || !panelReady) return;
      leaving = true;
      clearTimeout(deadline);
      progress.value = 100;
      status.textContent = 'Sua central está pronta.';
      overlay.classList.add('is-leaving');
      document.body.classList.remove('intro-active');
      document.body.classList.add('intro-reveal');
      exitTimer = setTimeout(close, 520);
    }

    if (!closed) {
      overlay.hidden = false;
      overlay.classList.add('is-playing');
      shell.inert = true;
      document.body.classList.add('intro-active');
      skip.addEventListener('click', close);
      overlay.addEventListener('keydown', containFocus);
      document.addEventListener('keydown', escape);
      motion.addEventListener('change', close);
      skip.focus();
      deadline = setTimeout(close, 12000);
    }

    return {
      close,
      ready() { panelReady = true; finish(); },
      async play() {
        if (closed) return;
        try {
          const response = await fetch('/api/desktop-intro', { credentials: 'same-origin', signal: controller.signal });
          if (!response.ok) throw new Error('Introdução indisponível');
          const data = await response.json();
          if (closed) return;
          if (!Array.isArray(data.frames) || data.frames.length < 2 || !Number.isFinite(data.frame_ms) || data.frame_ms <= 0 || (data.frames.length - 1) * data.frame_ms > 7000 || !data.frames.every(frame => typeof frame?.eye === 'string' && typeof frame.title === 'string')) {
            throw new Error('Introdução inválida');
          }
          overlay.classList.add('is-playing');
          const started = performance.now();
          const duration = (data.frames.length - 1) * data.frame_ms;
          function draw(now) {
            if (closed) return;
            const elapsed = Math.max(0, Math.min(1, (now - started) / duration));
            const index = Math.floor(elapsed * (data.frames.length - 1));
            if (index !== previousFrame) {
              renderIntroAscii(eye, data.frames[index].eye, 'eye');
              renderIntroAscii(title, data.frames[index].title, 'title');
              progress.value = Math.round(elapsed * 96);
              previousFrame = index;
            }
            if (elapsed >= 0.65 && status.textContent === 'Preparando sua central…') status.textContent = 'Abrindo seu espaço…';
            if (elapsed === 1) {
              animationDone = true;
              if (!panelReady) status.textContent = 'Carregando o painel…';
              finish();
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
