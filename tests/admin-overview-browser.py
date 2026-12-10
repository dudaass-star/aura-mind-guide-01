import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context

ROOT=Path('/tmp/browser/fase8');ROOT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
CURRENT_FROM='2026-11-11';CURRENT_TO='2026-12-10';PREVIOUS_FROM='2026-10-12';PREVIOUS_TO='2026-11-10'
metrics=json.loads((Path(__file__).parent/'fixtures/admin-menu-metrics.json').read_text())
provider={'contracts':0,'brl':0}
metrics['revenueReconciliation']={'contracted':{'customers':168,'contracts':168,'unlinkedContracts':0,'brl':5000,'providers':{'stripe':provider,'asaas':provider,'woovi':provider,'inter':provider}},'recurring':{'contracts':168,'customers':168,'brl':5000},'complete':True,'providerUpdatedAt':'2026-12-10T02:00:00Z','activeProfiles':168,'activeBreakdown':{'recurring':168,'trial':0,'risk':0,'unverified':0,'unlinked':0},'trial':{'contracts':0,'brl':0},'risk':{'contracts':0,'brl':0},'unverified':{'contracts':0,'brl':0}}
metrics['_snapshot_computed_at']='2026-12-10T02:30:34Z'
metrics['_metricsVersion']=10
paying_history=[{'day':PREVIOUS_TO,'paying_subscribers':160,'reconciliation_complete':True,'metrics_version':10},{'day':'2026-12-01','paying_subscribers':162,'reconciliation_complete':True,'metrics_version':10},{'day':'2026-12-09','paying_subscribers':166,'reconciliation_complete':True,'metrics_version':10},{'day':'2026-12-10','paying_subscribers':168,'reconciliation_complete':True,'metrics_version':10}]

def business(previous=False,empty=False):
 if empty:return {'billing':[],'days':[],'warnings':[],'updatedAt':'2026-12-10T03:00:00Z','conversion':{'cohorts':[],'expected':0,'converted':0,'rate':None,'warnings':[]}}
 if previous:return {'billing':[{'id':'p1','name':'Anterior 1','plan':'essencial','provider':'woovi','due':'2026-10-20','paid':'2026-10-20','cents':5000},{'id':'p2','name':'Anterior 2','plan':'essencial','provider':'stripe','due':'2026-11-10','paid':'2026-11-10','cents':3500}], 'days':[{'date':'2026-10-12','active':1,'messages':2,'completed':1,'missed':0},{'date':'2026-11-01','active':2,'messages':4,'completed':5,'missed':1}], 'conversion':{'cohorts':[{'id':'pc1','provider':'woovi','due':'2026-10-20','paid':'2026-10-21'},{'id':'pc2','provider':'stripe','due':'2026-11-01','paid':None}],'expected':2,'converted':1,'rate':50,'warnings':[]},'warnings':[],'issues':[],'updatedAt':'2026-12-10T03:00:00Z'}
 return {'billing':[{'id':'c1','name':'Atual 1','plan':'essencial','provider':'woovi','due':'2026-12-01','paid':'2026-12-01','cents':10000,'receivedCents':9000},{'id':'c2','name':'Atual 2','plan':'direcao','provider':'stripe','due':'2026-12-02','paid':'2026-12-02','cents':5000},{'id':'c3','name':'Atual 3','plan':'essencial','provider':'woovi','due':'2026-12-10','paid':'2026-12-10','cents':3000},{'id':'c4','name':'Prevista','plan':'essencial','provider':'woovi','due':'2026-12-20','paid':None,'cents':2990}], 'days':[{'date':'2026-11-11','active':1,'messages':2,'completed':2,'missed':1},{'date':'2026-11-18','active':2,'messages':4,'completed':3,'missed':1},{'date':'2026-12-01','active':3,'messages':6,'completed':4,'missed':2},{'date':'2026-12-10','active':4,'messages':8,'completed':3,'missed':1}], 'conversion':{'cohorts':[{'id':'cc1','provider':'woovi','due':'2026-12-01','paid':'2026-12-01'},{'id':'cc2','provider':'stripe','due':'2026-12-02','paid':'2026-12-03'},{'id':'cc3','provider':'woovi','due':'2026-12-10','paid':'2026-12-10'},{'id':'cc4','provider':'stripe','due':'2026-11-18','paid':None}],'expected':4,'converted':3,'rate':75,'warnings':['Cobertura de conversão simulada parcial.']},'warnings':['Fonte simulada para revisão visual.'],'issues':[{'provider':'woovi','reason':'Histórico simulado aguardando atualização','count':1,'cents':0}],'sessionNotifications':{'failed':2,'sent':8,'groups':[{'type':'monthly_schedule_available','channel':'whatsapp','reason':'Falha fictícia','count':2,'sent':4}],'recent':[]},'sessionNotificationsError':None,'updatedAt':'2026-12-10T03:00:00Z','providerUpdatedAt':'2026-12-10T02:00:00Z'}

