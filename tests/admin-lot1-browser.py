import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/admin-lot1');ROOT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
metrics=json.loads((Path(__file__).parent/'fixtures/admin-menu-metrics.json').read_text())
provider={'contracts':0,'brl':0}
metrics.update({'_metricsVersion':10,'_snapshot_computed_at':'2026-12-10T10:00:00Z','totalCostBRL':140,'totalCostUSD':28,'activeUsers':35,'activationRate':50,'activatedUsersCount':10,'payingUsersCount':20,'silentPayersCount':5,'closureDialogadaPct':60,'closureDialogada':6,'closureTotal':10,'closureUnilateralPct':20,'closureNoShowPct':20,'correctionsWeekly':[{'week':f'2026-11-{day}','total':10,'users':5,'per_user':value} for day,value in [('03',2),('10',3),('17',1),('24',4)]],'costAlertActive':True,'avgDailyCostBRL':20,'dailyCostAlertBRL':10,'aiExpandedTrackingSince':'2026-09-01','aiCostGroups':[{'key':'aura','costUSD':20,'costBRL':100,'calls':120,'details':[]},{'key':'business','costUSD':8,'costBRL':40,'calls':30,'details':[]}],'unpricedAiUsage':[]})
metrics['revenueReconciliation']={'contracted':{'customers':40,'contracts':40,'unlinkedContracts':0,'brl':6000,'providers':{'stripe':{'contracts':20,'brl':3000},'woovi':{'contracts':20,'brl':3000},'asaas':provider,'inter':provider}},'recurring':{'contracts':38,'customers':35,'brl':5000},'complete':True,'providerUpdatedAt':'2026-12-10T10:00:00Z','activeProfiles':40,'activeBreakdown':{'recurring':35,'trial':2,'risk':2,'unverified':1,'unlinked':0},'trial':{'contracts':2,'brl':400},'risk':{'contracts':2,'brl':600},'unverified':{'contracts':0,'brl':0}}
history=[{'day':day,'paying_subscribers':payers,'recurring_contracts':contracts,'recurring_brl':revenue,'reconciliation_complete':True,'metrics_version':10} for day,payers,contracts,revenue in [('2026-10-31',30,32,4000),('2026-11-01',31,33,4200),('2026-11-04',32,34,4400),('2026-11-07',34,37,4700),('2026-11-10',35,38,5000)]]
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  state={'mode':'normal'};calls=[];writes=[];errors=[]
  async def intercept(route):
   req=route.request;u=urlparse(req.url);data=[]
   if '/functions/v1/' in u.path:
    name=u.path.split('/functions/v1/')[1];body=req.post_data_json or {};calls.append((name,body))
    allowed={'admin-engagement-metrics','admin-monthly-churn','admin-churn-diagnosis','admin-business-dashboard'}
    if name not in allowed:writes.append(name)
    data=metrics if name=='admin-engagement-metrics' else {'months':[]} if name=='admin-monthly-churn' else {'billing':[],'days':[],'issues':[],'conversion':{'cohorts':[],'warnings':[]},'warnings':[]}
   elif '/rest/v1/rpc/' in u.path:
    name=u.path.split('/rpc/')[1]
    data=True if name=='has_role' else {'rows':[]} if name=='admin_billing_retention_conversion' else {'total':0,'sessions':[],'recoveryStats':{'emailsSent':0,'emailPeople':0,'emailSkipped':0,'emailFailed':0},'whatsappStats':{'stage1':0,'stage2':0,'errors':0,'skipped':0,'unique':0,'converted':0},'resultStats':{'recovered':0,'byEmail':0,'byWhatsapp':0,'organic':0,'notReturned':0}} if name=='admin_checkout_recovery_summary' else []
   elif '/rest/v1/' in u.path:
    table=u.path.split('/rest/v1/')[1]
    if req.method not in {'GET','HEAD','OPTIONS'}:writes.append('write:'+table)
    if table=='admin_metrics_daily':
     if state['mode']=='error':return await route.fulfill(status=500,content_type='application/json',body=json.dumps({'error':'Falha simulada'}))
     data=[] if state['mode']=='empty' else [dict(row,metrics_version=9) for row in history] if state['mode']=='wrong_version' else history
   else:return await route.continue_()
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers={'content-range':'0-0/0'})
  await context.route('**/rest/v1/**',intercept);await context.route('**/functions/v1/**',intercept)
  await context.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
  page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.clock.set_fixed_time('2026-12-10T12:00:00Z')
   await page.goto('http://localhost:8080/admin/engajamento?tab=revenue&from=2026-11-01&to=2026-11-10&period=custom',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Receita e base',exact=True)).to_be_visible()
   payers=page.get_by_label('Assinantes pagantes ativos',exact=True)
   await expect(payers.get_by_text('35',exact=True)).to_be_visible()
   await expect(payers.get_by_text('+16,7% · +5 · melhor',exact=True)).to_be_visible()
   await expect(page.get_by_role('img',name='Fechamentos diários de recorrência adimplente',exact=True)).to_be_visible()
   await expect(page.get_by_text('📅 ARR · projeção da base atual',exact=True)).to_have_count(0)
   await page.screenshot(path=str(ROOT/'revenue-desktop.png'),animations='disabled')
   await page.get_by_role('button',name='Critérios, base atual e projeções',exact=True).click()
   await expect(page.get_by_text('📅 ARR · projeção da base atual',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Critérios, base atual e projeções',exact=True).click()
   print('check 1: estoques, histórico exato, tendência e critérios preservados')
   for mode,detail in [('empty','histórico ainda não iniciado'),('wrong_version','histórico desde 31/10/2026'),('error','histórico indisponível')]:
    state['mode']=mode;await page.get_by_role('button',name='Atualizar',exact=True).click()
    await expect(payers.get_by_text('35',exact=True)).to_be_visible()
    await expect(payers.get_by_text(re.compile(detail))).to_be_visible()
    await expect(payers.get_by_text('+16,7% · +5 · melhor',exact=True)).to_have_count(0)
   state['mode']='normal';await page.get_by_role('button',name='Atualizar',exact=True).click()
   await expect(payers.get_by_text('+16,7% · +5 · melhor',exact=True)).to_be_visible()
   print('check 2: vazio/versão/erro não inventam delta nem alteram posição atual')
   await page.get_by_role('tab',name='Uso e custos',exact=True).click()
   await expect(page.get_by_role('heading',name='Uso e custos',exact=True)).to_be_visible()
   cost=page.get_by_label('Custo de IA no período',exact=True)
   await expect(cost.get_by_text('R$ 140,00',exact=True)).to_be_visible()
   await expect(cost.get_by_text(re.compile(r'R\$\s4,00 por pagante'))).to_be_visible()
   await expect(page.get_by_role('heading',name='Correções por usuário ao longo do tempo',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='Conversa no aplicativo',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Volume, jornadas e critérios de uso',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Custos e cobertura (2) Ver detalhes',exact=True).click()
   await expect(page.get_by_text('Custo diário médio (R$ 20,00) acima do limite de R$ 10,00/dia.',exact=True)).to_be_visible()
   await page.screenshot(path=str(ROOT/'usage-desktop.png'),animations='disabled')
   await page.get_by_role('button',name='Volume, jornadas e critérios de uso',exact=True).click()
   await expect(page.get_by_text('Jornadas',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Detalhamento de custos, consumo e preços',exact=True).click()
   await expect(page.get_by_text('IA por cliente ativo hoje/mês',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Detalhamento de custos, consumo e preços',exact=True).click()
   await page.get_by_role('button',name='Volume, jornadas e critérios de uso',exact=True).click()
   print('check 3: custo/pagante não mensalizado, série de qualidade e detalhes antigos')
   for width in [393,320]:
    await page.set_viewport_size({'width':width,'height':1800})
    await expect(cost.get_by_text('R$ 140,00',exact=True)).to_be_visible()
    assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    await page.screenshot(path=str(ROOT/f'usage-{width}.png'),animations='disabled')
   await page.evaluate("document.documentElement.classList.add('dark')")
   await page.screenshot(path=str(ROOT/'usage-dark-320.png'),animations='disabled')
   await page.get_by_role('tab',name='Receita e base',exact=True).click()
   await expect(page.get_by_role('heading',name='Receita e base',exact=True)).to_be_visible()
   assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   await page.screenshot(path=str(ROOT/'revenue-dark-320.png'),animations='disabled')
   print('check 4: 320/393/1280, claro/escuro e sem corte horizontal')
   metric_calls=[body for name,body in calls if name=='admin-engagement-metrics']
   assert all(body.get('dateFrom')=='2026-11-01' and body.get('dateTo')=='2026-11-10' for body in metric_calls)
   assert not writes,writes;assert not errors,errors
   print('PASS: lote1 com dados simulados, sem envio/escrita/IA/provedores e sem chamada anterior de métricas')
  except Exception:
   print('FAILED',page.url,'ERRORS',errors,'ACTIONS',writes);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
