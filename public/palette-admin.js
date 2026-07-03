(function () {
  var PALETTES = [
    {
      id: 'clasico',
      name: 'Cl\u00e1sico Oscuro',
      desc: 'Dark cinematogr\u00e1fico con toques dorados. El look original de la marca.',
      swatches: ['#0c0e0e', '#0f1c18', '#141a17', '#dfb76c', '#edc97e'],
      vars: {
        '--color-bg-primary':    '#0c0e0e',
        '--color-bg-secondary':  '#0f1c18',
        '--color-bg-card':       '#141a17',
        '--color-gold':          '#dfb76c',
        '--color-gold-hover':    '#edc97e',
        '--color-text-primary':  '#faf8f5',
        '--color-text-secondary':'#a8b5ab',
        '--color-text-muted':    '#5a6a5f',
        '--color-border':        'rgba(255,255,255,0.08)',
        '--color-border-hover':  'rgba(255,255,255,0.15)',
        '--color-overlay-rgb':   '10, 12, 12',
      }
    },
    {
      id: 'deepforest',
      name: 'Deep Forest',
      desc: 'Verde bosque profundo con acento naranja vibrante. Tropical y bold.',
      swatches: ['#040d06', '#07210d', '#00380e', '#fd9a32', '#feae54'],
      vars: {
        '--color-bg-primary':    '#040d06',
        '--color-bg-secondary':  '#07210d',
        '--color-bg-card':       '#0b1e0f',
        '--color-gold':          '#fd9a32',
        '--color-gold-hover':    '#feae54',
        '--color-text-primary':  '#f4f9f0',
        '--color-text-secondary':'#91b498',
        '--color-text-muted':    '#4a6b52',
        '--color-border':        'rgba(255,255,255,0.08)',
        '--color-border-hover':  'rgba(255,255,255,0.15)',
        '--color-overlay-rgb':   '4, 13, 6',
      }
    },
    {
      id: 'emerald',
      name: 'Emerald Night',
      desc: 'Oscuro profundo con acento verde esmeralda. Naturaleza y frescura.',
      swatches: ['#050e08', '#071b0d', '#0a2012', '#009a4c', '#00b558'],
      vars: {
        '--color-bg-primary':    '#050e08',
        '--color-bg-secondary':  '#071b0d',
        '--color-bg-card':       '#0a2012',
        '--color-gold':          '#009a4c',
        '--color-gold-hover':    '#00b558',
        '--color-text-primary':  '#eef8f2',
        '--color-text-secondary':'#7aaa88',
        '--color-text-muted':    '#3a6648',
        '--color-border':        'rgba(255,255,255,0.08)',
        '--color-border-hover':  'rgba(255,255,255,0.15)',
        '--color-overlay-rgb':   '5, 14, 8',
      }
    },
    {
      id: 'sunset',
      name: 'Sunset Gold',
      desc: 'Oscuro c\u00e1lido con dorado puro. Energ\u00eda, sol y estilo Miami.',
      swatches: ['#0d0c08', '#1a1608', '#1e1a0a', '#f0c71d', '#f5d540'],
      vars: {
        '--color-bg-primary':    '#0d0c08',
        '--color-bg-secondary':  '#1a1608',
        '--color-bg-card':       '#1e1a0a',
        '--color-gold':          '#f0c71d',
        '--color-gold-hover':    '#f5d540',
        '--color-text-primary':  '#faf8ee',
        '--color-text-secondary':'#b5ad78',
        '--color-text-muted':    '#6e6642',
        '--color-border':        'rgba(255,255,255,0.08)',
        '--color-border-hover':  'rgba(255,255,255,0.16)',
        '--color-overlay-rgb':   '13, 12, 8',
      }
    },
    {
      id: 'miami',
      name: 'Miami Tropical',
      desc: 'La paleta oficial de la marca. Deep Forest, Naranja, Goldenrod, Esmeralda y Cream.',
      swatches: ['#fd9a32', '#f0c71d', '#009a4c', '#00380e', '#f9f3d9'],
      vars: {
        '--color-bg-primary':    '#00380e',
        '--color-bg-secondary':  '#002a0a',
        '--color-bg-card':       '#004d14',
        '--color-gold':          '#fd9a32',
        '--color-gold-hover':    '#f0c71d',
        '--color-text-primary':  '#f9f3d9',
        '--color-text-secondary':'#a8d4b0',
        '--color-text-muted':    '#5a9468',
        '--color-border':        'rgba(255,255,255,0.09)',
        '--color-border-hover':  'rgba(253,154,50,0.30)',
        '--color-overlay-rgb':   '0, 30, 8',
      }
    },
    {
      id: 'cream',
      name: 'Cream Garden',
      desc: 'Paleta clara y aireada. Crema con botones coral y texto verde oscuro. Elegante y diferente.',
      swatches: ['#fffef2', '#f7f6e9', '#ffffff', '#f3ac85', '#1d322d'],
      vars: {
        '--color-bg-primary':    '#fffef2',
        '--color-bg-secondary':  '#f7f6e9',
        '--color-bg-card':       '#ffffff',
        '--color-gold':          '#f3ac85',
        '--color-gold-hover':    '#ec9468',
        '--color-text-primary':  '#1d322d',
        '--color-text-secondary':'#4a5e42',
        '--color-text-muted':    '#7a8870',
        '--color-border':        'rgba(0,0,0,0.10)',
        '--color-border-hover':  'rgba(0,0,0,0.20)',
        '--color-overlay-rgb':   '10, 20, 16',
      }
    },
    {
      id: 'heritage',
      name: 'Herencia Verde',
      desc: 'La paleta oficial de la marca: fondo crema, etiquetas en naranja, botones en verde esmeralda y texto verde oscuro.',
      swatches: ['#f9f3d9', '#fd9a32', '#f0c71d', '#009a4c', '#00380e'],
      vars: {
        '--color-bg-primary':    '#f9f3d9',
        '--color-bg-secondary':  '#f1ebd1',
        '--color-bg-card':       '#ffffff',
        '--color-gold':          '#fd9a32',
        '--color-gold-hover':    '#f0c71d',
        '--color-cta':           '#009a4c',
        '--color-cta-hover':     '#00b558',
        '--color-text-primary':  '#00380e',
        '--color-text-secondary':'#3d5a44',
        '--color-text-muted':    '#7a8870',
        '--color-border':        'rgba(0,0,0,0.10)',
        '--color-border-hover':  'rgba(0,0,0,0.20)',
        '--color-overlay-rgb':   '0, 56, 14',
      }
    },
  ];

  // Server is the single source of truth: whatever the admin sets here is
  // stored in site_settings and read live by every visitor's browser via
  // /api/settings (see palette-loader.js). localStorage is only used as a
  // fast local cache while the server value loads.
  var currentPaletteId = localStorage.getItem('sfp_palette') || 'heritage';
  var settingsLoaded    = false;

  function getCurrentPalette() {
    return currentPaletteId;
  }

  function loadCurrentPaletteFromServer() {
    if (typeof authFetch !== 'function') return;
    authFetch('/api/admin/settings')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var live = data && data.settings && data.settings.theme && data.settings.theme.name;
        if (live) {
          currentPaletteId = live;
          localStorage.setItem('sfp_palette', live);
        }
        settingsLoaded = true;
        renderCards();
      })
      .catch(function () { settingsLoaded = true; });
  }

  function applyPalette(id) {
    var pal = null;
    for (var i = 0; i < PALETTES.length; i++) {
      if (PALETTES[i].id === id) { pal = PALETTES[i]; break; }
    }
    if (!pal) return;

    var prevId = currentPaletteId;
    currentPaletteId = id;
    localStorage.setItem('sfp_palette', id);
    renderCards();

    if (typeof authFetch !== 'function') return;
    authFetch('/api/admin/settings/theme', {
      method: 'PUT',
      body: JSON.stringify({ value: { name: id } }),
    })
      .then(function (r) { if (!r.ok) throw new Error('failed'); return r.json(); })
      .then(function () {
        if (typeof toast === 'function') toast('Paleta "' + pal.name + '" aplicada para todos los visitantes, en vivo.');
      })
      .catch(function () {
        currentPaletteId = prevId;
        localStorage.setItem('sfp_palette', prevId);
        renderCards();
        if (typeof toast === 'function') toast('No se pudo guardar la paleta. Intenta de nuevo.');
      });
  }

  function renderCards() {
    var grid = document.getElementById('palette-grid');
    if (!grid) return;
    var active = getCurrentPalette();
    grid.innerHTML = '';

    for (var i = 0; i < PALETTES.length; i++) {
      (function(pal) {
        var isActive = pal.id === active;
        var card = document.createElement('div');
        card.className = 'palette-card' + (isActive ? ' pal-active' : '');

        var bg   = pal.vars['--color-bg-primary'];
        var bg2  = pal.vars['--color-bg-secondary'];
        var bg3  = pal.vars['--color-bg-card'];
        var acc  = pal.vars['--color-gold'];

        // Swatches
        var swatchDiv = document.createElement('div');
        swatchDiv.className = 'pal-swatches';
        for (var s = 0; s < pal.swatches.length; s++) {
          var sw = document.createElement('div');
          sw.className = 'pal-swatch';
          sw.style.background = pal.swatches[s];
          swatchDiv.appendChild(sw);
        }

        var nameDiv = document.createElement('div');
        nameDiv.className = 'pal-name';
        nameDiv.textContent = pal.name;

        var descDiv = document.createElement('div');
        descDiv.className = 'pal-desc';
        descDiv.textContent = pal.desc;

        // Mini mockup
        var mock = document.createElement('div');
        mock.className = 'pal-mock';

        var side = document.createElement('div');
        side.className = 'pal-mock-side';
        side.style.background = bg2;
        var opacities = [0.9, 0.45, 0.3];
        var widths    = ['70%', '55%', '65%'];
        for (var b = 0; b < opacities.length; b++) {
          var bar = document.createElement('div');
          bar.className = 'pal-mock-bar';
          bar.style.background = acc;
          bar.style.opacity    = opacities[b];
          bar.style.width      = widths[b];
          side.appendChild(bar);
        }

        var main = document.createElement('div');
        main.className = 'pal-mock-main';
        main.style.background = bg;

        var cardEl = document.createElement('div');
        cardEl.className = 'pal-mock-card';
        cardEl.style.background = bg3;

        var btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;gap:5px;align-items:center;';
        var btnOpacities = [1, 0.35];
        for (var bt = 0; bt < btnOpacities.length; bt++) {
          var btn = document.createElement('div');
          btn.className = 'pal-mock-btn';
          btn.style.background = acc;
          btn.style.opacity    = btnOpacities[bt];
          btnRow.appendChild(btn);
        }

        main.appendChild(cardEl);
        main.appendChild(btnRow);
        mock.appendChild(side);
        mock.appendChild(main);

        card.appendChild(swatchDiv);
        card.appendChild(nameDiv);
        card.appendChild(descDiv);
        card.appendChild(mock);

        if (isActive) {
          var badge = document.createElement('div');
          badge.className = 'pal-badge';
          badge.textContent = 'Activa';
          card.appendChild(badge);
        }

        card.addEventListener('click', function() { applyPalette(pal.id); });
        grid.appendChild(card);
      })(PALETTES[i]);
    }
  }

  // Hook into tab navigation once DOM is ready
  document.addEventListener('DOMContentLoaded', function() {
    var navBtns = document.querySelectorAll('.nav-item[data-tab]');
    for (var i = 0; i < navBtns.length; i++) {
      (function(btn) {
        btn.addEventListener('click', function() {
          if (btn.dataset.tab === 'palette') {
            if (!settingsLoaded) loadCurrentPaletteFromServer();
            setTimeout(renderCards, 80);
          }
        });
      })(navBtns[i]);
    }
  });
})();
