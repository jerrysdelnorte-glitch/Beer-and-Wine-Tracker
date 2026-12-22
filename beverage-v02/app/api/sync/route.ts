import {allowed,db} from '../../../lib/server';
import {reconcile} from '../../../lib/reconcile.mjs';
export const maxDuration=60;
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function cloverFetch(url:string){
  for(let attempt=0;attempt<3;attempt++){
    await sleep(1000);
    const r=await fetch(url,{headers:{Authorization:`Bearer ${process.env.CLOVER_API_TOKEN}`},cache:'no-store'});
    if(r.status!==429)return r;
    const header=r.headers.get('Retry-After');
    const seconds=header===null?NaN:Number(header);
    const wait=header===null?2000*2**attempt:Number.isFinite(seconds)?seconds*1000:Date.parse(header)-Date.now();
    if(attempt===2||!Number.isFinite(wait)||wait>8000)throw Error(`Clover rate limit (429); Retry-After: ${header??'not supplied'}. Sync stopped without importing sales.`);
    await sleep(Math.max(1000,wait));
  }
  throw Error('Clover rate limit');
}
async function list(path:string,params:string[]=[]){const rows:any[]=[];for(let offset=0;;offset+=100){const q=new URLSearchParams();for(const p of params){const i=p.indexOf('=');q.append(p.slice(0,i),p.slice(i+1));}q.set('limit','100');q.set('offset',String(offset));const r=await cloverFetch(`https://api.clover.com/v3/merchants/${encodeURIComponent(process.env.CLOVER_MERCHANT_ID!)}/${path}?${q}`);if(!r.ok)throw Error(`Clover GET /v3/merchants/{merchant}/${path} HTTP ${r.status}`);const j=await r.json();if(!Array.isArray(j.elements))throw Error('Unexpected Clover response');rows.push(...j.elements);if(j.elements.length<100)return rows;}}
export async function POST(req:Request){
  if(!await allowed(req))return Response.json({error:'Unauthorized'},{status:401});
  try{
    if(!process.env.CLOVER_API_TOKEN||!process.env.CLOVER_MERCHANT_ID)throw Error('Configure Clover credentials');
    const {from,to}=await req.json();const start=Date.parse(from),end=Date.parse(to);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>8*86400000)throw Error('Choose a period of up to 8 days');
    const categories=await list('categories');const map=new Map<string,string>();
    for(const c of categories){const name=String(c.name).trim().toLowerCase();if(!['beer','wine','beer/wine'].includes(name))continue;for(const item of await list(`categories/${encodeURIComponent(c.id)}/items`))if(item.id)map.set(item.id,name==='beer'?'Beer':name==='wine'?'Wine':'Beer/Wine');}
    if(!map.size)throw Error('No Beer or Wine items found');
    const orders=await list('orders',[`filter=createdTime>=${start}`,`filter=createdTime<${end}`,'expand=payments,lineItems,lineItems.discounts,lineItems.modifications,discounts,payments.refunds']);
    const rows=new Map<string,any>();let paid=0,skipped=0,lineCount=0,matched=0,fallbacks=0;
    for(const o of orders){
      // Open/unpaid orders can lack expanded collections; only paid orders qualify.
      if(o.paymentState!=='PAID'){skipped++;continue;}
      if(!o.id)throw Error('Paid Clover order missing ID; no sales imported');
      const path=`orders/${encodeURIComponent(o.id)}`;
      let payments=o.payments?.elements,lines=o.lineItems?.elements;
      if(!Array.isArray(payments)||o.payments?.next){payments=await list(`${path}/payments`);fallbacks++;}
      if(!Array.isArray(lines)||o.lineItems?.next){lines=await list(`${path}/line_items`);fallbacks++;}
      if(!payments.length)throw Error(`Paid order ${o.id} has no payments; no sales imported`);
      if(!lines.length&&o.total>0)throw Error(`Paid order ${o.id} has no line items; no sales imported`);
      lineCount+=lines.length;
      const beverage=lines.filter((l:any)=>map.has(l.item?.id));matched+=beverage.length;
      const successful=payments.filter((p:any)=>p.result==='SUCCESS');
      if(o.paymentState!=='PAID'||!successful.length||!Number.isFinite(o.total)||successful.some((p:any)=>!Number.isFinite(p.amount))||successful.reduce((s:number,p:any)=>s+p.amount,0)<o.total){skipped++;continue;}
      paid++;
      if(!beverage.length)continue;
      // Explicitly retrieve evidence; missing collections must never imply zero discounts/refunds.
      let review:string;
      try{
        // Avoid the nested discount collection endpoint that returned HTTP 405.
        // Use expanded collections when present and verify the whole order arithmetic.
        const discounts=Array.isArray(o.discounts?.elements)&&!o.discounts?.next?o.discounts.elements:null;
        const refunds:any[]=[];
        for(const p of successful){if(!p.id)throw Error('Missing payment ID');if(!Array.isArray(p.refunds?.elements)||p.refunds?.next)throw Error('Refund collection not expanded');refunds.push(...p.refunds.elements);}
        const lineDiscounts=lines.map((l:any)=>Array.isArray(l.discounts?.elements)&&!l.discounts?.next?l.discounts.elements:null);
        review=reconcile(o,lines,payments,discounts,refunds,lineDiscounts);

      }catch(e){review='Pending: reconciliation evidence unavailable ('+(e instanceof Error?e.message:'request failed')+')';}
      for(const l of beverage){
        if(!l.id||!Number.isFinite(l.price)||!Number.isFinite(o.createdTime))throw Error('Missing sale ID, price or date; no sales imported');
        rows.set(l.id,{id:l.id,date:new Date(o.createdTime).toISOString(),clover_id:l.item.id,name:l.name||l.item.id,category:map.get(l.item.id),quantity:1,revenue:l.price/100,review});
      }
    }
    const count=rows.size;
    if(count){const {error}=await db().from('sales').upsert([...rows.values()],{onConflict:'id'});if(error)throw Error(error.message);}
    const detail=`Imported ${count} candidate lines; ${from} to ${to}; beverage products=${map.size}; orders=${orders.length}; verified paid orders=${paid}; fallback requests=${fallbacks}; skipped orders=${skipped}; line items=${lineCount}; matching beverage items=${matched}; staged revenue=${([...rows.values()].reduce((s,r)=>s+r.revenue,0)).toFixed(2)}; ${[...rows.values()].filter(r=>!r.review).length} verified; ${[...rows.values()].filter(r=>r.review).length} pending; importer=v0.12`;
    const {error:logError}=await db().from('sync_runs').insert({detail});if(logError)throw Error(`Sales upsert completed but log failed: ${logError.message}`);
    return Response.json({count,detail});
  }catch(e){return Response.json({error:e instanceof Error?e.message:'Sync failed'},{status:400});}
}
