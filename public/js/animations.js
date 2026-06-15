/* ============================================================
   TupperWare Yacuiba — Animations JS v2.0
   IntersectionObserver scroll-reveal & header effects
   ============================================================ */

(function () {
  'use strict';

  /* ==================== SCROLL REVEAL ==================== */
  function initScrollReveal() {
    const elements = document.querySelectorAll(
      '.reveal, .reveal-left, .reveal-right, .reveal-scale'
    );

    if (!elements.length) return;

    // Respect reduced motion preference
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.forEach(el => el.classList.add('visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target); // animate only once
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -40px 0px'
      }
    );

    elements.forEach(el => observer.observe(el));
  }

  /* ==================== HEADER GLASSMORPHISM ==================== */
  function initHeaderScroll() {
    const header = document.querySelector('.header--transparent');
    if (!header) return;

    let ticking = false;

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (window.scrollY > 60) {
            header.classList.add('scrolled');
          } else {
            header.classList.remove('scrolled');
          }
          ticking = false;
        });
        ticking = true;
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });

    // Set initial state
    onScroll();
  }

  /* ==================== STAGGER CHILDREN REVEAL ==================== */
  function initStaggerReveal() {
    const containers = document.querySelectorAll('.stagger');
    if (!containers.length) return;

    containers.forEach(container => {
      const children = container.children;
      Array.from(children).forEach(child => {
        if (!child.classList.contains('visible')) {
          child.classList.add('reveal');
        }
      });
    });
  }

  /* ==================== SMOOTH ANCHOR SCROLLING ==================== */
  function initSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
          e.preventDefault();
          const headerH = parseInt(
            getComputedStyle(document.documentElement)
              .getPropertyValue('--header-h')
          ) || 72;

          window.scrollTo({
            top: target.offsetTop - headerH,
            behavior: 'smooth'
          });
        }
      });
    });
  }

  /* ==================== INIT ==================== */
  document.addEventListener('DOMContentLoaded', () => {
    initStaggerReveal();
    initScrollReveal();
    initHeaderScroll();
    initSmoothAnchors();
  });
})();
