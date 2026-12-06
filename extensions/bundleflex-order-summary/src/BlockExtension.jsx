import '@shopify/ui-extensions/preact';
import {render, h} from 'preact';
import {useEffect, useState} from 'preact/hooks';

export default async () => { render(h(Extension), document.body); };

const QUERY = `query BundleFlexOrder($id: ID!, $after: String) {
  order(id: $id) {
    id name
    lineItems(first: 100, after: $after) {
      nodes {
        id title variantTitle quantity currentQuantity
        customAttributes { key value }
        originalTotalSet { shopMoney { amount currencyCode } }
        discountedTotalSet { shopMoney { amount currencyCode } }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;

function read(p, ...keys) {
  for (const key of keys) {
    if (p[key] != null && String(p[key]).trim() !== '') return String(p[key]);
  }
  return '';
}
function money(amount, currency) {
  try { return new Intl.NumberFormat(undefined, {style: 'currency', currency}).format(amount); }
  catch { return `${currency || ''} ${Number(amount).toFixed(2)}`; }
}
function groupLines(lines) {
  const groups = new Map();
  for (const line of lines) {
    const p = Object.fromEntries((line.customAttributes || []).map(a => [a.key, a.value]));
    const id = read(p, '_Bundle ID', '_tqb_bundle');
    if (!id) continue;
    const locked = Number(read(p, '_Fixed Box Quantity', '_tqb_locked_qty')) || 0;
    const box = /box/i.test(read(p, '_Bundle Type', '_tqb_type')) || locked > 0;
    const original = line.originalTotalSet?.shopMoney;
    const discounted = line.discountedTotalSet?.shopMoney || original;
    if (!groups.has(id)) groups.set(id, {
      id, option: read(p, '_Bundle Option', '_tqb_option', 'Offer') || 'Bundle',
      rule: read(p, '_Bundle Rule', '_tqb_rule'), box,
      items: [], units: 0, current: 0, original: 0, total: 0,
      currency: discounted?.currencyCode || original?.currencyCode || 'USD'
    });
    const g = groups.get(id);
    const quantity = Number(line.quantity || 0);
    const current = Number(line.currentQuantity ?? quantity);
    const amount = Number(discounted?.amount || 0);
    g.items.push({...line, locked, amount, quantity, current});
    g.units += quantity; g.current += current;
    g.original += Number(original?.amount ?? amount); g.total += amount;
  }
  return [...groups.values()];
}
function Extension() {
  const id = shopify.data?.selected?.[0]?.id;
  const [name,setName] = useState('');
  const [groups,setGroups] = useState([]);
  const [page,setPage] = useState(0);
  const [refresh,setRefresh] = useState(0);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setError('');
      try {
        if (!id) throw Error('Order ID not found.');
        let after = null, orderName = '', more = true;
        const lines = [];
        while (more) {
          const result = await shopify.query(QUERY, {variables:{id,after}});
          if (result.errors?.length) throw Error(result.errors.map(e=>e.message).join('; '));
          const order = result.data?.order;
          if (!order) throw Error('Order unavailable. Check read_orders permission.');
          orderName = order.name;
          lines.push(...order.lineItems.nodes);
          more = order.lineItems.pageInfo.hasNextPage;
          const next = order.lineItems.pageInfo.endCursor;
          if (more && (!next || next === after)) throw Error('Order pagination failed.');
          after = next;
        }
        if (!cancelled) { setName(orderName); setGroups(groupLines(lines)); setPage(0); }
      } catch(e) { if (!cancelled) {setGroups([]);setError(e.message || 'Unable to load order.');} }
      finally { if (!cancelled) setLoading(false); }
    }
    load(); return () => { cancelled = true; };
  }, [id,refresh]);
  // Keep complete groups together when possible; split large groups across pages.
  const pages = [];
  let batch = [], used = 0;
  const budget = 7;
  groups.forEach((g, index) => {
    let offset = 0;
    while (offset < g.items.length) {
      const remaining = g.items.length - offset;
      const cost = Math.min(remaining + 2, budget);
      if (batch.length && used + cost > budget) {
        pages.push(batch); batch = []; used = 0;
      }
      const count = Math.min(remaining, budget - used - 2);
      batch.push({g, index, offset, items:g.items.slice(offset,offset+count)});
      used += count + 2; offset += count;
      if (used >= budget) { pages.push(batch); batch=[]; used=0; }
    }
  });
  if (batch.length) pages.push(batch);
  const currentPage = Math.min(page, Math.max(0,pages.length-1));
  const units = groups.reduce((n,b)=>n+b.units,0);
  const boxes = groups.filter(b=>b.box).length;
  const totals = new Map();
  groups.forEach(g=>totals.set(g.currency,(totals.get(g.currency)||0)+g.total));
  const text = (value, props = {}) => h('s-text', props, value);
  const button = (label, onClick, props = {}) => h('s-button', {onClick, ...props}, label);
  const stack = (...children) => h('s-stack', {direction:'block', gap:'none'}, ...children);
  const inline = (...children) => h('s-stack', {direction:'inline', gap:'small'}, ...children);
  const refreshButton = button('Refresh', () => setRefresh(v=>v+1));
  let content;
  if (loading) content = inline(h('s-spinner'), text('Loading bundle details...'));
  else if (error) content = stack(h('s-banner', {tone:'critical'}, error), refreshButton);
  else if (!groups.length) content = stack(text('No BundleFlex items in this order.'), refreshButton);
  else content = h('s-stack',{direction:'block',gap:'small'},
    inline(text(`${name} · ${groups.length} bundles · ${units} units · ${boxes} box groups`), refreshButton),
    text(`Bundle subtotal: ${[...totals].map(([c,a])=>money(a,c)).join(' + ')}`,{type:'strong'}),
    ...(pages[currentPage] || []).map(({g,index,offset,items})=>h('s-box',{key:`${g.id}-${offset}`,border:'base',borderRadius:'base',padding:'small'},stack(
      text(`Bundle ${index+1} · ${g.option} · ${g.box?'Fixed box':'Quantity break'} · ${g.units} units${offset?' (continued)':''}`,{type:'strong'}),
      ...items.map(l=>text(`${l.title} · ${l.variantTitle||'Default variant'} × ${l.quantity} · ${money(l.amount,g.currency)}${l.locked>0?` · Fixed: ${l.locked}`:''}${l.current!==l.quantity?` · Current: ${l.current}`:''}`)),
      text(`Group subtotal: ${money(g.total,g.currency)}${g.original>g.total?` · Savings: ${money(g.original-g.total,g.currency)}`:''}`),
      text(`ID: ${g.id}`)
    ))),
    pages.length>1?inline(button('Previous',()=>setPage(p=>Math.max(0,p-1)),{disabled:currentPage===0}),text(`${currentPage+1} / ${pages.length}`),button('Next',()=>setPage(p=>Math.min(pages.length-1,p+1)),{disabled:currentPage>=pages.length-1})):null
  );
  return h('s-admin-block',{heading:'BundleFlex – Order Summary'},content);
}
