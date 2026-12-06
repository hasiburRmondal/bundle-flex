// Resolve actual Shopify option values, never split the combined variant title.
function bfOptionValues(variant, count) {
  return Array.from({length:count}, (_,i) => String(variant.options?.[i] ?? variant[`option${i+1}`] ?? ''));
}
function bfMatchingVariants(variants, prefix, count) {
  return variants.filter(v => prefix.every((value,i) => bfOptionValues(v,count)[i] === value));
}
function bfResolveVariant(variants, values, count) {
  if(values.length !== count || values.some(v => !v)) return undefined;
  return bfMatchingVariants(variants,values,count).find(v => v.available);
}
function bfOptionChoices(variants, prefix, position, count) {
  const matches = bfMatchingVariants(variants,prefix,count);
  const values = [...new Set(matches.map(v => bfOptionValues(v,count)[position]).filter(Boolean))];
  return values.map(value => ({value, available:matches.some(v => v.available && bfOptionValues(v,count)[position] === value)}));
}

// Scope native control suppression to this widget's product section.
// Never remove theme blocks or modify the native product form.
function bundleflexHideNativeControls(widget) {
  const section = widget.closest('.shopify-section, [id^="shopify-section-"]');
  const details = widget.closest('.product-details, .product__info-container, product-info, .product-information__details, .product-single__meta');
  const scope = details || section;
  if (!scope) return () => {};
  const selectors = [
    'variant-picker', 'variant-selects', 'variant-radios', '.variant-picker',
    '.product-form__input--dropdown', '.product-form__input--pill', '.product-form__input--swatch',
    'quantity-selector-component', 'quantity-selector', '.quantity-selector', '.product-form__quantity',
    'quantity-input', '.buy-buttons-block', '.product-form-buttons', '.product-form__buttons',
    'add-to-cart-component', '.add-to-cart-button', '.product-form__submit',
    '.shopify-payment-button', 'shopify-accelerated-checkout',
    'button[name="add"]', 'input[type="submit"][name="add"]'
  ].join(',');
  const excluded = 'product-card, .product-card, quick-add-modal, .quick-add-modal, .quick-add, cart-drawer, .cart-drawer, product-recommendations, .related-products';
  const hidden = new Set();
  const apply = () => {
    if (!widget.isConnected || !scope.contains(widget)) return;
    for (const el of scope.querySelectorAll(selectors)) {
      if (el.contains(widget) || widget.contains(el) || el.closest(excluded)) continue;
      // Do not hide any wrapper containing another BundleFlex instance.
      if (el.querySelector('tqb-widget')) continue;
      el.classList.add('bundleflex-native-hidden');
      hidden.add(el);
    }
    // Sticky purchase bars may be siblings of product details in Horizon.
    if (section) for (const el of section.querySelectorAll('sticky-add-to-cart')) {
      if (el.contains(widget) || widget.contains(el) || el.closest(excluded)) continue;
      el.classList.add('bundleflex-native-hidden');
      hidden.add(el);
    }
    for (const el of hidden) if (!el.isConnected) hidden.delete(el);
  };
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(section || scope, {childList:true, subtree:true});
  return () => {
    observer.disconnect();
    for (const el of hidden) el.classList.remove('bundleflex-native-hidden');
    hidden.clear();
  };
}

