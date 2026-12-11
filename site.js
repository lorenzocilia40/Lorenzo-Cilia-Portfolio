'use strict';

function setupGlass(nav) {
  nav.dataset.glassReady = '';

  function position(x, y) {
    const tray = nav.getBoundingClientRect();
    const horizontal = Math.max(0, Math.min(tray.width, x - tray.left));
    nav.style.setProperty('--shine-x', horizontal + 'px');
    nav.style.setProperty('--shine-y', ((y - tray.top) / tray.height * 70 + 15) + '%');
    nav.dataset.lensVisible = '';
  }

  function positionAtLink(link) {
    const bounds = link.getBoundingClientRect();
    position(bounds.left + bounds.width / 2, bounds.top + bounds.height / 3);
  }

  function restoreFocus() {
    const focused = nav.querySelector('a:focus-visible');
    if (focused) positionAtLink(focused);
    else delete nav.dataset.lensVisible;
  }

  nav.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') position(event.clientX, event.clientY);
  });
  nav.addEventListener('pointerleave', restoreFocus);
  nav.addEventListener('focusin', event => {
    if (event.target.matches('a:focus-visible')) positionAtLink(event.target);
  });
  nav.addEventListener('focusout', () => {
    if (!nav.matches(':hover')) requestAnimationFrame(restoreFocus);
  });
}

function setupHomeLines(canvas, motionPreference, signal) {
  const ink = canvas.getContext('2d');
  if (!ink) return;

  const background = 'html, body, #preview-content, .home-intro, .masthead, .home-showcase, .site-footer';
  let prefersStill = motionPreference.matches;
  let width;
  let height;
  let radiusSquared;
  let rows = [];
  let lines = [];
  let centerX = 0;
  let centerY = 0;
  let strength = 0;
  let target;
  let touchUntil = 0;
  let frame;
  let previousTime = 0;

  function paint(time = 0) {
    ink.clearRect(0, 0, width, height);
    ink.beginPath();
    const phase = time * .00028;
    for (const line of lines) {
      for (let row = 0; row < rows.length; row++) {
        const y = rows[row];
        let x = line[row];
        const u = x / width;
        const v = y / height;
        x += Math.sin(u * 4.4 - v * 5.2 + phase) * 4.5 +
          Math.sin(u * 2.7 + v * 3.1 - phase * .7) * 2.5;
        if (strength) {
          // Pull the lines together near the pointer and shear them along the fold.
          const dx = centerX - x;
          const dy = y - centerY;
          const weight = Math.exp(-(dx * dx + dy * dy * .78) / radiusSquared);
          x += (dx * .50 + dy * .48) * weight * strength;
        }
        if (row === 0) ink.moveTo(x, y);
        else ink.lineTo(x, y);
      }
    }
    ink.stroke();
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 3840 / width, 2560 / height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ink.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ink.strokeStyle = getComputedStyle(canvas).color;
    ink.globalAlpha = .34;
    ink.lineWidth = .9;
    ink.lineJoin = 'round';

    const spacing = Math.max(11, width / 108);
    const spread = Math.min(90, width * .065);
    const radius = Math.min(235, Math.max(110, width * .24));
    radiusSquared = radius * radius;
    const overhang = Math.ceil((spread + radius * .42) / spacing);
    const rowCount = Math.min(62, Math.ceil(height / 12));
    const lineCount = Math.ceil(width / spacing) + overhang * 2 + 1;
    rows = Array.from({ length:rowCount + 1 }, (_, index) => index * height / rowCount);

    lines = Array.from({ length:lineCount }, (_, column) => {
      const x = (column - overhang) * spacing;
      const u = x / width;
      return rows.map(y => {
        const v = y / height;
        const fold = Math.sin(u * 16 - v * 6.4 + .95 * Math.sin(v * 8.5 + u * 3));
        const lean = Math.sin(u * 8 + v * 5.1 + .75);
        return x + spread * (.64 * fold + .36 * lean);
      });
    });
    paint(performance.now());
  }

  function schedule() {
    if (frame === undefined && !prefersStill && !document.hidden) {
      frame = requestAnimationFrame(update);
    }
  }

  function update(time) {
    frame = undefined;
    if (touchUntil && time >= touchUntil) {
      target = undefined;
      touchUntil = 0;
    }
    const elapsed = previousTime ? Math.min(time - previousTime, 48) : 1000 / 60;
    const ease = 1 - Math.exp(-elapsed / 65);
    previousTime = time;

    const desiredStrength = target ? 1 : 0;
    strength += (desiredStrength - strength) * ease;
    if (Math.abs(desiredStrength - strength) < .003) strength = desiredStrength;

    if (target) {
      centerX += (target.x - centerX) * ease;
      centerY += (target.y - centerY) * ease;
      if (Math.hypot(target.x - centerX, target.y - centerY) <= .5) {
        centerX = target.x;
        centerY = target.y;
      }
    }
    paint(time);
    schedule();
  }

  function follow(event, duration = 0) {
    if (prefersStill) return;
    const { clientX:x, clientY:y } = event;
    if (!strength && !target) {
      centerX = x;
      centerY = y;
    }
    target = { x, y };
    touchUntil = duration ? performance.now() + duration : 0;
    schedule();
  }

  function release() {
    target = undefined;
    touchUntil = 0;
    if (strength) schedule();
  }

  function isBackground(target) {
    return target.closest?.(background);
  }

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    previousTime = 0;
    target = undefined;
    touchUntil = 0;
    strength = 0;
  }

  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    if (isBackground(event.target)) follow(event);
    else release();
  }, { passive:true, signal });
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.isPrimary && isBackground(event.target)) {
      follow(event, 240);
    }
  }, { passive:true, signal });
  document.addEventListener('pointercancel', release, { signal });
  document.documentElement.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') release();
  }, { signal });
  window.addEventListener('blur', release, { signal });
  window.addEventListener('scroll', release, { passive:true, signal });
  window.addEventListener('resize', resize, { signal });
  document.addEventListener('visibilitychange', () => {
    stop();
    if (!document.hidden) {
      paint(performance.now());
      schedule();
    }
  }, { signal });
  motionPreference.addEventListener('change', () => {
    prefersStill = motionPreference.matches;
    stop();
    paint(performance.now());
    if (!prefersStill) schedule();
  }, { signal });

  resize();
  schedule();
  return stop;
}

