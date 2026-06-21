/**
 * Hero 3D Viewer — visor 3D interactivo embebible
 * --------------------------------------------------
 * Carga un modelo FBX (pérgola/estructura) dentro de cualquier
 * contenedor (ej. el hero de una landing page), con orbit controls,
 * auto-rotación, iluminación premium y sombra de contacto.
 *
 * No requiere build step: importa Three.js y sus addons desde CDN,
 * así que se puede usar con un simple <script type="module">.
 *
 * Uso rápido (auto-init por atributos data-*):
 *   <div data-hero-viewer
 *        data-model="models/Main 2.fbx"
 *        data-model-fallback="models/Main.fbx"
 *        style="width:100%;height:600px;"></div>
 *   <script type="module" src="./hero-viewer.js"></script>
 *
 * Uso programático:
 *   import { mountHeroViewer } from './hero-viewer.js';
 *   const viewer = mountHeroViewer('#mi-hero-3d', {
 *     modelUrl: 'models/Main 2.fbx',
 *     fallbackModelUrl: 'models/Main.fbx',
 *     autoRotate: true,
 *   });
 *   // viewer.destroy() para limpiar al desmontar
 */

import * as THREE from 'https://unpkg.com/three@0.162.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.162.0/examples/jsm/controls/OrbitControls.js';
import { FBXLoader } from 'https://unpkg.com/three@0.162.0/examples/jsm/loaders/FBXLoader.js';

const DEFAULTS = {
  modelUrl: 'models/Main 2.fbx',
  fallbackModelUrl: 'models/Main.fbx',
  background: null,        // null = canvas transparente (se ve el fondo del hero)
  autoRotate: true,
  autoRotateSpeed: 1.1,
  exposure: 1.15,
  minZoom: 5,
  maxZoom: 22,
  targetSize: 6,            // tamaño objetivo del modelo (unidades de escena)
  groundShadow: true,
  enableZoom: true,
  enablePan: false,
  startPolar: 0.42,         // ángulo inicial de cámara (0-1, 0=desde arriba)
  cameraDistance: 14,
  onLoad: null,
  onError: null,
};

function ensureSpinnerStyle() {
  if (document.getElementById('hv3d-style')) return;
  const style = document.createElement('style');
  style.id = 'hv3d-style';
  style.textContent = `@keyframes hv3d-spin{to{transform:rotate(360deg)}}`;
  document.head.appendChild(style);
}