if(!customElements.get('tqb-widget'))customElements.define('tqb-widget',class extends HTMLElement{connectedCallback(){if(this.ready)return;this.ready=true;try{const rules=JSON.parse(this.dataset.rules),variants=JSON.parse(this.dataset.variants);
if(!Array.isArray(rules)||!rules.length||!Array.isArray(variants)||!variants.length)throw Error("Missing BundleFlex rules or variants");
const optionNames=JSON.parse(this.dataset.optionNames||'[]');
const defaultProduct=this.dataset.defaultVariant==='true';
if(!defaultProduct&&(!Array.isArray(optionNames)||!optionNames.length||variants.some(v=>bfOptionValues(v,optionNames.length).some(x=>!x))))throw Error('Missing Shopify variant options');
const defaults={heading:'Select Quantity Option:',item_label:'Item',box_label:'Box',choose_variant:'Choose variant',total_label:'Total',select_message:'Select available variants',add_text:'Add to cart',buy_text:'Buy Now',success_message:'Bundle added to cart',adding_message:'Adding bundle…',option_color:'#e8003d',option_text_color:'#ffffff',add_color:'#e8003d',add_text_color:'#ffffff',buy_color:'#171717',buy_text_color:'#ffffff'};
let saved={};try{saved=JSON.parse(this.dataset.appearance||'null')||{};}catch{};
const cfg={...defaults};for(const k of Object.keys(defaults)){if(typeof saved[k]==='string'&&saved[k].trim()&&(!k.endsWith('_color')||/^#[0-9a-f]{6}$/i.test(saved[k])))cfg[k]=saved[k];}
for(const [key,css] of Object.entries({option_color:'--bf-accent',option_text_color:'--bf-option-text',add_color:'--bf-add-bg',add_text_color:'--bf-add-text',buy_color:'--bf-buy-bg',buy_text_color:'--bf-buy-text'}))this.style.setProperty(css,cfg[key]);
this.querySelector('h3').textContent=cfg.heading;this.querySelector('[data-add]').textContent=cfg.add_text;this.querySelector('[data-buy]').textContent=cfg.buy_text;const yes=v=>v===true||v==='yes';const $=s=>this.querySelector(s);const offers=$('[data-offers]'),rows=$('[data-rows]'),add=$('[data-add]'),buy=$('[data-buy]'),status=$('[data-status]');let busy=false;let index=Math.max(0,rules.findIndex(r=>yes(r.preselect)));const money=n=>new Intl.NumberFormat(undefined,{style:'currency',currency:this.dataset.currency||'USD'}).format(n/100);const selected=()=>Array.from(rows.querySelectorAll('[data-bf-row]')).map(row=>variants.find(v=>String(v.id)===row.dataset.variantId&&v.available));const update=()=>{const r=rules[index],v=selected(),units=yes(r.box_quantity)?r.qty:1;let total=v.reduce((s,x)=>s+(x?x.price*units:0),0);Array.from(rows.querySelectorAll('[data-row-price]')).forEach((el,i)=>{el.textContent=v[i]?money(v[i].price*units):'';});const complete=v.length>0&&v.every(Boolean);const foreign=r.discount_type==='fixed_bundle'&&this.dataset.currency!==this.dataset.defaultCurrency;let final=r.discount_type==='fixed_bundle'?Math.min(total,r.discount_value*100*(yes(r.box_quantity)?v.length:1)):total*(1-r.discount_value/100);$('[data-total]').textContent=complete?(foreign?'Final bundle price calculated at checkout':`${cfg.total_label}: ${money(final)}${yes(r.unit_display)?' · '+money(final/(units*v.length))+' per unit':''}`):cfg.select_message;add.disabled=buy.disabled=!complete||busy;};const render=()=>{const r=rules[index];offers.replaceChildren();rules.forEach((o,i)=>{const b=document.createElement('button');b.type='button';b.textContent=o.title;b.setAttribute('aria-pressed',String(i===index));b.onclick=()=>{index=i;status.textContent="";render();};offers.append(b);});$('[data-description]').textContent=yes(r.description_enabled)?r.description||'':'';rows.replaceChildren();const count=yes(r.box_quantity)?Number(r.box_variation_fields||1):Number(r.qty);for(let i=0;i<count;i++){const row=document.createElement('div');row.className='bf-variant-row';row.setAttribute('data-bf-row','');
const heading=document.createElement('div');heading.className='bf-row-heading';const name=document.createElement('span');name.textContent=`${yes(r.box_quantity)?cfg.box_label:cfg.item_label} ${i+1}`;const price=document.createElement('span');price.setAttribute('data-row-price','');heading.append(name,price);row.append(heading);
if(defaultProduct){if(variants[0].available)row.dataset.variantId=String(variants[0].id);else{const note=document.createElement('span');note.textContent='Out of stock';row.append(note);}}
else {
 const fields=document.createElement('div');fields.className='bf-option-fields';fields.style.setProperty('--bf-field-count',String(Math.min(optionNames.length,3)));row.append(fields);
 const controls=[];
 const refreshFields=()=>{
  const prefix=[];let complete=true;
  controls.forEach((select,position)=>{
   const previous=select.value;select.replaceChildren(new Option(`${cfg.choose_variant === 'Choose variant' ? 'Choose' : cfg.choose_variant} ${optionNames[position]}`,''));
   select.disabled=!complete;
   if(!complete)return;
   const choices=bfOptionChoices(variants,prefix,position,optionNames.length);
   for(const choice of choices){const option=new Option(choice.value+(choice.available?'':' — Out of stock'),choice.value);option.disabled=!choice.available;select.append(option);}
   if(choices.some(c=>c.value===previous&&c.available))select.value=previous;
   else if(variants.length===1&&choices.length===1&&choices[0].available)select.value=choices[0].value;
   if(!select.value){complete=false;return;}
   prefix.push(select.value);
  });
  const variant=complete?bfResolveVariant(variants,prefix,optionNames.length):undefined;
  row.dataset.variantId=variant?String(variant.id):'';
 };
 optionNames.forEach((optionName,position)=>{
  const field=document.createElement('label');field.className='bf-option-field';const fieldName=document.createElement('span');fieldName.textContent=optionName;const select=document.createElement('select');select.setAttribute('aria-label',`${name.textContent}: ${optionName}`);field.append(fieldName,select);fields.append(field);controls.push(select);
  select.onchange=()=>{status.textContent='';refreshFields();update();};
 });
 refreshFields();
}
rows.append(row);}update();};const submit=async(checkout)=>{const r=rules[index],v=selected();if(busy||!v.length||!v.every(Boolean))return;busy=true;add.disabled=buy.disabled=true;status.dataset.kind="pending";status.textContent=cfg.adding_message;const bundle=crypto.randomUUID();const quantities=new Map();for(const x of v)quantities.set(x.id,(quantities.get(x.id)||0)+(yes(r.box_quantity)?Number(r.qty):1));try{const root=this.dataset.root.replace(/\/$/,'')+'/';const drawer=document.querySelector('cart-drawer');
const notification=document.querySelector('cart-notification');
const ui=!checkout && (drawer||notification);
const payload={items:Array.from(quantities,([id,quantity])=>({id,quantity,properties:{'_Bundle ID':bundle,'_Bundle Rule':String(index),'_Bundle Option':r.title,'_Bundle Type':yes(r.box_quantity)?'Box':'Quantity break',...(yes(r.box_quantity)?{'_Fixed Box Quantity':String(quantity)}:{})}}))};
if(ui && typeof ui.getSectionsToRender==='function' && typeof ui.renderContents==='function'){
 payload.sections=ui.getSectionsToRender().map(x=>x.id||x.section).filter(Boolean).slice(0,5);
 payload.sections_url=location.pathname;
 ui.setActiveElement?.(add);
}
const response=await fetch(root+'cart/add.js',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
const data=await response.json();if(!response.ok)throw Error(data.description||data.message||'Unable to add bundle');
if(checkout){location.assign(root+'checkout');return;}
if(ui && data.sections && Object.values(data.sections).every(Boolean)){
 try{ui.classList.remove('is-empty');ui.renderContents({...data,...(data.items?.[0]||{}),sections:data.sections});status.dataset.kind="success";status.textContent=cfg.success_message;return;}catch(e){console.warn('BundleFlex: cart UI refresh failed',e);}
}
location.assign(root+'cart');
}catch(e){status.dataset.kind="error";status.textContent=e.message;}finally{busy=false;update();}};add.onclick=()=>submit(false);buy.onclick=()=>submit(true);render();
// Hide native purchase controls only after the BundleFlex widget initialized.
this.nativeControlsCleanup = bundleflexHideNativeControls(this);
this.setAttribute("data-bf-ready", "true");
}catch(error){this.nativeControlsCleanup?.();this.nativeControlsCleanup=null;this.removeAttribute("data-bf-ready");this.ready=false;console.error("BundleFlex: initialization failed",error);}
}
disconnectedCallback(){
  this.nativeControlsCleanup?.();
  this.nativeControlsCleanup = null;
  this.removeAttribute("data-bf-ready");
  this.ready = false;
}
});
