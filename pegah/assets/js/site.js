/* Pegah Vatankhah: motion and interaction.
   Everything here is an enhancement: without it, or with reduced motion, the page is complete and static. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  var motion = !reduce && !!gsap && !!ScrollTrigger;
  var lenis = null;
  var career = { active: false, trigger: null, distance: 0 };

  function $(s, scope) { return (scope || document).querySelector(s); }
  function $$(s, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(s)); }
  function store(method, key, value) {
    try { return window.sessionStorage[method](key, value); } catch (e) { return null; }
  }

  /* ---------- Text helpers ---------- */
  function splitChars(el) {
    var text = el.textContent.trim();
    var visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    Array.prototype.forEach.call(text, function (ch) {
      var span = document.createElement("span");
      span.className = "char";
      span.textContent = ch;
      visual.appendChild(span);
    });
    var label = document.createElement("span");
    label.className = "visually-hidden";
    label.textContent = text;
    el.textContent = "";
    el.appendChild(label);
    el.appendChild(visual);
    return $$(".char", visual);
  }

  function splitWords(el, masked) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    return words.map(function (word, i) {
      var span = document.createElement("span");
      span.className = masked ? "line-mask" : "word";
      if (masked) {
        var inner = document.createElement("span");
        inner.textContent = word;
        span.appendChild(inner);
      } else {
        span.textContent = word;
      }
      el.appendChild(span);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
      return masked ? span.firstChild : span;
    });
  }

  /* Rolling button labels: the visible letters are decorative, the real label stays for assistive tech */
  if (!reduce) {
    $$("[data-roll]").forEach(function (el) {
      var target = el.querySelector("[data-roll-text]") || el;
      var text = target.textContent.trim();
      if (!text) return;
      el.setAttribute("aria-label", text);
      var roll = document.createElement("span");
      roll.className = "roll";
      roll.setAttribute("aria-hidden", "true");
      ["a", "b"].forEach(function (row) {
        var r = document.createElement("span");
        r.className = "roll__row roll__row--" + row;
        Array.prototype.forEach.call(text, function (ch, i) {
          var s = document.createElement("span");
          s.textContent = ch;
          s.style.setProperty("--i", i);
          r.appendChild(s);
        });
        roll.appendChild(r);
      });
      target.textContent = "";
      target.appendChild(roll);
    });
  }

  function endIntro() {
    root.classList.remove("intro-pending", "show-loader");
  }

  if (!motion) {
    endIntro();
  } else {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    /* ---------- Smooth scroll ---------- */
    if (window.Lenis) {
      lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    /* ---------- Arriving from the other language: the curtain, then the cover ----------
       A first visit has no curtain: the cover is painted at once and only settles into place (CSS),
       so the largest paint never waits for this script. */
    if (window.pvIntroTimer) clearTimeout(window.pvIntroTimer);
    var loader = $("[data-loader]");
    var showLoader = root.classList.contains("show-loader") && loader;

    if (showLoader) {
      var chars = [];
      $$("[data-split]").forEach(function (line) { chars = chars.concat(splitChars(line)); });
      var photo = $("[data-intro-photo]");
      var photoFrame = photo && $(".arch", photo);
      var photoImg = photo && $("img", photo);

      gsap.set(chars, { yPercent: 115 });
      gsap.set("[data-intro]", { autoAlpha: 0, y: 24 });
      if (photoFrame) gsap.set(photoFrame, { clipPath: "inset(100% 0% 0% 0%)" });
      if (photoImg) gsap.set(photoImg, { scale: 1.25 });
      root.classList.remove("intro-pending");

      var intro = gsap.timeline({ paused: true })
        .to(chars, { yPercent: 0, duration: 1.3, ease: "expo.out", stagger: 0.045 })
        .to(photoFrame, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, ease: "expo.inOut" }, 0.1)
        .to(photoImg, { scale: 1, duration: 1.8, ease: "expo.out" }, 0.25)
        .to("[data-intro]", { autoAlpha: 1, y: 0, duration: 1, ease: "expo.out", stagger: 0.12 }, 0.55)
        .add(function () { if (photoFrame) gsap.set(photoFrame, { clearProps: "clipPath" }); });

      if (lenis) lenis.stop();
      var marks = $$(".loader__mark span", loader);
      gsap.timeline()
        .from(marks, { yPercent: 110, duration: 0.9, ease: "expo.out", stagger: 0.08 })
        .to(loader, { yPercent: -100, duration: 1.1, ease: "expo.inOut", delay: 0.25 })
        .add(function () { intro.play(); }, "-=0.45")
        .add(function () {
          root.classList.remove("show-loader");
          gsap.set(loader, { clearProps: "transform" });
          if (lenis) lenis.start();
        });
    } else {
      endIntro();
    }

    /* ---------- Skills ticker follows the scroll direction ---------- */
    var ticker = $("[data-ticker]");
    var tickerTrack = $("[data-ticker-track]");
    if (ticker && tickerTrack) {
      var group = $(".ticker__group", tickerTrack);
      tickerTrack.appendChild(group.cloneNode(true));
      var loop = gsap.to(tickerTrack, { xPercent: -50, duration: 34, ease: "none", repeat: -1 });
      var direction = 1;
      ScrollTrigger.create({
        trigger: ticker,
        start: "top bottom",
        end: "bottom top",
        onUpdate: function (self) {
          direction = self.direction;
          var boost = Math.min(4, 1 + Math.abs(self.getVelocity()) / 500);
          gsap.to(loop, { timeScale: direction * boost, duration: 0.25, overwrite: true });
          gsap.to(loop, { timeScale: direction, duration: 1.2, delay: 0.25, overwrite: false });
        }
      });
    }

    /* ---------- Curved edges flatten as each chapter arrives ---------- */
    $$("[data-curve]").forEach(function (curve) {
      gsap.fromTo(curve, { scaleY: 1 }, {
        scaleY: 0, ease: "none",
        scrollTrigger: { trigger: curve.parentElement, start: "top bottom", end: "top 25%", scrub: true }
      });
    });

    /* ---------- The statement fills with colour as it is read ---------- */
    $$("[data-fill]").forEach(function (el) {
      var words = splitWords(el, false);
      gsap.fromTo(words, { opacity: 0.55 }, {
        opacity: 1, ease: "none", stagger: 0.12,
        scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 42%", scrub: true }
      });
    });

    /* ---------- Reveals ---------- */
    $$("[data-reveal]").forEach(function (el) {
      gsap.from(el, {
        y: 36, autoAlpha: 0, duration: 1.1, ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true }
      });
    });
    $$("[data-lines]").forEach(function (el) {
      var inner = splitWords(el, true);
      gsap.from(inner, {
        yPercent: 110, duration: 1.2, ease: "expo.out", stagger: 0.07,
        scrollTrigger: { trigger: el, start: "top 85%", once: true }
      });
    });

    /* ---------- Gentle parallax ---------- */
    $$("[data-parallax]").forEach(function (el) {
      var amount = parseFloat(el.getAttribute("data-parallax")) || -10;
      var img = $("img", el) || el;
      var start = function () {
        gsap.to(img, {
          yPercent: amount, ease: "none",
          scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true }
        });
      };
      // The cover portrait settles in with a CSS animation first; GSAP would otherwise read its
      // mid-animation scale and keep it, so the parallax waits until that has finished.
      var settling = img.getAnimations ? img.getAnimations() : [];
      if (settling.length) Promise.all(settling.map(function (a) { return a.finished; })).then(start, start);
      else start();
    });

    var mm = gsap.matchMedia();

    /* ---------- The route: a story told on a map ---------- */
    var story = $("[data-story]");
    if (story) initStory(story, mm);

    /* ---------- Career: pinned and horizontal on large screens ---------- */
    var section = $("[data-career]");
    var track = $("[data-career-track]");
    var fill = $("[data-rail-fill]");
    var labels = $$(".rail__years li");
    var careerStops = $$(".stop:not(.stop--photo)", track);
    var CAREER_PACE = 0.55; // page scroll per pixel of horizontal travel

    mm.add("(min-width: 72rem) and (min-height: 680px)", function () {
      section.classList.add("is-horizontal");
      career.active = true;

      var distance = function () {
        career.distance = Math.max(0, track.scrollWidth - window.innerWidth);
        return career.distance;
      };
      var setActive = function (progress) {
        // Reading line a quarter of the way in: far enough left that the first card is active when the section starts
        var x = progress * career.distance + window.innerWidth * 0.25;
        var index = 0;
        careerStops.forEach(function (stop, i) { if (stop.offsetLeft <= x) index = i; });
        // The last card can never pass the reading line, so it takes over at the end of the track
        if (progress > 0.96) index = careerStops.length - 1;
        // Stops stacked in one column (FH Aachen and Lindt) light up together
        var left = careerStops[index] ? careerStops[index].offsetLeft : -1;
        labels.forEach(function (label, i) {
          label.classList.toggle("is-active", i === index || (careerStops[i] && careerStops[i].offsetLeft === left));
        });
      };

      var tween = gsap.to(track, {
        x: function () { return -distance(); },
        ease: "none",
        scrollTrigger: {
          trigger: section, start: "top top",
          // The track moves a little faster than the page scrolls, so the pinned section stays short
          end: function () { return "+=" + Math.round(distance() * CAREER_PACE); },
          pin: true, pinType: lenis && window.matchMedia("(pointer: fine)").matches ? "transform" : "fixed", scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: function (self) {
            if (fill) fill.style.transform = "scaleX(" + self.progress.toFixed(4) + ")";
            setActive(self.progress);
          }
        }
      });
      career.trigger = tween.scrollTrigger;
      setActive(0);

      /* Depth inside the track: years drift, photos settle */
      $$(".stop__years", track).forEach(function (years) {
        gsap.fromTo(years, { xPercent: 18 }, {
          xPercent: 0, ease: "none",
          scrollTrigger: { trigger: years, containerAnimation: tween, start: "left right", end: "left 45%", scrub: true }
        });
      });
      $$(".stop--photo img", track).forEach(function (img) {
        gsap.fromTo(img, { scale: 1.35 }, {
          scale: 1, ease: "none",
          scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: "left right", end: "right 60%", scrub: true }
        });
      });

      return function () {
        section.classList.remove("is-horizontal");
        career.active = false;
        career.trigger = null;
        gsap.set(track, { clearProps: "transform" });
      };
    });

    /* ---------- Selected work ---------- */
    $$("[data-clip]").forEach(function (media) {
      var img = $("img", media);
      gsap.timeline({ scrollTrigger: { trigger: media, start: "top 88%", once: true } })
        .fromTo(media, { clipPath: "inset(16% 8% 0% 8%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, ease: "expo.out", clearProps: "clipPath" })
        .fromTo($$("img", media), { scale: 1.3 }, { scale: 1, duration: 1.8, ease: "expo.out", clearProps: "transform" }, 0);
    });
    mm.add("(min-width: 60rem)", function () {
      [[".tile--b", -60], [".tile--d", -40], [".tile--f", -80], [".tile--g", -30]].forEach(function (pair) {
        var tile = $(pair[0]);
        if (!tile) return;
        gsap.to(tile, { y: pair[1], ease: "none", scrollTrigger: { trigger: tile, start: "top bottom", end: "bottom top", scrub: true } });
      });
    });

    /* ---------- Stacked cards ---------- */
    var cards = $$("[data-card]");
    cards.forEach(function (card, i) {
      var next = cards[i + 1];
      if (!next) return;
      gsap.to(card, {
        scale: 0.94, ease: "none",
        scrollTrigger: { trigger: next, start: "top bottom", end: "top 20%", scrub: true }
      });
    });

    /* ---------- Research: a conversation that draws two sides together ---------- */
    /* ---------- Research: the printed thesis rises and its second sheet fans out ---------- */
    mm.add("(min-width: 64rem)", function () {
      $$("[data-thesis]").forEach(function (thesis) {
        var sheet = $(".thesis__sheet", thesis);
        var st = { trigger: thesis, start: "top bottom", end: "bottom top", scrub: true };
        gsap.fromTo(thesis, { y: 70, rotation: -3 }, { y: -50, rotation: 1.5, ease: "none", scrollTrigger: st });
        if (sheet) gsap.fromTo(sheet, { xPercent: 1, yPercent: 1, rotation: 0.5 }, { xPercent: 8, yPercent: 3.5, rotation: 6, ease: "none", scrollTrigger: st });
      });
    });

    /* ---------- Footer name rises into place ---------- */
    var footerName = $("[data-footer-name]");
    if (footerName) {
      gsap.fromTo(footerName, { yPercent: 45 }, {
        yPercent: 0, ease: "none",
        scrollTrigger: { trigger: footerName.parentElement, start: "top bottom", end: "bottom bottom", scrub: true }
      });
    }

    /* ---------- Cursor label over work ---------- */
    var cursor = $("[data-cursor-el]");
    if (cursor && finePointer) {
      var label = $("[data-cursor-label]", cursor);
      var moveX = gsap.quickTo(cursor, "x", { duration: 0.45, ease: "power3" });
      var moveY = gsap.quickTo(cursor, "y", { duration: 0.45, ease: "power3" });
      window.addEventListener("pointermove", function (e) { moveX(e.clientX); moveY(e.clientY); }, { passive: true });
      $$("[data-cursor]").forEach(function (el) {
        el.addEventListener("pointerenter", function () {
          label.textContent = el.getAttribute("data-cursor");
          gsap.to(cursor, { scale: 1, duration: 0.45, ease: "expo.out" });
        });
        el.addEventListener("pointerleave", function () {
          gsap.to(cursor, { scale: 0, duration: 0.35, ease: "power2.in" });
        });
      });
    }

    /* ---------- Language switch: the curtain closes, then the other page opens ---------- */
    if (loader) {
      $$("[data-lang-switch]").forEach(function (link) {
        link.addEventListener("click", function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          store("setItem", "pv-transition", "1");
          root.classList.add("show-loader");
          gsap.set($$(".loader__mark span", loader), { yPercent: 110 });
          gsap.fromTo(loader, { yPercent: 100 }, {
            yPercent: 0, duration: 0.8, ease: "expo.inOut",
            onComplete: function () { window.location.href = link.href; }
          });
        });
      });
    }

    // Triggers were created section by section; put them in page order so effects below a pinned section measure correctly
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    window.addEventListener("load", function () { ScrollTrigger.sort(); ScrollTrigger.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  }

  /* ---------- Image cycle (work tile) ---------- */
  if (!reduce && "IntersectionObserver" in window) {
    $$("[data-cycle]").forEach(function (box) {
      var items = $$("[data-cycle-item]", box);
      if (items.length < 2) return;
      var index = 0;
      var timer = null;
      box.classList.add("is-cycling");
      items[0].classList.add("is-active");
      var step = function () {
        items[index].classList.remove("is-active");
        index = (index + 1) % items.length;
        items[index].classList.add("is-active");
      };
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting && !timer) timer = setInterval(step, 2600);
        else if (!entries[0].isIntersecting && timer) { clearInterval(timer); timer = null; }
      }).observe(box);
    });
  }

  /* ---------- In-page links ---------- */
  function scrollToTarget(target) {
    var y;
    if (career.active && career.trigger && target.classList.contains("stop")) {
      var first = $(".stop", target.parentElement);
      var ratio = career.distance ? (target.offsetLeft - first.offsetLeft) / career.distance : 0;
      ratio = Math.min(1, Math.max(0, ratio));
      y = career.trigger.start + ratio * (career.trigger.end - career.trigger.start);
    }
    if (lenis) {
      // Measure the destination ourselves from the live page, so a scroll the library missed
      // (keyboard, find-in-page, a native jump) can never leave it aiming at a stale position
      if (y === undefined) y = target.getBoundingClientRect().top + window.scrollY - 24;
      var maxY = document.documentElement.scrollHeight - window.innerHeight;
      y = Math.max(0, Math.min(maxY, y));
      lenis.resize();
      lenis.scrollTo(y, { duration: 1.6, force: true });
    } else if (y !== undefined) {
      window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    } else {
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link || link.classList.contains("skip-link")) return;
    var id = link.getAttribute("href").slice(1);
    var target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    closeMenu(false);
    // A jump the visitor asked for should not hide the navigation they just used
    holdNav = Date.now() + 2200;
    scrollToTarget(target);
    if (history.replaceState) history.replaceState(null, "", "#" + id);
  });

  /* ---------- Navigation: open bar at the top, floating pill on scroll, hides on the way down ---------- */
  var nav = $("[data-nav]");
  var navProgress = $("[data-nav-progress]");
  var indicator = $("[data-nav-indicator]");
  var navLinks = $$(".nav__links a");
  var lastY = window.scrollY;
  var holdNav = 0;

  function onNavScroll(y, dir) {
    var top = y < 40;
    nav.classList.toggle("is-top", top);
    nav.classList.toggle("is-floating", !top);
    if (!nav.classList.contains("is-menu-open") && !reduce) {
      if (Date.now() < holdNav) nav.classList.remove("is-hidden");
      else if (y > window.innerHeight * 0.75 && dir === 1) nav.classList.add("is-hidden");
      else if (dir === -1 || y <= window.innerHeight * 0.75) nav.classList.remove("is-hidden");
    }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (navProgress) navProgress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0).toFixed(4) + ")";
    updateCurrent();
  }
  /* The floating capsule hugs its contents: measure a hidden copy in the floating state */
  function measureNav() {
    var bar = $("[data-nav-bar]", nav);
    if (!bar) return;
    var ghost = document.createElement("div");
    ghost.className = "nav is-floating is-measure";
    ghost.setAttribute("aria-hidden", "true");
    ghost.appendChild(bar.cloneNode(true));
    document.body.appendChild(ghost);
    var w = ghost.firstChild.getBoundingClientRect().width;
    document.body.removeChild(ghost);
    if (w > 0) nav.style.setProperty("--fit", Math.ceil(w) + "px");
  }
  if (nav) {
    measureNav();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureNav);
    window.addEventListener("resize", measureNav);
    if (lenis) lenis.on("scroll", function (e) { onNavScroll(e.scroll, e.direction); });
    else window.addEventListener("scroll", function () {
      var y = window.scrollY;
      onNavScroll(y, y > lastY ? 1 : -1);
      lastY = y;
    }, { passive: true });
    onNavScroll(window.scrollY, 0);
    nav.addEventListener("focusin", function () { nav.classList.remove("is-hidden"); });
  }

  function moveIndicator(link) {
    if (!indicator) return;
    if (!link) {
      if (motion) gsap.to(indicator, { opacity: 0, duration: 0.3, overwrite: true });
      else indicator.style.opacity = "0";
      return;
    }
    var x = link.offsetLeft;
    var w = link.offsetWidth;
    if (motion) {
      var visible = parseFloat(getComputedStyle(indicator).opacity) > 0.01;
      // overwrite: true stops any earlier slide or fade, so a fast scroll can't leave a stale pill behind
      gsap.to(indicator, { x: x, width: w, duration: visible ? 0.75 : 0.01, ease: "elastic.out(1, 0.78)", overwrite: true });
      gsap.to(indicator, { opacity: 1, duration: 0.2 });
    } else {
      indicator.style.transform = "translateX(" + x + "px)";
      indicator.style.width = w + "px";
      indicator.style.opacity = "1";
    }
  }
  function setCurrent(id) {
    var active = null;
    navLinks.forEach(function (l) {
      if (l.getAttribute("href") === "#" + id) { l.setAttribute("aria-current", "location"); active = l; }
      else l.removeAttribute("aria-current");
    });
    moveIndicator(active);
  }
  /* The current section is read from the scroll position on every scroll, not from enter/leave events,
     so a fast scroll or a jump over several sections always ends on the right link (or none, above Profile) */
  var navTargets = navLinks.map(function (l) { return document.getElementById(l.getAttribute("href").slice(1)); }).filter(Boolean);
  var currentId = null;
  function updateCurrent() {
    if (!navTargets || !navTargets.length) return;
    var mid = window.innerHeight * 0.5;
    var id = null;
    navTargets.forEach(function (t) { if (t.getBoundingClientRect().top <= mid) id = t.id; });
    if (id === currentId) return;
    currentId = id;
    setCurrent(id);
  }
  updateCurrent();
  window.addEventListener("resize", function () {
    var current = $(".nav__links a[aria-current]");
    if (current) moveIndicator(current);
  });

  /* ---------- Menu: a sheet that opens from the button ---------- */
  var menu = $("[data-menu]");
  var toggle = $("[data-menu-toggle]");
  var menuWords = menu ? $$(".menu__word", menu) : [];
  var menuRest = menu ? $$(".menu__sub, .menu__foot, .menu__photo", menu) : [];
  // While the menu is open, the page behind it is taken out of reach for keyboards and screen readers
  var behindMenu = $$("main, .skip-link");
  function setBehind(off) { behindMenu.forEach(function (el) { el.inert = off; }); }

  function origin() {
    var r = toggle.getBoundingClientRect();
    return Math.round(r.left + r.width / 2) + "px " + Math.round(r.top + r.height / 2) + "px";
  }
  function setMenu(open, focusBack) {
    if (!menu || !toggle) return;
    var isOpen = toggle.getAttribute("aria-expanded") === "true";
    if (open === isOpen) return;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? toggle.getAttribute("data-label-close") : toggle.getAttribute("data-label-open"));
    nav.classList.toggle("is-menu-open", open);
    if (open) {
      nav.classList.remove("is-hidden");
      menu.hidden = false;
      setBehind(true);
      document.body.style.overflow = "hidden";
      if (lenis) lenis.stop();
      if (motion) {
        gsap.killTweensOf([menu].concat(menuWords, menuRest));
        gsap.fromTo(menu, { clipPath: "circle(0% at " + origin() + ")" }, { clipPath: "circle(150% at " + origin() + ")", duration: 1, ease: "expo.inOut" });
        gsap.fromTo(menuWords, { yPercent: 115 }, { yPercent: 0, duration: 1.1, ease: "expo.out", stagger: 0.06, delay: 0.3 });
        gsap.fromTo(menuRest, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: "expo.out", stagger: 0.04, delay: 0.55 });
      } else {
        menu.classList.add("is-open");
      }
      var first = $(".menu__links a", menu);
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, motion ? 350 : 0);
    } else {
      setBehind(false);
      document.body.style.overflow = "";
      if (lenis) lenis.start();
      var done = function () { menu.hidden = true; menu.classList.remove("is-open"); };
      if (motion) {
        gsap.killTweensOf(menu);
        gsap.to(menu, { clipPath: "circle(0% at " + origin() + ")", duration: 0.75, ease: "expo.inOut", onComplete: done });
      } else {
        done();
      }
      if (focusBack) toggle.focus();
    }
  }
  function closeMenu(focusBack) { setMenu(false, focusBack); }

  if (menu && toggle) {
    toggle.setAttribute("data-label-open", $("[data-word-open]", toggle).textContent);
    toggle.setAttribute("data-label-close", $("[data-word-close]", toggle).textContent + " " + $("[data-word-open]", toggle).textContent.toLowerCase());
    toggle.hidden = false;
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true", false); });
    document.addEventListener("keydown", function (event) {
      if (toggle.getAttribute("aria-expanded") !== "true") return;
      if (event.key === "Escape") { setMenu(false, true); return; }
      if (event.key !== "Tab") return;
      var focusable = [toggle].concat($$("a", menu));
      var i = focusable.indexOf(document.activeElement);
      if (event.shiftKey && i <= 0) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
      else if (!event.shiftKey && i === focusable.length - 1) { event.preventDefault(); focusable[0].focus(); }
    });
    window.matchMedia("(min-width: 72rem)").addEventListener("change", function (mq) { if (mq.matches) setMenu(false, false); });
  }

  /* ---------- Work viewer ---------- */
  var viewer = $("[data-viewer]");
  var dataEl = document.getElementById("work-data");
  if (viewer && dataEl && typeof viewer.showModal === "function") {
    var items = JSON.parse(dataEl.textContent);
    var slides = [];
    items.forEach(function (item, itemIndex) {
      item.images.forEach(function (image, n) {
        slides.push({ item: itemIndex, n: n + 1, total: item.images.length, src: image[0], alt: image[1], title: item.title, client: item.client });
      });
    });
    var vImg = $("[data-viewer-img]", viewer);
    var vTitle = $("[data-viewer-title]", viewer);
    var vClient = $("[data-viewer-client]", viewer);
    var vCount = $("[data-viewer-count]", viewer);
    var current = 0;
    var opener = null;
    var countWord = root.lang === "de" ? " von " : " of ";

    var show = function (index) {
      current = (index + slides.length) % slides.length;
      var s = slides[current];
      vImg.src = s.src;
      vImg.alt = s.alt;
      vTitle.textContent = s.title;
      vClient.textContent = s.client;
      vCount.textContent = s.total > 1 ? s.n + countWord + s.total : "";
      if (motion) gsap.fromTo(vImg, { autoAlpha: 0, scale: 0.97 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "expo.out" });
    };
    var close = function () { viewer.close(); };

    $$("[data-work]").forEach(function (button) {
      // Each tile is a plain link to the full image (so it works without scripts); here it opens the viewer instead
      button.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        var itemIndex = parseInt(button.getAttribute("data-work"), 10);
        var first = 0;
        for (var i = 0; i < slides.length; i++) { if (slides[i].item === itemIndex) { first = i; break; } }
        opener = button;
        show(first);
        viewer.showModal();
        if (lenis) lenis.stop();
        $("[data-viewer-close]", viewer).focus();
      });
    });
    $("[data-viewer-prev]", viewer).addEventListener("click", function () { show(current - 1); });
    $("[data-viewer-next]", viewer).addEventListener("click", function () { show(current + 1); });
    $("[data-viewer-close]", viewer).addEventListener("click", close);
    viewer.addEventListener("click", function (e) { if (e.target === viewer || e.target.classList.contains("viewer__figure")) close(); });
    viewer.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });
    viewer.addEventListener("close", function () {
      if (lenis) lenis.start();
      if (opener) opener.focus();
    });
  }

  /* ---------- Copy email ---------- */
  var copy = $("[data-copy]");
  var email = $("[data-email]");
  var status = $("[data-copy-status]");
  if (copy && email && navigator.clipboard) {
    var copyLabel = copy.getAttribute("aria-label") || copy.textContent;
    var timer;
    copy.hidden = false;
    copy.addEventListener("click", function () {
      navigator.clipboard.writeText(email.textContent.trim()).then(function () {
        var done = copy.getAttribute("data-label-done");
        var roll = $(".roll", copy);
        copy.setAttribute("aria-label", done);
        if (roll) {
          roll.style.display = "none";
          if (!$(".copy-done", copy)) copy.insertAdjacentHTML("beforeend", '<span class="copy-done">' + done + "</span>");
        } else {
          copy.textContent = done;
        }
        if (status) status.textContent = done;
        clearTimeout(timer);
        timer = setTimeout(function () {
          copy.setAttribute("aria-label", copyLabel);
          if (roll) {
            roll.style.display = "";
            var d = $(".copy-done", copy);
            if (d) d.remove();
          } else {
            copy.textContent = copyLabel;
          }
          if (status) status.textContent = "";
        }, 2400);
      }).catch(function () {});
    });
  }

  /* ---------- Story map: camera, route and chapters ---------- */
  function initStory(story, mm) {
    var svg = $("[data-atlas]", story);
    var camera = $("[data-camera]", svg);
    var labels = $$(".lbl", svg);
    var legs = $$(".atlas__leg", svg);
    var head = $("[data-atlas-head]", svg);
    var marks = $$(".stop-mark", svg);
    var rough = $("#rough feDisplacementMap", svg);
    var intro = $("[data-card-intro]", story);
    var outro = $("[data-card-outro]", story);
    var chapters = $$(".chapter", story);
    var bar = $("[data-story-progress]", story);
    var scaleBar = $("[data-scale-bar]", story);
    var scaleLabel = $("[data-scale-label]", story);
    var UNITS_PER_KM = 4.018;
    var cityEls = {};
    $$(".city", svg).forEach(function (c) { cityEls[c.getAttribute("data-city")] = c; });
    var pos = function (key) { var g = cityEls[key]; return { x: +g.getAttribute("data-x"), y: +g.getAttribute("data-y") }; };
    var A = pos("aachen"), M = pos("mainz"), F = pos("frankfurt"), T = pos("taunusstein");
    var lengths = legs.map(function (leg) { return leg.getTotalLength(); });

    var cam = { x: 500, y: 393, z: 1 };
    var ov = { x: 500, y: 393, z: 1 };
    var unit = 1, focus = { x: 500, y: 393 }, labelScale = 1, cinema = false, zoomFit = 1;

    var measure = function () {
      var ctm = svg.getScreenCTM();
      if (!ctm) return;
      unit = ctm.a;
      var r = svg.getBoundingClientRect();
      var small = window.matchMedia("(max-width: 47.99rem), (max-width: 64rem) and (orientation: portrait)").matches;
      if (cinema) {
        var pt = svg.createSVGPoint();
        // Desktop and tablet: centre the camera in the free map area to the right of the stop cards
        var freeLeft = r.left;
        if (!small && chapters[0]) freeLeft = Math.max(r.left, chapters[0].offsetLeft + chapters[0].offsetWidth + 16);
        var freeW = r.right - freeLeft;
        // Phones: the cards sit at the bottom, so the camera aims at the middle of the space between the nav and the tallest card
        var freeTop = r.top + 72, freeBottom = r.bottom;
        if (small) {
          var tallest = 0;
          $$(".story__card", story).forEach(function (c) { tallest = Math.max(tallest, c.offsetHeight); });
          freeBottom = r.bottom - tallest - 24;
        }
        var freeH = Math.max(120, freeBottom - freeTop);
        pt.x = small ? r.left + r.width * 0.5 : freeLeft + freeW * 0.5;
        pt.y = small ? freeTop + freeH * 0.5 : r.top + r.height * 0.5;
        var p = pt.matrixTransform(ctm.inverse());
        focus.x = p.x; focus.y = p.y;
        // On very short phones the close-ups pull back a little, so bends in the route stay inside the free space
        zoomFit = small ? Math.min(1, Math.max(0.6, freeH / 300)) : 1;
        var bw = F.x - A.x + 220, bh = M.y - A.y + 260;
        var availW = (small ? r.width * 0.74 : freeW * 0.86) / unit;
        var availH = (small ? freeH * 0.92 : r.height * 0.78) / unit;
        ov.x = (A.x + F.x) / 2 + (small ? 6 : 0); ov.y = (A.y + M.y) / 2 - 30;
        ov.z = Math.min(availW / bw, availH / bh);
        labelScale = small ? 0.92 : 1;
      } else {
        focus.x = 500; focus.y = 393.6;
        labelScale = Math.max(1, 0.8 / unit) * unit;
      }
      lastZ = 0; lastK = "";
    };

    /* ---- The journey as one continuous glide ----
       The route head travels all five legs without stopping; its speed changes smoothly, never to zero between stops.
       The camera follows a softened copy of the route (so the small loop in Aachen and sharp bends don't jerk it around),
       eases out on the long leg to Mainz and back in near the stops. */
    var samples = [];          // the whole route, every ~4 map units: x, y and distance along the route
    var stopS = [0];           // distance along the route at each of the six stops
    (function () {
      var total = 0;
      legs.forEach(function (path, i) {
        var len = lengths[i], n = Math.max(2, Math.ceil(len / 4));
        for (var k = i === 0 ? 0 : 1; k <= n; k++) {
          var p = path.getPointAtLength(len * k / n);
          samples.push({ x: p.x, y: p.y, s: total + len * k / n });
        }
        total += len;
        stopS.push(total);
      });
    })();
    var Z_NEAR = 2.2, Z_FAR = 1.2, Z_REACH = 150;
    var smooth = (function () {
      var raw = samples.map(function (q) {
        var d = Infinity;
        stopS.forEach(function (s) { d = Math.min(d, Math.abs(q.s - s)); });
        return Math.log(Z_FAR + (Z_NEAR - Z_FAR) / (1 + (d / Z_REACH) * (d / Z_REACH)));
      });
      var blur = function (sigma, pick) {
        return samples.map(function (q) {
          var sum = 0, wsum = 0;
          for (var j = 0; j < samples.length; j++) {
            var u = (samples[j].s - q.s) / sigma;
            if (u < -3 || u > 3) continue;
            var w = Math.exp(-0.5 * u * u);
            sum += w * pick(j); wsum += w;
          }
          return sum / wsum;
        });
      };
      return {
        x: blur(45, function (j) { return samples[j].x; }),
        y: blur(45, function (j) { return samples[j].y; }),
        lz: blur(90, function (j) { return raw[j]; })
      };
    })();
    // Value of a per-sample array at distance s along the route (linear between samples)
    var at = function (arr, s) {
      var lo = 0, hi = samples.length - 1;
      if (s <= 0) return arr[0];
      if (s >= samples[hi].s) return arr[hi];
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (samples[mid].s <= s) lo = mid; else hi = mid; }
      var f = (s - samples[lo].s) / (samples[hi].s - samples[lo].s);
      return arr[lo] + (arr[hi] - arr[lo]) * f;
    };
    var xs = samples.map(function (q) { return q.x; }), ys = samples.map(function (q) { return q.y; });

    // Timing: each stop gets about the same scroll, long legs a little more. Times are in "stop" units.
    var maxLen = Math.max.apply(null, lengths);
    var T_STOP = [1];
    lengths.forEach(function (len, i) { T_STOP.push(T_STOP[i] + 0.8 + 0.5 * Math.sqrt(len / maxLen)); });
    var T5 = T_STOP[5];
    var IN_FROM = 0.1, IN_TO = 1.5, OUT_FROM = T5 - 0.35, OUT_TO = T5 + 1.15, T_END = T5 + 1.3;
    // Cards change halfway between stops, so each card is up while its stop is nearest
    var windows = [0.55];
    for (var c = 0; c < 5; c++) windows.push((T_STOP[c] + T_STOP[c + 1]) / 2);
    windows.push((T5 + OUT_TO) / 2);

    // Distance along the route over time: a monotone cubic through the stops (it never runs backwards or overshoots),
    // starting and ending at rest
    var routeAt = (function (tx, sy) {
      var n = tx.length, h = [], d = [], m = [];
      for (var i = 0; i < n - 1; i++) { h.push(tx[i + 1] - tx[i]); d.push((sy[i + 1] - sy[i]) / h[i]); }
      m[0] = 0; m[n - 1] = 0;
      for (i = 1; i < n - 1; i++) {
        if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
        var w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
      return function (t) {
        if (t <= tx[0]) return sy[0];
        if (t >= tx[n - 1]) return sy[n - 1];
        var k = 0;
        while (t > tx[k + 1]) k++;
        var u = (t - tx[k]) / h[k], u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * sy[k] + (u3 - 2 * u2 + u) * h[k] * m[k] + (-2 * u3 + 3 * u2) * sy[k + 1] + (u3 - u2) * h[k] * m[k + 1];
      };
    })(T_STOP, stopS);
    var ease = function (a, b, t) { var u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * u * (u * (u * 6 - 15) + 10); };

    var routeS = 0, headX = A.x, headY = A.y;
    var place = function (t) {
      routeS = routeAt(t);
      // The moving dot fades in as the first card appears, so it never sits under the opening title
      headIn = ease(0.45, 0.75, t);
      headX = at(xs, routeS); headY = at(ys, routeS);
      var w = Math.min(ease(IN_FROM, IN_TO, t), 1 - ease(OUT_FROM, OUT_TO, t));
      var fx = at(smooth.x, routeS) + 8, fy = at(smooth.y, routeS) - 16, flz = at(smooth.lz, routeS) + Math.log(zoomFit);
      var olz = Math.log(ov.z);
      cam.x = ov.x + (fx - ov.x) * w;
      cam.y = ov.y + (fy - ov.y) * w;
      cam.z = Math.exp(olz + (flz - olz) * w);
    };

    // Per frame only the camera, the route and the head move. Line widths and labels follow the zoom,
    // which makes the browser restyle and re-lay-out the whole map, so they are refreshed only when the zoom has moved by 1% (too little to see).
    var lastZ = 0, lastK = "", drawn = [-1, -1, -1, -1, -1], headIn = 0, headShown = "";
    var render = function () {
      var z = cam.z;
      camera.setAttribute("transform", "translate(" + (focus.x - cam.x * z).toFixed(2) + " " + (focus.y - cam.y * z).toFixed(2) + ") scale(" + z.toFixed(4) + ")");
      if (!lastZ || Math.abs(Math.log(z / lastZ)) > 0.01) {
        lastZ = z;
        var px = z * unit;
        svg.style.setProperty("--z", px.toFixed(4));
        svg.classList.toggle("is-far", px < 1);
        svg.classList.toggle("is-farther", px < 0.5);
        if (rough) rough.setAttribute("scale", (1.8 / z).toFixed(3));
        if (cinema && scaleBar) {
          var pxPerKm = UNITS_PER_KM * px;
          var nice = [1, 2, 5, 10, 20, 25, 50, 100], km = nice[0];
          for (var n = 0; n < nice.length; n++) { if (nice[n] * pxPerKm <= 150) km = nice[n]; }
          scaleBar.style.width = Math.round(km * pxPerKm) + "px";
          scaleLabel.textContent = km + " km";
        }
        var k = (labelScale / unit / z).toFixed(4);
        if (k !== lastK) {
          lastK = k;
          labels.forEach(function (l) { l.setAttribute("transform", "translate(" + l.getAttribute("data-x") + " " + l.getAttribute("data-y") + ") scale(" + k + ")"); });
        }
      }
      if (!cinema) return;
      legs.forEach(function (path, i) {
        var v = Math.min(1, Math.max(0, (routeS - stopS[i]) / lengths[i]));
        var off = (lengths[i] * (1 - v)).toFixed(1);
        if (off !== drawn[i]) { drawn[i] = off; path.style.strokeDashoffset = off; }
      });
      head.setAttribute("cx", headX.toFixed(1));
      head.setAttribute("cy", headY.toFixed(1));
      var ho = headIn.toFixed(2);
      if (ho !== headShown) { headShown = ho; head.style.opacity = ho; }
    };

    var postcards = { aachen: $("[data-postcard='aachen']", story), mainz: $("[data-postcard='mainz']", story) };
    var lastIndex = null;
    var setState = function (t) {
      var index = -1;
      for (var i = 0; i < windows.length; i++) if (t >= windows[i]) index = i;
      marks.forEach(function (m, i) { m.classList.toggle("is-reached", routeS >= stopS[i] - 0.5 && t >= T_STOP[i] - 0.05); });
      cityEls.aachen.classList.toggle("is-on", t >= T_STOP[0] - 0.05);
      cityEls.mainz.classList.toggle("is-on", routeS >= stopS[2] - 0.5);
      cityEls.frankfurt.classList.toggle("is-on", routeS >= stopS[3] - 0.5);
      cityEls.taunusstein.classList.toggle("is-on", routeS >= stopS[4] - 0.5);
      if (index === lastIndex) return;
      lastIndex = index;
      intro.classList.toggle("is-current", index === -1);
      intro.classList.toggle("is-past", index > -1);
      chapters.forEach(function (c, i) {
        c.classList.toggle("is-current", i === index);
        c.classList.toggle("is-past", i < index);
      });
      outro.classList.toggle("is-current", index === 6);
      if (cinema) {
        if (postcards.aachen) postcards.aachen.classList.toggle("is-shown", index === 0 || index === 1);
        if (postcards.mainz) postcards.mainz.classList.toggle("is-shown", index === 2 || index === 5);
      }
      marks.forEach(function (m, i) { m.classList.toggle("is-active", i === index); });
    };

    mm.add({
      cinema: "(min-height: 560px)",
      still: "(max-height: 559.99px)"
    }, function (ctx) {
      if (!ctx.conditions.cinema) {
        // Short screens: the whole map with the full route drawn, no camera moves
        cinema = false;
        legs.forEach(function (p) { p.style.strokeDasharray = ""; p.style.strokeDashoffset = ""; });
        measure();
        cam.x = 500; cam.y = 393.6; cam.z = 1;
        render();
        return;
      }
      cinema = true;
      story.classList.add("is-cinema");
      svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
      svg.classList.add("is-live");
      legs.forEach(function (p, i) { p.style.strokeDasharray = lengths[i].toFixed(1); });
      drawn = [-1, -1, -1, -1, -1]; lastIndex = null; headShown = "";
      measure();

      var clock = { t: 0 };
      var update = function () {
        place(clock.t);
        render();
        setState(clock.t);
        if (bar) bar.style.transform = "scaleX(" + (clock.t / T_END).toFixed(4) + ")";
      };
      var tween = gsap.to(clock, {
        t: T_END, ease: "none", onUpdate: update,
        scrollTrigger: {
          trigger: story,
          start: "top top",
          // About half a screen of scrolling per stop keeps the journey readable without taking over the page
          end: function () { return "+=" + Math.round(window.innerHeight * 4); },
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          onRefresh: function () { measure(); update(); }
        }
      });
      update();

      return function () {
        tween.scrollTrigger.kill();
        tween.kill();
        cinema = false;
        story.classList.remove("is-cinema");
        svg.classList.remove("is-live");
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
        head.style.opacity = "";
        [intro, outro].concat(chapters).forEach(function (c) { c.classList.remove("is-current", "is-past"); });
      };
    });
  }
})();
