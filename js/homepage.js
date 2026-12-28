(() => {
  'use strict';

  const heroVideo = document.querySelector('#hero-film[data-src]');
  const motionButton = document.getElementById('hero-motion');

  if (heroVideo && motionButton && typeof heroVideo.play === 'function') {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = navigator.connection;
    let pageReady = document.readyState === 'complete';
    let inView = !('IntersectionObserver' in window);
    let userPaused = false;
    let failed = false;
    let playAttempt = 0;

    function syncHero() {
      const available = pageReady && !failed && !reducedMotion.matches && !connection?.saveData;
      motionButton.hidden = !available;
      motionButton.dataset.motionState = userPaused ? 'paused' : 'playing';
      motionButton.setAttribute('aria-label', userPaused ? 'Play background video' : 'Pause background video');

      if (!available || userPaused || !inView || document.hidden) {
        playAttempt += 1;
        heroVideo.pause();
        return;
      }

      if (!heroVideo.getAttribute('src')) heroVideo.src = heroVideo.dataset.src;
      if (!heroVideo.paused) return;

      const attempt = ++playAttempt;
      heroVideo.play().catch(() => {
        if (attempt !== playAttempt) return;
        userPaused = true;
        syncHero();
      });
    }

    motionButton.addEventListener('click', () => {
      userPaused = !userPaused;
      syncHero();
    });
    heroVideo.addEventListener('error', () => {
      failed = true;
      heroVideo.removeAttribute('src');
      heroVideo.load();
      syncHero();
    }, { once: true });
    reducedMotion.addEventListener?.('change', syncHero);
    connection?.addEventListener?.('change', syncHero);
    document.addEventListener('visibilitychange', syncHero);

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        syncHero();
      });
      observer.observe(heroVideo);
    }

    if (pageReady) {
      syncHero();
    } else {
      window.addEventListener('load', () => {
        pageReady = true;
        syncHero();
      }, { once: true });
    }
  }

  function isPlainClick(event) {
    return !event.defaultPrevented && event.button === 0 &&
      !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  function isFeaturedSoundtrack(url) {
    return url.pathname === '/jake_lockley/sets/when-the-road-darkens-video';
  }

  function createPlayer(type, url, title) {
    if (url.protocol !== 'https:') return null;

    const frame = document.createElement('iframe');
    frame.title = title;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';

    if (type === 'soundcloud' && ['soundcloud.com', 'www.soundcloud.com'].includes(url.hostname)) {
      frame.className = 'soundcloud-frame';
      if (url.pathname.includes('/sets/')) frame.classList.add('soundcloud-playlist');
      frame.allow = 'autoplay';
      frame.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(url.href) +
        '&auto_play=false&hide_related=true&show_comments=false';
      return frame;
    }

    if (type === 'youtube' && ['youtube.com', 'www.youtube.com', 'youtu.be'].includes(url.hostname)) {
      const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
      if (!/^[a-zA-Z0-9_-]{11}$/.test(id || '')) return null;
      frame.className = 'video-frame';
      frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0';
      frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      return frame;
    }

    return null;
  }

  const cuePlayer = document.getElementById('listen-player');
  const cueTitle = document.getElementById('listen-title');
  const cueArt = document.getElementById('listen-art');
  const cueMessage = document.getElementById('listen-message');
  const cueFrame = document.getElementById('listen-frame');
  const cueSource = document.getElementById('listen-source');
  const cuePreview = document.getElementById('listen-preview');
  let activeCue;
  let resetCue = () => {};

  if (cuePlayer && cueTitle && cueMessage && cueFrame && cueSource) {
    const initialTitle = cueTitle.textContent;
    const initialArt = cueArt?.getAttribute('src');
    const initialSource = cueSource.href;
    const initialSourceHidden = cueSource.hidden;

    resetCue = () => {
      if (!activeCue) return;
      activeCue.removeAttribute('aria-current');
      activeCue = null;
      cueFrame.replaceChildren();
      cueTitle.textContent = initialTitle;
      if (cueArt && initialArt) cueArt.src = initialArt;
      cueMessage.hidden = false;
      cueSource.href = initialSource;
      cueSource.hidden = initialSourceHidden;
      if (cuePreview) cuePreview.hidden = true;
    };

    document.querySelectorAll('a[data-cue]').forEach(link => {
      link.addEventListener('click', event => {
        if (!isPlainClick(event)) return;
        if (activeCue === link) {
          event.preventDefault();
          return;
        }
        const title = link.dataset.title;
        const url = new URL(link.href);
        const frame = createPlayer('soundcloud', url, title + ' on SoundCloud');
        if (!frame) return;

        event.preventDefault();
        activeCue?.removeAttribute('aria-current');
        activeCue = link;
        link.setAttribute('aria-current', 'true');
        cueTitle.textContent = title;
        const cover = link.querySelector('img')?.getAttribute('src');
        if (cueArt && cover) cueArt.src = cover;
        cueMessage.hidden = true;
        cueFrame.replaceChildren(frame);
        cueSource.href = link.href;
        cueSource.hidden = false;
        if (cuePreview) cuePreview.hidden = !isFeaturedSoundtrack(url);

        if (event.detail && cuePlayer.getBoundingClientRect().top >= window.innerHeight) {
          cuePlayer.scrollIntoView({ block: 'start' });
        }
      });
    });
  }

  const dialog = document.getElementById('media-dialog');
  const dialogTitle = document.getElementById('media-title');
  const dialogClose = document.getElementById('media-close');
  const dialogFrame = document.getElementById('media-frame');
  const dialogSource = document.getElementById('media-source');
  const dialogPreview = document.getElementById('media-preview');
  let opener;

  if (typeof dialog?.showModal === 'function' && dialogTitle && dialogClose && dialogFrame && dialogSource) {
    document.querySelectorAll('a[data-media]').forEach(link => {
      link.addEventListener('click', event => {
        if (!isPlainClick(event) || dialog.open) return;
        const type = link.dataset.media;
        const title = link.dataset.title;
        const url = new URL(link.href);
        const service = type === 'soundcloud' ? 'SoundCloud' : 'YouTube';
        const frame = createPlayer(type, url, title + ' on ' + service);
        if (!frame) return;

        event.preventDefault();
        resetCue();
        opener = link;
        dialogTitle.textContent = title;
        dialogSource.href = url.href;
        dialogSource.textContent = 'Open on ' + service;
        if (dialogPreview) {
          dialogPreview.hidden = type !== 'soundcloud' || !isFeaturedSoundtrack(url);
        }
        dialogFrame.replaceChildren(frame);
        dialog.showModal();
        dialogClose.focus();
      });
    });

    dialogClose.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialogFrame.replaceChildren();
      if (dialogPreview) {
        dialogPreview.querySelector('audio')?.pause();
        dialogPreview.open = false;
        dialogPreview.hidden = true;
      }
      opener?.focus({ preventScroll: true });
      opener = null;
    });
  }

  const testimonialControls = document.querySelector('[data-testimonial-controls]');
  const testimonialSlides = [...document.querySelectorAll('#testimonial-quotes .testimonial-slide')];
  const testimonialPrev = testimonialControls?.querySelector('[data-testimonial-prev]');
  const testimonialNext = testimonialControls?.querySelector('[data-testimonial-next]');
  const testimonialCount = testimonialControls?.querySelector('[data-testimonial-count]');

  if (testimonialSlides.length > 1 && testimonialPrev && testimonialNext && testimonialCount) {
    let activeTestimonial = 0;

    function showTestimonial(index) {
      activeTestimonial = (index + testimonialSlides.length) % testimonialSlides.length;
      testimonialSlides.forEach((slide, position) => {
        slide.hidden = position !== activeTestimonial;
      });
      testimonialCount.textContent = `Testimonial ${activeTestimonial + 1} of ${testimonialSlides.length}`;
    }

    testimonialPrev.addEventListener('click', () => showTestimonial(activeTestimonial - 1));
    testimonialNext.addEventListener('click', () => showTestimonial(activeTestimonial + 1));
    showTestimonial(0);
    testimonialControls.hidden = false;
  }

  document.querySelectorAll('[data-inquiry-draft]').forEach(link => {
    const form = link.closest('form');
    const draftUrl = new URL(link.href);
    link.addEventListener('click', () => {
      const fields = new FormData(form);
      const label = fields.get('project')?.trim();
      const subject = label ? 'Scoring inquiry: ' + label : 'Scoring inquiry';
      const body = [
        fields.get('message')?.trim(),
        fields.get('name')?.trim(),
        fields.get('email')?.trim(),
      ].filter(Boolean).join('\n\n');
      link.href = draftUrl.protocol + draftUrl.pathname +
        '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  });
})();
