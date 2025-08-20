(() => {
  const state = {
    enabled: false,
    fixed: null,
    last: null,
    options: { preferData: true, preferAria: true, useNth: false }
  };

  // UI overlays
  const hoverBox = document.createElement('div');
  hoverBox.id = 'wei-hover-box';
  const fixedBox = document.createElement('div');
  fixedBox.id = 'wei-fixed-box';
  const tip = document.createElement('div');
  tip.id = 'wei-tip';
  tip.style.display = 'none';
  document.documentElement.appendChild(hoverBox);
  document.documentElement.appendChild(fixedBox);
  document.documentElement.appendChild(tip);

  function setBoxBounds(box, el) {
    const r = el.getBoundingClientRect();
    box.style.left = `${Math.max(0, r.left + window.scrollX)}px`;
    box.style.top = `${Math.max(0, r.top + window.scrollY)}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
  }

  function showTip(text, x, y) {
    tip.textContent = text;
    tip.style.left = `${x + 10}px`;
    tip.style.top = `${y + 10}px`;
    tip.style.display = 'block';
  }
  function hideTip() { tip.style.display = 'none'; }

  function escapeCssIdent(v) {
    return CSS && CSS.escape ? CSS.escape(v) : v.replace(/([.#:>+~\[\]\(\)\s])/g, '\\$1');
  }

  const ATTR_PREFS = ['data-testid','data-test','data-qa','data-qa-id','data-cy','data-role','name','id'];
  const ARIA_PREFS = ['role','aria-label','aria-labelledby','aria-describedby'];

  function isUniqueSelector(sel, root = document) {
    try { return root.querySelectorAll(sel).length === 1; } catch { return false; }
  }

  function buildAttrSelector(el, opts) {
    const attrs = [];
    if (opts.preferData) ATTR_PREFS.forEach(a => el.hasAttribute(a) && attrs.push([a, el.getAttribute(a)]));
    if (opts.preferAria) ARIA_PREFS.forEach(a => el.hasAttribute(a) && attrs.push([a, el.getAttribute(a)]));
    if (el.id) attrs.unshift(['id', el.id]);
    for (const [k,v] of attrs) {
      if (!v) continue;
      let sel = k === 'id' ? `#${escapeCssIdent(v)}` : `${el.tagName.toLowerCase()}[${k}="${CSS.escape ? CSS.escape(v) : v}"]`;
      if (isUniqueSelector(sel)) return sel;
    }
    return null;
  }

  function pathToRoot(el, opts) {
    const parts = [];
    while (el && el.nodeType === 1 && el !== document.documentElement) {
      const tag = el.tagName.toLowerCase();
      let part = tag;
      if (el.id && isUniqueSelector(`#${escapeCssIdent(el.id)}`)) {
        parts.unshift(`#${escapeCssIdent(el.id)}`);
        break;
      }
      const attrSel = buildAttrSelector(el, opts);
      if (attrSel && isUniqueSelector(attrSel)) {
        parts.unshift(attrSel);
        break;
      }
      if (el.classList && el.classList.length) {
        const cls = Array.from(el.classList).slice(0, 2).map(c => `.${escapeCssIdent(c)}`).join('');
        if (cls) {
          const tentative = tag + cls;
          if (isUniqueSelector(tentative)) {
            parts.unshift(tentative);
            break;
          }
          part = tentative;
        }
      }
      if (opts.useNth) {
        const sibs = Array.from(el.parentNode.children).filter(n => n.tagName === el.tagName);
        if (sibs.length > 1) {
          const idx = sibs.indexOf(el) + 1;
          part += `:nth-of-type(${idx})`;
        }
      }
      parts.unshift(part);
      el = el.parentElement;
    }
    const sel = parts.join(' > ');
    return sel || null;
  }

  function buildCssSelector(el, opts = state.options) {
    if (!(el instanceof Element)) return '';
    const attrSel = buildAttrSelector(el, opts);
    if (attrSel) return attrSel;
    let sel = pathToRoot(el, opts);
    if (sel && isUniqueSelector(sel)) return sel;
    const forceOpts = { ...opts, useNth: true };
    sel = pathToRoot(el, forceOpts);
    return sel || '';
  }

  function buildXPath(el) {
    if (el.id) return `//*[@id='${el.id.replace(/'/g, "&apos;")}']`;
    const parts = [];
    while (el && el.nodeType === 1) {
      let ix = 0;
      let sib = el.previousSibling;
      while (sib) {
        if (sib.nodeType === 1 && sib.tagName === el.tagName) ix++;
        sib = sib.previousSibling;
      }
      const tagName = el.tagName.toLowerCase();
      const part = ix ? `${tagName}[${ix + 1}]` : tagName;
      parts.unshift(part);
      el = el.parentNode;
    }
    return '/' + parts.join('/');
  }

  function captureElement(el) {
    Array.from(el.attributes).forEach(attr => {
      console.log(`${attr.name} = ${attr.value}`);
    });
    
    // Obtiene todos los atributos interesantes
    const attrData = {};
    ['id', 'data-testid','data-test-id', 'data-test','class','type','value', 'data-qa', 'data-qa-id', 'data-cy', 'data-role', 'name']
    .forEach(attr => {
      //console.log("atrrDATA")
      console.log(el.attrs)
      if (el.hasAttribute(attr)) {
        //console.log(el.getAttribute(attr));
        attrData[attr] = el.getAttribute(attr);
      }
    });
    
    console.log("attrData");
    console.log(attrData);

    const css = buildCssSelector(el);
    const xpath = buildXPath(el);
    const payload = {
      tag: el.tagName.toLowerCase(),
      text: el.textContent.trim().slice(0, 120),
      css,
      xpath
    };
    state.last = payload;
    chrome.runtime.sendMessage({ type: 'WEI_UPDATE', payload });
  }

  function enable() {
    if (state.enabled) return;
    state.enabled = true;
    document.addEventListener('mousemove', onMove);
    document.addEventListener('click', onClick, true);
    document.addEventListener('dblclick', onDblClick, true);
  }

  function disable() {
    state.enabled = false;
    state.fixed = null;
    hoverBox.style.display = 'none';
    fixedBox.style.display = 'none';
    hideTip();
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('dblclick', onDblClick, true);
  }

  function onMove(e) {
    if (!state.enabled) return;
    if (state.fixed) return;
    const el = e.target;
    if (!(el instanceof Element)) return;
    setBoxBounds(hoverBox, el);
    hoverBox.style.display = 'block';
    showTip(el.tagName.toLowerCase(), e.pageX, e.pageY);
  }

  function onClick(e) {
    if (!state.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.target;
    if (!(el instanceof Element)) return;
    captureElement(el);
    setBoxBounds(fixedBox, el);
    fixedBox.style.display = 'block';
  }

  function onDblClick(e) {
    if (!state.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.target;
    if (!(el instanceof Element)) return;
    state.fixed = el;
    captureElement(el);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'WEI_START') {
      state.options = msg.options || state.options;
      enable();
    } else if (msg.type === 'WEI_STOP') {
      disable();
    } else if (msg.type === 'WEI_GET_LAST') {
      if (state.last) chrome.runtime.sendMessage({ type: 'WEI_LAST', payload: state.last });
    }
  });
})();
