/* PoCoBOT — animación por piezas de los mechas (dibujo original, sin redibujar).
   Envuelve cada imagen de mecha en un rig de capas recortadas del mismo PNG,
   heredando sus clases para no cambiar posición, tamaño ni orientación.
   Si el juego cambia el src (evolución de fase), las piezas siguen.
   No toca la lógica del juego ni la animación de ataque perfecto. */
(function () {
  'use strict';

  var SELECTOR = [
    'img.mecha-phase-live',        /* combate compacto (móvil) */
    'img.mecha-phase-img',         /* diales de montaje (principal) */
    'img[id^="compactMechaImg-"]', /* combate compacto dentro del principal */
    'img.intro-mecha-img',         /* pantalla de entrada */
    'img.academy-preview-mecha',   /* academia */
    'img.academy-certificate-mecha'
  ].join(',');

  var PARTS = ['legs', 'arm-l', 'arm-r', 'torso', 'head'];
  var rigged = new WeakSet();

  function wrap(img) {
    if (rigged.has(img) || img.closest('.mecha-rig')) return;
    rigged.add(img);

    var rig = document.createElement('span');
    rig.className = img.className + ' mecha-rig';
    if (img.id) rig.dataset.rigFor = img.id;
    /* Desfase de reposo para el segundo mecha de cada pareja. */
    if (/(-1|right)/.test(img.id + ' ' + img.className) ||
        img.dataset.mechaImg === '1') {
      rig.classList.add('rig-delay');
    }
    var style = getComputedStyle(img);
    rig.style.objectFit = style.objectFit;
    rig.style.objectPosition = style.objectPosition;

    img.parentNode.insertBefore(rig, img);
    img.className = 'mecha-rig-spacer';
    img.removeAttribute('id');
    img.setAttribute('aria-hidden', 'true');
    rig.appendChild(img);

    var layers = PARTS.map(function (part) {
      var layer = document.createElement('img');
      layer.className = 'mecha-rig-part part-' + part;
      layer.alt = '';
      layer.setAttribute('aria-hidden', 'true');
      layer.draggable = false;
      if (img.getAttribute('src')) layer.src = img.src;
      rig.appendChild(layer);
      return layer;
    });

    /* Al evolucionar de fase el juego cambia el src: las piezas lo siguen. */
    new MutationObserver(function () {
      var src = img.getAttribute('src');
      layers.forEach(function (layer) {
        if (src) { if (layer.getAttribute('src') !== src) layer.src = src; }
        else layer.removeAttribute('src');
      });
      rig.style.visibility = src ? '' : 'hidden';
    }).observe(img, { attributes: true, attributeFilter: ['src'] });
    if (!img.getAttribute('src')) rig.style.visibility = 'hidden';
  }

  function scan(root) {
    (root || document).querySelectorAll(SELECTOR).forEach(wrap);
  }

  /* Mechas creados después (historia, tutorial, showcase): rig al aparecer. */
  new MutationObserver(function (mutations) {
    mutations.forEach(function (m) {
      m.addedNodes.forEach(function (node) {
        if (node.nodeType !== 1) return;
        if (node.matches && node.matches(SELECTOR)) wrap(node);
        if (node.querySelectorAll) scan(node);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { scan(); });
  } else {
    scan();
  }

  /* API mínima por si el juego quiere disparar estados a mano:
     PoCoMechaRig.attack(el) / .hit(el, 'armor'|'defense') */
  function rigOf(el) {
    return el && (el.classList.contains('mecha-rig') ? el : el.querySelector('.mecha-rig'));
  }
  function pulse(el, classes, ms) {
    var rig = rigOf(el);
    if (!rig) return;
    classes.forEach(function (c) { rig.classList.remove(c); });
    void rig.offsetWidth;
    classes.forEach(function (c) { rig.classList.add(c); });
    setTimeout(function () {
      classes.forEach(function (c) { rig.classList.remove(c); });
    }, ms);
  }
  window.PoCoMechaRig = {
    attack: function (el) { pulse(el, ['rig-attack'], 780); },
    hit: function (el, kind) {
      pulse(el, ['rig-hit', kind === 'defense' ? 'rig-hit-defense' : 'rig-hit-armor'], 740);
    }
  };
})();