export function mountHeroViewer(target, userOptions = {}) {
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container) {
    console.error('[HeroViewer3D] contenedor no encontrado:', target);
    return null;
  }

  const options = Object.assign({}, DEFAULTS, userOptions);

  // --- DOM scaffolding ---
  const computedPosition = getComputedStyle(container).position;
  if (computedPosition === 'static') container.style.position = 'relative';
  container.style.overflow = container.style.overflow || 'hidden';

  const canvasWrap = document.createElement('div');
  canvasWrap.style.cssText = 'position:absolute;inset:0;';
  container.appendChild(canvasWrap);

  ensureSpinnerStyle();
  const loader = document.createElement('div');
  loader.style.cssText = `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
    color:#fff;font:500 12px/1.4 system-ui,-apple-system,sans-serif;letter-spacing:.08em;
    transition:opacity .4s ease;pointer-events:none;z-index:5;`;
  loader.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:10px;">
    <div style="width:32px;height:32px;border-radius:50%;border:2px solid rgba(255,255,255,.15);
      border-top-color:#d4af37;animation:hv3d-spin 0.9s linear infinite;"></div>
    <span>CARGANDO MODELO 3D</span></div>`;
  container.appendChild(loader);

  // --- Scene ---
  const scene = new THREE.Scene();
  if (options.background) scene.background = new THREE.Color(options.background);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
  const polarStart = Math.PI / 2 - options.startPolar * Math.PI / 2;
  camera.position.set(
    Math.sin(polarStart) * options.cameraDistance * 0.6,
    Math.cos(polarStart) * options.cameraDistance * 0.5 + 2,
    options.cameraDistance
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !options.background });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.exposure;
  canvasWrap.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = options.enablePan;
  controls.enableZoom = options.enableZoom;
  controls.minDistance = options.minZoom;
  controls.maxDistance = options.maxZoom;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.autoRotate = options.autoRotate;
  controls.autoRotateSpeed = options.autoRotateSpeed;
  controls.target.set(0, options.targetSize * 0.35, 0);

  // --- Lighting (look premium, igual que la experiencia full-page) ---
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a2221, 0.9));

  const dirLight = new THREE.DirectionalLight(0xfff4e6, 2.0);
  dirLight.position.set(15, 20, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0004;
  scene.add(dirLight);

  const fillLight = new THREE.DirectionalLight(0xd9eaff, 1.1);
  fillLight.position.set(-12, 8, -10);
  scene.add(fillLight);

  let ground = null;
  if (options.groundShadow) {
    const groundGeo = new THREE.CircleGeometry(9, 48);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  const modelGroup = new THREE.Group();
  scene.add(modelGroup);

  function fitModel(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = options.targetSize / maxDim;
    obj.scale.setScalar(scale);
    obj.position.x = -center.x * scale;
    obj.position.z = -center.z * scale;
    obj.position.y = -box.min.y * scale;
    obj.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  }

  function hideLoader() {
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 450);
  }

  function showError(message) {
    const isFileProtocol = location.protocol === 'file:';
    loader.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;
        max-width:320px;text-align:center;padding:1rem;">
      <span style="color:#ff8a80;font-weight:600;">No se pudo cargar el modelo 3D</span>
      <span style="opacity:.75;font-size:11px;">${message}</span>
      ${isFileProtocol ? `<span style="opacity:.75;font-size:11px;">
        Estás abriendo este archivo con doble clic (file://). Los navegadores bloquean
        la carga de modelos por CORS en ese modo. Sirve la carpeta con un servidor local,
        ej: <code style="background:rgba(255,255,255,.1);padding:1px 4px;border-radius:3px;">npx serve .</code>
        y abre la URL http://localhost que te indique.</span>` : ''}
    </div>`;
    loader.style.opacity = '1';
    loader.style.pointerEvents = 'auto';
    if (typeof options.onError === 'function') options.onError(message);
  }

  function loadModel(url, fallbackUrl) {
    const fbxLoader = new FBXLoader();
    fbxLoader.load(
      url,
      (fbx) => {
        fitModel(fbx);
        modelGroup.add(fbx);
        hideLoader();
        if (typeof options.onLoad === 'function') options.onLoad(fbx);
      },
      undefined,
      (err) => {
        console.warn('[HeroViewer3D] fallo al cargar', url, err);
        if (fallbackUrl) {
          fbxLoader.load(
            fallbackUrl,
            (fbx) => {
              fitModel(fbx);
              modelGroup.add(fbx);
              hideLoader();
              if (typeof options.onLoad === 'function') options.onLoad(fbx);
            },
            undefined,
            (err2) => {
              console.error('[HeroViewer3D] no se pudo cargar el modelo (ni principal ni fallback)', err2);
              showError(String((err2 && err2.message) || err2 || 'Error desconocido'));
            }
          );
        } else {
          console.error('[HeroViewer3D] no se pudo cargar el modelo', err);
          showError(String((err && err.message) || err || 'Error desconocido'));
        }
      }
    );
  }

  // --- Responsive sizing ---
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  // Pausa el render loop cuando el contenedor no está visible (ahorra batería/CPU)
  let running = true;
  const io = new IntersectionObserver(
    (entries) => { running = entries[0].isIntersecting; },
    { threshold: 0.01 }
  );
  io.observe(container);

  let rafId = null;
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!running) return;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  loadModel(options.modelUrl, options.fallbackModelUrl);

  return {
    scene,
    camera,
    renderer,
    controls,
    modelGroup,
    destroy() {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      io.disconnect();
      controls.dispose();
      renderer.dispose();
      canvasWrap.remove();
      loader.remove();
    },
  };
}

// --- Auto-init: cualquier elemento con [data-hero-viewer] se monta solo ---
function autoInit() {
  document.querySelectorAll('[data-hero-viewer]').forEach((el) => {
    if (el.dataset.hv3dMounted) return;
    el.dataset.hv3dMounted = '1';
    mountHeroViewer(el, {
      modelUrl: el.dataset.model || undefined,
      fallbackModelUrl: el.dataset.modelFallback || undefined,
      autoRotate: el.dataset.autorotate !== 'false',
      enableZoom: el.dataset.zoom !== 'false',
      background: el.dataset.background || null,
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoInit);
} else {
  autoInit();
}
