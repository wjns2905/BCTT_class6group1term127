/**
 * HA LONG PEARLS: THE BEAUTY OF IMPERFECTION (/finalproject)
 * Interactive Multimedia Scrollytelling & Pearl Lab Engine
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. BAY VIDEO SOUNDTRACK (<audio id="fpMainSoundtrack">) + SMART DUCKING
     ------------------------------------------------------------------------ */
  let isSoundPlaying = false;
  let isSoundDucked = false;
  let userGestureUnlocked = false;
  let userMutedSoundtrack = false;
  let soundtrackFadeRaf = null;

  function getSoundtrackEl() {
    return document.getElementById('fpMainSoundtrack');
  }

  function fadeSoundtrackVolume(targetVol) {
    const audioEl = getSoundtrackEl();
    if (!audioEl) return;
    if (soundtrackFadeRaf) {
      cancelAnimationFrame(soundtrackFadeRaf);
      soundtrackFadeRaf = null;
    }
    const startVol = typeof audioEl.volume === 'number' ? audioEl.volume : targetVol;
    if (Math.abs(startVol - targetVol) < 0.01) {
      audioEl.volume = targetVol;
      return;
    }
    const startTime = performance.now();
    const duration = 380;
    function step(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 2);
      audioEl.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));
      if (t < 1) {
        soundtrackFadeRaf = requestAnimationFrame(step);
      } else {
        audioEl.volume = targetVol;
        soundtrackFadeRaf = null;
      }
    }
    soundtrackFadeRaf = requestAnimationFrame(step);
  }

  function updateAudioButtons() {
    const btns = new Set([
      ...document.querySelectorAll('#fpSoundToggleBtn'),
      ...document.querySelectorAll('[data-fp-audio-toggle]')
    ]);
    btns.forEach(btn => {
      btn.classList.toggle('is-playing', isSoundPlaying);
      btn.setAttribute('aria-pressed', isSoundPlaying ? 'true' : 'false');
      if (!isSoundPlaying) {
        btn.innerHTML = '<i class="fas fa-volume-mute"></i> <span>Sound: Off</span>';
      } else if (isSoundDucked) {
        btn.innerHTML = '<i class="fas fa-volume-down"></i> <span>Sound: Ducked</span>';
      } else {
        btn.innerHTML = '<i class="fas fa-volume-up"></i> <span>Sound: On</span>';
      }
    });
  }

  function syncSoundtrackGain() {
    const audioEl = getSoundtrackEl();
    if (!audioEl) return;
    const target = !isSoundPlaying ? 0.0 : (isSoundDucked ? 0.14 : 0.78);
    fadeSoundtrackVolume(target);
  }

  function duckMainSoundtrack(duck) {
    if (isSoundDucked === duck) return;
    isSoundDucked = duck;
    syncSoundtrackGain();
    updateAudioButtons();
  }

  function setMainSoundtrack(play) {
    const audioEl = getSoundtrackEl();
    if (!audioEl) {
      isSoundPlaying = false;
      updateAudioButtons();
      return;
    }
    try {
      if (play) {
        userGestureUnlocked = true;
        audioEl.loop = true;
        audioEl.muted = false;
        isSoundPlaying = true;
        syncSoundtrackGain();
        const p = audioEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            isSoundPlaying = false;
            updateAudioButtons();
          });
        }
      } else {
        isSoundPlaying = false;
        syncSoundtrackGain();
        audioEl.pause();
      }
    } catch (e) {
      isSoundPlaying = false;
    }
    updateAudioButtons();
  }

  window.toggleMainSoundtrack = function () {
    userMutedSoundtrack = isSoundPlaying;
    setMainSoundtrack(!isSoundPlaying);
  };
  window.toggleOceanAudio = window.toggleMainSoundtrack;

  /* ------------------------------------------------------------------------
     2. HERO NACRE INTERACTION & AUTO-ENTER STORY
     ------------------------------------------------------------------------ */
  function setupHeroNacre() {
    const hero = document.getElementById('fpHeroStage');
    if (!hero) return;

    hero.addEventListener('pointermove', (e) => {
      const rect = hero.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * 100;
      const my = ((e.clientY - rect.top) / rect.height) * 100;
      hero.style.setProperty('--mx', `${mx.toFixed(1)}%`);
      hero.style.setProperty('--my', `${my.toFixed(1)}%`);
    });

    let autoEnterTimer = null;
    function enterHeroStory(withUserGesture) {
      if (autoEnterTimer) {
        clearTimeout(autoEnterTimer);
        autoEnterTimer = null;
      }
      if (!hero.classList.contains('entered')) {
        hero.classList.add('entered');
      }
      if (withUserGesture) {
        userGestureUnlocked = true;
        if (!userMutedSoundtrack && !isSoundPlaying) {
          setMainSoundtrack(true);
        }
      }
      scheduleStageUpdate();
    }

    const enterBtn = document.getElementById('fpEnterStoryBtn');
    if (enterBtn) {
      enterBtn.addEventListener('click', () => {
        enterHeroStory(true);
      });
    }

    // Auto-enter smoothly after the opening nacre + title reveal (~1.8s),
    // or immediately if the user starts scrolling
    autoEnterTimer = setTimeout(() => {
      enterHeroStory(false);
    }, 1800);

    window.addEventListener('scroll', () => {
      if (!hero.classList.contains('entered')) {
        enterHeroStory(false);
      }
    }, { passive: true, once: true });

    // Unlock bay soundtrack cleanly on first user gesture
    const unlockOnce = (e) => {
      userGestureUnlocked = true;
      const clickedToggle = e && e.target && e.target.closest && e.target.closest('#fpSoundToggleBtn, [data-fp-audio-toggle]');
      if (!clickedToggle && !userMutedSoundtrack && !isSoundPlaying) {
        setMainSoundtrack(true);
      }
      if (activeStageVideo && activeStageVideo.dataset.fpHasAudio === 'true' && !activeStageVideo.dataset.userMuted) {
        activeStageVideo.muted = false;
        duckMainSoundtrack(true);
      }
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    // Interactive Pearl Trigger: falling pearl burst + unlock full story (Chapter I -> Footer)
    const pearlTrigger = document.getElementById('fpPearlTrigger');
    const storyBody = document.getElementById('fpStoryUnlockedBody');
    const burstStage = document.getElementById('fpPearlBurstStage');

    function spawnFallingPearlsBurst() {
      if (!burstStage) return;
      burstStage.innerHTML = '';
      for (let i = 0; i < 14; i++) {
        const drop = document.createElement('span');
        drop.className = 'fp-falling-drop-pearl';
        const size = 9 + Math.round(Math.random() * 11);
        const startLeft = 36 + Math.random() * 28;
        const dx1 = (Math.random() - 0.5) * 44;
        const dx2 = dx1 + (Math.random() - 0.5) * 85;
        const dur = (0.75 + Math.random() * 0.5).toFixed(2);
        drop.style.width = `${size}px`;
        drop.style.height = `${size}px`;
        drop.style.left = `${startLeft}%`;
        drop.style.top = '18px';
        drop.style.setProperty('--dx1', `${dx1.toFixed(1)}px`);
        drop.style.setProperty('--dx2', `${dx2.toFixed(1)}px`);
        drop.style.setProperty('--dur', `${dur}s`);
        drop.style.animationDelay = `${(i * 0.035).toFixed(2)}s`;
        burstStage.appendChild(drop);
      }
    }

    function unlockStorySections(scrollToCh1) {
      if (storyBody && !storyBody.classList.contains('is-unlocked')) {
        storyBody.classList.add('is-unlocked');
        if (pearlTrigger) {
          const lbl = pearlTrigger.querySelector('.fp-pearl-trigger-label');
          if (lbl) lbl.textContent = 'Discovered — Continue Below';
        }
        requestAnimationFrame(() => {
          window.dispatchEvent(new Event('resize'));
          syncMindmapSpineGeometry();
          scheduleStageUpdate();
        });
      }
      if (scrollToCh1) {
        const ch1 = document.getElementById('chapter-1');
        if (ch1) ch1.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    if (pearlTrigger) {
      pearlTrigger.addEventListener('click', () => {
        spawnFallingPearlsBurst();
        unlockStorySections(true);
      });
    }

    if (window.location.hash && /^#(chapter-|whyImperfect|fpSortingGame|conclusion)/i.test(window.location.hash)) {
      unlockStorySections(false);
    }
  }

  /* ------------------------------------------------------------------------
     3. SINGLE-ACTIVE CENTER-STAGE COORDINATOR & SCROLL CHOREOGRAPHY
     ------------------------------------------------------------------------ */
  let activeStageVideo = null;
  let manualStageVideo = null;
  let stageRafPending = false;
  let carouselAutoTimer = null;
  let carouselUserPaused = false;
  let classificationUserLocked = false;
  let baroqueInView = false;

  function getVideoStageCard(video) {
    return video.closest('.fp-step-media, .fp-perspective-center-video, .fp-chapter-banner, .fp-hero-stage, .fp-doc-banner, .fp-doc-media-stage, .fp-fullscreen-stage');
  }

  function safePlayVideo(video) {
    if (!video) return;
    const wantsAudio = video.dataset.fpHasAudio === 'true' && video.dataset.userMuted !== 'true';
    video.muted = !(wantsAudio && userGestureUnlocked);

    const p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Fallback to muted autoplay if browser blocks unmuted playback prior to gesture
        video.muted = true;
        duckMainSoundtrack(false);
        video.play().catch(() => {});
      });
    }

    if (!video.muted && wantsAudio) {
      duckMainSoundtrack(true);
    } else {
      duckMainSoundtrack(false);
    }
  }

  function setStageActiveVideo(nextVideo) {
    const allVideos = Array.from(document.querySelectorAll('video[data-fp-stage-video]'));

    if (activeStageVideo === nextVideo && nextVideo && !nextVideo.paused) {
      return;
    }

    allVideos.forEach(v => {
      const card = getVideoStageCard(v);
      const stepRow = v.closest('.fp-mindmap-step');
      if (v === nextVideo) {
        if (card) {
          card.classList.add('is-stage-active');
          card.classList.remove('is-stage-paused');
        }
        if (stepRow) {
          stepRow.classList.add('is-stage-focused');
          stepRow.classList.remove('is-stage-dimmed');
        }
      } else {
        if (!v.paused) {
          v.dataset.fpProgrammaticPause = 'true';
          v.pause();
        }
        if (card) {
          card.classList.remove('is-stage-active');
          card.classList.add('is-stage-paused');
        }
        if (stepRow) {
          stepRow.classList.remove('is-stage-focused');
          stepRow.classList.add('is-stage-dimmed');
        }
      }
    });

    activeStageVideo = nextVideo || null;

    if (activeStageVideo) {
      if (activeStageVideo.dataset.userPaused !== 'true') {
        safePlayVideo(activeStageVideo);
      }
    } else {
      duckMainSoundtrack(false);
    }
  }

  function updateScrollProgressBar() {
    const soundWrap = document.getElementById('fpTopSoundWrap');
    if (soundWrap) {
      soundWrap.classList.toggle('is-scrolled-past-masthead', window.scrollY > 96);
    }
    const fill = document.getElementById('fpScrollProgressFill');
    if (!fill) return;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
    fill.style.width = `${pct.toFixed(1)}%`;
  }

  function animateStatNumber(el, targetVal) {
    if (!el || el.dataset.animDone === 'true') return;
    el.dataset.animDone = 'true';
    const start = performance.now();
    const duration = 900;
    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(targetVal * eased)}%`;
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = `${targetVal}%`;
    }
    requestAnimationFrame(tick);
  }

  function startCarouselAutoPlay() {
    if (carouselUserPaused || carouselAutoTimer) return;
    carouselAutoTimer = setInterval(() => {
      if (!carouselUserPaused) {
        window.stepFactorCarousel(1, true);
      }
    }, 3800);
  }

  function stopCarouselAutoPlay() {
    if (carouselAutoTimer) {
      clearInterval(carouselAutoTimer);
      carouselAutoTimer = null;
    }
  }

  function updateScrollStage() {
    stageRafPending = false;
    updateScrollProgressBar();

    const vh = window.innerHeight || 800;
    const bandTop = vh * 0.14;
    const bandBot = vh * 0.86;
    const idealCenter = vh * 0.48;

    // 1. Evaluate all playable stage videos — strictly ONE wins
    const videos = Array.from(document.querySelectorAll('video[data-fp-stage-video]'));
    let bestVideo = null;
    let bestScore = -Infinity;

    // Respect manual play override while that video remains reasonably in viewport
    if (manualStageVideo) {
      const r = manualStageVideo.getBoundingClientRect();
      const visH = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      if (visH >= Math.min(r.height * 0.25, 90)) {
        bestVideo = manualStageVideo;
      } else {
        manualStageVideo = null;
      }
    }

    if (!bestVideo) {
      videos.forEach(v => {
        const hero = document.getElementById('fpHeroStage');
        if (v.id === 'fpFlycamVideo' && hero && !hero.classList.contains('entered')) {
          return;
        }
        const rect = v.getBoundingClientRect();
        if (rect.height <= 0 || rect.bottom < bandTop || rect.top > bandBot) {
          // Reset userPaused once scrolled fully out of center band so re-entering replays
          if (rect.bottom < 0 || rect.top > vh) {
            delete v.dataset.userPaused;
          }
          return;
        }
        const overlapH = Math.max(0, Math.min(rect.bottom, bandBot) - Math.max(rect.top, bandTop));
        const minReq = Math.min(rect.height * 0.35, 130);
        if (overlapH < minReq) return;

        const vCenter = (rect.top + rect.bottom) * 0.5;
        const dist = Math.abs(vCenter - idealCenter);
        const roleBonus = v.dataset.fpStageVideo === 'feature' ? 90 : 0;
        const score = overlapH + roleBonus - dist * 0.85;
        if (score > bestScore) {
          bestScore = score;
          bestVideo = v;
        }
      });
    }

    setStageActiveVideo(bestVideo);

    // 2. Scroll-triggered reveals: keep below-fold blocks hidden until scrolled into view,
    // and ensure fast scrollbar drags never skip elements cleanly above the viewport.
    document.querySelectorAll('.fp-reveal:not(.is-inview)').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.90) {
        el.classList.add('is-inview');
      }
    });

    // 2b. Progressive SVG S-curve draw & node activation in Chapter I Mindmap
    updateMindmapSpineScroll(vh);

    // 2c. Gentle vertical parallax drift on visible documentary backdrops
    document.querySelectorAll('.fp-doc-hero .fp-doc-media').forEach(media => {
      const host = media.parentElement;
      if (!host) return;
      const r = host.getBoundingClientRect();
      if (r.bottom > -40 && r.top < vh + 40) {
        const progress = ((r.top + r.height * 0.5) - vh * 0.5) / (vh + r.height);
        const shift = Math.max(-26, Math.min(26, progress * 48));
        media.style.setProperty('--fp-parallax-y', `${shift.toFixed(1)}px`);
      }
    });

    // 3. Non-video animated elements: auto-play in center, pause when scrolled away
    const larvaHeader = document.getElementById('fpLarvaHeader');
    if (larvaHeader) {
      const r = larvaHeader.getBoundingClientRect();
      const active = r.bottom > bandTop && r.top < bandBot;
      larvaHeader.classList.toggle('bubbles-active', active);
    }

    const carouselStage = document.querySelector('.fp-carousel-stage');
    if (carouselStage) {
      const r = carouselStage.getBoundingClientRect();
      const inCenter = r.bottom > vh * 0.18 && r.top < vh * 0.82;
      if (inCenter) startCarouselAutoPlay();
      else stopCarouselAutoPlay();
    }

    const playground = document.getElementById('fpBaroquePlayground');
    if (playground) {
      const r = playground.getBoundingClientRect();
      const visible = r.bottom > 40 && r.top < vh - 40;
      if (visible) {
        baroqueInView = true;
        if (!baroqueDropped) {
          baroqueDropped = true;
          dropBaroquePearls();
        } else if (!baroqueAnimId && baroquePearls.length) {
          runBaroquePhysics();
        }
      } else {
        baroqueInView = false;
        if (baroqueAnimId) {
          cancelAnimationFrame(baroqueAnimId);
          baroqueAnimId = null;
        }
      }
    }
  }

  function scheduleStageUpdate() {
    if (!stageRafPending) {
      stageRafPending = true;
      requestAnimationFrame(updateScrollStage);
    }
  }

  let mindmapSpineLength = 0;

  function syncMindmapSpineGeometry() {
    const wrap = document.getElementById('fpMindmapWrap');
    const svg = document.getElementById('fpMindmapSvg');
    const guide = document.getElementById('fpSpineGuidePath');
    const draw = document.getElementById('fpSpineDrawPath');
    if (!wrap || !svg || !guide || !draw) return;

    const wrapRect = wrap.getBoundingClientRect();
    const h = Math.max(200, Math.round(wrap.clientHeight || wrapRect.height || 1200));
    const nodes = Array.from(wrap.querySelectorAll('.fp-step-node'));
    if (!nodes.length) return;

    svg.setAttribute('viewBox', `0 0 120 ${h}`);

    const ys = nodes.map(node => {
      const nr = node.getBoundingClientRect();
      return Math.round((nr.top + nr.height * 0.5) - wrapRect.top);
    });

    // Build smooth S-curve passing tangentially through x=60 at every node center
    let d = `M60 0 L60 ${ys[0]}`;
    for (let i = 0; i < ys.length - 1; i++) {
      const yA = ys[i];
      const yB = ys[i + 1];
      const dy = Math.max(40, yB - yA);
      const midY = yA + dy * 0.5;
      const peakX = i % 2 === 0 ? 88 : 32;
      d += ` C60 ${(yA + dy * 0.24).toFixed(1)}, ${peakX} ${(midY - dy * 0.20).toFixed(1)}, ${peakX} ${midY.toFixed(1)}`;
      d += ` C${peakX} ${(midY + dy * 0.20).toFixed(1)}, 60 ${(yB - dy * 0.24).toFixed(1)}, 60 ${yB}`;
    }
    d += ` L60 ${h}`;

    guide.setAttribute('d', d);
    draw.setAttribute('d', d);
    try {
      mindmapSpineLength = draw.getTotalLength() || h;
      draw.style.strokeDasharray = `${mindmapSpineLength}`;
      updateMindmapSpineScroll(window.innerHeight || 900);
    } catch (e) {
      mindmapSpineLength = 0;
    }
  }

  function updateMindmapSpineScroll(vh) {
    const wrap = document.getElementById('fpMindmapWrap');
    const draw = document.getElementById('fpSpineDrawPath');
    if (!wrap || !draw || !mindmapSpineLength) return;

    const r = wrap.getBoundingClientRect();
    const triggerY = vh * 0.62;
    const raw = (triggerY - r.top) / Math.max(1, r.height);
    const pct = Math.max(0, Math.min(1, raw));
    draw.style.strokeDashoffset = `${(mindmapSpineLength * (1 - pct)).toFixed(1)}`;

    wrap.querySelectorAll('.fp-mindmap-step').forEach(step => {
      const node = step.querySelector('.fp-step-node');
      if (!node) return;
      const nr = node.getBoundingClientRect();
      step.classList.toggle('is-spine-lit', nr.top + nr.height * 0.5 <= triggerY + 12);
    });
  }

  function setupScrollObservers() {
    syncMindmapSpineGeometry();
    window.addEventListener('load', syncMindmapSpineGeometry);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncMindmapSpineGeometry);
    }
    // Tag editorial blocks that do not already declare .fp-reveal
    document.querySelectorAll('.fp-split-block, .fp-quote-overlap-card, .fp-carousel-stage, .fp-sorting-game, .fp-pearl-lab-shell, .fp-grading-box, .fp-drilling-card, .fp-baroque-playground, .fp-3col-perspectives, .fp-mindset-shift-card, .fp-dyk-circles-grid').forEach(el => {
      if (!el.closest('#fpHeroStage')) {
        el.classList.add('fp-reveal');
      }
    });

    if ('IntersectionObserver' in window) {
      const revealObs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            revealObs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.05, rootMargin: '0px 0px -2% 0px' });
      document.querySelectorAll('.fp-reveal').forEach(el => revealObs.observe(el));
    } else {
      document.querySelectorAll('.fp-reveal').forEach(el => el.classList.add('is-inview'));
    }

    // Bind manual video play/pause/volume listeners so manual interaction never clashes
    document.querySelectorAll('video[data-fp-stage-video]').forEach(v => {
      v.addEventListener('play', () => {
        if (activeStageVideo !== v) {
          manualStageVideo = v;
          setStageActiveVideo(v);
        }
      });
      v.addEventListener('pause', () => {
        if (v.dataset.fpProgrammaticPause === 'true') {
          delete v.dataset.fpProgrammaticPause;
          return;
        }
        v.dataset.userPaused = 'true';
        if (activeStageVideo === v) {
          duckMainSoundtrack(false);
        }
      });
      v.addEventListener('volumechange', () => {
        if (v === activeStageVideo && v.dataset.fpHasAudio === 'true') {
          if (v.muted) {
            v.dataset.userMuted = 'true';
            duckMainSoundtrack(false);
          } else {
            delete v.dataset.userMuted;
            duckMainSoundtrack(true);
          }
        }
      });
    });

    // Allow clicking directly on the giant classification oyster shell visual (not just the button)
    const classBox = document.getElementById('fpClassificationBox');
    if (classBox) {
      classBox.addEventListener('click', (e) => {
        if (e.target.closest('#fpClassificationToggleBtn')) return;
        if (e.target.closest('.fp-pearl-type-card, .fp-oyster-pearl-spot, .fp-oyster-callout, a, button')) return;
        window.toggleClassificationOyster();
      });
    }

    // Pause carousel auto-advance when user interacts with it
    const carouselStage = document.querySelector('.fp-carousel-stage');
    if (carouselStage) {
      carouselStage.addEventListener('mouseenter', stopCarouselAutoPlay);
      carouselStage.addEventListener('mouseleave', () => {
        if (!carouselUserPaused) scheduleStageUpdate();
      });
    }

    window.addEventListener('scroll', scheduleStageUpdate, { passive: true });
    window.addEventListener('resize', () => {
      syncMindmapSpineGeometry();
      scheduleStageUpdate();
    }, { passive: true });

    // Pause background ambient soundtrack if user interacts with the embedded Google Drive reportage player
    const reportageFrame = document.getElementById('fpReportageIframe');
    if (reportageFrame) {
      window.addEventListener('blur', () => {
        setTimeout(() => {
          if (document.activeElement === reportageFrame && isSoundPlaying) {
            setMainSoundtrack(false);
          }
        }, 60);
      });
    }
    scheduleStageUpdate();
  }

  /* ------------------------------------------------------------------------
     4. CHAPTER I: WHY AREN'T ALL PEARLS PERFECT? CAROUSEL
     ------------------------------------------------------------------------ */
  const FACTORS = [
    {
      title: 'Biological Traits',
      desc: "Individual health and each oyster's capacity to produce pearls.",
      img: '../assets/images/finalproject/factor_biological.jpg'
    },
    {
      title: 'Water Environment',
      desc: 'Water temperature, water quality, and overall growth conditions.',
      img: '../assets/images/finalproject/factor_water.jpg'
    },
    {
      title: 'Nucleation Technique',
      desc: 'The precision and experience of the technician.',
      img: '../assets/images/finalproject/factor_nucleation.jpg'
    },
    {
      title: 'Post-Nucleation Care',
      desc: 'Cleaning, inspecting, and monitoring the oysters after nucleation.',
      img: '../assets/images/finalproject/factor_postcare.jpg'
    }
  ];
  let currentFactorIdx = 0;

  function renderFactorCarousel() {
    const cards = document.querySelectorAll('.fp-factor-card');
    const titleEl = document.getElementById('fpFactorTitle');
    const descEl = document.getElementById('fpFactorDesc');
    if (!cards.length) return;

    const total = FACTORS.length;
    const prevIdx = (currentFactorIdx - 1 + total) % total;
    const nextIdx = (currentFactorIdx + 1) % total;

    cards.forEach((card, idx) => {
      card.classList.remove('is-active', 'is-hidden-side');
      if (idx === currentFactorIdx) {
        card.classList.add('is-active');
        card.style.order = '2';
      } else if (idx === prevIdx) {
        card.style.order = '1';
      } else if (idx === nextIdx) {
        card.style.order = '3';
      } else {
        card.classList.add('is-hidden-side');
      }
    });

    if (titleEl) titleEl.textContent = FACTORS[currentFactorIdx].title;
    if (descEl) descEl.textContent = FACTORS[currentFactorIdx].desc;
  }

  window.stepFactorCarousel = function (delta, fromAuto) {
    currentFactorIdx = (currentFactorIdx + delta + FACTORS.length) % FACTORS.length;
    renderFactorCarousel();
    if (!fromAuto && carouselAutoTimer) {
      stopCarouselAutoPlay();
      startCarouselAutoPlay();
    }
  };

  window.selectFactorCard = function (idx) {
    carouselUserPaused = true;
    stopCarouselAutoPlay();
    currentFactorIdx = idx;
    renderFactorCarousel();
  };

  /* ------------------------------------------------------------------------
     5. CHAPTER II: FULL-SCREEN INTERACTIVE OYSTERS + SORTING GAME
     ------------------------------------------------------------------------ */
  window.toggleYieldOyster = function (stageEl) {
    const stage = stageEl || document.getElementById('fpYieldOysterStage');
    if (!stage) return;
    const isOpen = stage.classList.toggle('is-open');
    stage.querySelectorAll('.fp-stat-big-num[data-target]').forEach(numEl => {
      const target = parseInt(numEl.dataset.target, 10);
      if (Number.isNaN(target)) return;
      if (isOpen) {
        delete numEl.dataset.animDone;
        numEl.textContent = '0%';
        animateStatNumber(numEl, target);
      } else {
        delete numEl.dataset.animDone;
        numEl.textContent = '0%';
      }
    });
  };

  window.toggleClassificationOyster = function () {
    classificationUserLocked = true;
    const box = document.getElementById('fpClassificationBox');
    const btn = document.getElementById('fpClassificationToggleBtn');
    if (!box) return;
    const isOpen = box.classList.toggle('is-open');
    if (btn) {
      btn.textContent = isOpen ? 'Close Oyster Shell' : 'Click here to open';
    }
  };

  window.toggleTypeCardZoom = function (cardEl, evt) {
    if (evt) evt.stopPropagation();
    if (!cardEl) return;
    const wasFocused = cardEl.classList.contains('is-card-focused');
    document.querySelectorAll('.fp-pearl-type-card.is-card-focused').forEach(el => {
      el.classList.remove('is-card-focused');
    });
    if (!wasFocused) {
      cardEl.classList.add('is-card-focused');
    }
  };

  const GAME_PEARLS = {
    A: {
      title: 'A — Round Pearl',
      desc: 'Nearly perfectly round, with a smooth surface, minimal blemishes and excellent luster.',
      img: '../assets/images/finalproject/specimen_a_round.png',
      correct: false,
      feedback: 'Not quite! This pearl meets high-quality standards and is suitable for jewelry making.'
    },
    B: {
      title: 'B — Baroque Pearl',
      desc: 'Naturally irregular and asymmetrical in shape, yet retaining attractive luster and iridescent nacre.',
      img: '../assets/images/finalproject/specimen_b_baroque.png',
      correct: false,
      feedback: 'Not quite! An irregular shape does not necessarily indicate poor quality. Baroque pearls can meet jewelry-making standards, and their distinctive shapes may inspire unique designs.'
    },
    C: {
      title: 'C — Blemished Pearl',
      desc: 'Features surface imperfections such as pits, bumps, spots or wrinkles, while retaining acceptable overall quality.',
      img: '../assets/images/finalproject/specimen_c_blemished.png',
      correct: false,
      feedback: 'Not quite! Despite its surface imperfections, this pearl remains suitable for jewelry making. Appropriate crafting techniques can help conceal certain blemishes.'
    },
    D: {
      title: 'D — Severely Damaged Pearl',
      desc: 'Exhibits severe cracks, peeling or chalky nacre, an exposed nucleus and significantly reduced luster.',
      img: '../assets/images/finalproject/specimen_d_flawed.png',
      correct: true,
      feedback: 'Correct! The severe damage prevents this pearl from meeting jewelry-making standards. However, it may still be repurposed for other applications rather than being discarded.'
    }
  };
  let selectedGamePearl = 'D';

  window.inspectGamePearl = function (id) {
    selectedGamePearl = id;
    document.querySelectorAll('.fp-game-pearl-slot').forEach(slot => {
      slot.classList.toggle('is-selected', slot.dataset.pearlId === id);
    });
    const data = GAME_PEARLS[id];
    const tEl = document.getElementById('fpGamePearlTitle');
    const dEl = document.getElementById('fpGamePearlDesc');
    if (tEl && data) tEl.textContent = data.title;
    if (dEl && data) dEl.textContent = data.desc;
  };

  window.placePearlInJar = function (pearlId) {
    const id = pearlId || selectedGamePearl;
    if (!id || !GAME_PEARLS[id]) return;
    window.inspectGamePearl(id);
    const data = GAME_PEARLS[id];

    document.querySelectorAll('.fp-game-pearl-slot').forEach(slot => {
      slot.classList.toggle('is-in-jar', slot.dataset.pearlId === id);
    });

    const jarSlot = document.getElementById('fpJarDroppedPreview');
    if (jarSlot) {
      jarSlot.innerHTML = `<img src="${data.img}" alt="${data.title}" style="width:58px; height:58px; object-fit:contain; display:block;"><span style="font-size:0.74rem; font-weight:800; color:#FFFFFF; background:rgba(16,38,48,0.82); padding:0.22rem 0.6rem; border-radius:999px;">${data.title}</span>`;
    }

    const fb = document.getElementById('fpGameFeedback');
    if (fb) {
      fb.classList.remove('is-correct', 'is-wrong');
      fb.classList.add('is-visible', data.correct ? 'is-correct' : 'is-wrong');
      fb.innerHTML = `<strong>${data.correct ? 'Correct!' : 'Not quite!'}</strong> ${data.feedback.replace(/^(Correct!|Not quite!)\s*/i, '')}`;
    }
  };

  window.resetPearlGame = function () {
    document.querySelectorAll('.fp-game-pearl-slot').forEach(slot => {
      slot.classList.remove('is-in-jar', 'is-selected');
    });
    const jarSlot = document.getElementById('fpJarDroppedPreview');
    if (jarSlot) jarSlot.innerHTML = '';
    const fb = document.getElementById('fpGameFeedback');
    if (fb) fb.className = 'fp-game-feedback';
    window.inspectGamePearl('A');
  };

  function setupDragAndDropGame() {
    const slots = document.querySelectorAll('.fp-game-pearl-slot');
    const jar = document.getElementById('fpJarDropzone');
    if (!slots.length || !jar) return;

    slots.forEach(slot => {
      slot.addEventListener('dragstart', (e) => {
        const id = slot.dataset.pearlId;
        window.inspectGamePearl(id);
        if (e.dataTransfer) {
          e.dataTransfer.setData('text/plain', id);
        }
      });
    });

    jar.addEventListener('dragover', (e) => {
      e.preventDefault();
      jar.classList.add('is-dragover');
    });
    jar.addEventListener('dragleave', () => {
      jar.classList.remove('is-dragover');
    });
    jar.addEventListener('drop', (e) => {
      e.preventDefault();
      jar.classList.remove('is-dragover');
      const droppedId = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || selectedGamePearl;
      window.placePearlInJar(droppedId);
    });
  }

  /* ------------------------------------------------------------------------
     6. THE PEARL LAB (4S 2C TABS & REAL-TIME SIMULATORS)
     ------------------------------------------------------------------------ */
  window.switchPearlLabTab = function (tabKey) {
    document.querySelectorAll('.fp-lab-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.labTab === tabKey);
    });
    document.querySelectorAll('.fp-lab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.dataset.labPanel === tabKey);
    });
  };

  // 01. SIZE
  function setupSizeLab() {
    const slider = document.getElementById('fpSizeSlider');
    const pearl = document.getElementById('fpSizePearl');
    const readEl = document.getElementById('fpSizeReadout');
    if (!slider || !pearl || !readEl) return;

    function updateSize() {
      const mm = parseFloat(slider.value);
      // Map 3..18 mm to 34..132 px
      const px = 34 + ((mm - 3) / 15) * 98;
      pearl.style.width = `${px.toFixed(1)}px`;
      pearl.style.height = `${px.toFixed(1)}px`;
      readEl.textContent = `${mm.toFixed(1)} mm`;
    }
    slider.addEventListener('input', updateSize);
    updateSize();
  }

  // 02. SHAPE
  const SHAPES_DATA = {
    round: {
      title: 'Round - Ngọc tròn',
      desc: 'Nearly spherical in form, typically favored in traditional jewelry designs.'
    },
    oval: {
      title: 'Oval - Ngọc bầu dục',
      desc: 'Elongated and relatively symmetrical in shape.'
    },
    drop: {
      title: 'Drop - Ngọc giọt nước',
      desc: 'Tapering smoothly toward one end, often well-suited for pendants or earrings.'
    },
    button: {
      title: 'Button - Ngọc dạng nút',
      desc: 'Slightly flattened and disc-like, ideal for flush-mounted settings.'
    },
    baroque: {
      title: 'Baroque - Ngọc bất quy tắc',
      desc: 'Naturally irregular in form; not inherently flawed, and often prized as material for bespoke designs.'
    }
  };

  window.selectPearlShape = function (shapeKey) {
    const wrap = document.getElementById('fpShapePearlWrap');
    const imgEl = document.getElementById('fpShapePearlImg');
    const titleEl = document.getElementById('fpShapeTitle');
    const descEl = document.getElementById('fpShapeDesc');
    document.querySelectorAll('.fp-shape-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.shape === shapeKey);
    });
    if (wrap) {
      wrap.className = `fp-shape-pearl-frame shape-${shapeKey}`;
    }
    if (imgEl) {
      imgEl.src = shapeKey === 'baroque'
        ? '../assets/images/finalproject/specimen_b_baroque.png'
        : '../assets/images/finalproject/specimen_a_round.png';
    }
    if (SHAPES_DATA[shapeKey]) {
      if (titleEl) titleEl.textContent = SHAPES_DATA[shapeKey].title;
      if (descEl) descEl.textContent = SHAPES_DATA[shapeKey].desc;
    }
  };

  // 03. SURFACE
  function setupSurfaceLab() {
    const slider = document.getElementById('fpSurfaceSlider');
    const blemishImg = document.getElementById('fpSurfaceBlemishImg');
    const flawImg = document.getElementById('fpSurfaceFlawImg');
    const titleEl = document.getElementById('fpSurfaceLabel');
    if (!slider) return;

    function updateSurface() {
      const val = parseInt(slider.value, 10);
      if (blemishImg) {
        const bOpacity = Math.min(1, Math.max(0, (val - 5) / 50));
        blemishImg.style.opacity = bOpacity.toFixed(2);
      }
      if (flawImg) {
        const fOpacity = Math.min(1, Math.max(0, (val - 50) / 45));
        flawImg.style.opacity = fOpacity.toFixed(2);
      }

      if (titleEl) {
        if (val <= 20) {
          titleEl.textContent = 'Virtually clean surface (Minimal blemishes)';
        } else if (val <= 55) {
          titleEl.textContent = 'A few minor blemishes (Light pits or spots)';
        } else {
          titleEl.textContent = 'Noticeable surface flaws (Multiple pits and ridges)';
        }
      }
    }
    slider.addEventListener('input', updateSurface);
    updateSurface();
  }

  // 04. SHINE (LIGHT & LUSTER LAB)
  function setupLusterLab() {
    const sharpSlider = document.getElementById('fpLusterSharpSlider');
    const angleSlider = document.getElementById('fpLusterAngleSlider');
    const lightOrb = document.getElementById('fpLusterOrb');
    const ray1 = document.getElementById('fpLusterRay1');
    const ray2 = document.getElementById('fpLusterRay2');
    const specularGroup = document.getElementById('fpLusterSpecular');
    const specularBlur = document.getElementById('fpLusterBlurFilter');
    const shadeGrad = document.getElementById('fpPearlShadeGrad');
    const fbEl = document.getElementById('fpLusterFeedback');
    const sharpPctEl = document.getElementById('fpLusterSharpPct');
    if (!sharpSlider || !angleSlider) return;

    function updateLuster() {
      const sharpness = parseInt(sharpSlider.value, 10); // 0..100
      const angleDeg = parseFloat(angleSlider.value);    // -155..-25 along upper arc

      const cx = 260;
      const cy = 165;
      const rPearl = 104;
      const arcR = 178;
      const rad = (angleDeg * Math.PI) / 180;

      // Light source position along circular arc
      const lx = cx + Math.cos(rad) * arcR;
      const ly = cy + Math.sin(rad) * arcR;

      // Specular reflection point on pearl surface
      const sx = cx + Math.cos(rad) * (rPearl * 0.56);
      const sy = cy + Math.sin(rad) * (rPearl * 0.56);

      if (lightOrb) {
        lightOrb.setAttribute('cx', lx.toFixed(1));
        lightOrb.setAttribute('cy', ly.toFixed(1));
      }

      // Two thin dashed lines showing light direction
      const perpX = -Math.sin(rad) * 14;
      const perpY = Math.cos(rad) * 14;
      const hitX = cx + Math.cos(rad) * (rPearl * 0.88);
      const hitY = cy + Math.sin(rad) * (rPearl * 0.88);
      if (ray1) {
        ray1.setAttribute('x1', (lx + perpX).toFixed(1));
        ray1.setAttribute('y1', (ly + perpY).toFixed(1));
        ray1.setAttribute('x2', (hitX + perpX).toFixed(1));
        ray1.setAttribute('y2', (hitY + perpY).toFixed(1));
      }
      if (ray2) {
        ray2.setAttribute('x1', (lx - perpX).toFixed(1));
        ray2.setAttribute('y1', (ly - perpY).toFixed(1));
        ray2.setAttribute('x2', (hitX - perpX).toFixed(1));
        ray2.setAttribute('y2', (hitY - perpY).toFixed(1));
      }

      // Shift 3D sphere lighting gradient smoothly with light angle
      if (shadeGrad) {
        const fx = 50 + Math.cos(rad) * 28;
        const fy = 50 + Math.sin(rad) * 28;
        shadeGrad.setAttribute('fx', `${fx.toFixed(1)}%`);
        shadeGrad.setAttribute('fy', `${fy.toFixed(1)}%`);
      }

      // Continuous blur & crispness based on sharpness (0..100%)
      if (specularBlur) {
        const stdDev = ((100 - sharpness) / 100) * 15 + 0.6;
        specularBlur.setAttribute('stdDeviation', stdDev.toFixed(2));
      }
      if (specularGroup) {
        const rot = angleDeg + 90;
        specularGroup.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${rot.toFixed(1)})`);
        const opacity = 0.42 + (sharpness / 100) * 0.56;
        specularGroup.setAttribute('opacity', opacity.toFixed(2));
      }

      if (sharpPctEl) sharpPctEl.textContent = `${sharpness}%`;

      if (fbEl) {
        let msg = '';
        if (sharpness <= 25) {
          msg = 'Blurry reflection (0–25%) — Light scatters softly across the surface with diffused edges.';
        } else if (sharpness <= 50) {
          msg = 'Soft, indistinct reflection (26–50%) — Surface luster shows gentle glow without sharp outlines.';
        } else if (sharpness <= 75) {
          msg = 'Moderately clear reflection (51–75%) — Reflected light forms defined, balanced highlights.';
        } else {
          msg = 'Very sharp reflection (76–100%) — Mirror-like brilliance radiates crisp depth from within the nacre.';
        }
        fbEl.textContent = msg;
      }
    }

    sharpSlider.addEventListener('input', updateLuster);
    angleSlider.addEventListener('input', updateLuster);
    updateLuster();
  }

  // 05. COLOR SPECTRUM
  const BODY_COLORS = {
    white: {
      name: 'White / Ivory / Cream',
      bg: 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #F4F3EE 46%, #D7D6CE 78%, #A9A9A2 100%)'
    },
    gold: {
      name: 'Gold / Champagne',
      bg: 'radial-gradient(circle at 32% 28%, #FFF9E6 0%, #F2DFAC 45%, #D3B469 78%, #9D803A 100%)'
    },
    pink: {
      name: 'Pink / Peach',
      bg: 'radial-gradient(circle at 32% 28%, #FFF7F8 0%, #F3D4DB 46%, #D6A7B2 78%, #A2737F 100%)'
    },
    silver: {
      name: 'Gray / Silver',
      bg: 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #D9E0E6 46%, #AEB9C2 78%, #7B8894 100%)'
    },
    peacock: {
      name: 'Dark / Peacock Hues',
      bg: 'radial-gradient(circle at 32% 28%, #C4D2D6 0%, #5B6C72 44%, #2F3E45 76%, #182328 100%)'
    }
  };

  const OVERTONES = {
    none: { name: 'None', css: 'transparent' },
    rose: { name: 'Rose Pink', css: 'radial-gradient(circle at 76% 78%, rgba(235, 162, 184, 0.55) 0%, rgba(235, 162, 184, 0.16) 38%, transparent 65%)' },
    green: { name: 'Sea Green', css: 'radial-gradient(circle at 76% 78%, rgba(130, 206, 178, 0.55) 0%, rgba(130, 206, 178, 0.16) 38%, transparent 65%)' },
    violet: { name: 'Violet / Peacock', css: 'radial-gradient(circle at 76% 78%, rgba(168, 148, 224, 0.58) 0%, rgba(168, 148, 224, 0.18) 38%, transparent 65%)' }
  };

  let curBodyColor = 'white';
  let curOvertone = 'violet';

  function renderColorPearl() {
    const pearl = document.getElementById('fpColorPearl');
    const overtoneEl = document.getElementById('fpColorOvertoneGlow');
    const summaryEl = document.getElementById('fpColorSummary');

    document.querySelectorAll('.fp-swatch-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.bodyColor === curBodyColor);
    });
    document.querySelectorAll('.fp-overtone-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.overtone === curOvertone);
    });

    if (pearl && BODY_COLORS[curBodyColor]) {
      pearl.style.background = `radial-gradient(ellipse 20% 13% at 31% 24%, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.45) 52%, transparent 100%), radial-gradient(circle at 72% 76%, rgba(168,214,224,0.22) 0%, transparent 52%), ${BODY_COLORS[curBodyColor].bg}`;
    }
    if (overtoneEl && OVERTONES[curOvertone]) {
      overtoneEl.style.background = OVERTONES[curOvertone].css;
      overtoneEl.style.opacity = curOvertone === 'none' ? '0' : '1';
    }
    if (summaryEl) {
      summaryEl.textContent = `Bodycolor: ${BODY_COLORS[curBodyColor].name} · Secondary Overtone: ${OVERTONES[curOvertone].name}`;
    }
  }

  window.selectBodyColor = function (key) {
    curBodyColor = key;
    renderColorPearl();
  };

  window.selectOvertone = function (key) {
    curOvertone = key;
    renderColorPearl();
  };

  // 06. COATING (NACRE THICKNESS)
  let coatingMode = 'cutaway';
  window.setCoatingMode = function (mode) {
    coatingMode = mode;
    document.querySelectorAll('.fp-coating-mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    const cutaway = document.getElementById('fpCoatingCutawayGroup');
    if (cutaway) {
      cutaway.style.opacity = mode === 'cutaway' ? '1' : '0';
    }
  };

  function setupCoatingLab() {
    const slider = document.getElementById('fpCoatingSlider');
    const nucleus = document.getElementById('fpCoatingNucleus');
    const ringsGroup = document.getElementById('fpCoatingRingsGroup');
    const readout = document.getElementById('fpCoatingReadout');
    if (!slider || !nucleus || !ringsGroup) return;

    function updateCoating() {
      const pct = parseInt(slider.value, 10); // 15..100
      // Nucleus radius shrinks slightly as nacre coating thickens (e.g., 78 -> 48 out of 108)
      const outerR = 106;
      const nucR = 78 - ((pct - 15) / 85) * 32;
      nucleus.setAttribute('r', nucR.toFixed(1));

      const ringCount = 5;
      const thickness = outerR - nucR;
      const rings = ringsGroup.querySelectorAll('circle');
      rings.forEach((c, i) => {
        const r = outerR - (thickness * i) / ringCount;
        c.setAttribute('r', r.toFixed(1));
      });

      if (readout) {
        if (pct < 35) readout.textContent = 'Thin Nacre Coating — Vulnerable to wear, muted depth';
        else if (pct < 70) readout.textContent = 'Moderate Nacre Coating — Balanced durability and luster';
        else readout.textContent = 'Thick, Resilient Nacre Coating — Deep iridescence and longevity';
      }
    }
    slider.addEventListener('input', updateCoating);
    updateCoating();
  }

  /* ------------------------------------------------------------------------
     7. QUALITY GRADING LAB (A / AA / AAA / AAAA)
     ------------------------------------------------------------------------ */
  const GRADES = {
    A: {
      title: 'A — Lower Quality Grade',
      desc: 'May exhibit multiple noticeable blemishes or limited luster.'
    },
    AA: {
      title: 'AA — Intermediate Quality Grade',
      desc: 'May show some surface blemishes, with luster and overall quality varying by grading standards.'
    },
    AAA: {
      title: 'AAA — High Quality Grade',
      desc: 'Typically characterized by strong luster and a surface with very few noticeable imperfections.'
    },
    AAAA: {
      title: 'AAAA — Ultra-High Quality Grade',
      desc: 'Typically characterized by exceptional luster and a virtually blemish-free surface.'
    }
  };

  window.selectPearlGrade = function (grade) {
    document.querySelectorAll('.fp-grade-col').forEach(col => {
      col.classList.toggle('active', col.dataset.grade === grade);
    });
    document.querySelectorAll('.fp-grade-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.grade === grade);
    });
    const tEl = document.getElementById('fpGradeTitle');
    const dEl = document.getElementById('fpGradeDesc');
    if (GRADES[grade]) {
      if (tEl) tEl.textContent = GRADES[grade].title;
      if (dEl) dEl.textContent = GRADES[grade].desc;
    }
  };

  /* ------------------------------------------------------------------------
     8. CHAPTER III: DRILLING TECHNIQUES SWITCHER & BAROQUE PHYSICS
     ------------------------------------------------------------------------ */
  window.selectDrillingMode = function (mode) {
    document.querySelectorAll('.fp-drill-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.drill === mode);
    });
    const hole = document.getElementById('fpDrillHoleRect');
    const pin = document.getElementById('fpDrillPinRect');
    const lbl = document.getElementById('fpDrillCalloutText');
    const titleEl = document.getElementById('fpDrillTitle');
    const descEl = document.getElementById('fpDrillDesc');

    if (mode === 'full') {
      if (hole) { hole.setAttribute('y', '42'); hole.setAttribute('height', '216'); }
      if (pin)  { pin.setAttribute('y', '14'); pin.setAttribute('height', '272'); }
      if (lbl)  lbl.textContent = 'Through-drill channel';
      if (titleEl) titleEl.textContent = 'Full-Drilling (Through-Drilling)';
      if (descEl) descEl.textContent = 'A drilling technique that creates a single hole passing all the way through the pearl, leaving two openings.';
    } else {
      if (hole) { hole.setAttribute('y', '150'); hole.setAttribute('height', '108'); }
      if (pin)  { pin.setAttribute('y', '156'); pin.setAttribute('height', '130'); }
      if (lbl)  lbl.textContent = 'Partial drill pocket';
      if (titleEl) titleEl.textContent = 'Half-Drilling';
      if (descEl) descEl.textContent = 'A drilling technique that creates a single shallow hole into the pearl without piercing all the way through.';
    }
  };

  let baroqueDropped = false;
  let baroquePearls = [];
  let baroqueAnimId = null;

  function dropBaroquePearls() {
    const playground = document.getElementById('fpBaroquePlayground');
    const canvas = document.getElementById('fpBaroqueCanvas');
    if (!canvas) return;
    // Always measure unscaled CSS layout box so .fp-anim-expand never shrinks canvas resolution
    const w = (canvas.width = (playground && playground.clientWidth) || canvas.clientWidth || 800);
    const h = (canvas.height = (playground && playground.clientHeight) || canvas.clientHeight || 290);
    const scaleMob = w < 520 ? 0.76 : 1;

    const shapes = [
      { rx: 28 * scaleMob, ry: 22 * scaleMob, lobes: [1.08, 0.92, 1.12, 0.88, 1.04, 0.95] },
      { rx: 32 * scaleMob, ry: 25 * scaleMob, lobes: [0.92, 1.14, 0.96, 1.10, 0.86, 1.06] },
      { rx: 24 * scaleMob, ry: 29 * scaleMob, lobes: [1.05, 0.88, 1.15, 0.92, 1.08, 0.90] },
      { rx: 35 * scaleMob, ry: 26 * scaleMob, lobes: [1.12, 0.94, 0.90, 1.14, 0.96, 1.05] }
    ];
    const palettes = [
      { core: '#FFFDF8', mid: '#EDEAE1', rim: '#8C9AA3', orient: 'rgba(148, 212, 224, 0.28)' },
      { core: '#FFF9FA', mid: '#EFE2E6', rim: '#9C8A93', orient: 'rgba(232, 178, 200, 0.30)' },
      { core: '#F8FBFC', mid: '#DCE6EC', rim: '#7C909C', orient: 'rgba(164, 184, 228, 0.28)' },
      { core: '#FFFDF4', mid: '#EFE8D6', rim: '#998E76', orient: 'rgba(218, 198, 148, 0.26)' },
      { core: '#FBF9FD', mid: '#E5E0EE', rim: '#87839C', orient: 'rgba(184, 162, 224, 0.30)' }
    ];

    const marginX = Math.min(54, w * 0.1);
    const spanX = Math.max(80, w - marginX * 2);
    baroquePearls = Array.from({ length: 14 }, (_, i) => {
      const s = shapes[i % shapes.length];
      return {
        x: marginX + (spanX / 13) * i + (Math.random() - 0.5) * 16,
        y: 44 + Math.random() * 64,
        vx: (Math.random() - 0.5) * 1.6,
        vy: Math.random() * 1.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.03,
        rx: s.rx,
        ry: s.ry,
        lobes: s.lobes,
        palette: palettes[i % palettes.length]
      };
    });

    baroqueInView = true;
    if (!baroqueAnimId) {
      runBaroquePhysics();
    }
  }
  window.reDropBaroquePearls = dropBaroquePearls;

  function runBaroquePhysics() {
    const canvas = document.getElementById('fpBaroqueCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const floorY = h - 24;

    ctx.clearRect(0, 0, w, h);

    // Subtle floor shadow line
    ctx.strokeStyle = 'rgba(24, 52, 64, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, floorY);
    ctx.lineTo(w - 24, floorY);
    ctx.stroke();

    baroquePearls.forEach((p, idx) => {
      p.vy += 0.42; // gravity
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;

      const rApprox = Math.max(p.rx, p.ry);
      if (p.y + rApprox * 0.85 >= floorY) {
        p.y = floorY - rApprox * 0.85;
        p.vy *= -0.45;
        p.vx *= 0.92;
        p.vrot *= 0.88;
        if (Math.abs(p.vy) < 0.6) p.vy = 0;
      }
      if (p.x < rApprox + 12) { p.x = rApprox + 12; p.vx *= -0.6; }
      if (p.x > w - rApprox - 12) { p.x = w - rApprox - 12; p.vx *= -0.6; }

      // Gentle pearl-to-pearl separation
      for (let j = idx + 1; j < baroquePearls.length; j++) {
        const q = baroquePearls[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minD = (p.rx + q.rx) * 0.88;
        if (dist < minD) {
          const overlap = (minD - dist) * 0.35;
          const nx = dx / dist;
          const ny = dy / dist;
          p.x -= nx * overlap;
          p.y -= ny * overlap;
          q.x += nx * overlap;
          q.y += ny * overlap;
        }
      }

      // Ground contact shadow responsive to pearl elevation above floorY
      const alt = Math.max(0, floorY - (p.y + rApprox * 0.85));
      const shadowScale = Math.max(0.28, 1 - alt / 220);
      ctx.save();
      ctx.fillStyle = `rgba(14, 30, 38, ${(0.22 * shadowScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(p.x + 2, floorY + 2, p.rx * 0.92 * shadowScale, 5.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Build organic multi-lobe silhouette path
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      ctx.beginPath();
      const pts = p.lobes.length;
      for (let k = 0; k <= pts * 10; k++) {
        const theta = (k / (pts * 10)) * Math.PI * 2;
        const lobeIdx = (theta / (Math.PI * 2)) * pts;
        const i0 = Math.floor(lobeIdx) % pts;
        const i1 = (i0 + 1) % pts;
        const frac = lobeIdx - Math.floor(lobeIdx);
        const mult = p.lobes[i0] * (1 - frac) + p.lobes[i1] * frac;
        const px = Math.cos(theta) * p.rx * mult;
        const py = Math.sin(theta) * p.ry * mult;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      // Clip interior & un-rotate light frame so studio softbox + orient always match world lighting
      ctx.save();
      ctx.clip();
      ctx.rotate(-p.rot);

      const pal = p.palette;
      const bodyGrad = ctx.createRadialGradient(-p.rx * 0.36, -p.ry * 0.36, 2, 0, 0, rApprox * 1.25);
      bodyGrad.addColorStop(0, '#FFFFFF');
      bodyGrad.addColorStop(0.28, pal.core);
      bodyGrad.addColorStop(0.62, pal.mid);
      bodyGrad.addColorStop(0.88, pal.rim);
      bodyGrad.addColorStop(1, '#BCC6CC');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(-rApprox * 1.4, -rApprox * 1.4, rApprox * 2.8, rApprox * 2.8);

      // Subsurface iridescent orient crescent toward lower-right limb
      const orientGrad = ctx.createRadialGradient(p.rx * 0.34, p.ry * 0.36, 2, p.rx * 0.2, p.ry * 0.2, rApprox * 1.05);
      orientGrad.addColorStop(0, pal.orient);
      orientGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = orientGrad;
      ctx.fillRect(-rApprox * 1.4, -rApprox * 1.4, rApprox * 2.8, rApprox * 2.8);

      // Primary softbox reflection + secondary gleam in fixed world light space
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.beginPath();
      ctx.ellipse(-p.rx * 0.33, -p.ry * 0.33, p.rx * 0.22, p.ry * 0.13, -0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 252, 244, 0.55)';
      ctx.beginPath();
      ctx.ellipse(p.rx * 0.42, p.ry * 0.44, p.rx * 0.14, p.ry * 0.06, -0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Subtle rim hairline definition
      ctx.strokeStyle = 'rgba(120, 138, 148, 0.28)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      ctx.restore();
    });

    if (baroqueInView) {
      baroqueAnimId = requestAnimationFrame(runBaroquePhysics);
    } else {
      baroqueAnimId = null;
    }
  }

  function setupBaroquePointerInteraction() {
    const playground = document.getElementById('fpBaroquePlayground');
    const canvas = document.getElementById('fpBaroqueCanvas');
    if (!canvas) return;
    if (playground && 'ResizeObserver' in window) {
      const ro = new ResizeObserver(() => {
        if (!baroqueDropped) return;
        const newW = playground.clientWidth || canvas.clientWidth;
        const newH = playground.clientHeight || canvas.clientHeight;
        if (newW && newH && (Math.abs(newW - canvas.width) > 4 || Math.abs(newH - canvas.height) > 4)) {
          dropBaroquePearls();
        }
      });
      ro.observe(playground);
    }
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      baroquePearls.forEach(p => {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 75 && dist > 1) {
          const force = ((75 - dist) / 75) * 2.2;
          p.vx += (dx / dist) * force;
          p.vy -= force * 1.3;
          p.vrot += (Math.random() - 0.5) * 0.06;
        }
      });
    });
    canvas.addEventListener('click', () => {
      baroquePearls.forEach(p => {
        p.vy -= 6 + Math.random() * 5;
        p.vx += (Math.random() - 0.5) * 5;
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. DID YOU KNOW? CIRCLES & READER'S PERSPECTIVE POLL
     ------------------------------------------------------------------------ */
  window.toggleDykCircle = function (card) {
    if (!card) return;
    card.classList.toggle('is-expanded');
  };

  const FP_POLL_KEY = 'fp_pearl_perspective_poll_v1';
  const defaultPollCounts = { 1: 18, 2: 46, 3: 32, 4: 24 };
  let selectedPollChoice = null;

  function renderFpPoll() {
    const saved = JSON.parse(localStorage.getItem(FP_POLL_KEY) || 'null');
    const counts = (saved && saved.counts) ? saved.counts : { ...defaultPollCounts };
    const voted = saved && saved.voted;
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;

    document.querySelectorAll('.fp-poll-option-card').forEach(btn => {
      const opt = btn.dataset.pollOpt;
      const pct = Math.round((counts[opt] / total) * 100);
      const fill = btn.querySelector('.fp-poll-fill');
      const pctEl = btn.querySelector('.fp-poll-pct');
      btn.classList.toggle('is-chosen', String(selectedPollChoice || voted) === String(opt));
      if (voted) {
        if (fill) fill.style.width = `${pct}%`;
        if (pctEl) pctEl.textContent = `${pct}%`;
      } else {
        if (fill) fill.style.width = '0%';
        if (pctEl) pctEl.textContent = '';
      }
    });

    const submitBtn = document.getElementById('fpPollSubmitBtn');
    if (submitBtn && voted) {
      submitBtn.textContent = 'VOTE SUBMITTED';
      submitBtn.disabled = true;
      submitBtn.style.opacity = '0.85';
    }
  }

  window.chooseFpPollOption = function (opt) {
    const saved = JSON.parse(localStorage.getItem(FP_POLL_KEY) || 'null');
    if (saved && saved.voted) return;
    selectedPollChoice = opt;
    renderFpPoll();
  };

  window.submitFpPollVote = function () {
    if (!selectedPollChoice) {
      if (typeof showToast === 'function') showToast('Please select an option first.', 'info');
      return;
    }
    const counts = { ...defaultPollCounts };
    counts[selectedPollChoice] = (counts[selectedPollChoice] || 0) + 1;
    localStorage.setItem(FP_POLL_KEY, JSON.stringify({ voted: selectedPollChoice, counts }));
    renderFpPoll();
  };

  /* ------------------------------------------------------------------------
     INIT ALL
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    updateAudioButtons();
    setupHeroNacre();
    setupScrollObservers();
    renderFactorCarousel();
    setupDragAndDropGame();
    window.inspectGamePearl('A');
    setupSizeLab();
    window.selectPearlShape('round');
    setupSurfaceLab();
    setupLusterLab();
    renderColorPearl();
    setupCoatingLab();
    window.selectPearlGrade('AA');
    window.selectDrillingMode('half');
    setupBaroquePointerInteraction();
    renderFpPoll();
  });
})();
