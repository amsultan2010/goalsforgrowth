(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Hero video playback, user toggle & reduced-motion respect */
  const heroVideo = document.querySelector(".hero-media video");
  const videoToggle = document.querySelector("[data-video-toggle]");
  let userPaused = reducedMotion;

  const syncVideoToggle = () => {
    if (!videoToggle || !heroVideo) return;
    const isPaused = heroVideo.paused;
    videoToggle.setAttribute("aria-pressed", String(isPaused));
    videoToggle.setAttribute("aria-label", isPaused ? "Play background video" : "Pause background video");
    videoToggle.textContent = isPaused ? "Play" : "Pause";
  };

  if (heroVideo) {
    if (reducedMotion) {
      heroVideo.pause();
      heroVideo.removeAttribute("autoplay");
      syncVideoToggle();
    } else {
      const playHero = () => {
        if (userPaused || !heroVideo.paused) return;
        heroVideo.muted = true;
        heroVideo.defaultMuted = true;
        heroVideo.playsInline = true;
        const p = heroVideo.play();
        if (p) p.then(syncVideoToggle).catch(() => {});
      };
      heroVideo.muted = true;
      heroVideo.defaultMuted = true;
      heroVideo.playsInline = true;
      playHero();
      heroVideo.addEventListener("loadeddata", playHero);
      heroVideo.addEventListener("canplay", playHero);
      heroVideo.addEventListener("ended", playHero);
      heroVideo.addEventListener("play", syncVideoToggle);
      heroVideo.addEventListener("pause", syncVideoToggle);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") playHero();
      });
      const unlock = () => {
        playHero();
        if (!heroVideo.paused) {
          document.removeEventListener("touchstart", unlock);
          document.removeEventListener("pointerdown", unlock);
        }
      };
      document.addEventListener("touchstart", unlock, { passive: true });
      document.addEventListener("pointerdown", unlock, { passive: true });
    }

    if (videoToggle) {
      videoToggle.addEventListener("click", () => {
        if (heroVideo.paused) {
          userPaused = false;
          heroVideo.muted = true;
          const p = heroVideo.play();
          if (p) p.then(syncVideoToggle).catch(() => {});
        } else {
          userPaused = true;
          heroVideo.pause();
          syncVideoToggle();
        }
      });
      syncVideoToggle();
    }
  }

  /* 2. Header surface transition over hero */
  const header = document.querySelector("[data-header].over-hero");
  const heroStage = document.querySelector(".hero-stage");
  if (header && heroStage) {
    const syncHeader = () => {
      const threshold = heroStage.offsetHeight - header.offsetHeight - 24;
      header.classList.toggle("is-scrolled", window.scrollY > Math.max(40, threshold));
    };
    syncHeader();
    window.addEventListener("scroll", syncHeader, { passive: true });
    window.addEventListener("resize", syncHeader, { passive: true });
  }

  /* 3. Interactive Lightbox (Home Press, Gallery, Socials) */
  const dialog = document.getElementById("lightbox");
  if (dialog) {
    const lbImg = dialog.querySelector("[data-lb-img]");
    const lbCaption = dialog.querySelector("[data-lb-caption]");
    const lbCounter = dialog.querySelector("[data-lb-counter]");
    const prevBtn = dialog.querySelector("[data-lb-prev]");
    const nextBtn = dialog.querySelector("[data-lb-next]");
    const closeBtn = dialog.querySelector("[data-lb-close]");

    let activeItems = [];
    let currentIndex = 0;
    let lastTrigger = null;

    const getVisibleTriggers = () =>
      Array.from(document.querySelectorAll("[data-lightbox-src]")).filter(
        (el) => !el.closest("[hidden]")
      );

    const renderLightbox = (index) => {
      if (!activeItems.length) return;
      currentIndex = (index + activeItems.length) % activeItems.length;
      const item = activeItems[currentIndex];
      lbImg.src = item.dataset.lightboxSrc;
      lbImg.alt = item.dataset.lightboxAlt || "";
      lbCaption.textContent = item.dataset.lightboxCaption || item.dataset.lightboxAlt || "";
      lbCounter.textContent = `${currentIndex + 1} / ${activeItems.length}`;
      const multi = activeItems.length > 1;
      prevBtn.hidden = !multi;
      nextBtn.hidden = !multi;
    };

    const openLightbox = (trigger) => {
      lastTrigger = trigger;
      activeItems = getVisibleTriggers();
      const idx = activeItems.indexOf(trigger);
      renderLightbox(idx >= 0 ? idx : 0);
      if (!dialog.open) dialog.showModal();
      closeBtn.focus();
    };

    const closeLightbox = () => {
      if (dialog.open) dialog.close();
    };

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-lightbox-src]");
      if (!trigger) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openLightbox(trigger);
    });

    prevBtn.addEventListener("click", () => renderLightbox(currentIndex - 1));
    nextBtn.addEventListener("click", () => renderLightbox(currentIndex + 1));
    closeBtn.addEventListener("click", closeLightbox);

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeLightbox();
    });

    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        renderLightbox(currentIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        renderLightbox(currentIndex + 1);
      }
    });

    dialog.addEventListener("close", () => {
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    });

    let touchStartX = 0;
    dialog.addEventListener("touchstart", (event) => {
      touchStartX = event.touches[0].clientX;
    }, { passive: true });
    dialog.addEventListener("touchend", (event) => {
      const delta = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(delta) > 48) {
        renderLightbox(currentIndex + (delta < 0 ? 1 : -1));
      }
    }, { passive: true });
  }

  /* 4. Gallery Chapter Filter Tabs (with URL reflection) */
  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
  const galleryGroups = Array.from(document.querySelectorAll("[data-group]"));
  if (filterButtons.length && galleryGroups.length) {
    const validChapters = new Set(["all", ...galleryGroups.map((g) => g.dataset.group)]);

    const applyFilter = (value, syncUrl = true) => {
      const next = validChapters.has(value) ? value : "all";
      filterButtons.forEach((btn) => {
        btn.setAttribute("aria-pressed", String(btn.dataset.filter === next));
      });
      galleryGroups.forEach((group) => {
        const show = next === "all" || group.dataset.group === next;
        group.hidden = !show;
      });
      if (syncUrl) {
        const url = new URL(location.href);
        if (next === "all") url.searchParams.delete("chapter");
        else url.searchParams.set("chapter", next);
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyFilter(btn.dataset.filter, true);
        if (btn.dataset.filter !== "all") {
          const target = document.getElementById(btn.dataset.filter);
          if (target) target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
        }
      });
    });

    const params = new URLSearchParams(location.search);
    const initialChapter = params.get("chapter");
    if (initialChapter && validChapters.has(initialChapter)) {
      applyFilter(initialChapter, false);
    } else {
      const initialHash = location.hash.replace("#", "");
      if (initialHash && galleryGroups.some((g) => g.id === initialHash)) {
        const target = document.getElementById(initialHash);
        if (target) target.scrollIntoView();
      }
    }
  }

  /* 5. Five-Day Tactical Pitch Board Controller */
  const dayButtons = Array.from(document.querySelectorAll("[data-day]"));
  const drillLayers = Array.from(document.querySelectorAll("[data-drill]"));
  const dayPhotos = Array.from(document.querySelectorAll("[data-day-photo]"));
  const pitchLabel = document.querySelector("[data-pitch-label]");
  const pitchStep = document.querySelector("[data-pitch-step]");
  const dayLabels = [
    "Day 1: Welcome and circle warm-up",
    "Day 2: Tight-space dribbling slalom",
    "Day 3: Passing triangles and scanning",
    "Day 4: Shooting technique and finishing",
    "Day 5: Mini matches across the pitch"
  ];

  let activeDay = 0;
  let weekTrigger = null;

  const setActiveDay = (index, animateDraw = true) => {
    const next = Math.max(0, Math.min(dayButtons.length - 1, index));
    if (next === activeDay && animateDraw) return;
    activeDay = next;

    dayButtons.forEach((btn, i) => {
      btn.setAttribute("aria-selected", String(i === next));
      btn.tabIndex = i === next ? 0 : -1;
    });

    drillLayers.forEach((layer, i) => {
      const isCurrent = i === next;
      layer.classList.toggle("is-active", isCurrent);
      if (isCurrent && animateDraw && !reducedMotion && window.gsap && window.DrawSVGPlugin) {
        const paths = layer.querySelectorAll(".drill-path, .drill-path-alt");
        gsap.killTweensOf(paths);
        gsap.fromTo(
          paths,
          { drawSVG: "0% 0%" },
          { drawSVG: "0% 100%", duration: 0.65, ease: "power3.out", stagger: 0.08 }
        );
      }
    });

    dayPhotos.forEach((img, i) => {
      img.classList.toggle("is-active", i === next);
    });

    if (pitchLabel) pitchLabel.textContent = dayLabels[next] || "";
    if (pitchStep) pitchStep.textContent = `${next + 1} / ${dayButtons.length}`;
  };

  if (dayButtons.length) {
    setActiveDay(0, false);

    dayButtons.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        if (weekTrigger && weekTrigger.isActive) {
          const progress = idx / (dayButtons.length - 1);
          const targetY = weekTrigger.start + (weekTrigger.end - weekTrigger.start) * progress;
          if (lenisInstance) {
            lenisInstance.scrollTo(targetY);
          } else {
            window.scrollTo({ top: targetY, behavior: reducedMotion ? "auto" : "smooth" });
          }
        }
        setActiveDay(idx, true);
      });

      btn.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowRight") {
          event.preventDefault();
          const next = (idx + 1) % dayButtons.length;
          dayButtons[next].focus();
          dayButtons[next].click();
        } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
          event.preventDefault();
          const prev = (idx - 1 + dayButtons.length) % dayButtons.length;
          dayButtons[prev].focus();
          dayButtons[prev].click();
        }
      });
    });
  }

  /* 6. GSAP + ScrollTrigger + Lenis Choreography */
  let lenisInstance = null;

  if (!window.gsap) return;
  const plugins = [];
  if (window.ScrollTrigger) plugins.push(ScrollTrigger);
  if (window.DrawSVGPlugin) plugins.push(DrawSVGPlugin);
  if (window.ScrollToPlugin) plugins.push(ScrollToPlugin);
  if (plugins.length) gsap.registerPlugin(...plugins);

  if (window.ScrollTrigger) {
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  const mm = gsap.matchMedia();

  /* Smooth scroll on fine-pointer desktop devices only */
  mm.add("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    if (!window.Lenis) return;
    lenisInstance = new Lenis({
      autoRaf: false,
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });
    if (window.ScrollTrigger) {
      lenisInstance.on("scroll", ScrollTrigger.update);
    }
    const tick = (time) => lenisInstance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenisInstance.destroy();
      lenisInstance = null;
    };
  });

  /* Signature Moment 1 & General Motion (No Reduced Motion) */
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    /* Hero display line entrance */
    const heroLines = document.querySelectorAll(".hero-title .line-inner");
    if (heroLines.length) {
      gsap.from(heroLines, {
        yPercent: 105,
        duration: 0.85,
        ease: "power3.out",
        clearProps: "transform"
      });
    }

    /* Hero scroll-linked aperture inset + subtle video scale */
    if (heroStage && window.ScrollTrigger) {
      const heroMedia = heroStage.querySelector(".hero-media");
      const heroContent = heroStage.querySelector(".hero-content");
      const heroTl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: heroStage,
          start: "top top",
          end: "bottom top",
          scrub: 0.45
        }
      });
      if (heroMedia) {
        heroTl.fromTo(
          heroMedia,
          { clipPath: "inset(0% 0% 0% 0% round 0px)" },
          { clipPath: "inset(0% 2.5% 4% 2.5% round 18px)" },
          0
        );
      }
      if (heroVideo) {
        heroTl.to(heroVideo, { scale: 1.08, yPercent: 8 }, 0);
      }
      if (heroContent) {
        heroTl.to(heroContent, { yPercent: -14, opacity: 0.25 }, 0);
      }
    }

    /* Ceremony panorama scroll-linked subtle parallax */
    const ceremonyImg = document.querySelector(".ceremony-frame img");
    if (ceremonyImg && window.ScrollTrigger) {
      gsap.fromTo(
        ceremonyImg,
        { scale: 1.08, yPercent: -4 },
        {
          scale: 1,
          yPercent: 4,
          ease: "none",
          scrollTrigger: {
            trigger: ".ceremony-frame",
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6
          }
        }
      );
    }

    /* Story lead photo subtle parallax */
    const storyImg = document.querySelector(".story-visual-main img");
    if (storyImg && window.ScrollTrigger) {
      gsap.fromTo(
        storyImg,
        { scale: 1.06, yPercent: -3 },
        {
          scale: 1,
          yPercent: 3,
          ease: "none",
          scrollTrigger: {
            trigger: ".story-visual-main",
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6
          }
        }
      );
    }

    /* Initial DrawSVG reveal when pitch board enters viewport */
    const activeLayer = document.querySelector(".drill-layer.is-active");
    if (activeLayer && window.ScrollTrigger && window.DrawSVGPlugin) {
      const initialPaths = activeLayer.querySelectorAll(".drill-path, .drill-path-alt");
      gsap.fromTo(
        initialPaths,
        { drawSVG: "0% 0%" },
        {
          drawSVG: "0% 100%",
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.1,
          scrollTrigger: {
            trigger: ".pitch-diagram",
            start: "top 80%",
            once: true
          }
        }
      );
    }
  });

  /* Signature Moment 2 & 3 Desktop Choreography (>= 1024px) */
  mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
    /* Pinned 5-day tactical pitch board */
    const weekStage = document.querySelector("[data-week-stage]");
    if (weekStage && dayButtons.length && window.ScrollTrigger) {
      weekTrigger = ScrollTrigger.create({
        trigger: weekStage,
        start: "top top",
        end: "+=260%",
        pin: true,
        anticipatePin: 1,
        scrub: 0.5,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const idx = Math.min(
            dayButtons.length - 1,
            Math.floor(self.progress * dayButtons.length)
          );
          setActiveDay(idx, true);
        }
      });
    }

    /* Signature Moment 3: Broadsheet editorial desk staggered parallax */
    const sheets = document.querySelectorAll(".broadsheet-card");
    if (sheets.length && window.ScrollTrigger) {
      const offsets = [
        { from: 26, to: -22 },
        { from: 4, to: -6 },
        { from: 38, to: -28 }
      ];
      sheets.forEach((card, i) => {
        const range = offsets[i % offsets.length];
        gsap.fromTo(
          card,
          { y: range.from },
          {
            y: range.to,
            ease: "none",
            scrollTrigger: {
              trigger: ".broadsheet-grid",
              start: "top bottom",
              end: "bottom top",
              scrub: 0.65
            }
          }
        );
      });
    }

    return () => {
      if (weekTrigger) {
        weekTrigger.kill();
        weekTrigger = null;
      }
    };
  });

  if (window.ScrollTrigger) {
    const refresh = () => {
      ScrollTrigger.refresh();
      if (lenisInstance) lenisInstance.resize();
    };
    document.fonts.ready.then(refresh);
    window.addEventListener("load", refresh);
  }
})();
