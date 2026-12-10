export function completedCheckoutCount(rows:{email:string|null;payment_method:string|null;status:string}[],method:'card'|'pix') {
 return rows.filter(s=>!(s.email??'').toLowerCase().includes('@olaaura.com.br')&&s.status==='completed'&&(method==='pix'?(s.payment_method??'').startsWith('pix'):(s.payment_method??'card')==='card')).length;
}
