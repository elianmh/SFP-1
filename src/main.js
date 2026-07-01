/* ═══════════════════════════════════════════════════════════════
   SOUTH FLORIDA PATIO — V2 JavaScript Engine
   ═══════════════════════════════════════════════════════════════ */

import { initI18n } from './i18n.js';
import { initCart } from './cart.js';
import { initChat } from './chat.js';
import { initSEO } from './seo.js';

initI18n();
// initCart() is handled by DOMContentLoaded inside cart.js or here.

document.addEventListener('DOMContentLoaded', () => {
  /* ─── 1. SEAMLESS DUAL VIDEO LOOP & OVERLAY ─────────────────────────────── */
  const videoA = document.getElementById('video-A');
  const videoB = document.getElementById('video-B');
  const videoOverlay = document.querySelector('.video-overlay');
  const scenes = document.querySelectorAll('.scroll-scene');
  let totalCinematicHeight = 0;

  // Dual Video Loop Engine
  if (videoA && videoB) {
    let activeVideo = videoA;
    let nextVideo = videoB;
    const crossfadeDuration = 1.0; // 1 second crossfade
    let didScheduleNext = false;
    
    // Play both initially but mute them, browser needs user interaction sometimes but muted autoplay works
    videoA.play().catch(e => console.log('Autoplay prevented', e));
    
    function monitorVideo() {
      if (!didScheduleNext && activeVideo.duration > 0 && 
          activeVideo.currentTime >= (activeVideo.duration - crossfadeDuration)) {
        
        didScheduleNext = true;
        nextVideo.currentTime = 0;
        nextVideo.play().catch(e => console.log(e));
        
        // CSS Transition handles the fade via classes
        nextVideo.classList.add('active-video');
        activeVideo.classList.remove('active-video');
        
        // Wait for crossfade to finish, then pause old video
        setTimeout(() => {
          activeVideo.pause();
          // Swap logic
          const temp = activeVideo;
          activeVideo = nextVideo;
          nextVideo = temp;
          didScheduleNext = false;
        }, crossfadeDuration * 1000);
      }
      requestAnimationFrame(monitorVideo);
    }
    requestAnimationFrame(monitorVideo);
  }

  // Cinematic Scroll Overlay calculation
  function calculateCinematicHeight() {
    totalCinematicHeight = 0;
    scenes.forEach(s => totalCinematicHeight += s.offsetHeight);
    updateOverlay();
  }

  function updateOverlay() {
    if (!totalCinematicHeight) return;
    const scrollY = window.scrollY;
    const clampedScroll = Math.max(0, Math.min(scrollY, totalCinematicHeight));
    const progress = totalCinematicHeight > 0 ? clampedScroll / totalCinematicHeight : 0;
    
    if (videoOverlay) {
      const baseOpacity = 0.3;
      const maxOpacity = 0.7;
      videoOverlay.style.background = `rgba(12, 14, 14, ${baseOpacity + (maxOpacity - baseOpacity) * progress})`;
    }
  }

  window.addEventListener('scroll', updateOverlay, { passive: true });
  window.addEventListener('resize', calculateCinematicHeight);
  calculateCinematicHeight();


  /* ─── 2. SCENE CONTENT VISIBILITY ────────────────────────── */
  const sceneObserverOptions = {
    root: null,
    rootMargin: '0px',
    threshold: [0, 0.1, 0.3, 0.6, 1.0]
  };

  const sceneObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      // Scene content visibility
      if (entry.intersectionRatio >= 0.3) {
        entry.target.classList.add('visible');
      } else if (entry.intersectionRatio < 0.1) {
        entry.target.classList.remove('visible');
      }
    });
  }, sceneObserverOptions);

  document.querySelectorAll('.scene-content').forEach(content => {
    sceneObserver.observe(content);
  });

  // Feature cards specific observer (staggered entry)
  const featureObserverOptions = {
    root: null,
    rootMargin: '0px',
    threshold: [0, 0.2]
  };

  const featureObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
        entry.target.classList.add('visible');
      } else if (entry.intersectionRatio === 0) {
        // Optional: remove visible to replay animation when scrolling back up
        entry.target.classList.remove('visible');
      }
    });
  }, featureObserverOptions);

  document.querySelectorAll('.feature-card').forEach(card => {
    featureObserver.observe(card);
  });


  /* ─── 3. HEADER SCROLL EFFECT ────────────────────────────── */
  const header = document.getElementById('site-header');
  
  function updateHeader() {
    if (window.scrollY > 50) {
      header.classList.add('header-scrolled');
    } else {
      header.classList.remove('header-scrolled');
    }
  }
  
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader(); // Init


  /* ─── 4. MOBILE MENU ─────────────────────────────────────── */
  const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
  const mobileMenuOverlay = document.querySelector('.mobile-menu-overlay');
  
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      document.body.classList.toggle('menu-open');
      if (document.body.classList.contains('menu-open')) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    });
  }

  // Close menu on link click
  if (mobileMenuOverlay) {
    const mobileLinks = mobileMenuOverlay.querySelectorAll('.mobile-nav-link');
    mobileLinks.forEach(link => {
      link.addEventListener('click', () => {
        document.body.classList.remove('menu-open');
        document.body.style.overflow = '';
      });
    });
  }


  /* ─── 5. MULTI-STEP CONTACT FORM ─────────────────────────── */
  const contactForm = document.getElementById('contact-form');
  const steps = document.querySelectorAll('.form-step');
  const dots = document.querySelectorAll('.progress-dot');
  let currentStep = 1;

  function goToStep(stepNum) {
    steps.forEach(s => s.classList.remove('active'));
    dots.forEach(d => {
      d.classList.remove('active');
      if (parseInt(d.dataset.step) < stepNum) {
        d.classList.add('completed');
      } else {
        d.classList.remove('completed');
      }
    });

    const targetStep = document.querySelector(`.form-step[data-step="${stepNum}"]`);
    const targetDot = document.querySelector(`.progress-dot[data-step="${stepNum}"]`);
    
    if (targetStep) targetStep.classList.add('active');
    if (targetDot) targetDot.classList.add('active');
    
    currentStep = stepNum;
  }

  // Next buttons
  document.querySelectorAll('.form-next').forEach(btn => {
    btn.addEventListener('click', () => {
      // Basic validation
      const currentStepEl = document.querySelector(`.form-step[data-step="${currentStep}"]`);
      const inputs = currentStepEl.querySelectorAll('input[required]');
      let valid = true;
      
      inputs.forEach(input => {
        if (!input.checkValidity()) {
          input.reportValidity();
          valid = false;
        }
      });
      
      if (valid && currentStep < 3) {
        goToStep(currentStep + 1);
      }
    });
  });

  // Back buttons
  document.querySelectorAll('.form-back').forEach(btn => {
    btn.addEventListener('click', () => {
      if (currentStep > 1) goToStep(currentStep - 1);
    });
  });

  // Budget selector
  const budgetOptions = document.querySelectorAll('.budget-option');
  const budgetInput = document.getElementById('c-budget');
  
  budgetOptions.forEach(opt => {
    opt.addEventListener('click', () => {
      budgetOptions.forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      if (budgetInput) {
        budgetInput.value = opt.dataset.value;
      }
    });
  });

  // Form submission
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const submitBtn = contactForm.querySelector('[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '…'; }

      // Collect all form fields
      const fd = new FormData(contactForm);
      const payload = {
        name:             (fd.get('c-name')     || '').trim(),
        email:            (fd.get('c-email')    || '').trim(),
        phone:            (fd.get('c-phone')    || '').trim(),
        zip_code:         (fd.get('c-zip')      || '').trim(),
        backyard_size:    (fd.get('c-size')     || '').trim(),
        budget_range:     (fd.get('c-budget')   || '').trim(),
        package_interest: (fd.get('c-package')  || '').trim(),
        timeline:         (fd.get('c-timeline') || '').trim(),
        message:          (fd.get('c-message')  || '').trim(),
        language:         document.documentElement.lang || 'en',
        source:           'contact_form',
      };

      try {
        const res = await fetch('/api/inquiries', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed.');
      } catch (err) {
        console.warn('[Form] API error (non-blocking):', err.message);
        // Continue to show success even if API unreachable (graceful degradation)
      } finally {
        if (submitBtn) { submitBtn.disabled = false; }
      }

      // Hide all steps
      steps.forEach(s => s.style.display = 'none');
      document.querySelector('.form-progress').style.display = 'none';

      // Show success
      const successEl = document.getElementById('form-success');
      if (successEl) successEl.style.display = 'block';

      // Reset after 4s
      setTimeout(() => {
        contactForm.reset();
        steps.forEach(s => s.style.display = '');
        document.querySelector('.form-progress').style.display = 'flex';
        if (successEl) successEl.style.display = 'none';

        // Reset budget
        budgetOptions.forEach(o => o.classList.remove('selected'));
        const defaultBudget = document.querySelector('.budget-option[data-value="40k-80k"]');
        if (defaultBudget) defaultBudget.classList.add('selected');
        if (budgetInput) budgetInput.value = '40k-80k';

        goToStep(1);
      }, 4000);
    });
  }


  /* ─── 7. SCROLL REVEAL FOR NORMAL SECTIONS ───────────────── */
  const revealElements = document.querySelectorAll('.section-label, .section-title, .package-card, .highlight-item, .portfolio-item, .contact-card');
  
  const revealOptions = {
    root: null,
    rootMargin: '0px 0px -50px 0px',
    threshold: 0.1
  };

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, revealOptions);

  revealElements.forEach(el => {
    // Make sure they have transition classes applied from CSS initially
    revealObserver.observe(el);
  });

  /* ─── HERO LOGO SPOTLIGHT — water spread + drain ────────────────────────── */
  const logoWrap = document.getElementById('logo-spotlight');
  if (logoWrap) {
    // Display canvas
    const canvas = document.createElement('canvas');
    canvas.className = 'scene-logo-canvas';
    logoWrap.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    // Accumulation mask (offscreen)
    const maskCanvas = document.createElement('canvas');
    const mctx = maskCanvas.getContext('2d');

    const goldImg = new Image();
    goldImg.src = '/logo-hero-gold.png';

    let W = 0, H = 0, fadeRaf = null;
    let prevX = -1, prevY = -1, velX = 0, velY = 0;

    function resize() {
      W = logoWrap.offsetWidth;
      H = logoWrap.offsetHeight;
      canvas.width = maskCanvas.width = W;
      canvas.height = maskCanvas.height = H;
    }
    resize();
    new ResizeObserver(resize).observe(logoWrap);

    // Paint a water-like directional stroke
    function paintWater(x, y) {
      if (prevX >= 0) {
        velX = velX * 0.45 + (x - prevX) * 0.55;
        velY = velY * 0.45 + (y - prevY) * 0.55;
      }
      prevX = x; prevY = y;

      const speed   = Math.sqrt(velX * velX + velY * velY) || 0.5;
      const angle   = Math.atan2(velY, velX);
      const base    = W * 0.08;
      const stretch = Math.min(1 + speed * 0.35, 5); // elongate with speed

      const drops = Math.ceil(5 + speed * 0.6);
      for (let i = 0; i < drops; i++) {
        // Forward spread (wide) vs perpendicular spread (narrow)
        const fwd  = (Math.random() * 2 - 0.4) * base * stretch;
        const side = (Math.random() * 2 - 1)   * base * 0.45;
        const cx = x + Math.cos(angle) * fwd - Math.sin(angle) * side;
        const cy = y + Math.sin(angle) * fwd + Math.cos(angle) * side;
        const r  = base * (0.25 + Math.random() * 0.75);

        const g = mctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0,   'rgba(255,255,255,1)');
        g.addColorStop(0.5 + Math.random() * 0.25, `rgba(255,255,255,${0.35 + Math.random() * 0.45})`);
        g.addColorStop(1,   'rgba(255,255,255,0)');
        mctx.fillStyle = g;
        mctx.beginPath();
        mctx.arc(cx, cy, r, 0, Math.PI * 2);
        mctx.fill();
      }
    }

    function render() {
      if (!goldImg.complete || !W) return;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(goldImg, 0, 0, W, H);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(maskCanvas, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }

    logoWrap.addEventListener('mousemove', (e) => {
      if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = null; }
      canvas.style.opacity = '1';
      const rect = logoWrap.getBoundingClientRect();
      paintWater(e.clientX - rect.left, e.clientY - rect.top);
      render();
    });

    logoWrap.addEventListener('mouseleave', () => {
      prevX = prevY = -1; velX = velY = 0;

      // Snapshot current mask so we can animate it independently
      const snap = document.createElement('canvas');
      snap.width = W; snap.height = H;
      snap.getContext('2d').drawImage(maskCanvas, 0, 0);

      let drip = 0, alpha = 1;

      function drain() {
        drip  += 2.2;          // pixels to slide down per frame
        alpha -= 0.022;        // fade speed
        if (alpha <= 0) {
          canvas.style.opacity = '0';
          ctx.clearRect(0, 0, W, H);
          mctx.clearRect(0, 0, W, H);
          return;
        }
        // Redraw mask sliding downward (escurrido)
        mctx.clearRect(0, 0, W, H);
        mctx.save();
        mctx.globalAlpha = alpha;
        mctx.drawImage(snap, 0, drip);          // main layer sliding down
        mctx.globalAlpha = alpha * 0.25;
        mctx.drawImage(snap, 0, drip * 2.2);    // ghost trail — faster drip
        mctx.restore();
        render();
        fadeRaf = requestAnimationFrame(drain);
      }
      drain();
    });
  }

});
