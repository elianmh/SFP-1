(function () {
  var PALETTES = {
    clasico: {
      '--color-bg-primary':     '#0c0e0e',
      '--color-bg-secondary':   '#0f1c18',
      '--color-bg-card':        '#141a17',
      '--color-gold':           '#dfb76c',
      '--color-gold-hover':     '#edc97e',
      '--color-cta':            '#dfb76c',
      '--color-cta-hover':      '#edc97e',
      '--color-text-primary':   '#faf8f5',
      '--color-text-secondary': '#a8b5ab',
      '--color-text-muted':     '#5a6a5f',
      '--color-border':         'rgba(255,255,255,0.08)',
      '--color-border-hover':   'rgba(255,255,255,0.15)',
      '--color-bg-primary-rgb': '12, 14, 14',
      '--color-gold-rgb':       '223, 183, 108',
      '--color-cta-rgb':        '223, 183, 108',
      '--color-overlay-rgb':    '10, 12, 12',
    },
    deepforest: {
      '--color-bg-primary':     '#040d06',
      '--color-bg-secondary':   '#07210d',
      '--color-bg-card':        '#0b1e0f',
      '--color-gold':           '#fd9a32',
      '--color-gold-hover':     '#feae54',
      '--color-cta':            '#fd9a32',
      '--color-cta-hover':      '#feae54',
      '--color-text-primary':   '#f4f9f0',
      '--color-text-secondary': '#91b498',
      '--color-text-muted':     '#4a6b52',
      '--color-border':         'rgba(255,255,255,0.08)',
      '--color-border-hover':   'rgba(255,255,255,0.15)',
      '--color-bg-primary-rgb': '4, 13, 6',
      '--color-gold-rgb':       '253, 154, 50',
      '--color-cta-rgb':        '253, 154, 50',
      '--color-overlay-rgb':    '4, 13, 6',
    },
    emerald: {
      '--color-bg-primary':     '#050e08',
      '--color-bg-secondary':   '#071b0d',
      '--color-bg-card':        '#0a2012',
      '--color-gold':           '#009a4c',
      '--color-gold-hover':     '#00b558',
      '--color-cta':            '#009a4c',
      '--color-cta-hover':      '#00b558',
      '--color-text-primary':   '#eef8f2',
      '--color-text-secondary': '#7aaa88',
      '--color-text-muted':     '#3a6648',
      '--color-border':         'rgba(255,255,255,0.08)',
      '--color-border-hover':   'rgba(255,255,255,0.15)',
      '--color-bg-primary-rgb': '5, 14, 8',
      '--color-gold-rgb':       '0, 154, 76',
      '--color-cta-rgb':        '0, 154, 76',
      '--color-overlay-rgb':    '5, 14, 8',
    },
    sunset: {
      '--color-bg-primary':     '#0d0c08',
      '--color-bg-secondary':   '#1a1608',
      '--color-bg-card':        '#1e1a0a',
      '--color-gold':           '#f0c71d',
      '--color-gold-hover':     '#f5d540',
      '--color-cta':            '#f0c71d',
      '--color-cta-hover':      '#f5d540',
      '--color-text-primary':   '#faf8ee',
      '--color-text-secondary': '#b5ad78',
      '--color-text-muted':     '#6e6642',
      '--color-border':         'rgba(255,255,255,0.08)',
      '--color-border-hover':   'rgba(255,255,255,0.16)',
      '--color-bg-primary-rgb': '13, 12, 8',
      '--color-gold-rgb':       '240, 199, 29',
      '--color-cta-rgb':        '240, 199, 29',
      '--color-overlay-rgb':    '13, 12, 8',
    },
    miami: {
      '--color-bg-primary':     '#00380e',
      '--color-bg-secondary':   '#002a0a',
      '--color-bg-card':        '#004d14',
      '--color-gold':           '#fd9a32',
      '--color-gold-hover':     '#f0c71d',
      '--color-cta':            '#fd9a32',
      '--color-cta-hover':      '#f0c71d',
      '--color-text-primary':   '#f9f3d9',
      '--color-text-secondary': '#a8d4b0',
      '--color-text-muted':     '#5a9468',
      '--color-border':         'rgba(255,255,255,0.09)',
      '--color-border-hover':   'rgba(253,154,50,0.30)',
      '--color-bg-primary-rgb': '0, 56, 14',
      '--color-gold-rgb':       '253, 154, 50',
      '--color-cta-rgb':        '253, 154, 50',
      '--color-overlay-rgb':    '0, 30, 8',
    },
    cream: {
      '--color-bg-primary':     '#fffef2',
      '--color-bg-secondary':   '#f7f6e9',
      '--color-bg-card':        '#ffffff',
      '--color-gold':           '#f3ac85',
      '--color-gold-hover':     '#ec9468',
      '--color-cta':            '#f3ac85',
      '--color-cta-hover':      '#ec9468',
      '--color-text-primary':   '#1d322d',
      '--color-text-secondary': '#4a5e42',
      '--color-text-muted':     '#7a8870',
      '--color-border':         'rgba(0,0,0,0.10)',
      '--color-border-hover':   'rgba(0,0,0,0.20)',
      '--color-bg-primary-rgb': '255, 254, 242',
      '--color-gold-rgb':       '243, 172, 133',
      '--color-cta-rgb':        '243, 172, 133',
      '--color-overlay-rgb':    '10, 20, 16',
    },
    heritage: {
      '--color-bg-primary':     '#f9f3d9',
      '--color-bg-secondary':   '#f1ebd1',
      '--color-bg-card':        '#ffffff',
      '--color-gold':           '#fd9a32',
      '--color-gold-hover':     '#f0c71d',
      '--color-cta':            '#009a4c',
      '--color-cta-hover':      '#00b558',
      '--color-text-primary':   '#00380e',
      '--color-text-secondary': '#3d5a44',
      '--color-text-muted':     '#7a8870',
      '--color-border':         'rgba(0,0,0,0.10)',
      '--color-border-hover':   'rgba(0,0,0,0.20)',
      '--color-bg-primary-rgb': '249, 243, 217',
      '--color-gold-rgb':       '253, 154, 50',
      '--color-cta-rgb':        '0, 154, 76',
      '--color-overlay-rgb':    '0, 56, 14',
    },
  };

  var root = document.documentElement;

  function apply(key) {
    var palette = PALETTES[key] || PALETTES.heritage;
    for (var k in palette) { root.style.setProperty(k, palette[k]); }
    root.setAttribute('data-palette', key);
  }

  // 1. Paint immediately from the locally cached value (avoids a flash of
  //    the wrong theme while we confirm the live value with the server).
  var cached = localStorage.getItem('sfp_palette') || 'heritage';
  apply(cached);

  window.__SFP_PALETTES = PALETTES;
  window.__SFP_applyPalette = function (name) {
    if (!PALETTES[name]) return;
    apply(name);
    localStorage.setItem('sfp_palette', name);
  };

  // 2. Confirm with the server — the theme the admin sets in the dashboard
  //    is the single source of truth for every visitor, live. If it differs
  //    from what we had cached, re-apply and update the cache.
  fetch('/api/settings')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var live = data && data.theme && data.theme.name;
      if (live && PALETTES[live] && live !== cached) {
        apply(live);
      }
      if (live && PALETTES[live]) {
        localStorage.setItem('sfp_palette', live);
      }

      // 3. Package card background images (homepage "Choose Your Outdoor
      //    Experience" cards). Admin-editable in Appearance tab; falls back
      //    to the static defaults already hardcoded in index.html when no
      //    override has been saved yet.
      var cardImages = data && data.package_card_images;
      if (cardImages && typeof cardImages === 'object') {
        var cardMap = {
          'package-card-essential': cardImages.essential,
          'package-card-signature': cardImages.signature,
          'package-card-master-plan': cardImages.master_plan,
        };
        for (var id in cardMap) {
          if (!cardMap[id]) continue;
          var el = document.getElementById(id);
          if (el) el.style.backgroundImage = "url('" + cardMap[id] + "')";
        }
      }

      // 4. Packages page header background video (admin-editable). Falls
      //    back to the static default video already in the <video> tag.
      var heroVideo = data && data.packages_hero_video && data.packages_hero_video.url;
      if (heroVideo) {
        var vid = document.getElementById('packages-hero-video');
        if (vid && vid.currentSrc !== heroVideo) {
          vid.src = heroVideo;
          vid.load();
          vid.play && vid.play().catch(function () {});
        }
      }
    })
    .catch(function () { /* keep the cached/local theme on error */ });
})();
