/* Airkind motion: GSAP timelines for the hero, data reveals, scroll depth and the night skyline. */
(() => {
  if (!window.gsap) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  let heroTimeline = null;
  let shown = 0;

  const api = {
    /* Count the big reading up (or down) to its new value. */
    countTo(element, target) {
      if (reduce) {
        element.textContent = target;
        shown = target;
        return;
      }
      const counter = { value: shown };
      gsap.to(counter, {
        value: target,
        duration: 1.5,
        ease: 'power3.out',
        onUpdate: () => {
          element.textContent = Math.round(counter.value);
        },
        onComplete: () => {
          shown = target;
        }
      });
    },

    /* Hero reveal when a new place is loaded. */
    heroIn() {
      if (reduce) return;
      if (heroTimeline) heroTimeline.progress(1).kill();
      const split = SplitText.create('#verdict', { type: 'lines', mask: 'lines' });
      heroTimeline = gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('.where', { y: 26, autoAlpha: 0, duration: 0.8 })
        .from('.reading', { y: 54, autoAlpha: 0, duration: 1.1 }, 0.08)
        .from(split.lines, { yPercent: 108, duration: 0.95, stagger: 0.09, onComplete: () => split.revert() }, 0.5)
        .from('#air-status-note, .scale-row', { y: 14, autoAlpha: 0, duration: 0.8, stagger: 0.12 }, 0.85)
        .fromTo('.sky-sun', { scale: 0.8 }, { scale: 1, duration: 2.4 }, 0)
        .from('.sl', { yPercent: 22, duration: 1.5, stagger: 0.12 }, 0);
    },

    /* Ribbon bars and pollutant bars grow in when they scroll into view. */
    dataIn(animate) {
      const bars = $$('#ribbon i');
      const fills = $$('#pollutant-list .p-bar i');
      if (animate && !reduce) {
        if (bars.length) {
          gsap.set(bars, { scaleY: 0.04, autoAlpha: 0, transformOrigin: 'bottom' });
          ScrollTrigger.create({
            trigger: '#ribbon',
            start: 'top 90%',
            once: true,
            onEnter: () => {
              gsap.to(bars, {
                scaleY: 1,
                autoAlpha: 1,
                duration: 0.9,
                ease: 'power3.out',
                stagger: 0.028,
                clearProps: 'transform,opacity,visibility'
              });
            }
          });
        }
        if (fills.length) {
          gsap.set(fills, { scaleX: 0, transformOrigin: 'left' });
          ScrollTrigger.create({
            trigger: '#pollutant-list',
            start: 'top 88%',
            once: true,
            onEnter: () => {
              gsap.to(fills, { scaleX: 1, duration: 1.1, ease: 'power3.out', stagger: 0.09, clearProps: 'transform' });
            }
          });
        }
      }
      requestAnimationFrame(() => ScrollTrigger.refresh());
    },

    /* Little spin on the theme button; the lights fade through CSS. */
    themeChange(button) {
      if (reduce) return;
      gsap.fromTo(button, { rotate: -140, scale: 0.7 }, { rotate: 0, scale: 1, duration: 0.8, ease: 'back.out(1.8)' });
      gsap.fromTo('.sky-sun', { scale: 0.9 }, { scale: 1, duration: 1.4, ease: 'power3.out' });
    }
  };
  window.AirkindMotion = api;
  if (reduce) return;

  /* Ambient: haze drifts, the sun floats, a few windows flicker. */
  gsap.to('.sky-haze', {
    xPercent: 4,
    yPercent: -3,
    scale: 1.07,
    duration: 30,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1
  });
  gsap.to('.sky-sun', { yPercent: -4, duration: 7, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  $$('.sl .tw').forEach((rect) => {
    gsap.to(rect, {
      opacity: gsap.utils.random(0.08, 0.3),
      duration: gsap.utils.random(1.4, 4),
      delay: gsap.utils.random(0, 3),
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1
    });
  });

  /* Page load: top bar, skyline rising, headline. */
  gsap
    .timeline({ defaults: { ease: 'power3.out' } })
    .from('.bar > *', { y: -18, autoAlpha: 0, duration: 0.8, stagger: 0.08 })
    .from('.sl', { yPercent: 36, duration: 1.6, stagger: 0.14 }, 0)
    .fromTo('.sky-sun', { scale: 0.76 }, { scale: 1, duration: 2.4 }, 0)
    .from('.where', { y: 34, autoAlpha: 0, duration: 1 }, 0.25)
    .from('.picks > *', { y: 18, autoAlpha: 0, duration: 0.8, stagger: 0.06 }, 0.55);

  /* Depth: layers move at different speeds as the hero scrolls away. */
  const scrub = { trigger: '#sky', start: 'top top', end: 'bottom top', scrub: true };
  gsap.to('.sl.far', { y: 70, ease: 'none', scrollTrigger: scrub });
  gsap.to('.sl.mid', { y: 36, ease: 'none', scrollTrigger: scrub });
  gsap.to('.sky-sun', { y: 120, ease: 'none', scrollTrigger: scrub });
  gsap.to('.sky-body', {
    y: -50,
    autoAlpha: 0.1,
    ease: 'none',
    scrollTrigger: { trigger: '#sky', start: '35% top', end: 'bottom top', scrub: true }
  });

  /* Sections arrive once, in order. */
  const arrive = (targets, extra = {}) =>
    $$(targets).forEach((element) => {
      gsap.from(element, {
        y: 30,
        autoAlpha: 0,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: { trigger: element, start: 'top 87%', once: true },
        ...extra
      });
    });
  arrive('.block .head');
  arrive('.peaks, .weather, .impact-options, .impact-answer, .ribbon-readout');
  $$('.plan, .tips').forEach((group) => {
    gsap.from(group.children, {
      y: 34,
      autoAlpha: 0,
      duration: 0.9,
      ease: 'power3.out',
      stagger: 0.14,
      scrollTrigger: { trigger: group, start: 'top 85%', once: true }
    });
  });
})();
