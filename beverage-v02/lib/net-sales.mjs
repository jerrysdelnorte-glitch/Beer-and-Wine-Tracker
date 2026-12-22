// All allocation is in integer cents. Never use current catalog prices as historical prices.
export function allocate(total,weights){const sum=weights.reduce((a,b)=>a+b,0);if(!sum)return weights.map(()=>0);const raw=weights.map(w=>total*w/sum),out=raw.map(Math.floor);let left=total-out.reduce((a,b)=>a+b,0);const rank=raw.map((v,i)=>[v-out[i],i]).sort((a,b)=>b[0]-a[0]);for(let i=0;i<left;i++)out[rank[i][1]]++;return out;}
export function netSales(order,lines,payments){
 const notes=[];const gross=lines.map(l=>Number.isSafeInteger(l.price)&&l.price>=0?l.price:0);const sum=gross.reduce((a,b)=>a+b,0);
 const paid=payments.filter(p=>p.result==='SUCCESS');const complete=paid.length>0&&paid.every(p=>Number.isSafeInteger(p.taxAmount)&&Number.isSafeInteger(p.amount))&&Number.isSafeInteger(order.total)&&paid.reduce((a,p)=>a+p.amount,0)===order.total;
 const target=complete?order.total-paid.reduce((a,p)=>a+p.taxAmount,0):null;
 const eligible=lines.every(l=>!l.voided&&!l.deleted&&l.isRevenue!==false&&!l.modifications?.elements?.length&&(l.unitQty==null||l.unitQty===1000));
 const evidence=lines.every(l=>Array.isArray(l.discounts?.elements)&&!l.discounts.next)&&Array.isArray(order.discounts?.elements)&&!order.discounts.next;
 const explicit=lines.map((l,i)=>Math.min(gross[i],(l.discounts?.elements??[]).reduce((a,d)=>a+(Number.isSafeInteger(d.amount)?Math.abs(d.amount):Number.isFinite(d.percentage)?Math.round(gross[i]*d.percentage/100):0),0)));
 let discounts=explicit.slice();const remaining=gross.map((g,i)=>g-explicit[i]);const residual=target===null?null:sum-target-explicit.reduce((a,b)=>a+b,0);
 if(eligible&&residual!==null&&residual>=0&&residual<=remaining.reduce((a,b)=>a+b,0)){const extra=allocate(residual,remaining);discounts=discounts.map((d,i)=>d+extra[i]);if(residual)notes.push('Order discount inferred from paid totals; allocated proportionally');}else notes.push('Order totals or quantities incomplete; available item discounts only');
 if(!evidence)notes.push('Discount details incomplete');
 const refunds=paid.flatMap(p=>p.refunds?.elements??[]);let refundTotal=0;for(const f of refunds){if(Number.isSafeInteger(f.amount)&&Number.isSafeInteger(f.taxAmount))refundTotal+=Math.max(0,Math.abs(f.amount)-Math.abs(f.taxAmount));else notes.push('Refund amount excluding tax unavailable');}
 if(paid.some(p=>!Array.isArray(p.refunds?.elements)||p.refunds.next)||lines.some(l=>l.refunded||l.exchanged))notes.push('Refund evidence incomplete');
 const net=gross.map((g,i)=>g-discounts[i]);const cap=net.reduce((a,b)=>a+b,0);if(refundTotal>cap)notes.push('Refund exceeds merchandise total');const allocated=allocate(Math.min(refundTotal,cap),net);if(refundTotal)notes.push('Refund allocated proportionally; item attribution estimated');
 return gross.map((g,i)=>({gross:g,discount:discounts[i],refund:allocated[i],net:net[i]-allocated[i],note:[...new Set(notes)].join('; ')}));
}
