/* ============================================================
   South Florida Patio — Main Application
   Dark-luxury digital showroom for bioclimatic pergola company
   ============================================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gsap } from 'gsap';

/* ============================================================
   MODULE 1: BILINGUAL ENGINE
   ============================================================ */

const translations = {
  en: {
    'hero.badge': 'Bioclimatic Architecture · Est. Florida',
    'hero.title': 'Outdoor Living, Engineered for the Florida Sun',
    'hero.subtitle': 'Marine-grade aluminum, motorized louvers, and architectural precision — we design and build outdoor living spaces that perform as beautifully as they look.',
    'hero.cta1': 'Request a Quote',
    'hero.cta2': 'View Portfolio',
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
    'transformation.label': 'Transformations',
    'transformation.title': 'From Empty Patio to Architectural Masterpiece',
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
    'testimonial.label': 'Client Story',
    'testimonial.quote': '"They turned a flat concrete slab into the best room in our house — we live out there now, rain or shine."',
    'testimonial.attribution': '— Ronald H., Pinecrest, FL',
    'newsletter.label': 'Stay In The Loop',
    'newsletter.title': 'Get Design Ideas & Offers',
    'newsletter.placeholder': 'Your email address',
    'newsletter.cta': 'Subscribe',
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
    'contact.success.text': "We'll be in touch within 24 hours to discuss your project.",
    'popular': 'Popular',
    'footer.copy': '© 2026 South Florida Patio. All rights reserved.'
  },
  es: {
    'hero.badge': 'Arquitectura Bioclimática · Est. Florida',
    'hero.title': 'Vida al Aire Libre, Diseñada para el Sol de Florida',
    'hero.subtitle': 'Aluminio de grado marino, lamas motorizadas y precisión arquitectónica — diseñamos y construimos espacios exteriores que funcionan tan bien como lucen.',
    'hero.cta1': 'Solicitar Cotización',
    'hero.cta2': 'Ver Portafolio',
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
    'transformation.label': 'Transformaciones',
    'transformation.title': 'De Patio Vacío a Obra Maestra Arquitectónica',
    'engineering.label': 'Ingeniería',
    'engineering.title': 'Construido Para Durar en Florida',
    'engineering.marine.name': 'Aluminio Grado Marino',
    'engineering.marine.desc': 'Resiste el aire salino, la humedad y la degradación UV. Diseñado para la costa de Florida.',
    'engineering.teak.name': 'Acentos de Madera Teca',
    'engineering.teak.desc': 'Teca de origen sostenible con acabado natural y cálido que envejece bellamente.',
    'engineering.louvers.name': 'Lamas Motorizadas',
    'engineering.louvers.desc': 'Lamas bioclimáticas rotativas controladas con un solo toque, llueva o truene.',
    'engineering.led.name': 'Iluminación LED Integrada',
    'engineering.led.desc': 'Iluminación LED arquitectónica integrada directamente en la estructura.',
    'portfolio.label': 'Portafolio',
    'portfolio.title': 'Trabajos Recientes',
    'testimonial.label': 'Historia de Cliente',
    'testimonial.quote': '"Convirtieron una losa de concreto vacía en la mejor habitación de nuestra casa — ahora vivimos ahí, llueva o haga sol."',
    'testimonial.attribution': '— Ronald H., Pinecrest, FL',
    'newsletter.label': 'Mantente Informado',
    'newsletter.title': 'Recibe Ideas de Diseño y Ofertas',
    'newsletter.placeholder': 'Tu correo electrónico',
    'newsletter.cta': 'Suscribirse',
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
    'contact.success.text': 'Nos pondremos en contacto dentro de 24 horas para discutir tu proyecto.',
    'popular': 'Popular',
    'footer.copy': '© 2026 South Florida Patio. Todos los derechos reservados.'
  }
};

let currentLang = localStorage.getItem('sfp-lang') || 'en';

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('sfp-lang', lang);
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang] && translations[lang][key]) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.placeholder = translations[lang][key];
      } else {
        el.textContent = translations[lang][key];
      }
    }
  });
  // Update lang toggle button text
  const toggleBtn = document.querySelector('.lang-toggle');
  if (toggleBtn) toggleBtn.textContent = lang === 'en' ? 'ES' : 'EN';
}

