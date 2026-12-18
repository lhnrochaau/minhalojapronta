(() => {
  const bubble = document.querySelector('.meg-video-bubble');
  const preview = bubble.querySelector('video');
  const player = document.querySelector('.meg-video-dialog');
  if (typeof player.showModal !== 'function') return;
  const video = player.querySelector('video');
  const stage = player.querySelector('.meg-video-stage');
  const resume = stage.querySelector('.meg-video-resume');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let gestureStart = null;

  function updatePreview() {
    if (reduceMotion.matches || player.open || document.hidden) preview.pause();
    else preview.play().catch(() => {});
  }

  function togglePlay() {
    if (!player.open) return;
    if (video.paused) video.play().catch(() => {});
    else {
      video.pause();
      resume.hidden = false;
    }
  }

  function prepareMetadata() {
    if (video.preload === 'none') video.preload = 'metadata';
  }
  if (preview.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA || reduceMotion.matches) prepareMetadata();
  else preview.addEventListener('playing', prepareMetadata, { once: true });

  function preparePlayback() {
    video.preload = 'auto';
  }
  bubble.addEventListener('pointerenter', preparePlayback, { once: true });
  bubble.addEventListener('focus', preparePlayback, { once: true });
  bubble.addEventListener('pointerdown', preparePlayback, { once: true });

  function positionPreview() {
    const banner = document.getElementById('meg-pixel-choice');
    if (!banner) return;
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--meg-consent-height', banner.offsetHeight + 'px');
    }).observe(banner);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', positionPreview, { once: true });
  else positionPreview();

  bubble.setAttribute('aria-haspopup', 'dialog');
  bubble.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    player.showModal();
    updatePreview();
    video.play().catch(() => {});
  });
  player.addEventListener('close', () => {
    gestureStart = null;
    resume.hidden = true;
    video.pause();
    bubble.focus({ preventScroll: true });
    updatePreview();
  });

  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && event.isPrimary) {
      gestureStart = { x: event.clientX, y: event.clientY };
    }
  });
  stage.addEventListener('pointercancel', () => { gestureStart = null; });
  stage.addEventListener('pointerup', (event) => {
    if (!gestureStart) return;
    const dx = event.clientX - gestureStart.x;
    const dy = event.clientY - gestureStart.y;
    gestureStart = null;
    if (player.open && dy > 70 && dy > Math.abs(dx) * 1.4) player.close();
  });

  video.addEventListener('click', togglePlay);
  video.addEventListener('play', () => {
    if (document.activeElement === resume) video.focus({ preventScroll: true });
    resume.hidden = true;
  });
  resume.addEventListener('click', togglePlay);
  player.addEventListener('keydown', (event) => {
    if (event.code === 'Space' && event.target === video) {
      event.preventDefault();
      togglePlay();
    }
  });
  reduceMotion.addEventListener('change', updatePreview);
  document.addEventListener('visibilitychange', updatePreview);

  video.tabIndex = 0;
  video.controls = false;
  updatePreview();
})();
