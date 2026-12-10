import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/admin-pix-correction');expect.set_options(timeout=15000)
metrics=json.loads(Path('/dev-server/tests/fixtures/admin-menu-metrics.json').read_text());metrics['pixAuto'].update({'createdInPeriod':0,'activeTotal':0})
# Ordem: pagos, aguardando, sem cobrança, negados.
counts=[(26,3,0,2,1),(27,3,0,1,4),(28,7,0,0,3),(29,6,0,4,3),(30,5,0,3,2),(1,2,0,1,0),(2,2,0,2,1),(3,5,1,0,2),(4,2,0,2,2),(5,4,0,1,1),(6,4,0,2,3),(7,8,1,2,1),(8,4,0,2,2),(9,7,0,0,1),(10,5,0,5,3)]
subs=[];charges=[]
for day,p,a,s,n in counts:
 d=f'2026-{"11" if day>10 else "12"}-{day:02}'
 for kind,num in [('paid',p),('waiting',a),('stopped',s),('denied',n)]:
  for i in range(num):
   id=f'{d}-{kind}-{i}';sub={'id':id,'subscription_id':id,'customer_name':f'Pessoa {id}','plan':'Essencial','value_cents':2990,'status':'REJEITADA' if kind=='denied' else 'ATIVA','next_charge_date':'2027-01-10' if kind=='paid' else d,'entry_paid_at':'2026-11-01T12:00:00Z','replaced_by_subscription_id':None};subs.append(sub)
   if kind in ['paid','waiting']:charges.append({'id':id,'subscription_id':id,'kind':'monthly','status':'PAID' if kind=='paid' else 'PENDING','due_date':d,'paid_at':d+'T12:00:00Z' if kind=='paid' else None,'value_cents':2990})
# Entrada só na parcela e um pago substituído não saem da coorte.
for sub in [s for s in subs if s['next_charge_date']=='2027-01-10'][:3]:
 sub['entry_paid_at']=None;charges.append({'id':'entry-'+sub['id'],'subscription_id':sub['id'],'kind':'entry','paid_at':'2026-11-01T12:00:00Z'})
