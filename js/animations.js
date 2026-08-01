/**
 * animations.js — GitInsight animation engine
 * -------------------------------------------------------
 * Original implementation. Technique only (sticky-scroll fade,
 * pointer parallax, smoothed rAF loop, scroll-triggered reveal,
 * floating drift) is inspired by the supplied reference; no
 * visuals, layout, copy, or assets are reused.
 */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- small math helpers ---------- */
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, v) => {
    const x = clamp((v - e0) / (e1 - e0));
    return x * x * (3 - 2 * x);
  };

  /* ---------- state ---------- */
  let targetMouseX = 0, targetMouseY = 0, mouseX = 0, mouseY = 0;
  let targetScroll = 0, smoothScroll = 0, initialized = false, rafPending = false;

  const cinema = document.getElementById("cinema");
  const heroTitle = document.querySelector(".hero-title");
  const heroEyebrow = document.querySelector(".hero-eyebrow");
  const heroSubtitle = document.querySelector(".hero-subtitle");
  const searchConsole = document.querySelector(".search-console");
  const floatCards = document.querySelectorAll(".float-card");
  const root = document.documentElement;

  function getScrollDistance() {
    if (!cinema) return 0;
    const rect = cinema.getBoundingClientRect();
    const max = cinema.offsetHeight - window.innerHeight;
    return clamp(-rect.top, 0, Math.max(max, 1));
  }

  function requestTick() {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(update);
    }
  }

  function update() {
    rafPending = false;
    targetScroll = getScrollDistance();

    if (!initialized || reduceMotion.matches) {
      smoothScroll = targetScroll;
      initialized = true;
    } else {
      smoothScroll = lerp(smoothScroll, targetScroll, 0.14);
    }
    if (Math.abs(smoothScroll - targetScroll) < 0.08) smoothScroll = targetScroll;

    mouseX = lerp(mouseX, targetMouseX, 0.12);
    mouseY = lerp(mouseY, targetMouseY, 0.12);

    // hero fades/rises out over the first ~70% of the sticky stage
    const heroExit = smoothstep(0, (cinema ? cinema.offsetHeight - window.innerHeight : 400) * 0.7, smoothScroll);
    const heroY = heroExit * -90;
    const heroScale = 1 - heroExit * 0.06;
    const heroOpacity = 1 - heroExit;

    root.style.setProperty("--hero-y", `${heroY.toFixed(2)}px`);
    root.style.setProperty("--hero-scale", heroScale.toFixed(4));
    root.style.setProperty("--hero-opacity", heroOpacity.toFixed(4));

    if (searchConsole) searchConsole.style.pointerEvents = heroOpacity < 0.15 ? "none" : "auto";

    // pointer parallax on floating cards, depth-scaled
    if (!reduceMotion.matches) {
      floatCards.forEach((card) => {
        const depth = parseFloat(getComputedStyle(card).getPropertyValue("--depth")) || 1;
        const tx = mouseX * 26 * depth;
        const ty = mouseY * 18 * depth;
        card.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      });
      if (heroTitle) heroTitle.style.filter = `none`;
    }

    const stillMoving =
      Math.abs(smoothScroll - targetScroll) > 0.08 ||
      Math.abs(mouseX - targetMouseX) > 0.001 ||
      Math.abs(mouseY - targetMouseY) > 0.001;

    if (stillMoving) requestTick();
  }

  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", requestTick);
  window.addEventListener(
    "pointermove",
    (e) => {
      targetMouseX = e.clientX / window.innerWidth - 0.5;
      targetMouseY = e.clientY / window.innerHeight - 0.5;
      requestTick();
    },
    { passive: true }
  );

  /* ---------- scroll-triggered section reveal ---------- */
  const revealTargets = document.querySelectorAll(".reveal-section");
  const staggerTargets = document.querySelectorAll(".repo-card, .chart-card, .ai-col, .health-row");

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          sectionObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );
  revealTargets.forEach((el) => sectionObserver.observe(el));

  // Watches for dynamically-inserted cards (repo cards, chart cards, etc.)
  // and staggers their entrance once they scroll into view.
  window.GitInsightRevealNewCards = function (selector) {
    const els = document.querySelectorAll(selector);
    els.forEach((el, i) => {
      setTimeout(() => el.classList.add("is-in"), i * 70);
    });
  };

  const cardObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          cardObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  window.GitInsightObserveCard = (el) => cardObserver.observe(el);
  staggerTargets.forEach((el) => cardObserver.observe(el));

  /* ---------- ambient commit-graph canvas background ---------- */
  const canvas = document.getElementById("commit-graph");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let nodes = [];
    let w, h;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      const count = Math.max(24, Math.floor((w * h) / 60000));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.15,
        r: Math.random() * 1.6 + 0.6,
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(88,166,255,0.55)";
      ctx.strokeStyle = "rgba(88,166,255,0.10)";

      nodes.forEach((n) => {
        n.x += n.vx + mouseX * 0.06;
        n.y += n.vy + mouseY * 0.06;
        if (n.x < 0) n.x = w;
        if (n.x > w) n.x = 0;
        if (n.y < 0) n.y = h;
        if (n.y > h) n.y = 0;
      });

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 140) {
            ctx.globalAlpha = 1 - dist / 140;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      nodes.forEach((n) => {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!reduceMotion.matches) requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    if (!reduceMotion.matches) requestAnimationFrame(draw);
    else draw();
  }

  requestTick();
})();
