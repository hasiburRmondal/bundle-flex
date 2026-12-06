import '@shopify/ui-extensions/preact';
import {render} from 'preact';
import {useEffect,useState} from 'preact/hooks';
const yes=v=>v===true||v==='yes';
const fresh=(title='New option',qty=1,discount_value=0)=>({title,qty,discount_type:'percent',discount_value,preselect:false,unit_display:false,box_quantity:false,box_variation_fields:1,description_enabled:false,description:''});
const defaults=()=>[{...fresh('1pc'),preselect:true},fresh('2pc',2,10),{...fresh('5pc Box',5,20),box_quantity:true}];
export default async()=>{render(<Extension/>,document.body);};
async function gql(query,variables={}){const r=await shopify.query(query,{variables});if(r.errors?.length)throw Error(r.errors.map(e=>e.message).join('; '));return r.data;}
function normalize(rules,mode){if(rules.length>30||(mode==='manual'&&!rules.length))throw Error('Manual mode requires 1–30 options.');return rules.map((r,i)=>{const qty=Number(r.qty),value=Number(r.discount_value),fields=Number(r.box_variation_fields||1),type=r.discount_type==='fixed_bundle'?'fixed_bundle':'percent';if(!Number.isInteger(qty)||qty<1||qty>100||!Number.isInteger(fields)||fields<1||fields>20||!Number.isFinite(value)||value<0||(type==='percent'&&value>100)||(type==='fixed_bundle'&&value===0))throw Error(`Option ${i+1}: Invalid quantity or discount.`);return {title:String(r.title||qty+'pc').slice(0,100),qty,discount_type:type,discount_value:value,description:String(r.description||'').slice(0,2000),description_enabled:yes(r.description_enabled),preselect:yes(r.preselect),unit_display:yes(r.unit_display),box_quantity:yes(r.box_quantity),box_variation_fields:fields};});}
function Extension(){
 const id=shopify.data.selected?.[0]?.id;
 const [product,setProduct]=useState(null),[mode,setMode]=useState('disabled'),[rules,setRules]=useState(defaults),[enabled,setEnabled]=useState(false),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(''),[active,setActive]=useState(0),[section,setSection]=useState('title'),[editing,setEditing]=useState(false);
 useEffect(()=>{load();},[id]);
 async function load(){setLoading(true);setError('');setSuccess('');try{if(!id)throw Error('Product ID not found.');const d=await gql(`query($id:ID!){product(id:$id){id title metafield(namespace:"techievolve_qb",key:"rules"){jsonValue}} shop{metafield(namespace:"techievolve_qb",key:"global"){jsonValue}}}`,{id});if(!d.product)throw Error('Product not found.');const c=d.product.metafield?.jsonValue;setProduct(d.product);setMode(['global','manual','disabled'].includes(c?.mode)?c.mode:'disabled');setRules(Array.isArray(c?.rules)?c.rules:defaults());setEditing(false);setEnabled(yes(d.shop?.metafield?.jsonValue?.enabled));setActive(0);setSection('title');setDirty(false);}catch(e){setError(e.message);}finally{setLoading(false);}}
 function changed(){setDirty(true);setError('');setSuccess('');}
 function patch(k,v){setRules(old=>old.map((r,i)=>i===active?{...r,[k]:v}:r));changed();}
 function add(){if(rules.length>=30)return;setRules(old=>[...old,fresh()]);setActive(rules.length);setSection('title');setEditing(true);changed();}
 function remove(){if(rules.length<=1)return;setRules(old=>old.filter((_,i)=>i!==active));setActive(Math.max(0,active-1));changed();}
 function move(delta){const next=active+delta;if(next<0||next>=rules.length||saving)return;setRules(old=>{const copy=[...old];[copy[active],copy[next]]=[copy[next],copy[active]];return copy;});setActive(next);changed();}
 async function save(){setSaving(true);setError('');setSuccess('');try{if(!product||!id)throw Error('Product not found.');const c={mode,rules:normalize(rules,mode)};const d=await gql(`mutation($m:[MetafieldsSetInput!]!){metafieldsSet(metafields:$m){userErrors{message}}}`,{m:[{ownerId:id,namespace:'techievolve_qb',key:'rules',type:'json',value:JSON.stringify(c)}]});if(d.metafieldsSet.userErrors.length)throw Error(d.metafieldsSet.userErrors.map(e=>e.message).join('; '));setRules(c.rules);setDirty(false);setSuccess('Settings saved.');}catch(e){setError(e.message);}finally{setSaving(false);}}
 const r=rules[active];const val=e=>e.currentTarget.value;
 const number=(k,label,min,max,step=1)=><s-number-field label={label} value={String(r[k]??'')} min={min} max={max} step={step} disabled={saving} onChange={e=>patch(k,val(e))}/>;
 const check=(k,label)=><s-checkbox label={label} checked={yes(r[k])} disabled={saving} onChange={e=>patch(k,e.currentTarget.checked)}/>;
 return <s-admin-block heading="BundleFlex – Quantity Breaks"><s-stack direction="block" gap="small">
 {loading&&<s-spinner/>}{error&&<s-banner tone="critical">{error}</s-banner>}{success&&<s-text>{success}</s-text>}
 {!loading&&!product&&<s-button onClick={load}>Retry</s-button>}
 {!loading&&product&&<>
 <s-stack direction="inline" gap="small"><s-button variant="primary" loading={saving} disabled={!dirty||saving} onClick={save}>Save settings</s-button><s-button disabled={saving} onClick={load}>Reload</s-button></s-stack>
 {!editing&&<><s-select label="Quantity break mode" value={mode} disabled={saving} onChange={e=>{setMode(val(e));changed();}}><s-option value="disabled">Disabled</s-option><s-option value="global">Global Break</s-option><s-option value="manual">Manual Break</s-option></s-select>
 {!enabled&&mode!=='disabled'&&<s-text>Global master switch is off.</s-text>}
 {mode==='global'&&<s-text>Uses the global options when the master switch is enabled.</s-text>}{mode==='disabled'&&<s-text>BundleFlex is off. Customers use the standard Shopify purchase controls.</s-text>}
 </>}
 {mode==='manual'&&<>
 {!editing&&<>{rules.length>0&&<s-select label={`Select option (${rules.length})`} value={String(active)} disabled={saving} onChange={e=>setActive(Number(val(e)))}>{rules.map((item,i)=><s-option key={i} value={String(i)}>{`Option ${i+1} – ${item.title||'Untitled'}`}</s-option>)}</s-select>}
 {r&&<s-text>{`Position ${active+1} of ${rules.length} · ${r.qty} units · ${r.discount_type==='fixed_bundle'?'Fixed bundle price: '+r.discount_value:r.discount_value+'% discount'}`}</s-text>}
 <s-stack direction="inline" gap="small"><s-button disabled={saving||active===0||!r} onClick={()=>move(-1)}>Move up</s-button><s-button disabled={saving||active>=rules.length-1||!r} onClick={()=>move(1)}>Move down</s-button></s-stack>
 <s-stack direction="inline" gap="small"><s-button disabled={saving||!r} onClick={()=>{setSection('title');setEditing(true);}}>Edit option</s-button><s-button disabled={saving||rules.length>=30} onClick={add}>Add option</s-button><s-button tone="critical" disabled={saving||rules.length<=1} onClick={remove}>Remove option</s-button></s-stack></>}

 {editing&&r&&<><s-stack direction="inline" gap="small"><s-button disabled={saving} onClick={()=>setEditing(false)}>Back to options</s-button><s-text>{`Option ${active+1} – ${r.title||'Untitled'}`}</s-text></s-stack><s-select label="Edit settings" value={section} disabled={saving} onChange={e=>setSection(val(e))}><s-option value="title">Title &amp; quantity</s-option><s-option value="pricing">Discount pricing</s-option><s-option value="display">Display settings</s-option><s-option value="box">Box quantity</s-option><s-option value="description">Description</s-option></s-select>
 {section==='title'&&<><s-text-field label="Option title" value={r.title||''} disabled={saving} onChange={e=>patch('title',val(e))}/>{number('qty','Product quantity',1,100)}</>}
 {section==='pricing'&&<><s-select label="Discount type" value={r.discount_type||'percent'} disabled={saving} onChange={e=>patch('discount_type',val(e))}><s-option value="percent">Percentage discount</s-option><s-option value="fixed_bundle">Fixed bundle price</s-option></s-select>{number('discount_value','Discount value',0,r.discount_type==='fixed_bundle'?undefined:100,0.01)}</>}
 {section==='display'&&<>{check('preselect','Preselect this option')}{check('unit_display','Show price per unit')}</>}
 {section==='box'&&<>{check('box_quantity','Box Quantity')}{yes(r.box_quantity)&&number('box_variation_fields','Variation option fields',1,20)}</>}
 {section==='description'&&<>{check('description_enabled','Enable option description')}{yes(r.description_enabled)&&<s-text-area label="Option description" value={r.description||''} disabled={saving} onChange={e=>patch('description',val(e))}/>}</>}
 </>}
 </>}
 </>}
 </s-stack></s-admin-block>;
}