next(s for s in subs if '2026-12-10-paid-0'==s['id'])['replaced_by_subscription_id']='replacement'
# D+1 é mantido na lista; pagamento 91 dias antes fica fora.
next(c for c in charges if c['id']=='2026-12-10-paid-1')['paid_at']='2026-12-11T03:00:00Z'
charges.append({'id':'bad-before','subscription_id':'2026-12-10-denied-0','kind':'monthly','status':'PAID','due_date':'2026-12-10','paid_at':'2026-09-10T12:00:00Z','value_cents':100})
# Páginas com mais de mil linhas, todas sem efeito na coorte.
for i in range(1001):
 subs.append({'id':f'z{i:04}','subscription_id':f'z{i:04}','status':'ATIVA','next_charge_date':'2026-12-10','entry_paid_at':None,'replaced_by_subscription_id':'new'})
 charges.append({'id':f'zcharge{i:04}','subscription_id':'2026-12-10-denied-0','kind':'entry','paid_at':'2026-11-01T12:00:00Z'})
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);ctx=await signed_in_context(browser,viewport={'width':1280,'height':1800});calls=[];writes=[];errors=[]
  async def intercept(route):
   req=route.request;u=urlparse(req.url);q=parse_qs(u.query);data=[];name=u.path.split('/')[-1];calls.append((name,q,req.method))
   if '/functions/v1/' in u.path:
    if name not in ['admin-engagement-metrics','admin-monthly-churn','admin-churn-diagnosis','admin-business-dashboard']:writes.append(name)
    data=metrics if name=='admin-engagement-metrics' else {'version':6,'months':[],'warnings':[]} if name=='admin-monthly-churn' else {'totalCanceled8_30d':0,'windowDays':60} if name=='admin-churn-diagnosis' else {'days':[],'billing':[],'warnings':[]}
   elif '/rpc/' in u.path:
    data=True if name=='has_role' else {'rows':[]} if name in ['admin_billing_retention_conversion','admin_page_metrics'] else {'total':0,'sessions':[],'recoveryStats':{'emailsSent':0,'emailPeople':0,'emailSkipped':0,'emailFailed':0},'whatsappStats':{'stage1':0,'stage2':0,'errors':0,'skipped':0,'unique':0,'converted':0},'resultStats':{'recovered':0,'byEmail':0,'byWhatsapp':0,'organic':0,'notReturned':0}}
   else:
    if req.method not in ['GET','HEAD','OPTIONS']:writes.append(name)
    if name=='woovi_subscriptions':
     data=subs
     if 'next_charge_date' in q:data=[s for s in data if '2026-11-26'<=s['next_charge_date']<='2026-12-10']
     if q.get('subscription_id',[''])[0].startswith('in.'):
      ids=q['subscription_id'][0][3:].strip('()').split(',');data=[s for s in data if s['subscription_id'] in ids]
    elif name=='woovi_charges' and req.method!='HEAD':
     data=charges
     if 'due_date' in q:data=[c for c in data if c.get('kind')!='entry' and c.get('paid_at') and '2026-11-26'<=c.get('due_date','')<='2026-12-10']
     if q.get('subscription_id',[''])[0].startswith('in.'):
      ids=q['subscription_id'][0][3:].strip('()').split(',');data=[c for c in data if c['subscription_id'] in ids]
    offset=int(q.get('offset',['0'])[0]);data=data[offset:offset+int(q.get('limit',['1000'])[0])]
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers={'content-range':'0-0/0'})
  await ctx.route('**/rest/v1/**',intercept);await ctx.route('**/functions/v1/**',intercept);await ctx.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
  page=await ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.clock.set_fixed_time('2026-12-10T15:20:00Z');await page.goto('http://localhost:8080/admin/engajamento?tab=pix',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='PIX e disputas',exact=True)).to_be_visible()
   region=page.get_by_role('region',name='Números-chave de PIX',exact=True)
   for title,value in [('Venceram','13'),('Pagos','5'),('Aguardando','0'),('Sem cobrança','5')]:await expect(region.get_by_label(title,exact=True).get_by_text(value,exact=True)).to_be_visible()
   assert any(n=='woovi_subscriptions' and q.get('offset')==['1000'] for n,q,m in calls)
   assert any(n=='woovi_charges' and q.get('offset')==['1000'] for n,q,m in calls)
   print('check 1: 13/5/0/5, ciclos avançados e paginação de mandatos/parcelas >1000')
   await page.get_by_role('button',name='Tabela de vencimentos e critérios',exact=True).click()
   table=page.get_by_role('table').filter(has=page.get_by_role('columnheader',name='Venceram',exact=True))
   for date,expected in [('10/12/2026',[13,5,0,5,3]),('07/12/2026',[12,8,1,2,1]),('28/11/2026',[10,7,0,0,3])]:
    row=table.get_by_role('row').filter(has=page.get_by_role('cell',name=date,exact=True));await expect(row).to_be_visible();assert (await row.get_by_role('cell').all_text_contents())[1:6]==[str(v) for v in expected]
   allrows=await table.get_by_role('row').all_text_contents();totals=await table.locator('tbody tr').evaluate_all('(rows)=>[1,2,3,4,5].map(i=>rows.reduce((n,r)=>n+Number(r.cells[i].textContent),0))');assert totals==[125,67,2,27,29],totals
   await page.get_by_role('button',name='Tabela de vencimentos e critérios',exact=True).click()
   await page.get_by_role('button',name='Hoje, pessoa por pessoa',exact=True).click()
   await expect(page.get_by_text('Pessoa 2026-12-10-paid-0',exact=True)).to_be_visible();await expect(page.get_by_text('Pago na janela seguinte',exact=True)).to_be_visible()
   print('check 2: janela125/67/2/27/29, exemplos, pagos com nome/plano e D+1')
   await page.get_by_role('button',name='Hoje, pessoa por pessoa',exact=True).click()
   for width in [1280,393,320]:
    for dark in [False,True]:
     await page.set_viewport_size({'width':width,'height':1800});await page.evaluate("document.documentElement.classList.toggle('dark',"+str(dark).lower()+")");await expect(region.get_by_label('Pagos',exact=True).get_by_text('5',exact=True)).to_be_visible();assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await page.screenshot(path=str(OUT/f'pix-{width}-{dark}.png'),animations='disabled')
   await region.get_by_label('Pagos',exact=True).get_by_role('button',name='Como Pagos é calculado',exact=True).click();await expect(page.get_by_text('Parcelas não-entry pagas com vencimento hoje e dia do pagamento em BRT igual ou posterior ao vencimento. Pagamento anterior ao vencimento não conta; inclui pagamento na janela seguinte e mandatos já avançados ou substituídos.',exact=True)).to_be_visible()
   assert not writes,writes;assert not errors,errors
   print('check 3: 1280/393/320 claro/escuro, critério e nenhuma escrita/envio/IA/provedor')
  except Exception:
   print('ERRORS',errors);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