def month(month,rate,lost,base,status):
 return {'month':month,'recStartBase':base,'recNew':0,'recExposed':base,'recLost':lost,'recUncertain':0,'recRate':rate,'base':base,'lost':lost,'rate':rate,'voluntary':lost,'involuntary':0,'unknown':0,'trialBase':0,'recurringBase':base,'trialLost':0,'recurringLost':lost,'uncertain':0,'status':status}
churn={'version':6,'months':[month('2026-10',6,6,100,'closed'),month('2026-11',4.8,5,104,'closed'),month('2026-12',10,2,20,'current')],'warnings':[],'providerUpdatedAt':'2026-12-10T02:00:00Z'}
summary={'total':0,'sessions':[],'recoveryStats':{'emailsSent':0,'emailPeople':0,'emailSkipped':0,'emailFailed':0},'whatsappStats':{'stage1':0,'stage2':0,'errors':0,'skipped':0,'unique':0,'converted':0},'resultStats':{'recovered':0,'byEmail':0,'byWhatsapp':0,'organic':0,'notReturned':0}}

async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  calls=[];errors=[];actions=[];state={'mode':'normal'}
  async def intercept(route):
   req=route.request;u=urlparse(req.url);data=[];headers={'content-range':'0-0/0'}
   if '/functions/v1/' in u.path:
    name=u.path.split('/functions/v1/')[1]
    if name=='admin-business-dashboard':
     body=req.post_data_json;start=body.get('dateFrom');end=body.get('dateTo');calls.append((name,start,end))
     if state['mode']=='slow':await asyncio.sleep(1.2)
     if state['mode']=='previous_error' and start==PREVIOUS_FROM:return await route.fulfill(status=500,content_type='application/json',body=json.dumps({'error':'Falha anterior simulada'}))
     if state['mode']=='current_error' and start==CURRENT_FROM:return await route.fulfill(status=500,content_type='application/json',body=json.dumps({'error':'Falha atual simulada'}))
     data=business(previous=start==PREVIOUS_FROM,empty=state['mode']=='empty')
    else:
     data={'admin-engagement-metrics':metrics,'admin-monthly-churn':churn,'admin-churn-diagnosis':{'totalCanceled8_30d':0,'windowDays':60},'admin-messages':{'users':[],'messages':[]},'admin-degustacao-metrics':{'leads':[],'directSales':[]},'admin-preview-emails':{'emails':[]}}.get(name,{})
    if name not in ['admin-business-dashboard','admin-engagement-metrics','admin-monthly-churn','admin-churn-diagnosis','admin-messages','admin-degustacao-metrics','admin-preview-emails']:actions.append(name)
   elif '/rest/v1/rpc/' in u.path:
    name=u.path.split('/rpc/')[1];data={'has_role':True,'admin_checkout_recovery_summary':summary,'admin_billing_retention_conversion':{'rows':[]},'admin_recovery_conversion':{},'admin_movement_usage':{}}.get(name,[])
   elif '/rest/v1/' in u.path:
    table=u.path.split('/rest/v1/')[1]
    if req.method not in ['GET','HEAD','OPTIONS']:actions.append('write:'+table)
    if table=='admin_metrics_daily' and state['mode']=='history_error':return await route.fulfill(status=500,content_type='application/json',body=json.dumps({'error':'Histórico simulado indisponível'}))
    data=paying_history if table=='admin_metrics_daily' and state['mode'] not in ['no_history','first_history'] else ([paying_history[-1]] if table=='admin_metrics_daily' and state['mode']=='first_history' else [])
   else:return await route.continue_()
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers=headers)
  await context.route('**/rest/v1/**',intercept);await context.route('**/functions/v1/**',intercept)
  await context.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
  page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.clock.set_fixed_time('2026-12-10T12:00:00Z')
   await page.goto(f'http://localhost:8080/admin/engajamento?from={CURRENT_FROM}&to={CURRENT_TO}&period=custom',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Indicadores do negócio',exact=True)).to_be_visible()
   revenue=page.locator('[aria-label="Receita recebida em mensalidades"]');await expect(revenue.get_by_text('R$ 170,00',exact=True)).to_be_visible();await expect(revenue.get_by_text('+100% · +R$ 85,00 · melhor',exact=True)).to_be_visible()
   active=page.locator('[aria-label="Assinantes pagantes ativos"]');await expect(active.get_by_text('168',exact=True)).to_be_visible();await expect(active.get_by_text('+5% · +8 · melhor',exact=True)).to_be_visible();await expect(active.get_by_text(re.compile('fechamento de 10/11/2026'))).to_be_visible();await expect(active.get_by_role('img',name='Fechamentos diários de assinantes pagantes no período atual',exact=True)).to_be_visible()
   churn_card=page.locator('[aria-label="Cancelamento recorrente"]');await expect(churn_card.get_by_text('4,8%',exact=True)).to_be_visible();await expect(churn_card.get_by_text('-1,2 p.p. · melhor',exact=True)).to_be_visible()
   conversion=page.locator('[aria-label="Conversão da primeira mensalidade"]');await expect(conversion.get_by_text('75%',exact=True)).to_be_visible();await expect(conversion.get_by_text('+25 p.p. · melhor',exact=True)).to_be_visible()
   sessions=page.locator('[aria-label="Sessões guiadas concluídas"]');await expect(sessions.get_by_text('12',exact=True)).to_be_visible();await expect(sessions.get_by_text('+100% · +6 · melhor',exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='Receita recebida ao longo do tempo',exact=True)).to_be_visible();await expect(page.get_by_text('Diária · mesmas mensalidades do primeiro cartão · linha tracejada = período anterior',exact=True)).to_be_visible()
   assert (CURRENT_FROM,CURRENT_TO) in [(c[1],c[2]) for c in calls] and (PREVIOUS_FROM,PREVIOUS_TO) in [(c[1],c[2]) for c in calls]
   await page.screenshot(path=str(ROOT/'desktop.png'),animations='disabled');print('check 1: cinco cartões, valores e linha anterior')
   await page.get_by_role('button',name='Como Receita recebida em mensalidades é calculado',exact=True).click();await expect(page.get_by_text('Ciclos mensais integrais recebidos na data real do pagamento. Entradas da semana paga não são mensalidades. Cartão e PIX, sem o filtro do gráfico secundário.',exact=True)).to_be_visible();await page.keyboard.press('Escape')
   await page.get_by_role('button',name=re.compile('Conciliação incompleta')).click();await expect(page.get_by_text('Histórico simulado aguardando atualização: 1',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Ver tabela de semanas e comparecimento',exact=True).click();await expect(page.get_by_role('columnheader',name='Comparecimento',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Fontes, critérios e atualizações dos provedores',exact=True).click();await expect(page.get_by_text('Fonte simulada para revisão visual.',exact=True)).to_be_visible();print('check 2: tooltip, alertas e detalhes recolhíveis')
   trend_before=await conversion.locator('.recharts-line-curve').evaluate_all("els=>els.map(e=>e.getAttribute('d'))");await page.get_by_role('tab',name='Semana paga',exact=True).click();await page.get_by_label('Meio da primeira mensalidade',exact=True).click();await page.get_by_role('option',name='Cartão',exact=True).click();await expect(conversion.get_by_text('75%',exact=True)).to_be_visible();trend_after=await conversion.locator('.recharts-line-curve').evaluate_all("els=>els.map(e=>e.getAttribute('d'))");assert trend_before==trend_after;await page.get_by_role('tab',name='Recorrentes',exact=True).click();print('check 3: filtro da coorte não altera o cartão de conversão')
   before=len(calls);await page.get_by_role('tab',name='Receita e base',exact=True).click();await page.get_by_role('button',name='Critérios, base atual e projeções',exact=True).click();await expect(page.get_by_text('👤 ARPU · base atual',exact=True)).to_be_visible();await page.get_by_role('tab',name='Visão geral',exact=True).click();await expect(revenue.get_by_text('R$ 170,00',exact=True)).to_be_visible();assert len(calls)==before,(before,calls)
   await page.get_by_label('Período dos indicadores',exact=True).click();await page.get_by_role('option',name='90 dias',exact=True).click();await expect(page.get_by_text('Semanal BRT · mesmas mensalidades do primeiro cartão · linha tracejada = período anterior',exact=True)).to_be_visible();print('check 3: cache sem duplicidade e granularidade semanal')
   await page.get_by_label('Período dos indicadores',exact=True).click();await page.get_by_role('option',name='30 dias',exact=True).click();await expect(revenue.get_by_text('R$ 170,00',exact=True)).to_be_visible()
   state['mode']='previous_error';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(revenue.get_by_text('R$ 170,00',exact=True)).to_be_visible();await expect(revenue.get_by_text('Comparação indisponível · tentar novamente',exact=True)).to_be_visible();print('check 4: erro anterior preserva o valor atual')
   state['mode']='empty';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(page.get_by_text('Nenhuma mensalidade recebida nos períodos comparados.',exact=True)).to_be_visible()
   state['mode']='current_error';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(revenue.get_by_text('Receita indisponível.',exact=True)).to_be_visible();print('check 5: estados vazio e erro sem transformar falha em zero')
   state['mode']='normal';await revenue.get_by_role('button',name='Tentar novamente',exact=True).click();await expect(revenue.get_by_text('R$ 170,00',exact=True)).to_be_visible()
   state['mode']='slow';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(page.get_by_label('Carregando Receita recebida em mensalidades',exact=True)).to_be_visible();await expect(revenue.get_by_text('R$ 170,00',exact=True)).to_be_visible();print('check 6: retry e carregamento preservam a geometria')
   state['mode']='no_history';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(active.get_by_text('168',exact=True)).to_be_visible();await expect(active.get_by_text(re.compile('histórico ainda não iniciado'))).to_be_visible();await expect(active.get_by_text('+5% · +8 · melhor',exact=True)).to_have_count(0)
   state['mode']='first_history';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(active.get_by_text(re.compile('histórico desde 10/12/2026'))).to_be_visible();await expect(active.get_by_text('168',exact=True)).to_be_visible()
   state['mode']='history_error';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(active.get_by_text(re.compile('histórico indisponível'))).to_be_visible();await expect(active.get_by_text('168',exact=True)).to_be_visible()
   state['mode']='normal';await page.get_by_role('button',name='Atualizar',exact=True).click();await expect(active.get_by_text('+5% · +8 · melhor',exact=True)).to_be_visible();print('check 6b: pagantes com histórico, primeiro dia, vazio e erro preservam a posição atual')
   await page.set_viewport_size({'width':393,'height':1800});await page.screenshot(path=str(ROOT/'mobile.png'),animations='disabled');print('OVERFLOW',await page.evaluate("[...document.querySelectorAll('*')].map(e=>({tag:e.tagName,cls:String(e.className).slice(0,100),html:e.parentElement?.outerHTML.slice(0,250),text:e.parentElement?.textContent?.slice(0,120),r:Math.round(e.getBoundingClientRect().right),l:Math.round(e.getBoundingClientRect().left),w:Math.round(e.getBoundingClientRect().width)})).filter(e=>e.r>innerWidth+1||e.l< -1).slice(0,25)"));assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1')
   await page.evaluate("document.documentElement.classList.add('dark')");await page.screenshot(path=str(ROOT/'dark-mobile.png'),animations='disabled');await page.evaluate("document.documentElement.classList.remove('dark')")
   await page.set_viewport_size({'width':320,'height':1800});await expect(page.get_by_role('heading',name='Receita recebida ao longo do tempo',exact=True)).to_be_visible();await page.screenshot(path=str(ROOT/'mobile-320.png'),animations='disabled');assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1');print('check 7: 320/393px, escuro e sem overflow')
   assert not errors,errors;assert not actions,actions
   print('PASS: valores simulados, cache, comparação e estados; nenhuma escrita, envio, IA ou provedor')
  except Exception:
   print('FAILED',page.url,'ERRORS',errors,'ACTIONS',actions,'CALLS',calls[-10:]);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
