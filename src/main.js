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


  /* ─── 5. BILINGUAL ENGINE ────────────────────────────────── */
  const translations = {
    en: {
      'hero.cta1': 'Request a Quote',
      'hero.cta2': 'View Packages',
      'packages.label': 'Design Packages',
      'packages.title': 'Choose Your Outdoor Experience',
      'packages.oasis.name': 'Oasis',
      'packages.oasis.desc': 'A clean foundation pergola with marine-grade structure and essential lighting.',
      'packages.oasis.price': 'From $18,500',
      'packages.oasis.cta': 'Select Oasis',
      'packages.escape.name': 'Escape',
      'packages.escape.desc': 'Motorized bioclimatic louvers, integrated lighting, and a teak accent wall.',
      'packages.escape.price': 'From $32,900',
      'packages.escape.cta': 'Select Escape',
      'packages.resort.name': 'Resort',
      'packages.resort.desc': 'Full outdoor kitchen, porcelain deck, and a complete bioclimatic enclosure.',
      'packages.resort.price': 'From $54,000',
      'packages.resort.cta': 'Select Resort',
      'engineering.label': 'Engineering',
      'engineering.title': 'Built to Last in Florida',
      'engineering.marine.name': 'Marine-Grade Aluminum',
      'engineering.marine.desc': 'Resists salt air, humidity, and UV degradation. Engineered for coastal Florida.',
      'engineering.teak.name': 'Teak Wood Accents',
      'engineering.teak.desc': 'Sustainably sourced teak with a warm, natural finish that ages beautifully.',
      'engineering.louvers.name': 'Motorized Louvers',
      'engineering.louvers.desc': 'Bioclimatic rotating louvers controlled with a single touch, rain or shine.',
      'engineering.led.name': 'Integrated LED Lighting',
      'engineering.led.desc': 'Architectural LED lighting built directly into the structure for evening ambiance.',
      'portfolio.label': 'Portfolio',
      'portfolio.title': 'Recent Work',
      'contact.label': 'Get Started',
      'contact.title': "Let's Design Your Outdoor Space",
      'contact.step1.name': 'Name',
      'contact.step1.phone': 'Phone',
      'contact.step1.email': 'Email',
      'contact.step2.zip': 'Property Zip Code',
      'contact.step2.size': 'Backyard Size',
      'contact.step2.budget': 'Budget Range',
      'contact.step3.package': 'Package Interest',
      'contact.step3.timeline': 'Timeline',
      'contact.step3.message': 'Message',
      'contact.next': 'Next',
      'contact.back': 'Back',
      'contact.submit': 'Send Inquiry',
      'contact.success.title': 'Inquiry Sent!',
      'contact.success.text': "We'll be in touch within 24 hours.",
      'popular': 'Popular',
      'footer.copy': '© 2026 South Florida Patio. All rights reserved.'
    },
    es: {
      'hero.cta1': 'Solicitar Cotización',
      'hero.cta2': 'Ver Paquetes',
      'packages.label': 'Paquetes de Diseño',
      'packages.title': 'Elige Tu Experiencia Exterior',
      'packages.oasis.name': 'Oasis',
      'packages.oasis.desc': 'Pérgola de base con estructura de grado marino e iluminación esencial.',
      'packages.oasis.price': 'Desde $18,500',
      'packages.oasis.cta': 'Elegir Oasis',
      'packages.escape.name': 'Escape',
      'packages.escape.desc': 'Lamas bioclimáticas motorizadas, iluminación integrada y pared de teca.',
      'packages.escape.price': 'Desde $32,900',
      'packages.escape.cta': 'Elegir Escape',
      'packages.resort.name': 'Resort',
      'packages.resort.desc': 'Cocina exterior completa, deck de porcelanato y cerramiento bioclimático completo.',
      'packages.resort.price': 'Desde $54,000',
      'packages.resort.cta': 'Elegir Resort',
      'engineering.label': 'Ingeniería',
      'engineering.title': 'Construido Para Durar en Florida',
      'engineering.marine.name': 'Aluminio Grado Marino',
      'engineering.marine.desc': 'Resiste el aire salino, la humedad y la degradación UV.',
      'engineering.teak.name': 'Acentos de Madera Teca',
      'engineering.teak.desc': 'Teca de origen sostenible con acabado natural y cálido.',
      'engineering.louvers.name': 'Lamas Motorizadas',
      'engineering.louvers.desc': 'Lamas bioclimáticas rotativas controladas con un solo toque.',
      'engineering.led.name': 'Iluminación LED Integrada',
      'engineering.led.desc': 'Iluminación LED arquitectónica integrada en la estructura.',
      'portfolio.label': 'Portafolio',
      'portfolio.title': 'Trabajos Recientes',
      'contact.label': 'Comencemos',
      'contact.title': 'Diseñemos Tu Espacio Exterior',
      'contact.step1.name': 'Nombre',
      'contact.step1.phone': 'Teléfono',
      'contact.step1.email': 'Correo',
      'contact.step2.zip': 'Código Postal',
      'contact.step2.size': 'Tamaño del Patio',
      'contact.step2.budget': 'Rango de Presupuesto',
      'contact.step3.package': 'Paquete de Interés',
      'contact.step3.timeline': 'Plazo',
      'contact.step3.message': 'Mensaje',
      'contact.next': 'Siguiente',
      'contact.back': 'Atrás',
      'contact.submit': 'Enviar Consulta',
      'contact.success.title': '¡Consulta Enviada!',
      'contact.success.text': 'Nos pondremos en contacto dentro de 24 horas.',
      'popular': 'Popular',
      'footer.copy': '© 2026 South Florida Patio. Todos los derechos reservados.'
    }
  };

  let currentLang = localStorage.getItem('sfp_lang') || 'en';
  const langToggleBtn = document.querySelector('.lang-toggle');

  function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('sfp_lang', lang);
    
    if (langToggleBtn) {
      langToggleBtn.textContent = lang === 'en' ? 'ES' : 'EN';
    }

    const dict = translations[lang];
    if (!dict) return;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.placeholder = dict[key];
        } else {
          el.textContent = dict[key];
        }
      }
    });
    
    document.documentElement.lang = lang;
  }

  if (langToggleBtn) {
    langToggleBtn.addEventListener('click', () => {
      setLanguage(currentLang === 'en' ? 'es' : 'en');
    });
  }

  // Init lang
  setLanguage(currentLang);


  /* ─── 6. MULTI-STEP CONTACT FORM ─────────────────────────── */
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
  
});
