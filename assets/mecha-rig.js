/* PoCoBOT — animación por piezas de los mechas (dibujo original, sin redibujar).
   Envuelve cada imagen de mecha en un rig de capas recortadas del mismo PNG,
   heredando sus clases para no cambiar posición, tamaño ni orientación.
   La imagen original se queda dentro como espaciador invisible y CONSERVA su
   id y sus atributos: el juego la sigue encontrando (getElementById,
   data-mecha-img), le cambia el src al evolucionar de fase y le alterna
   clases (ready, is-evolving, sprites de historia…), y el rig refleja todo
   eso en las piezas visibles. No toca la lógica del juego ni la animación
   de ataque perfecto. */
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
  var rigged = new WeakSet();   /* imágenes ya envueltas */
  var bound = new WeakSet();    /* rigs con observadores activos */

  function syncSrc(rig, img, layers) {
    var src = img.getAttribute('src');
    layers.forEach(function (layer) {
      if (src) { if (layer.getAttribute('src') !== src) layer.src = src; }
      else layer.removeAttribute('src');
    });
    rig.style.visibility = src ? '' : 'hidden';
  }

  /* Clases que el juego alterna sobre la imagen (ready, is-evolving,
     compact-story-combat-sprite…) deben verse en el rig, que es lo visible. */
  function syncClasses(rig, img, baseClasses) {
    var extras = img.className.split(/\s+/).filter(function (c) {
      return c && c !== 'mecha-rig-spacer';
    });
    var pulses = rig.className.split(/\s+/).filter(function (c) {
      return c.indexOf('rig-attack') === 0 || c.indexOf('rig-hit') === 0;
    });
    rig.className = baseClasses.concat(extras, pulses).join(' ');
  }

  function bind(rig, img, layers, baseClasses) {
    if (bound.has(rig)) return;
    bound.add(rig);

    /* Quien busque el mecha por su clase (p. ej. el showcase de evolución)
       encuentra el rig: que responda como la imagen que envuelve. */
    Object.defineProperty(rig, 'src', {
      configurable: true,
      get: function () { return img.src; },
      set: function (v) { img.src = v; syncSrc(rig, img, layers); }
    });
    Object.defineProperty(rig, 'currentSrc', {
      configurable: true,
      get: function () { return img.currentSrc; }
    });
    Object.defineProperty(rig, 'alt', {
      configurable: true,
      get: function () { return img.alt; },
      set: function (v) { img.alt = v; }
    });
    var getAttr = rig.getAttribute.bind(rig);
    var setAttr = rig.setAttribute.bind(rig);
    rig.getAttribute = function (name) {
      return (name === 'src' || name === 'alt') ? img.getAttribute(name) : getAttr(name);
    };
    rig.setAttribute = function (name, value) {
      if (name === 'src' || name === 'alt') {
        img.setAttribute(name, value);
        if (name === 'src') syncSrc(rig, img, layers);
      } else {
        setAttr(name, value);
      }
    };

    new MutationObserver(function () { syncSrc(rig, img, layers); })
      .observe(img, { attributes: true, attributeFilter: ['src'] });
    new MutationObserver(function () { syncClasses(rig, img, baseClasses); })
      .observe(img, { attributes: true, attributeFilter: ['class'] });

    syncSrc(rig, img, layers);
  }

  function wrap(img) {
    if (rigged.has(img) || img.closest('.mecha-rig')) return;
    rigged.add(img);

    var baseClasses = img.className.split(/\s+/).filter(Boolean);
    var rig = document.createElement('span');
    rig.className = baseClasses.concat('mecha-rig').join(' ');
    if (img.id) rig.dataset.rigFor = img.id;
    /* Desfase de reposo para el segundo mecha de cada pareja. */
    if (/(-1|right)/.test(img.id + ' ' + img.className) ||
        img.dataset.mechaImg === '1') {
      rig.classList.add('rig-delay');
    }
    baseClasses = rig.className.split(/\s+/).filter(Boolean);
    var style = getComputedStyle(img);
    rig.style.objectFit = style.objectFit;
    rig.style.objectPosition = style.objectPosition;
    if (style.animationDelay && style.animationDelay !== '0s') {
      rig.style.animationDelay = style.animationDelay;
    }

    img.parentNode.insertBefore(rig, img);
    /* El espaciador conserva id y data-*: el juego lo sigue localizando. */
    img.className = 'mecha-rig-spacer';
    img.setAttribute('aria-hidden', 'true');
    rig.appendChild(img);

    var layers = PARTS.map(function (part) {
      var layer = document.createElement('img');
      layer.className = 'mecha-rig-part part-' + part;
      layer.alt = '';
      layer.setAttribute('aria-hidden', 'true');
      layer.draggable = false;
      rig.appendChild(layer);
      return layer;
    });

    bind(rig, img, layers, baseClasses);
  }

  /* El showcase de evolución clona el blueprint (rig incluido) y le pone el
     src nuevo antes de insertarlo: al aparecer el clon, se le reactivan los
     observadores y se aplica ese src a sus piezas. */
  function rebindClone(rig) {
    if (bound.has(rig)) return;
    var img = rig.querySelector('.mecha-rig-spacer');
    if (!img) return;
    var layers = Array.prototype.slice.call(rig.querySelectorAll('.mecha-rig-part'));
    var pendingSrc = (typeof rig.src === 'string' && rig.src &&
                      rig.src !== img.src) ? rig.src : null;
    var baseClasses = rig.className.split(/\s+/).filter(function (c) {
      return c && c.indexOf('rig-attack') !== 0 && c.indexOf('rig-hit') !== 0;
    });
    rigged.add(img);
    bind(rig, img, layers, baseClasses);
    if (pendingSrc) rig.src = pendingSrc;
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
        if (node.classList && node.classList.contains('mecha-rig')) rebindClone(node);
        if (node.querySelectorAll) {
          scan(node);
          node.querySelectorAll('.mecha-rig').forEach(rebindClone);
        }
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
    if (!el || !el.classList) return null;
    if (el.classList.contains('mecha-rig')) return el;
    return (el.closest && el.closest('.mecha-rig')) ||
           (el.querySelector && el.querySelector('.mecha-rig'));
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
