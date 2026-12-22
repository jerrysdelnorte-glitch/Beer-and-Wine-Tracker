// Conservative verification: only ordinary, fully evidenced orders clear review.
export function reconcile(o,lines,payments,orderDiscounts,refunds,lineDiscounts){
 const issues=[];
 if(orderDiscounts?.length||lineDiscounts.some(x=>x?.length))issues.push('Discount discrepancy: allocation not verified');
 if(refunds.length||payments.some(p=>p.refunds?.elements?.length)||lines.some(l=>l.refunded||l.exchanged))issues.push('Refund discrepancy: allocation not verified');
 if(lines.some(l=>l.unitQty!=null&&l.unitQty!==1000))issues.push('Quantity discrepancy: nonstandard unit quantity');
 if(lines.some(l=>!Number.isSafeInteger(l.price)||l.price<0||l.isRevenue===false||l.voided||l.deleted||l.modifications?.elements?.length))issues.push('Pending: line price, modifier or void requires review');
 const successful=payments.filter(p=>p.result==='SUCCESS');
 if(!successful.length||successful.some(p=>!Number.isSafeInteger(p.amount)||!Number.isSafeInteger(p.taxAmount))||!Number.isSafeInteger(o.total))issues.push('Pending: payment or tax evidence incomplete');
 else if(successful.reduce((s,p)=>s+p.amount,0)!==o.total||lines.reduce((s,l)=>s+l.price,0)+successful.reduce((s,p)=>s+p.taxAmount,0)!==o.total)issues.push('Pending: order subtotal, tax and payment totals differ');
 // Missing discount collections are not proof of zero discounts. A balanced
 // order is useful evidence but cannot rule out offsetting adjustments.
 if(!issues.length&&(orderDiscounts===null||lineDiscounts.some(x=>x===null)))issues.push('Pending: order totals balance; discount details unavailable');
 return issues.join('; ');
}
