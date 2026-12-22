import {test} from 'node:test';import assert from 'node:assert/strict';import {netSales,allocate} from '../lib/net-sales.mjs';
test('cent allocation',()=>assert.deepEqual(allocate(100,[1,1,1]),[34,33,33]));
test('paid total infers discount across mixed order',()=>{const a=netSales({total:900},[{price:400},{price:600}],[{result:'SUCCESS',amount:900,taxAmount:0}]);assert.deepEqual(a.map(x=>x.net),[360,540]);assert.ok(a[0].note);});
test('explicit discount not double counted',()=>{const a=netSales({total:3200},[{price:4000,discounts:{elements:[{amount:-800}]}}],[{result:'SUCCESS',amount:3200,taxAmount:0}]);assert.equal(a[0].net,3200);});
test('refund excludes tax',()=>{const a=netSales({total:1070},[{price:1000}],[{result:'SUCCESS',amount:1070,taxAmount:70,refunds:{elements:[{amount:535,taxAmount:35}]}}]);assert.equal(a[0].net,500);});
