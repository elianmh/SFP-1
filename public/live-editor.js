(function () {
  'use strict';

  var STATE = { active: false, selected: null, hoverEl: null };

  var style = document.createElement('style');
  style.textContent = [
    '#le-toggle-btn{position:fixed;bottom:18px;right:18px;z-index:999999;',
    'background:#111;color:#fff;border:2px solid #FD9A32;border-radius:999px;',
    'padding:10px 16px;font:600 12px/1 "Instrument Sans",sans-serif;letter-spacing:.04em;',
    'cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.35);text-transform:uppercase;}',
    '#le-toggle-btn.on{background:#FD9A32;color:#111;}',
    '.le-hover-outline{outline:2px dashed #FD9A32 !important;outline-offset:2px !important;cursor:crosshair !important;}',
    '.le-selected-outline{outline:2px solid #009a4c !important;outline-offset:2px !important;}',
    '#le-panel{position:fixed;top:0;right:0;bottom:0;width:300px;z-index:999998;',
    'background:#161616;color:#f2f2f2;font:13px/1.4 "Instrument Sans",sans-serif;',
    'padding:18px;overflow-y:auto;box-shadow:-8px 0 30px rgba(0,0,0,.5);display:none;}',
    '#le-panel.open{display:block;}',
    '#le-panel h3{font:700 13px "Clash Display",sans-serif;margin-bottom:4px;color:#FD9A32;text-transform:uppercase;letter-spacing:.06em;}',
    '#le-panel .le-tag{font-size:11px;color:#999;margin-bottom:14px;word-break:break-all;}',
    '#le-panel label{display:block;margin-top:12px;font-size:11px;color:#aaa;text-transform:uppercase;letter-spacing:.05em;}',
    '#le-panel input[type=color]{width:100%;height:30px;border:none;border-radius:6px;margin-top:4px;cursor:pointer;background:none;}',
    '#le-panel textarea{width:100%;min-height:60px;margin-top:4px;background:#222;color:#fff;border:1px solid #333;border-radius:6px;padding:6px;font:12px/1.4 monospace;resize:vertical;}',
    '#le-panel .le-row{display:flex;gap:8px;margin-top:16px;}',
    '#le-panel button.le-act{flex:1;padding:8px 6px;border-radius:6px;border:1px solid #333;background:#222;color:#eee;font-size:11px;cursor:pointer;font-weight:600;}',
    '#le-panel button.le-act:hover{background:#2c2c2c;}',
    '#le-panel button.le-danger{border-color:#7a1f1f;color:#ff8080;}',
    '#le-panel button.le-danger:hover{background:#3a1414;}',
    '#le-panel .le-close{position:absolute;top:14px;right:16px;background:none;border:none;color:#888;font-size:18px;cursor:pointer;}',
    '#le-panel .le-hint{margin-top:16px;font-size:11px;color:#777;border-top:1px solid #2a2a2a;padding-top:12px;}'
  ].join('');
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'le-toggle-btn';
  btn.textContent = '✎ Editor';
  document.body.appendChild(btn);

  var panel = document.createElement('div');
  panel.id = 'le-panel';
  panel.innerHTML =
    '<button class="le-close" id="le-close-btn">&times;</button>' +
    '<h3>Editor Visual (temporal)</h3>' +
    '<div class="le-tag" id="le-tag">Ningun elemento seleccionado</div>' +
    '<label>Color de texto</label>' +
    '<input type="color" id="le-text-color" />' +
    '<label>Color de fondo</label>' +
    '<input type="color" id="le-bg-color" />' +
    '<label>Color de borde</label>' +
    '<input type="color" id="le-border-color" />' +
    '<label>Contenido (texto)</label>' +
    '<textarea id="le-text-content"></textarea>' +
    '<div class="le-row">' +
      '<button class="le-act" id="le-duplicate">Duplicar</button>' +
      '<button class="le-act" id="le-add-child">+ Agregar div</button>' +
    '</div>' +
    '<div class="le-row">' +
      '<button class="le-act le-danger" id="le-delete">Eliminar elemento</button>' +
    '</div>' +
    '<div class="le-hint">Haz clic en cualquier elemento de la p\u00e1gina para seleccionarlo. Los cambios son solo visuales en esta pesta\u00f1a (no se guardan). Recarga la p\u00e1gina para deshacer todo.</div>';
  document.body.appendChild(panel);

  var tagLabel = document.getElementById('le-tag');
  var textColorInput = document.getElementById('le-text-color');
  var bgColorInput = document.getElementById('le-bg-color');
  var borderColorInput = document.getElementById('le-border-color');
  var textContentInput = document.getElementById('le-text-content');

  function rgbToHex(rgb) {
    if (!rgb) return '#000000';
    var m = rgb.match(/\d+/g);
    if (!m) return '#000000';
    return '#' + m.slice(0, 3).map(function (n) {
      var h = parseInt(n, 10).toString(16);
      return h.length === 1 ? '0' + h : h;
    }).join('');
  }

  function describeEl(el) {
    var cls = el.className && typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/).join('.')
      : '';
    return el.tagName.toLowerCase() + cls;
  }

  function selectElement(el) {
    if (STATE.selected) STATE.selected.classList.remove('le-selected-outline');
    STATE.selected = el;
    el.classList.add('le-selected-outline');
    var cs = getComputedStyle(el);
    tagLabel.textContent = describeEl(el);
    textColorInput.value = rgbToHex(cs.color);
    bgColorInput.value = rgbToHex(cs.backgroundColor);
    borderColorInput.value = rgbToHex(cs.borderColor);
    textContentInput.value = el.children.length === 0 ? el.textContent : '';
    panel.classList.add('open');
  }

  function onMouseOver(e) {
    if (!STATE.active) return;
    if (e.target === btn || panel.contains(e.target)) return;
    if (STATE.hoverEl) STATE.hoverEl.classList.remove('le-hover-outline');
    STATE.hoverEl = e.target;
    e.target.classList.add('le-hover-outline');
  }

  function onMouseOut(e) {
    if (!STATE.active) return;
    if (e.target === STATE.hoverEl) {
      e.target.classList.remove('le-hover-outline');
      STATE.hoverEl = null;
    }
  }

  function onClick(e) {
    if (!STATE.active) return;
    if (e.target === btn || panel.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    selectElement(e.target);
  }

  btn.addEventListener('click', function () {
    STATE.active = !STATE.active;
    btn.classList.toggle('on', STATE.active);
    if (!STATE.active) {
      if (STATE.hoverEl) STATE.hoverEl.classList.remove('le-hover-outline');
      if (STATE.selected) STATE.selected.classList.remove('le-selected-outline');
      STATE.selected = null;
      STATE.hoverEl = null;
      panel.classList.remove('open');
    }
  });

  document.getElementById('le-close-btn').addEventListener('click', function () {
    if (STATE.selected) STATE.selected.classList.remove('le-selected-outline');
    STATE.selected = null;
    panel.classList.remove('open');
  });

  document.addEventListener('mouseover', onMouseOver, true);
  document.addEventListener('mouseout', onMouseOut, true);
  document.addEventListener('click', onClick, true);

  textColorInput.addEventListener('input', function () {
    if (STATE.selected) STATE.selected.style.color = textColorInput.value;
  });
  bgColorInput.addEventListener('input', function () {
    if (STATE.selected) STATE.selected.style.backgroundColor = bgColorInput.value;
  });
  borderColorInput.addEventListener('input', function () {
    if (STATE.selected) {
      STATE.selected.style.borderColor = borderColorInput.value;
      if (!getComputedStyle(STATE.selected).borderWidth || getComputedStyle(STATE.selected).borderWidth === '0px') {
        STATE.selected.style.borderWidth = '1px';
        STATE.selected.style.borderStyle = 'solid';
      }
    }
  });
  textContentInput.addEventListener('input', function () {
    if (STATE.selected && STATE.selected.children.length === 0) {
      STATE.selected.textContent = textContentInput.value;
    }
  });

  document.getElementById('le-duplicate').addEventListener('click', function () {
    if (!STATE.selected || !STATE.selected.parentNode) return;
    var clone = STATE.selected.cloneNode(true);
    clone.classList.remove('le-selected-outline', 'le-hover-outline');
    STATE.selected.parentNode.insertBefore(clone, STATE.selected.nextSibling);
  });

  document.getElementById('le-add-child').addEventListener('click', function () {
    if (!STATE.selected) return;
    var div = document.createElement('div');
    div.textContent = 'Nuevo elemento';
    div.style.padding = '8px';
    STATE.selected.appendChild(div);
  });

  document.getElementById('le-delete').addEventListener('click', function () {
    if (!STATE.selected || !STATE.selected.parentNode) return;
    var toRemove = STATE.selected;
    STATE.selected = null;
    panel.classList.remove('open');
    toRemove.remove();
  });
})();