function setupHomeName(heading, motionPreference, signal) {
  const letters = Array.from(heading.querySelectorAll('.name-letter'));
  if (typeof letters[0]?.animate !== 'function') return;

  let prefersStill = motionPreference.matches;
  const motions = [
    { enter:'perspective(6em) translateY(.55em) rotateX(-92deg)', leave:'perspective(6em) translateY(-.42em) rotateX(90deg)' },
    { enter:'perspective(5em) translateY(-.48em) rotateX(94deg)', leave:'perspective(5em) translateY(.4em) rotateX(-90deg)' },
    { enter:'perspective(5em) translateX(-.18em) rotateY(90deg)', leave:'perspective(5em) translateX(.18em) rotateY(-90deg)' },
    { enter:'translate(.19em, .34em) rotate(14deg)', leave:'translate(-.15em, -.27em) rotate(-12deg)' },
  ];
  const settled = { transform:'none', opacity:1 };
  const easeOut = 'cubic-bezier(.17,.76,.25,1)';

  function playIntro(letter, index) {
    const { enter } = motions[index % motions.length];
    letter.animate([
      { transform:enter, opacity:.08 },
      settled,
    ], { duration:800, delay:index * 44, easing:easeOut, fill:'backwards' });
  }

  letters.forEach((letter, index) => {
    const { enter, leave } = motions[index % motions.length];
    if (!prefersStill) playIntro(letter, index);

    letter.parentElement.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch' || prefersStill || letter.getAnimations().length) return;
      letter.animate([
        { ...settled, easing:'cubic-bezier(.34,0,.75,.5)' },
        { transform:leave, opacity:0, offset:.38 },
        { transform:enter, opacity:0, offset:.4, easing:easeOut },
        settled,
      ], { duration:560 });
    }, { signal });
  });

  function stop() {
    for (const letter of letters) {
      for (const animation of letter.getAnimations()) animation.cancel();
    }
  }

  motionPreference.addEventListener('change', () => {
    prefersStill = motionPreference.matches;
    stop();
    if (!prefersStill) letters.forEach(playIntro);
  }, { signal });
  return stop;
}

