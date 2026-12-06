import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const code=readFileSync(new URL('../extensions/bundleflex-discount/src/cart_lines_discounts_generate_run.js',import.meta.url),'utf8');
const {cartLinesDiscountsGenerateRun:run}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const line=(id,q=1,mode='global')=>({id,quantity:q,cost:{amountPerQuantity:{amount:'20'}},bundle:{value:'bundle'},rule:{value:'0'},merchandise:{product:{id:'p',metafield:{jsonValue:{mode}}}}});
const input=(r,lines,enabled=true)=>({shop:{metafield:{jsonValue:{enabled,rules:[r]}}},cart:{lines},presentmentCurrencyRate:1});
const rule={qty:2,title:'2pc',discount_type:'percent',discount_value:10};
test('mixed variants',()=>assert.equal(run(input(rule,[line('a'),line('b')])).operations[0].productDiscountsAdd.candidates[0].value.percentage.value,10));
test('incomplete bundle',()=>assert.deepEqual(run(input(rule,[line('a')])),{operations:[]}));
test('disabled',()=>assert.deepEqual(run(input(rule,[line('a',2,'disabled')])),{operations:[]}));
test('master off',()=>assert.deepEqual(run(input(rule,[line('a',2)],false)),{operations:[]}));
test('two boxes',()=>assert.equal(run(input({...rule,box_quantity:true,box_variation_fields:2},[line('a',4)])).operations.length,1));
test('fixed price',()=>assert.equal(run(input({...rule,discount_type:'fixed_bundle',discount_value:30},[line('a',2)])).operations[0].productDiscountsAdd.candidates[0].value.percentage.value,25));

test('unconfigured product is disabled',()=>{const l=line('a',2);delete l.merchandise.product.metafield;assert.deepEqual(run(input(rule,[l])),{operations:[]});});
test('invalid or missing mode is disabled',()=>{for(const mode of ['', 'invalid', null])assert.deepEqual(run(input(rule,[line('a',2,mode)])),{operations:[]});});
test('explicit manual rules remain active',()=>{const l=line('a',2,'manual');l.merchandise.product.metafield.jsonValue.rules=[rule];assert.equal(run(input(rule,[l])).operations.length,1);});

test('readable properties',()=>{const l=line('a',2);l.readableBundle=l.bundle;l.readableRule=l.rule;delete l.bundle;delete l.rule;assert.equal(run(input(rule,[l])).operations.length,1);});
test('legacy and readable carts together',()=>{const a=line('a',2),b=line('b',2);b.readableBundle={value:'new-bundle'};b.readableRule=b.rule;delete b.bundle;delete b.rule;assert.equal(run(input(rule,[a,b])).operations[0].productDiscountsAdd.candidates.length,2);});
