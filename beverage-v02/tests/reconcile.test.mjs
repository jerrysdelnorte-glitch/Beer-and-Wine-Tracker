import {test} from 'node:test';import assert from 'node:assert/strict';import {reconcile} from '../lib/reconcile.mjs';
const o={total:1070}, l=[{price:1000}], p=[{result:'SUCCESS',amount:1070,taxAmount:70}];
test('ordinary sale',()=>assert.equal(reconcile(o,l,p,[],[],[[]]),''));
test('discount',()=>assert.match(reconcile(o,l,p,[{}],[],[[]]),/Discount/));
test('refund',()=>assert.match(reconcile(o,l,p,[],[{}],[[]]),/Refund/));
test('quantity',()=>assert.match(reconcile(o,[{price:1000,unitQty:2000}],p,[],[],[[]]),/Quantity/));
test('missing tax',()=>assert.match(reconcile(o,l,[{result:'SUCCESS',amount:1070}],[],[],[[]]),/Pending/));
test('total mismatch',()=>assert.match(reconcile({...o,total:1080},l,p,[],[],[[]]),/differ/));

test('balanced but missing discounts remain pending',()=>assert.match(reconcile(o,l,p,null,[],[null]),/totals balance/));
test('missing discounts and unequal totals',()=>assert.match(reconcile({...o,total:1080},l,p,null,[],[null]),/differ/));
