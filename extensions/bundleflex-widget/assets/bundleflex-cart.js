// BundleFlex cart adapter: Dawn-style cart page and drawer. No global API overrides.
(() => {
  if (window.bundleflexCartInstalled) return;
  window.bundleflexCartInstalled = true;
  const root = (window.Shopify?.routes?.root || '/').replace(/\/$/, '') + '/';
  const rowSelector = '[id^="CartItem-"], [id^="CartDrawer-Item-"]';
  const quantitySelector = 'quantity-input, .quantity.cart-quantity, .quantity';
  const tracked = new Map();
  let busy = false, timer, generation = 0;
  async function request(path, body) {
    const res = await fetch(root + path, body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {cache:'no-store'});
    const data = await res.json();
    if (!res.ok) throw Error(data.description || data.message || 'Cart update failed');
    return data;
  }
  function match(row, cart) {
    const index = Number(row.id.match(/^(?:CartItem|CartDrawer-Item)-(\d+)$/)?.[1]);
    const item = cart.items[index - 1];
    if (!item) return null;
    const input = row.querySelector('input[data-quantity-variant-id]');
    if (input && String(input.dataset.quantityVariantId) !== String(item.variant_id)) return null;
    if (input && Number(input.value) !== item.quantity) return null;
    const link = row.querySelector('a[href*="/products/"]');
    if (link && item.handle && !new URL(link.href, location.href).pathname.endsWith('/products/' + item.handle)) return null;
    if (!input && !row.querySelector('[data-bf-remove], .bf-cart-locked')) return null;
    return item;
  }
  function restore(row, record) {
    row.classList.remove('bf-auto-box', 'bf-auto-bundle', 'bf-group-start', 'bf-group-end');
    row.removeAttribute('data-bf-group-tone');
    if (record.input) {
      record.input.readOnly = record.readOnly;
      if (record.aria === null) record.input.removeAttribute('aria-readonly');
      else record.input.setAttribute('aria-readonly', record.aria);
    }
    record.label?.remove();
    tracked.delete(row);
  }
  function bundleId(item) { return item.properties?.["_Bundle ID"] || item.properties?._tqb_bundle; }
  function decorate(row, item) {
    const p = item.properties || {};
    const expected = Number(p["_Fixed Box Quantity"] ?? p._tqb_locked_qty)||0;
    const type = p["_Bundle Type"] ?? p._tqb_type;
    const locked = type === 'Box' && Number.isInteger(expected) && expected > 0;
    const prior = tracked.get(row);
    if (prior && prior.key === item.key && prior.locked === locked && prior.qty === item.quantity && prior.expected === expected && (!prior.input || row.contains(prior.input))) return;
    if (prior) restore(row, prior);
    const record = {key:item.key, bundle:bundleId(item), locked, qty:item.quantity, expected};
    tracked.set(row, record);
    row.classList.add('bf-auto-bundle');
    if (!locked) return;
    const input = row.querySelector('input[data-quantity-variant-id], quantity-input input[type="number"]');
    const wrapper = input?.closest(quantitySelector);
    if (!input || !wrapper) return; // existing Liquid lock or unsupported theme
    record.input = input; record.readOnly = input.readOnly; record.aria = input.getAttribute('aria-readonly');
    input.readOnly = true; input.setAttribute('aria-readonly', 'true');
    row.classList.add('bf-auto-box');
    record.label = document.createElement('span'); record.label.className = 'bf-cart-locked-label';
    record.label.textContent = item.quantity === record.expected ? 'Fixed quantity' : `Box requires ${record.expected} units. Remove and add again.`;
    wrapper.after(record.label);
  }
  // Visual grouping only: never move or combine Shopify cart rows.
  function groupRows(rows, cart) {
    const tones = new Map();
    for (const item of cart.items) {
      const id = bundleId(item);
      if (id && !tones.has(id)) tones.set(id, tones.size % 6);
    }
    const surfaces = new Map();
    for (const row of rows) {
      if (!row.isConnected) continue;
      const surface = row.closest('table') || row.parentElement;
      if (!surfaces.has(surface)) surfaces.set(surface, []);
      surfaces.get(surface).push(row);
    }
    for (const list of surfaces.values()) {
      const ids = list.map(row => {
        const item = match(row, cart);
        const record = tracked.get(row);
        return item && record?.key === item.key ? record.bundle : null;
      });
      list.forEach((row, i) => {
        const id = ids[i];
        row.classList.toggle('bf-group-start', Boolean(id && ids[i-1] !== id));
        row.classList.toggle('bf-group-end', Boolean(id && ids[i+1] !== id));
        if (id) row.dataset.bfGroupTone = String(tones.get(id));
        else row.removeAttribute('data-bf-group-tone');
      });
    }
  }
  async function refresh() {
    const token = ++generation;
    const rows = [...document.querySelectorAll(rowSelector)];
    if (!rows.length || busy) return;
    try {
      const cart = await request('cart.js');
      if (token !== generation || busy) return;
      for (const [row, record] of tracked) if (!row.isConnected) restore(row, record);
      for (const row of rows) {
        if (!row.isConnected) continue;
        const item = match(row, cart);
        if (!item) continue; // don't unlock a previously identified row during an AJAX transition
        if (bundleId(item)) decorate(row, item);
        else if (tracked.has(row)) restore(row, tracked.get(row));
      }
      groupRows(rows, cart);
    } catch (error) { console.warn('BundleFlex cart detection:', error); }
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(refresh, 60); }
  // Re-run when native cart sections are replaced, including after drawer rendering.
  const observer = new MutationObserver(records => {
    if (records.some(r => r.target.nodeType === 1 && r.target.closest('cart-items, cart-drawer, cart-drawer-items, #main-cart-items') || [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && (n.matches('cart-items, cart-drawer, cart-drawer-items, #main-cart-items') || n.querySelector(rowSelector))))) schedule();
  });
  observer.observe(document.documentElement, {childList:true, subtree:true});
  document.addEventListener('change', schedule);
  document.addEventListener('cart:updated', schedule);
  document.addEventListener('shopify:section:load', schedule);
  window.addEventListener('pageshow', schedule);
  schedule();
  // Capture only known box controls, never regular product controls.
  function guard(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const row = target.closest(rowSelector), record = tracked.get(row);
    if (!record?.locked || !record.input) return;
    if (target === record.input || target.closest('button[name="plus"], button[name="minus"]')?.closest(quantitySelector) === record.input.closest(quantitySelector)) {
      if (event.type === 'keydown' && !['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key)) return;
      if (event.type === 'change' || event.type === 'input') record.input.value = String(record.qty);
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }
  for (const type of ['click','keydown','beforeinput','input','change']) document.addEventListener(type, guard, true);
  document.addEventListener('click', async event => {
    const control = event.target.closest?.('[data-bf-remove], cart-remove-button');
    if (!control) return;
    const row = control.closest(rowSelector), record = tracked.get(row);
    const bundle = control.dataset.bfRemove || record?.bundle;
    if (!bundle) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (busy) return;
    busy = true; ++generation;
    const drawer = control.closest('cart-drawer');
    try {
      const cart = await request('cart.js');
      if (!control.dataset.bfRemove && match(row,cart)?.key !== record.key) throw Error('Cart changed. Please refresh and try again.');
      const updates = {};
      for (const item of cart.items) if (bundleId(item) === bundle) updates[item.key] = 0;
      if (!Object.keys(updates).length) { location.reload(); return; }
      const payload = {updates};
      if (drawer && typeof drawer.getSectionsToRender === 'function' && typeof drawer.renderContents === 'function') {
        payload.sections = drawer.getSectionsToRender().map(x=>x.id||x.section).filter(Boolean).slice(0,5); payload.sections_url = location.pathname;
      }
      const result = await request('cart/update.js',payload);
      if (drawer && payload.sections && result.sections && Object.values(result.sections).every(Boolean)) {
        try { drawer.classList.toggle('is-empty',result.item_count===0); drawer.renderContents(result); return; } catch(error) { console.warn('BundleFlex drawer refresh',error); }
      }
      location.reload();
    } catch(error) { alert(error.message); } finally { busy=false; schedule(); }
  },true);
})();