function setupHomeMotion(scope) {
  const canvas = scope.querySelector('.home-lines');
  if (!canvas) return;

  const cleanup = new AbortController();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionEvents = new EventTarget();
  const toggle = scope.querySelector('.motion-toggle');
  let motionOverride = false;
  const motionPreference = {
    get matches() { return reducedMotion.matches && !motionOverride; },
    addEventListener: motionEvents.addEventListener.bind(motionEvents),
  };

  function updateMotionPreference() {
    if (toggle) {
      toggle.hidden = !reducedMotion.matches;
      toggle.textContent = motionOverride ? 'Turn motion off' : 'Enable motion';
      toggle.setAttribute('aria-pressed', String(motionOverride));
    }
    motionEvents.dispatchEvent(new Event('change'));
  }

  reducedMotion.addEventListener('change', updateMotionPreference, { signal:cleanup.signal });
  toggle?.addEventListener('click', () => {
    motionOverride = !motionOverride;
    updateMotionPreference();
  }, { signal:cleanup.signal });
  updateMotionPreference();

  const stopLines = setupHomeLines(canvas, motionPreference, cleanup.signal);
  const stopName = setupHomeName(scope.querySelector('.masthead h1'), motionPreference, cleanup.signal);
  return () => {
    cleanup.abort();
    stopLines?.();
    stopName?.();
  };
}

function setupViewer(scope) {
  const viewer = scope.querySelector('#viewer');
  if (typeof viewer?.showModal !== 'function') return;
  const photographs = JSON.parse(scope.querySelector('#viewer-data').textContent);
  const imageFrame = viewer.querySelector('#viewer-frame');
  const counter = viewer.querySelector('#viewer-counter');
  const previous = viewer.querySelector('[data-step="-1"]');
  const next = viewer.querySelector('[data-step="1"]');
  let index = 0;
  let opener;
  let swipe;

  function showPhoto(number) {
    if (number < 0 || number >= photographs.length) return;
    index = number;
    const photo = photographs[number];
    const picture = document.createElement('picture');
    if (photo.avif) {
      const source = document.createElement('source');
      source.type = 'image/avif';
      source.srcset = photo.avif;
      const ratio = (photo.width / photo.height).toFixed(4);
      source.sizes = `min(97vw, calc((100svh - 94px) * ${ratio}))`;
      picture.append(source);
    }
    const image = document.createElement('img');
    picture.append(image);
    image.alt = photo.alt;
    image.width = photo.width;
    image.height = photo.height;
    image.decoding = 'async';
    image.fetchPriority = 'high';
    image.src = photo.webp;
    imageFrame.replaceChildren(picture);
    counter.textContent = (number + 1) + ' / ' + photographs.length;
    previous.setAttribute('aria-disabled', String(number === 0));
    next.setAttribute('aria-disabled', String(number === photographs.length - 1));
  }

  scope.querySelector('.frame-grid').addEventListener('click', event => {
    const link = event.target.closest('a[data-photo]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    opener = link;
    showPhoto(Number(link.dataset.photo));
    viewer.showModal();
  });

  previous.addEventListener('click', () => showPhoto(index - 1));
  next.addEventListener('click', () => showPhoto(index + 1));
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  imageFrame.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      swipe = event.isPrimary ? { id:event.pointerId, x:event.clientX, y:event.clientY } : null;
    }
  });
  imageFrame.addEventListener('pointercancel', () => { swipe = null; });
  imageFrame.addEventListener('pointerup', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) showPhoto(index + (dx < 0 ? 1 : -1));
  });
  viewer.addEventListener('close', () => {
    imageFrame.replaceChildren();
    swipe = null;
    opener?.focus({preventScroll:true});
    opener = null;
  });
}

let stopHomeMotion;
function setupPage(scope) {
  stopHomeMotion?.();
  stopHomeMotion = setupHomeMotion(scope);
  setupViewer(scope);
}

setupGlass(document.querySelector('.topbar-inner'));
setupPage(document);