// Bind language toggle
const langToggleBtn = document.querySelector('.lang-toggle');
if (langToggleBtn) {
  langToggleBtn.addEventListener('click', () => {
    setLanguage(currentLang === 'en' ? 'es' : 'en');
  });
}

// Initialize language on load
setLanguage(currentLang);


/* ============================================================
   MODULE 2: THREE.JS 3D CONFIGURATOR
   ============================================================ */

(function initConfigurator() {
  const container = document.getElementById('canvas-container-hero');
  if (!container) return;

  // ---- Scene Setup ----
  const scene = new THREE.Scene();
  scene.background = null; // transparent — CSS handles background

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );
  camera.position.set(12, 9, 14);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // ---- Lights ----
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
  dirLight.position.set(8, 12, 6);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  dirLight.shadow.camera.left = -10;
  dirLight.shadow.camera.right = 10;
  dirLight.shadow.camera.top = 10;
  dirLight.shadow.camera.bottom = -10;
  dirLight.shadow.bias = -0.001;
  scene.add(dirLight);

  const fillLight = new THREE.DirectionalLight(0xfff2e0, 0.35);
  fillLight.position.set(-6, 4, -6);
  scene.add(fillLight);

  // ---- OrbitControls ----
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minDistance = 3;
  controls.maxDistance = 20;
  controls.target.set(0, 1.5, 0);
  controls.update();

  // ---- State ----
  const modelGroup = new THREE.Group();
  scene.add(modelGroup);

  let louverPivots = [];
  let ledMeshes = [];
  let allStructuralMeshes = [];
  let teakWallMesh = null;
  let ledPointLights = [];
  let ledsOn = false;
  let isMobile = window.innerWidth <= 900;

  // Auto-rotation state
  let autoRotate = true;
  let idleTimer = null;
  const IDLE_DELAY = 6000;

  function resetIdleTimer() {
    autoRotate = false;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { autoRotate = true; }, IDLE_DELAY);
  }

  controls.addEventListener('start', resetIdleTimer);
  container.addEventListener('pointerdown', resetIdleTimer);

  // ---- Procedural surface-detail maps (brushed metal, wood grain) ----
  // Flat MeshStandardMaterial colors with no map/bumpMap read as plastic-y
  // and flat under direct light. These give the aluminum a brushed-metal
  // anisotropic streak and the teak a real grain, via grayscale bump maps
  // (cheaper than true normal maps, plenty convincing at this scale).
  function createBrushedMetalBumpMap() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const shade = 128 + Math.round((Math.random() - 0.5) * 22);
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + (Math.random() - 0.5) * 1.5);
      ctx.lineTo(size, y + (Math.random() - 0.5) * 1.5);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 6);
    return texture;
  }

  function createWoodColorMap() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8B5E3C';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      const offset = Math.sin(y * 0.04) * 8 + Math.sin(y * 0.11) * 3 + (Math.random() - 0.5) * 2;
      ctx.strokeStyle = `rgba(74, 44, 24, ${0.12 + Math.random() * 0.18})`;
      ctx.lineWidth = 1 + Math.random();
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.quadraticCurveTo(size / 2 + offset * 4, y + offset, size + 20, y);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 3);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function createWoodBumpMap() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      const offset = Math.sin(y * 0.04) * 8 + Math.sin(y * 0.11) * 3;
      const shade = 128 + Math.round((Math.random() - 0.5) * 40);
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.lineWidth = 1 + Math.random();
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.quadraticCurveTo(size / 2 + offset * 4, y + offset, size + 20, y);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 3);
    return texture;
  }

  const brushedMetalBump = createBrushedMetalBumpMap();
  const woodColorMap = createWoodColorMap();
  const woodBumpMap = createWoodBumpMap();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  [brushedMetalBump, woodColorMap, woodBumpMap].forEach((tex) => { tex.anisotropy = maxAniso; });

  // ---- Materials ----
  const materials = {
    charcoal: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3, metalness: 0.9, bumpMap: brushedMetalBump, bumpScale: 0.012 }),
    bronze:   new THREE.MeshStandardMaterial({ color: 0x8B6914, roughness: 0.4, metalness: 0.85, bumpMap: brushedMetalBump, bumpScale: 0.012 }),
    white:    new THREE.MeshStandardMaterial({ color: 0xe8e5e0, roughness: 0.5, metalness: 0.7, bumpMap: brushedMetalBump, bumpScale: 0.008 }),
    teak:     new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodColorMap, bumpMap: woodBumpMap, bumpScale: 0.02, roughness: 0.65, metalness: 0.05 }),
    floor:    new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.1 }),
    ledOff:   new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5 }),
    ledOn:    new THREE.MeshStandardMaterial({ color: 0xffb74d, emissive: 0xffb74d, emissiveIntensity: 2.0 })
  };

  let currentStructuralMaterial = materials.charcoal;

  // ---- Procedural Tile Texture ----
  function createTileTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base cream color
    ctx.fillStyle = '#e8e0d4';
    ctx.fillRect(0, 0, size, size);

    const tileSize = size / 4;
    const groutWidth = 3;

    // Draw subtle tile variation and grout lines
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * tileSize;
        const y = row * tileSize;

        // Slight variation per tile
        const brightness = 224 + Math.floor(Math.random() * 12) - 6;
        ctx.fillStyle = `rgb(${brightness}, ${brightness - 6}, ${brightness - 14})`;
        ctx.fillRect(
          x + groutWidth,
          y + groutWidth,
          tileSize - groutWidth * 2,
          tileSize - groutWidth * 2
        );

        // Subtle veining (marble-like)
        ctx.strokeStyle = `rgba(200, 190, 178, ${0.15 + Math.random() * 0.1})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        const startX = x + groutWidth + Math.random() * (tileSize - groutWidth * 2);
        const startY = y + groutWidth + Math.random() * (tileSize - groutWidth * 2);
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(
          startX + Math.random() * 60 - 30, startY + Math.random() * 40,
          startX + Math.random() * 60, startY + Math.random() * 60,
          startX + Math.random() * 80 - 20, startY + Math.random() * 80
        );
        ctx.stroke();
      }
    }

    // Grout lines
    ctx.fillStyle = '#b8ae9e';
    for (let i = 0; i <= 4; i++) {
      ctx.fillRect(0, i * tileSize - groutWidth / 2, size, groutWidth);
      ctx.fillRect(i * tileSize - groutWidth / 2, 0, groutWidth, size);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  // Apply tile texture to floor material
  materials.floor.map = createTileTexture();
  materials.floor.map.anisotropy = maxAniso;
  materials.floor.needsUpdate = true;

  // ---- Build Procedural Pergola ----
  function buildProceduralPergola() {
    const pergolaGroup = new THREE.Group();

    // Dimensions
    const W = 6;     // width (X)
    const D = 4;     // depth (Z)
    const H = 3;     // height (Y)
    const postThickness = 0.15;
    const beamThickness = 0.15;

    // Corners: front-left, front-right, back-left, back-right
    const corners = [
      [-W / 2, 0, D / 2],
      [ W / 2, 0, D / 2],
      [-W / 2, 0, -D / 2],
      [ W / 2, 0, -D / 2]
    ];

    // 4 Posts
    corners.forEach(([cx, , cz]) => {
      const postGeo = new THREE.BoxGeometry(postThickness, H, postThickness);
      const post = new THREE.Mesh(postGeo, currentStructuralMaterial);
      post.position.set(cx, H / 2, cz);
      post.castShadow = true;
      post.receiveShadow = true;
      pergolaGroup.add(post);
      allStructuralMeshes.push(post);
    });

    // 4 Beams (top edges connecting posts)
    const beamDefs = [
      // Front beam (along X at front)
      { size: [W + postThickness, beamThickness, beamThickness], pos: [0, H, D / 2] },
      // Back beam
      { size: [W + postThickness, beamThickness, beamThickness], pos: [0, H, -D / 2] },
      // Left beam (along Z at left)
      { size: [beamThickness, beamThickness, D + postThickness], pos: [-W / 2, H, 0] },
      // Right beam
      { size: [beamThickness, beamThickness, D + postThickness], pos: [W / 2, H, 0] }
    ];

    beamDefs.forEach(({ size, pos }) => {
      const beamGeo = new THREE.BoxGeometry(...size);
      const beam = new THREE.Mesh(beamGeo, currentStructuralMaterial);
      beam.position.set(...pos);
      beam.castShadow = true;
      beam.receiveShadow = true;
      pergolaGroup.add(beam);
      allStructuralMeshes.push(beam);
    });

    // 8 Louver Slats with pivots
    const louverCount = 8;
    const louverWidth = W - 0.3;
    const louverThickness = 0.04;
    const louverDepth = 0.3;
    const spacing = D / (louverCount + 1);

    for (let i = 0; i < louverCount; i++) {
      const pivot = new THREE.Group();
      const z = D / 2 - spacing * (i + 1);
      pivot.position.set(0, H + louverThickness / 2, z);

      const louverGeo = new THREE.BoxGeometry(louverWidth, louverThickness, louverDepth);
      const louver = new THREE.Mesh(louverGeo, currentStructuralMaterial);
      louver.castShadow = true;
      louver.receiveShadow = true;
      pivot.add(louver);
      pergolaGroup.add(pivot);
      louverPivots.push(pivot);
      allStructuralMeshes.push(louver);
    }

    // Floor Plane
    const floorGeo = new THREE.PlaneGeometry(8, 8);
    const floor = new THREE.Mesh(floorGeo, materials.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    pergolaGroup.add(floor);

    // 4 LED Strips (under beams)
    const ledStripDefs = [
      { size: [W - 0.4, 0.03, 0.06], pos: [0, H - beamThickness - 0.02, D / 2 - 0.1] },
      { size: [W - 0.4, 0.03, 0.06], pos: [0, H - beamThickness - 0.02, -D / 2 + 0.1] },
      { size: [0.06, 0.03, D - 0.4], pos: [-W / 2 + 0.1, H - beamThickness - 0.02, 0] },
      { size: [0.06, 0.03, D - 0.4], pos: [W / 2 - 0.1, H - beamThickness - 0.02, 0] }
    ];

    ledStripDefs.forEach(({ size, pos }) => {
      const ledGeo = new THREE.BoxGeometry(...size);
      const led = new THREE.Mesh(ledGeo, materials.ledOff);
      led.position.set(...pos);
      pergolaGroup.add(led);
      ledMeshes.push(led);
    });

    // Teak Accent Wall (back wall, initially hidden)
    const teakGeo = new THREE.BoxGeometry(0.08, 2.5, 3.8);
    teakWallMesh = new THREE.Mesh(teakGeo, materials.teak);
    teakWallMesh.position.set(-W / 2 + 0.04, 1.25, 0);
    teakWallMesh.castShadow = true;
    teakWallMesh.receiveShadow = true;
    teakWallMesh.visible = false;
    pergolaGroup.add(teakWallMesh);

    // Center the group slightly above ground
    pergolaGroup.position.set(0, 0, 0);
    return pergolaGroup;
  }

  // ---- Model Loading ----
  function loadModel() {
    const gltfLoader = new GLTFLoader();

    gltfLoader.load(
      '/models/PergolaResort.glb',
      (gltf) => {
        // GLB loaded successfully
        const model = gltf.scene;

        // Compute bounding box, normalize scale
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scaleFactor = 8.5 / maxDim;
        model.scale.setScalar(scaleFactor);

        // Center model
        const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scaleFactor);
        model.position.sub(center);
        model.position.y = 0;

        // Apply shadows
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            allStructuralMeshes.push(child);
          }
        });

        modelGroup.add(model);
        console.log('[SFPatio] GLB model loaded successfully.');
        animateCameraEntrance();
      },
      undefined,
      (error) => {
        // GLB failed — build procedural fallback
        console.warn('[SFPatio] GLB load failed, building procedural pergola:', error.message || error);
        const procedural = buildProceduralPergola();
        modelGroup.add(procedural);
        animateCameraEntrance();
      }
    );
  }

  // ---- Camera Entrance Animation ----
  function animateCameraEntrance() {
    gsap.to(camera.position, {
      x: 6.8,
      y: 2.1,
      z: 5.5,
      duration: 2.2,
      ease: 'power3.inOut',
      onUpdate: () => controls.update()
    });

    // Adjust for mobile
    if (isMobile) {
      gsap.to(camera.position, {
        x: 5,
        y: 3,
        z: 7,
        duration: 2.2,
        ease: 'power3.inOut',
        onUpdate: () => controls.update()
      });
    }
  }

  // ---- Interactive Controls ----

  // 1. Color Swatches
  const swatches = document.querySelectorAll('.swatch');
  swatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      swatches.forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      const colorName = swatch.getAttribute('data-color');
      const newMat = materials[colorName];
      if (!newMat) return;
      currentStructuralMaterial = newMat;
      allStructuralMeshes.forEach(mesh => {
        if (mesh.material !== materials.teak &&
            mesh.material !== materials.floor &&
            mesh.material !== materials.ledOff &&
            mesh.material !== materials.ledOn) {
          mesh.material = newMat;
        }
      });
    });
  });

  // 2. Louver Angle Slider
  const louverSlider = document.querySelector('#louver-angle');
  const louverValue = document.querySelector('.range-value');
  if (louverSlider) {
    louverSlider.addEventListener('input', () => {
      const deg = parseFloat(louverSlider.value);
      const rad = THREE.MathUtils.degToRad(deg);
      louverPivots.forEach(pivot => {
        gsap.to(pivot.rotation, {
          x: rad,
          duration: 0.4,
          ease: 'power2.out'
        });
      });
      if (louverValue) louverValue.textContent = `${Math.round(deg)}°`;
    });
  }

  // 3. LED Toggle
  const ledToggle = document.querySelector('#led-toggle');
  if (ledToggle) {
    ledToggle.addEventListener('click', () => {
      ledsOn = !ledsOn;
      ledToggle.classList.toggle('active', ledsOn);

      if (ledsOn) {
        // Turn on LEDs
        ledMeshes.forEach(led => { led.material = materials.ledOn; });

        // Add warm point lights under beams
        if (ledPointLights.length === 0) {
          const lightPositions = [
            [0, 2.7, 1.8],
            [0, 2.7, -1.8],
            [-2.5, 2.7, 0],
            [2.5, 2.7, 0]
          ];
          lightPositions.forEach(pos => {
            const pl = new THREE.PointLight(0xffb74d, 0.8, 8);
            pl.position.set(...pos);
            modelGroup.add(pl);
            ledPointLights.push(pl);
          });
        } else {
          ledPointLights.forEach(pl => { pl.visible = true; });
        }

        // Darken ambient slightly for mood
        gsap.to(ambientLight, { intensity: 0.3, duration: 0.6 });
      } else {
        // Turn off LEDs
        ledMeshes.forEach(led => { led.material = materials.ledOff; });
        ledPointLights.forEach(pl => { pl.visible = false; });
        gsap.to(ambientLight, { intensity: 0.55, duration: 0.6 });
      }
    });
  }

  // 4. Teak Wall Toggle
  const teakToggle = document.querySelector('#teak-toggle');
  if (teakToggle) {
    teakToggle.addEventListener('click', () => {
      const isActive = teakToggle.classList.toggle('active');
      if (teakWallMesh) {
        if (isActive) {
          teakWallMesh.visible = true;
          teakWallMesh.scale.set(0.01, 0.01, 0.01);
          gsap.to(teakWallMesh.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(1.4)' });
        } else {
          gsap.to(teakWallMesh.scale, {
            x: 0.01, y: 0.01, z: 0.01,
            duration: 0.3,
            ease: 'power2.in',
            onComplete: () => { teakWallMesh.visible = false; }
          });
        }
      }
    });
  }

  // ---- Resize Handler ----
  function onResize() {
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    isMobile = window.innerWidth <= 900;

    // Slight model repositioning for mobile
    if (isMobile) {
      modelGroup.position.set(0, -0.3, 0);
    } else {
      modelGroup.position.set(0, 0, 0);
    }
  }
  window.addEventListener('resize', onResize);

  // ---- Animation Loop ----
  function animate() {
    requestAnimationFrame(animate);

    // Auto-rotate when idle
    if (autoRotate) {
      modelGroup.rotation.y += 0.002;
    }

    controls.update();
    renderer.render(scene, camera);
  }

  // Initialize
  loadModel();
  animate();
})();


/* ============================================================
   MODULE 3: GSAP PAGE ENTRANCE ANIMATIONS
   ============================================================ */

window.addEventListener('load', () => {
  // Fade out page loader
  const loader = document.getElementById('page-loader');
  if (loader) {
    gsap.to(loader, {
      opacity: 0,
      duration: 0.5,
      delay: 0.5,
      onComplete: () => { loader.classList.add('loaded'); }
    });
  }

  // Master entrance timeline
  const tl = gsap.timeline({ delay: 0.8 });

  // Announcement bar
  tl.to('.announcement-bar', {
    y: 0,
    opacity: 1,
    duration: 0.5,
    ease: 'power2.out'
  });

  // Site header
  tl.to('.site-header', {
    y: 0,
    opacity: 1,
    duration: 0.5,
    ease: 'power2.out'
  }, '-=0.3');

  // Logo & nav links stagger
  tl.from('.logo', {
    y: -20,
    opacity: 0,
    duration: 0.4,
    ease: 'power2.out'
  }, '-=0.2');

  tl.from('.nav-link', {
    y: -20,
    opacity: 0,
    duration: 0.4,
    stagger: 0.08,
    ease: 'power2.out'
  }, '-=0.2');

  // Header CTA buttons
  tl.from('.header-cta, .btn-gold', {
    y: -20,
    opacity: 0,
    duration: 0.5,
    ease: 'back.out(1.4)'
  }, '-=0.1');

  // Hero content
  tl.from('.hero-badge', {
    y: 40,
    opacity: 0,
    duration: 0.6,
    ease: 'power2.out'
  }, '-=0.2');

  tl.from('.hero-title', {
    y: 40,
    opacity: 0,
    duration: 0.6,
    ease: 'power2.out'
  }, '-=0.4');

  tl.from('.hero-subtitle', {
    y: 40,
    opacity: 0,
    duration: 0.6,
    ease: 'power2.out'
  }, '-=0.4');

  // Hero action buttons
  tl.from('.hero-actions .btn', {
    y: 30,
    opacity: 0,
    duration: 0.5,
    stagger: 0.12,
    ease: 'back.out(1.4)'
  }, '-=0.3');

  // 3D Canvas container
  tl.from('#canvas-container-hero', {
    scale: 0.95,
    opacity: 0,
    duration: 0.8,
    ease: 'power2.out'
  }, '-=0.4');

  // Configurator panel
  tl.from('.configurator-panel', {
    y: 20,
    opacity: 0,
    duration: 0.5,
    ease: 'power2.out'
  }, '-=0.3');
});


/* ============================================================
   MODULE 4: SCROLL REVEAL ANIMATIONS
   ============================================================ */

(function initScrollReveals() {
  const revealSelectors = [
    '.section-label',
    '.section-title',
    '.section-copy',
    '.package-card',
    '.highlight-item',
    '.portfolio-item',
    '.contact-card',
    '.client-quote',
    '.before-after-slider'
  ].join(', ');

  const revealElements = document.querySelectorAll(revealSelectors);

  // Set initial hidden state
  revealElements.forEach(el => {
    gsap.set(el, { opacity: 0, y: 30 });
  });

  // Create observer
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        gsap.to(entry.target, {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: 'power2.out'
        });
        observer.unobserve(entry.target); // only animate once
      }
    });
  }, { threshold: 0.15 });

  revealElements.forEach(el => observer.observe(el));
})();


/* ============================================================
   MODULE 5: BEFORE / AFTER SLIDER
   ============================================================ */

(function initBeforeAfterSlider() {
  const slider = document.getElementById('before-after-slider');
  const range = document.getElementById('before-after-range');
  if (!slider || !range) return;

  const afterClip = slider.querySelector('.ba-after-clip');
  const handle = slider.querySelector('.ba-handle');

  function updateSlider(value) {
    if (afterClip) afterClip.style.width = `${value}%`;
    if (handle) handle.style.left = `${value}%`;
  }

  range.addEventListener('input', () => {
    updateSlider(parseFloat(range.value));
  });

  // Initialize at 50%
  range.value = 50;
  updateSlider(50);
})();


/* ============================================================
   MODULE 6: MULTI-STEP CONTACT FORM
   ============================================================ */

(function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  let currentStep = 1;
  const totalSteps = 3;
  const steps = form.querySelectorAll('.form-step');
  const dots = form.querySelectorAll('.progress-dot');
  const successMsg = form.querySelector('.form-success');

  function goToStep(step) {
    if (step < 1 || step > totalSteps) return;
    currentStep = step;

    // Hide all steps, show target
    steps.forEach((s, i) => {
      s.classList.toggle('active', i + 1 === step);
    });

    // Update progress dots
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i + 1 <= step);
      dot.classList.toggle('completed', i + 1 < step);
    });
  }

  // Validate fields in the current step
  function validateStep(step) {
    const currentStepEl = steps[step - 1];
    if (!currentStepEl) return true;

    const inputs = currentStepEl.querySelectorAll('input[required], select[required], textarea[required]');
    let valid = true;

    inputs.forEach(input => {
      if (!input.value.trim()) {
        input.style.borderColor = '#e74c3c';
        valid = false;
        // Remove error highlight on focus
        input.addEventListener('focus', function handler() {
          input.style.borderColor = '';
          input.removeEventListener('focus', handler);
        });
      } else {
        input.style.borderColor = '';
      }
    });

    return valid;
  }

  // Next buttons
  form.querySelectorAll('.btn-next').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (validateStep(currentStep)) {
        goToStep(currentStep + 1);
      }
    });
  });

  // Back buttons
  form.querySelectorAll('.btn-back').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      goToStep(currentStep - 1);
    });
  });

  // Submit
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateStep(currentStep)) return;

    // Show success
    steps.forEach(s => s.classList.remove('active'));
    if (successMsg) {
      successMsg.classList.add('active');
      gsap.from(successMsg, { scale: 0.9, opacity: 0, duration: 0.5, ease: 'back.out(1.4)' });
    }

    // Reset form after delay
    setTimeout(() => {
      form.reset();
      if (successMsg) successMsg.classList.remove('active');
      goToStep(1);
    }, 4000);
  });

  // Initialize
  goToStep(1);
})();


/* ============================================================
   MODULE 7: MOBILE MENU
   ============================================================ */

(function initMobileMenu() {
  const menuBtn = document.querySelector('.mobile-menu-btn');
  const overlay = document.querySelector('.mobile-menu-overlay');
  if (!menuBtn) return;

  menuBtn.addEventListener('click', () => {
    document.body.classList.toggle('menu-open');
    document.body.style.overflow = document.body.classList.contains('menu-open') ? 'hidden' : '';
  });

  // Close menu on link click and smooth scroll
  if (overlay) {
    overlay.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', (e) => {
        document.body.classList.remove('menu-open');
        document.body.style.overflow = '';

        // Smooth scroll to target section
        const href = link.getAttribute('href');
        if (href && href.startsWith('#')) {
          e.preventDefault();
          const target = document.querySelector(href);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    });
  }
})();


/* ============================================================
   MODULE 8: HEADER SCROLL BEHAVIOR
   ============================================================ */

(function initHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        if (window.scrollY > 50) {
          header.classList.add('header-scrolled');
        } else {
          header.classList.remove('header-scrolled');
        }
        ticking = false;
      });
      ticking = true;
    }
  });
})();


/* ============================================================
   MODULE 9: NEWSLETTER FORM
   ============================================================ */

(function initNewsletter() {
  const form = document.querySelector('.newsletter-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const btn = form.querySelector('button[type="submit"], .newsletter-btn');
    const originalText = btn ? btn.textContent : '';

    if (btn) {
      btn.textContent = '✓ Subscribed!';
      btn.disabled = true;
      btn.style.opacity = '0.7';
    }

    setTimeout(() => {
      form.reset();
      if (btn) {
        btn.textContent = originalText;
        btn.disabled = false;
        btn.style.opacity = '';
      }
    }, 3000);
  });
})();
