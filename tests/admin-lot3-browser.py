import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/admin-lot3');OUT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
metrics=json.loads(Path('/dev-server/tests/fixtures/admin-menu-metrics.json').read_text());provider={'contracts':0,'brl':0}
metrics['pixAuto'].update({'createdInPeriod':0,'activeTotal':0})
metrics.update({'_metricsVersion':10,'checkoutCreatedTotalInPeriod':267,'checkoutCompletedTotalInPeriod':139})
metrics['revenueReconciliation']={'contracted':{'customers':40,'contracts':40,'unlinkedContracts':0,'brl':6000,'providers':{'stripe':{'contracts':20,'brl':3000},'woovi':{'contracts':20,'brl':3000},'asaas':provider,'inter':provider}},'recurring':{'contracts':38,'customers':35,'brl':5000},'complete':True,'activeProfiles':40,'activeBreakdown':{'recurring':35,'trial':2,'risk':2,'unverified':1,'unlinked':0},'trial':{'contracts':2,'brl':400},'risk':{'contracts':2,'brl':600},'unverified':{'contracts':0,'brl':0}}
def row(day,page,h,c,p,type='landing'):
 fields=['registered','suspicious','humans','engaged','scroll50','cta','checkout','ad','mobile','pix_modal','pix_generated','pix_copied','pix_paid','pix_abandoned','card_mounted','card_clicked','card_declined','card_paid','paid']
 return {**dict.fromkeys(fields,0),'day':day,'page':page,'type':type,'metrics_version':1,'coverage_complete':True,'registered':h+100,'suspicious':100 if type=='landing' else 0,'humans':h,'checkout':c,'paid':p,'pix_paid':p,'ad':h//2,'mobile':h//2}
pages=[row('2026-10-01','v2',3185,644,132),row('2026-12-01','v6',1238,226,19),row('2026-12-01','/v2/checkout',927,927,126,'checkout'),row('2026-12-01','/quiz',25,5,1)]
pages[2].update({'pix_paid':117,'pix_generated':200,'card_paid':9,'card_mounted':50})
hist=[]
for m,end in [('09',30),('10',31),('11',30),('12',10)]:
 for d in range(1,end+1):
  for t in ['landing','checkout']:hist.append(row(f'2026-{m}-{d:02}','v2' if t=='landing' else '/v2/checkout',100,20,5,t))
def ev(id,a,t='lite',d='2026-11-30'):return {'user_id':id,'action':a,'tier':t,'gateway':'stripe','created_at':d+'T12:00:00Z'}
hist=[dict(r,humans=0,checkout=0,paid=0,registered=0) for r in hist]+[row('2026-10-01','v2',3185,644,132),row('2026-12-01','v6',1238,226,19)]
events=[ev(f'a{i}','accepted') for i in range(3)]+[ev(f'c{i}','applied','cancel') for i in range(30)]+[x for i in range(2) for x in [ev(f'x{i}','accepted'),ev(f'x{i}','applied','cancel')]]
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);context=await signed_in_context(browser,viewport={'width':1280,'height':1800});calls=[];writes=[];errors=[];state={'error':False,'history':'normal','paged':True}
  async def intercept(route):
   req=route.request;u=urlparse(req.url);q=parse_qs(u.query);data=[]
   if '/functions/v1/' in u.path:
    name=u.path.split('/functions/v1/')[1];body=req.post_data_json or {};calls.append((name,body))
    if name not in {'admin-engagement-metrics','admin-monthly-churn','admin-churn-diagnosis','admin-business-dashboard'}:writes.append(name)
    data=metrics if name=='admin-engagement-metrics' else {'version':6,'months':[],'warnings':[]} if name=='admin-monthly-churn' else {'totalCanceled8_30d':0,'windowDays':60} if name=='admin-churn-diagnosis' else {'billing':[],'days':[],'warnings':[],'conversion':{'converted':5,'expected':10,'rate':50,'warnings':[]}}
   elif '/rest/v1/rpc/' in u.path:
    name=u.path.split('/rpc/')[1];body=req.post_data_json or {};calls.append((name,body))
    if name=='has_role':data=True
    elif name=='admin_page_metrics':
     if state['error']:return await route.fulfill(status=500,content_type='application/json',body=json.dumps({'message':'Falha simulada'}))
     previous=body.get('_from')=='2026-10-12';data={'metrics_version':1,'rows':[dict(r,humans=r['humans']//2) for r in pages] if previous else pages}
    elif name=='admin_billing_retention_conversion':data={'rows':[]}
    elif name=='admin_checkout_recovery_summary':data={'total':0,'sessions':[],'recoveryStats':{'emailsSent':0,'emailPeople':0,'emailSkipped':0,'emailFailed':0},'whatsappStats':{'stage1':0,'stage2':0,'errors':0,'skipped':0,'unique':0,'converted':0},'resultStats':{'recovered':0,'byEmail':0,'byWhatsapp':0,'organic':0,'notReturned':0}}
   elif '/rest/v1/' in u.path:
    table=u.path.split('/rest/v1/')[1];calls.append((table,q))
    if req.method not in {'GET','HEAD','OPTIONS'}:writes.append(table)
    if table=='admin_page_metrics_daily':
     offset=int(q.get('offset',['0'])[0]);data=hist[offset:offset+1000]
    elif table=='woovi_subscriptions':
     data=[{'subscription_id':f's{i}','customer_name':f'Pessoa simulada {i}','plan':'Essencial','value_cents':5990,'status':'CANCELADA' if i>=5 else 'ATIVA','next_charge_date':'2026-12-10','entry_paid_at':'2026-12-01T12:00:00Z','replaced_by_subscription_id':None} for i in range(7)]
    elif table=='woovi_charges' and req.method!='HEAD':data=[{'subscription_id':'s0','kind':'monthly','status':'PAID','due_date':'2026-12-10','paid_at':'2026-12-10T12:00:00Z','value_cents':5990},{'subscription_id':'s1','kind':'monthly','status':'PENDING','due_date':'2026-12-10','paid_at':None}]
    elif table=='retention_events':data=events if q.get('created_at',[''])[0].endswith('2026-11-11T00:00:00-03:00') else []
    elif table=='admin_metrics_daily':
     data=[{'day':d,'paying_subscribers':p,'recurring_contracts':p+1,'recurring_brl':p*100,'reconciliation_complete':True,'metrics_version':10} for d,p in [('2026-09-30',20),('2026-10-31',25),('2026-12-09',34)]]
     if state['history']=='missing':data=[data[0]]
    elif table=='checkout_sessions':data=[{'id':'a','email':None,'payment_method':'card','status':'completed'},{'id':'b','email':None,'payment_method':'pix_auto','status':'completed'}]
    elif table=='checkout_funnel_events':
     if 'or' in q:data=[{'id':'second','anon_session_id':'second','step':'page_view','created_at':'2026-12-01T12:00:00Z','payment_method':'card','plan':None,'detail':None,'meta':{}}]
     elif state['paged']:data=[{'id':f'{i:04}','anon_session_id':f's{i}','step':'page_view','created_at':'2026-12-01T12:00:00Z','payment_method':'card','plan':None,'detail':None,'meta':{}} for i in range(1000)]
   else:return await route.continue_()
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers={'content-range':'0-0/0'})
  await context.route('**/rest/v1/**',intercept);await context.route('**/functions/v1/**',intercept);await context.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
  page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.clock.set_fixed_time('2026-12-10T14:00:00Z')
   await page.goto('http://localhost:8080/admin/engajamento?tab=trial&from=2026-11-11&to=2026-12-10&period=custom',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Conversão e recuperação',exact=True)).to_be_visible()
   await expect(page.get_by_label('Começou o checkout',exact=True).get_by_text('267',exact=True)).to_be_visible()
   await expect(page.get_by_label('Pagou',exact=True).get_by_text('139',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='Comparativo de Landings',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='Comparativo de Checkouts',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='Primeira mensalidade: continuidade',exact=True)).to_be_visible()
   await expect(page.get_by_text('Sem taxa entre abriu checkout e começou: identidades diferentes. Primeira mensalidade permanece separada.',exact=True)).to_be_visible()
   landings=page.get_by_role('table',name='Comparativo de Landings',exact=True)
   v2=landings.get_by_role('row').filter(has=page.get_by_role('cell',name='v2',exact=True))
   v6=landings.get_by_role('row').filter(has=page.get_by_role('cell',name='v6',exact=True))
   await expect(v2.get_by_role('cell',name='3.185',exact=True)).to_be_visible()
   await expect(v2.get_by_role('cell',name='4,1%',exact=True)).to_be_visible()
   await expect(v2.get_by_role('cell',name='20,5%',exact=True)).to_be_visible()
   await expect(v6.get_by_role('cell',name='1,5%',exact=True)).to_be_visible()
   await expect(v6.get_by_role('cell',name='8,4%',exact=True)).to_be_visible()
   await expect(v2.get_by_text('amostra pequena',exact=True)).to_have_count(0)
   await expect(landings.get_by_role('row').filter(has_text='/quiz').get_by_text('amostra pequena',exact=True)).to_be_visible()
   checks=page.get_by_role('table',name='Comparativo de Checkouts',exact=True)
   for name in ['Pagou ÷ abriu','PIX pago ÷ código gerado','Cartão pago ≈ ÷ formulário aberto']:
    await expect(checks.get_by_role('columnheader',name=name,exact=True)).to_be_visible()
   cr=checks.get_by_role('row').filter(has_text='/v2/checkout')
   for value in ['13,6%','58,5%','18%']:await expect(cr.get_by_role('cell',name=value,exact=True)).to_be_visible()
   history=page.get_by_role('table',name='Histórico mensal de páginas',exact=True)
   hr=history.get_by_role('row').filter(has_text='2026-10').filter(has_text='landing: v2')
   await expect(hr.get_by_role('cell',name='4,1%',exact=True)).to_be_visible()
   await expect(hr.get_by_role('cell',name='20,5%',exact=True)).to_be_visible()
   for width in [1280,393,320]:
    for dark in [False,True]:
     await page.set_viewport_size({'width':width,'height':1800})
     await page.evaluate("document.documentElement.classList.toggle('dark',"+str(dark).lower()+")")
     await expect(page.get_by_label('Pagou',exact=True).get_by_text('139',exact=True)).to_be_visible()
     assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
     await page.screenshot(path=str(OUT/f'conversion-{width}-{dark}.png'),animations='disabled')
   print('check 0: taxas por contagem, referências, colunas mensais, amostra por linha e pt-BR em 6 telas')
   await page.screenshot(path=str(OUT/'conversion-1280.png'),animations='disabled')
   await page.get_by_role('button',name='Diagnósticos de instrumentação e recuperação histórica',exact=True).click()
   await expect(page.get_by_text('PAGOU',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Consultar Meta',exact=True)).to_be_visible()
   # A segunda página de eventos é compartilhada pelos dois diagnósticos.
   await expect(page.get_by_role('row').filter(has_text='Abriu o checkout').get_by_role('cell').filter(has_text=re.compile('^1001$'))).to_be_visible()
   assert any(n=='checkout_funnel_events' and 'or' in b for n,b in calls), 'paginação não exercitada'
   await page.get_by_role('button',name='Diagnósticos de instrumentação e recuperação histórica',exact=True).click()
   print('check 1: pares de identidade, tabelas, primeira mensalidade e paginação compartilhada')
   for width in [393,320]:
    await page.set_viewport_size({'width':width,'height':1800});await expect(page.get_by_label('Pagou',exact=True).get_by_text('139',exact=True)).to_be_visible();assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await page.screenshot(path=str(OUT/f'conversion-{width}.png'),animations='disabled')
   await page.get_by_role('tab',name='Cancelamentos e retenção',exact=True).click()
   await expect(page.get_by_role('heading',name='Cancelamentos e retenção',exact=True)).to_be_visible()
   await expect(page.get_by_label('Save Rate por pessoas',exact=True).get_by_text('8,6%',exact=True)).to_be_visible()
   await expect(page.get_by_label('Retidos',exact=True).get_by_text('3',exact=True)).to_be_visible()
   await expect(page.get_by_label('Cancelados',exact=True).get_by_text('32',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='Pessoas retidas × canceladas por semana',exact=True)).to_be_visible()
   for width in [1280,393,320]:
    await page.set_viewport_size({'width':width,'height':1800});assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await page.screenshot(path=str(OUT/f'cancellations-{width}.png'),animations='disabled')
   await page.evaluate("document.documentElement.classList.add('dark')")
   await page.screenshot(path=str(OUT/'cancellations-dark.png'),animations='disabled')
   await page.get_by_role('button',name='Eventos, motivos e diagnóstico de cancelamento',exact=True).click()
   await expect(page.get_by_role('heading',name='Retenção — Fluxo de Cancelamento (11/11/2026 – 10/12/2026 · BRT)',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Eventos, motivos e diagnóstico de cancelamento',exact=True).click()
   print('check 2: 3/32, 8,6%, semanal, detalhes e telas 1280/393/320 claro/escuro')
   await page.goto('http://localhost:8080/admin/engajamento?tab=revenue&from=2026-10-01&to=2026-10-31&period=custom',wait_until='domcontentloaded')
   payers=page.get_by_label('Assinantes pagantes ativos',exact=True)
   await expect(payers.get_by_text('25',exact=True)).to_be_visible();await expect(payers.get_by_text('+25% · +5 · melhor',exact=True)).to_be_visible();await expect(payers.get_by_text('Fechamento de 31/10/2026 · comparação com 30/09/2026',exact=True)).to_be_visible()
   state['history']='missing';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(payers.get_by_text('—',exact=True)).to_be_visible();await expect(payers.get_by_text('sem fechamento em 31/10',exact=True)).to_be_visible()
   await expect(page.get_by_label('Potencial mensal',exact=True).get_by_text('Posição atual · sem histórico comparável',exact=True)).to_be_visible()
   await page.goto('http://localhost:8080/admin/engajamento?tab=revenue&from=2026-12-10&to=2026-12-10&period=custom',wait_until='domcontentloaded');await expect(page.get_by_label('Assinantes pagantes ativos',exact=True).get_by_text('35',exact=True)).to_be_visible()
   print('check 3: Receita passada com/sem fechamento e posição atual quando inclui hoje')
   await page.goto('http://localhost:8080/admin/engajamento?tab=pix',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='PIX e disputas',exact=True)).to_be_visible()
   pix=page.get_by_role('region',name='Números-chave de PIX',exact=True)
   for title,value in [('Venceram','7'),('Pagos','1'),('Aguardando','1'),('Sem cobrança','3')]:
    await expect(pix.get_by_label(title,exact=True).get_by_text(value,exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='PIX por data de vencimento',exact=True)).to_be_visible()
   await expect(page.get_by_text('PIX Automático · Asaas · período e posição atual',exact=True)).to_have_count(0)
   await expect(page.get_by_text('Pessoa simulada 0',exact=True)).to_have_count(0)
   await page.get_by_role('button',name='Tabela de vencimentos e critérios',exact=True).click()
   await expect(page.get_by_role('row').filter(has_text='10/12/2026')).to_be_visible()
   await page.get_by_role('button',name='Tabela de vencimentos e critérios',exact=True).click()
   await page.get_by_role('button',name='Hoje, pessoa por pessoa',exact=True).click()
   await expect(page.get_by_text('Pessoa simulada 0',exact=True)).to_be_visible()
   for width in [1280,393,320]:
    for dark in [False,True]:
     await page.set_viewport_size({'width':width,'height':1800})
     await page.evaluate("document.documentElement.classList.toggle('dark',"+str(dark).lower()+")")
     await expect(pix.get_by_label('Venceram',exact=True).get_by_text('7',exact=True)).to_be_visible()
     assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'PIX overflow {width}'
     await page.screenshot(path=str(OUT/f'pix-{width}-{dark}.png'),animations='disabled')
   await page.get_by_role('button',name='Hoje, pessoa por pessoa',exact=True).click()
   await pix.get_by_label('Venceram',exact=True).get_by_role('button',name='Como Venceram é calculado',exact=True).click()
   await expect(page.get_by_text('Mandatos com entrada paga, sem substituição, cuja data prevista do débito é hoje.',exact=True)).to_be_visible()
   await page.keyboard.press('Escape')
   assert not any(n=='woovi-dispute-defense' for n,b in calls)
   print('check 5: PIX 7/1/1/3, barras, detalhes recolhidos, Asaas ausente, seis telas e nenhuma ação de provedor')
   metrics['pixAuto'].update({'createdInPeriod':4,'activeTotal':3})
   await page.reload(wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='PIX Automático · Asaas · período e posição atual',exact=True)).to_be_visible()
   print('check 6: Asaas aparece somente quando há dados')
   state['error']=True
   await page.goto('http://localhost:8080/admin/engajamento?tab=trial&from=2026-11-11&to=2026-12-10&period=custom',wait_until='domcontentloaded')
   await expect(page.get_by_text('Não foi possível carregar as páginas.',exact=True)).to_have_count(2)
   await expect(page.get_by_label('Abriu landing',exact=True).get_by_text('—',exact=True)).to_be_visible()
   assert not writes,writes
   assert not errors,errors
   assert not any(n=='admin-engagement-metrics' and b.get('dateFrom')=='2026-10-12' for n,b in calls),'métricas anteriores chamadas'
   print('check 4: erros não viram zero; zero escrita/envio/IA/provedores e sem métricas anteriores')
  except Exception:
   print('FAILED:',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
