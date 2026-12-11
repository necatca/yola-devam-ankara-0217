(() => {
  'use strict';

  const stage = document.querySelector('.stage');
  const distance = document.querySelector('#distance');
  const viewport = document.querySelector('.viewport');
  const portrait = matchMedia('(max-aspect-ratio: 19/20)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenes = [...document.querySelectorAll('.scene')];
  const chapterButtons = [...document.querySelectorAll('.chap')];
  const previous = document.querySelector('.prev');
  const next = document.querySelector('.next');
  const guide = document.querySelector('.guide');
  const announcement = document.querySelector('#scene-name');
  const transition = 9 / 24;
  const starts = [];
  let end = 0;

  for (const [index, scene] of scenes.entries()) {
    if (index) end -= transition;
    starts.push(end);
    end += Number(scene.dataset.duration);
  }

  const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
  const smooth = value => value * value * (3 - 2 * value);
  const chapters = [0, 2, 3, 4, 5];
  let frame = 0;
  let currentIndex = -1;
  let scrollLimit = 1;
  let timelinePosition = 0;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(updateStage);
  }

  function fitStage() {
    const {width, height} = viewport.getBoundingClientRect();
    const scale = Math.min(width / (portrait.matches ? 390 : 1600),
                           height / (portrait.matches ? 813 : 825));
    stage.style.width = width / scale + 'px';
    stage.style.height = height / scale + 'px';
    stage.style.transform = 'scale(' + scale + ')';
    const oldLimit = scrollLimit;
    const previousY = window.scrollY;
    const requested = Math.round(end * (portrait.matches ? 195 : 235));
    distance.style.minHeight = '0';
    distance.style.height = Math.round(height + requested) + 'px';
    scrollLimit = Math.max(1, distance.offsetHeight - viewport.clientHeight);
    if (oldLimit > 1 && previousY <= oldLimit && Math.abs(scrollLimit - oldLimit) > 1) {
      window.scrollTo({top: previousY / oldLimit * scrollLimit, behavior: 'instant'});
    }
    schedule();
  }

  // A new request replaces only the outstanding seek target. The decoder finishes
  // its in-flight seek before advancing to the most recent scroll position.
  function makeClip(scene) {
    const video = scene.querySelector('video');
    const poster = scene.querySelector('img');
    const cut = scene.querySelector('canvas.cut');
    const front = cut?.getContext('2d');
    const file = video.dataset.src;
    const basename = file.substring(file.lastIndexOf('/') + 1, file.lastIndexOf('.'));
    const sheets = new Map();
    let target = 0;
    let intendedTime = 0;
    let lastDisplayedTime = 0;
    let failed = false;
    let fallbackVisible = false;
    let watchdog = 0;
    let fallbackSurface;
    let active = false;
    let paintedTime = -1;

    function paintFront(source, ...crop) {
      if (!front || !active || target > .7) return;
      front.drawImage(source, ...crop, 0, 0, cut.width, cut.height);
    }

    function atlas() {
      const metadata = window.AnkaraKareleri?.[basename];
      if (!metadata || !active) return;
      const position = Math.round(target * (metadata.count - 1));
      const perSheet = metadata.columns * metadata.rows;
      const tileIndex = Math.floor(position / perSheet);
      const tile = position % perSheet;
      if (!fallbackSurface) {
        fallbackSurface = document.createElement('div');
        fallbackSurface.className = 'fallback-frames';
        video.after(fallbackSurface);
      }
      if (!sheets.has(tileIndex)) {
        const image = new Image();
        sheets.set(tileIndex, image);
        image.addEventListener('load', () => { if (fallbackVisible) atlas(); }, {once: true});
        image.src = 'videolar/kareler/' + basename + '-' + tileIndex + '.jpg';
      }
      const image = sheets.get(tileIndex);
      if (image.complete && image.naturalWidth) {
        fallbackSurface.style.backgroundImage = 'url("' + image.src + '")';
        fallbackSurface.style.backgroundSize = (metadata.columns * 100) + '% ' + (metadata.rows * 100) + '%';
        fallbackSurface.style.backgroundPosition =
          (tile % metadata.columns) * 100 / Math.max(1, metadata.columns - 1) + '% ' +
          Math.floor(tile / metadata.columns) * 100 / Math.max(1, metadata.rows - 1) + '%';
        fallbackSurface.style.opacity = '1';
        const tileWidth = image.naturalWidth / metadata.columns;
        const tileHeight = image.naturalHeight / metadata.rows;
        paintFront(image, (tile % metadata.columns) * tileWidth,
                   Math.floor(tile / metadata.columns) * tileHeight, tileWidth, tileHeight);
      }
    }

    function showFallback() {
      fallbackVisible = true;
      atlas();
    }

    function videoReady() {
      if (front && Math.abs(video.currentTime - paintedTime) > .012 && active && target <= .7) {
        paintFront(video);
        paintedTime = video.currentTime;
      }
      video.classList.add('ready');
      poster.style.opacity = '0';
      fallbackVisible = false;
      if (fallbackSurface) fallbackSurface.style.opacity = '0';
      clearTimeout(watchdog);
      watchdog = 0;
    }

    function seek() {
      if (!active) return;
      if (failed) return showFallback();
      if (video.readyState < 1 || !Number.isFinite(video.duration)) return;
      intendedTime = target * Math.max(0, video.duration - 1 / 48);
      if (fallbackVisible) atlas();
      if (Math.abs(lastDisplayedTime - intendedTime) > .055 && !watchdog) {
        watchdog = setTimeout(() => {
          watchdog = 0;
          if (active && Math.abs(intendedTime - lastDisplayedTime) > .055) showFallback();
        }, 240);
      }
      if (video.seeking) return;
      if (Math.abs(video.currentTime - intendedTime) > .014) {
        try { video.currentTime = intendedTime; } catch { showFallback(); }
      } else if (video.readyState >= 2) {
        lastDisplayedTime = video.currentTime;
        videoReady();
      }
    }

    function prepare() {
      if (video.hasAttribute('src') || failed) return;
      video.preload = 'auto';
      video.muted = true;
      video.defaultMuted = true;
      video.src = file;
      video.load();
    }

    video.addEventListener('loadedmetadata', seek);
    video.addEventListener('loadeddata', seek);
    video.addEventListener('canplay', seek);
    video.addEventListener('seeked', () => {
      lastDisplayedTime = video.currentTime;
      if (!video.seeking && Math.abs(intendedTime - video.currentTime) < .056) videoReady();
      seek();
    });
    video.addEventListener('error', () => {
      failed = true;
      video.classList.remove('ready');
      poster.style.opacity = '1';
      showFallback();
    });
    return {
      prepare,
      update(progress, visible) {
        active = visible;
        if (!active) return;
        target = clamp(progress);
        prepare();
        if (video.readyState < 2 && !watchdog) {
          watchdog = setTimeout(() => {
            watchdog = 0;
            if (active && video.readyState < 2) showFallback();
          }, 450);
        }
        seek();
      }
    };
  }

  const clips = scenes.map(makeClip);

  function navigate(index) {
    index = clamp(index, 0, scenes.length - 1);
    const time = index ? starts[index] + transition + .05 : 0;
    window.scrollTo({top: scrollLimit * time / end,
                     behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }

  function selectScene(index) {
    currentIndex = index;
    announcement.textContent = scenes[index].getAttribute('aria-label');
    previous.disabled = index === 0;
    const last = index === scenes.length - 1;
    next.querySelector('svg').style.rotate = last ? '90deg' : '';
    next.setAttribute('aria-label', last ? 'Hizmetlere geç' : 'Sonraki sahne');
    guide.querySelector('span').textContent = last ? 'Hizmetleri keşfet' : 'Kaydırarak keşfet';
    guide.setAttribute('aria-label', last ? 'Hizmetlere geç' : 'Bir sonraki sahneye git');
    const chapter = Number(scenes[index].dataset.chapter);
    chapterButtons.forEach((button, i) => {
      button.classList.toggle('selected', i === chapter);
      button.classList.toggle('past', i < chapter);
      if (i === chapter) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (index > 0) clips[index - 1].prepare();
    if (index + 1 < clips.length) clips[index + 1].prepare();
  }

  function updateAccents(scene, index, progress) {
    if (index === 0) {
      scene.classList.toggle('at-rest', progress < .012);
    }
    if (index === 1) {
      // The call starts and ends inside a dissolve. Fill the waveform while its caption is visible.
      scene.style.setProperty('--call-progress', clamp((progress - .09) / .79).toFixed(4));
    }
    if (index === 2) {
      const zoom = .085 * smooth(progress);
      for (const [selector,x,y] of [['.here',.8311,.2908],['.there',.4796,.8282]]) {
        const point = scene.querySelector(selector);
        point.style.left = (x + (x - .77) * zoom) * 100 + '%';
        point.style.top = (y + (y - .55) * zoom) * 100 + '%';
      }
    }
    if (index === 3) {
      const p = reducedMotion.matches ? 0 : smooth(clamp((progress - .08) / .76));
      const lettering = scene.querySelector('.drive');
      lettering.style.translate = '0 ' + (-124 * p) + 'px';
      lettering.style.scale = (1 + .12 * p).toFixed(4);
      lettering.style.opacity = String(1 - smooth(clamp((progress - .36) / .46)));
      scene.querySelector('.cut').style.opacity = String(1 - smooth(clamp((progress - .17) / .36)));
    }
  }

  function updateStage() {
    frame = 0;
    if (currentIndex === scenes.length - 1 && window.scrollY >= scrollLimit && timelinePosition === end) return;
    timelinePosition = end * clamp(window.scrollY / scrollLimit);
    let foreground = 0;
    for (let i = 1; i < starts.length; i++) {
      if (timelinePosition >= starts[i]) foreground = i;
    }
    const overlap = foreground ? clamp((timelinePosition - starts[foreground]) / transition) : 1;
    const dominant = overlap < .5 ? foreground - 1 : foreground;
    if (dominant !== currentIndex) selectScene(dominant);
    scenes.forEach((scene, i) => {
      const layered = i === foreground || (i === foreground - 1 && overlap < 1);
      const progress = clamp((timelinePosition - starts[i]) / Number(scene.dataset.duration));
      scene.style.visibility = layered ? 'visible' : 'hidden';
      scene.style.opacity = String(i === foreground ? smooth(overlap) : layered ? 1 : 0);
      scene.classList.toggle('in-view', layered);
      scene.classList.toggle('current', i === dominant);
      scene.inert = i !== dominant;
      scene.setAttribute('aria-hidden', String(i !== dominant));
      clips[i].update(progress, layered);
      if (layered) {
        const incoming = i === foreground && i > 0 ? overlap : 1;
        const outgoing = i < foreground ? overlap : 0;
        // Give each line a clean turn in the dissolve while the two pictures overlap.
        const opacity = smooth(clamp((incoming - .2) / .7)) * (1 - smooth(clamp(outgoing / .65)));
        scene.style.setProperty('--copy-opacity', opacity.toFixed(4));
        scene.style.setProperty('--copy-offset', reducedMotion.matches ? '0px' :
          (9 * (1 - incoming - outgoing)).toFixed(2) + 'px');
        updateAccents(scene, i, progress);
      }
    });
    const step = Number(scenes[dominant].dataset.chapter);
    const left = starts[chapters[step]];
    const right = step + 1 < chapters.length ? starts[chapters[step + 1]] : end;
    chapterButtons.forEach((button,i) => {
      const fraction = i < step ? 1 : i === step ? clamp((timelinePosition - left)/(right-left)) : 0;
      button.style.setProperty('--progress', String(fraction));
    });
  }

  function advance() {
    if (currentIndex === scenes.length - 1) {
      document.getElementById('hizmetler').scrollIntoView({
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    } else {
      navigate(currentIndex + 1);
    }
  }

  stage.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.dataset.go !== undefined) navigate(Number(control.dataset.go));
    else if (control === previous) navigate(currentIndex - 1);
    else if (control === next || control === guide) advance();
  });

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        window.scrollY > scrollLimit || document.querySelector('dialog[open]') ||
        event.target.closest('form, input, select, textarea, [contenteditable="true"], .site-content')) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      if (event.key === 'ArrowRight') advance();
      else navigate(currentIndex - 1);
    }
  });
  new IntersectionObserver(([entry]) => {
    viewport.inert = !entry.isIntersecting;
  }).observe(viewport);
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', fitStage, {passive:true});
  window.addEventListener('pageshow', fitStage);
  fitStage();
})()

