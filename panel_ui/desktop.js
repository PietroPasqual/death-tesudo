'use strict';

window.PanelDesktopIntro = {
  prepare(animate) {
    const overlay = document.getElementById('desktopIntro');
    const shell = document.getElementById('appShell');
    const progress = document.getElementById('desktopIntroProgress');
    const percent = document.getElementById('desktopIntroPercent');
    const status = document.getElementById('desktopIntroStatus');
    const skip = document.getElementById('desktopIntroSkip');
    const mask = document.getElementById('introEyeMask');
    const outline = document.getElementById('introEyeOutline');
    const iris = document.getElementById('introIris');
    const pupil = document.getElementById('introPupil');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    let closed = !animate || motion.matches;
    let panelReady = false;
    let animationDone = false;
    let leaving = false;
    let frameRequest = null;
    let deadline = null;
    let exitTimer = null;
    let previousPercent = -1;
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
      percent.textContent = '100';
      status.textContent = 'Sua central está pronta.';
      overlay.classList.add('is-leaving');
      document.body.classList.remove('intro-active');
      document.body.classList.add('intro-reveal');
      exitTimer = setTimeout(close, 520);
    }

    if (!closed) {
      const fibers = document.getElementById('introIrisFibers');
      if (!fibers.childElementCount) {
        for (let i = 0; i < 64; i++) {
          const angle = i * Math.PI / 32;
          const inner = 33 + (i % 3) * 4;
          const outer = 58 + (i % 2) * 4;
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', 280 + Math.cos(angle) * inner);
          line.setAttribute('y1', 130 + Math.sin(angle) * inner);
          line.setAttribute('x2', 280 + Math.cos(angle + 0.04) * outer);
          line.setAttribute('y2', 130 + Math.sin(angle + 0.04) * outer);
          fibers.append(line);
        }
      }
      overlay.hidden = false;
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
          if (!Array.isArray(data.frames) || data.frames.length < 2 || !Number.isFinite(data.duration_ms) || data.duration_ms <= 0 || data.duration_ms > 7000 || !data.frames.every(frame => ['openness', 'gaze_x', 'gaze_y', 'pupil'].every(key => Number.isFinite(frame.pose?.[key])))) {
            throw new Error('Introdução inválida');
          }
          overlay.classList.add('is-playing');
          const started = performance.now();
          function draw(now) {
            if (closed) return;
            const elapsed = Math.max(0, Math.min(1, (now - started) / data.duration_ms));
            const position = elapsed * (data.frames.length - 1);
            const index = Math.floor(position);
            const from = data.frames[index].pose;
            const to = data.frames[Math.min(index + 1, data.frames.length - 1)].pose;
            const mix = key => from[key] + (to[key] - from[key]) * (position - index);
            const height = Math.max(0.002, Math.min(1, mix('openness'))) * 104;
            const lid = `M100 130C190 ${130 - height} 370 ${130 - height} 460 130C370 ${130 + height} 190 ${130 + height} 100 130Z`;
            mask.setAttribute('d', lid);
            outline.setAttribute('d', lid);
            iris.setAttribute('transform', `translate(${mix('gaze_x') * 7} ${mix('gaze_y') * 6})`);
            pupil.setAttribute('r', Math.max(1, mix('pupil') * 65));
            const value = Math.round(elapsed * 96);
            if (value !== previousPercent) {
              progress.value = value;
              percent.textContent = String(value).padStart(2, '0');
              previousPercent = value;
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
