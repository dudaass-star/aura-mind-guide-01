import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/fase7')
ROOT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)
metrics=json.loads((Path(__file__).parent/'fixtures/admin-menu-metrics.json').read_text())
summary={'total':3,'sessions':[],'recoveryStats':{'emailsSent':2,'emailPeople':2,'emailSkipped':0,'emailFailed':0},'whatsappStats':{'stage1':3,'stage2':1,'errors':0,'skipped':0,'unique':3,'converted':1},'resultStats':{'recovered':1,'byEmail':0,'byWhatsapp':1,'organic':0,'notReturned':2}}
flows={'rows':[{'line':k,'approached':n,'returned':r,'mature':n,'mature_returned':r,'observing':0,'accepted':r,'rate':100*r/n,'missing_profile':0} for k,n,r in [('dunning',7,2),('cancel_flow',4,1),('winback',3,1)]],'observed_at':'2026-12-10T01:00:00Z','stripe_snapshot_at':None,'unresolved_contacts':0,'coverage_partial':False}
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  attempted=[]; errors=[]; queries=[]
  async def intercept(route):
   req=route.request;u=urlparse(req.url);data=[];headers={'content-range':'0-0/0'}
   if '/functions/v1/' in u.path:
    name=u.path.split('/functions/v1/')[1];queries.append(name)
    data={'admin-engagement-metrics':metrics,'admin-business-dashboard':{'billing':[],'days':[],'warnings':[],'updatedAt':'2026-12-10T01:00:00Z','conversion':{'cohorts':[],'expected':0,'converted':0,'rate':None,'warnings':[]}},'admin-monthly-churn':{'version':6,'months':[],'warnings':[],'providerUpdatedAt':None},'admin-churn-diagnosis':{'totalCanceled8_30d':0,'windowDays':60},'admin-messages':{'users':[],'messages':[]},'admin-degustacao-metrics':{'leads':[],'directSales':[]},'admin-preview-emails':{'emails':[]}}.get(name,{})
    if name not in ['admin-engagement-metrics','admin-business-dashboard','admin-monthly-churn','admin-churn-diagnosis','admin-messages','admin-degustacao-metrics','admin-preview-emails']: attempted.append(name)
   elif '/rest/v1/rpc/' in u.path:
    name=u.path.split('/rpc/')[1];queries.append(name)
    data={'has_role':True,'admin_movement_usage':{'trackingSince':'2026-12-01T12:00:00Z','updatedAt':'2026-12-10T01:00:00Z','steps':[],'daily':[],'members':{'active':0,'ambassadors':0,'new':0,'updates':0},'referrals':{'reached':0,'started':0,'continued':0},'dropoff':{'openedWithoutChoice':0,'formWithoutJoin':0,'attemptWithoutJoin':0,'returned':0}},'admin_checkout_recovery_summary':summary,'admin_billing_retention_conversion':flows,'admin_recovery_conversion':{'approached':3,'replied':2,'signed':1,'human':1,'human_signed':0,'excluded_paying':0,'historical_uncertain':0,'reply_rate':66.7,'sign_rate':33.3}}.get(name,[])
   elif '/rest/v1/' in u.path:
    table=u.path.split('/rest/v1/')[1];q=parse_qs(u.query)
    if req.method not in ['GET','HEAD','OPTIONS']:attempted.append('write:'+table)
    if table=='retention_events': data=[{'id':1,'tier':'lite','action':'accepted','gateway':'woovi','created_at':'2026-12-01T12:00:00Z','user_id':'ficticio'}]
    if table=='woovi_disputes':data=[{'id':'ficticia','dispute_id':'teste','status':'REJECTED','value_cents':1234,'created_at':'2026-12-01T12:00:00Z','customer_name':'Pessoa fictícia','evidence_attempts':0}]
    headers={'content-range':f'0-{max(0,len(data)-1)}/{len(data)}'}
   else: return await route.continue_()
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers=headers)
  await context.route('**/rest/v1/**',intercept);await context.route('**/functions/v1/**',intercept)
  await context.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
  page=await context.new_page()
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:m.type=='error' and print('CONSOLE ERROR:',m.text))
  async def link(name):
   loc=page.get_by_role('link',name=name,exact=True).filter(visible=True);await expect(loc).to_be_visible();return loc
  async def active(name):
   loc=await link(name);await expect(loc).to_have_attribute('data-active','true');await expect(loc).to_have_attribute('aria-current','page')
   await expect(page.locator('a[data-sidebar="menu-button"][data-active="true"]').filter(visible=True)).to_have_count(1)
  try:
   await page.goto('http://localhost:8080/admin/engajamento?from=2026-11-01&to=2026-11-30&preset=custom',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Indicadores do negócio',exact=True)).to_be_visible();await active('Indicadores')
   names=['Visão geral','Receita e base','Uso e custos','Conversão e recuperação','PIX e disputas','Cancelamentos e retenção']
   for n in names:await expect(page.get_by_role('tab',name=n,exact=True)).to_be_visible()
   await page.screenshot(path=str(ROOT/'desktop.png'));print('check 1 ok: menu e seis abas, sessão admin')
   await page.get_by_role('tab',name='Receita e base',exact=True).click();await expect(page.get_by_text('👤 ARPU · base atual',exact=True)).to_be_visible();await expect(page.get_by_text('R$ 29,90',exact=True)).to_be_visible()
   await page.get_by_role('tab',name='Uso e custos',exact=True).click();await expect(page.get_by_text('Jornadas',exact=True)).to_be_visible();await expect(page.get_by_text('9',exact=True)).to_be_visible()
   await expect(page.get_by_label('Data inicial dos indicadores',exact=True)).to_have_value('2026-11-01')
   await page.get_by_role('button',name='Custo de IA no período',exact=True).click();await expect(page.get_by_role('heading',name='Custo de IA no período',exact=True)).to_be_visible()
   await page.get_by_role('tab',name='Conversão e recuperação',exact=True).click();region=page.get_by_role('region',name='Cobrança, retenção e reativação',exact=True);await expect(region).to_be_visible();await expect(region.get_by_role('row').filter(has_text='Cobrança')).to_contain_text('7')
   await expect(page.get_by_text('📡 Match Meta (Purchase) · período',exact=True)).to_be_visible()
   await page.get_by_role('tab',name='PIX e disputas',exact=True).click();await expect(page.get_by_text('PIX Automático · débito mensal por dia · janela fixa de 14 dias e posição atual',exact=True)).to_be_visible();await expect(page.get_by_text('Disputas de PIX (MED) · até 50 recentes / pagamentos históricos',exact=True)).to_be_visible();await expect(page.get_by_text('PIX Automático · Asaas · período e posição atual',exact=True)).to_be_visible();await expect(page.get_by_text('Pessoa fictícia',exact=True)).to_be_visible()
   await page.get_by_role('tab',name='Cancelamentos e retenção',exact=True).click();await expect(page.get_by_text('Cancelamentos Retidos · eventos no período',exact=True)).to_be_visible();await expect(page.get_by_text('🔍 Diagnóstico de Churn Precoce (D8-D30) · últimos 60 dias fixos',exact=True)).to_be_visible()
   await page.reload(wait_until='domcontentloaded');await expect(page.get_by_role('tab',name='Cancelamentos e retenção',exact=True)).to_have_attribute('data-state','active');await expect(page.get_by_label('Data inicial dos indicadores',exact=True)).to_have_value('2026-11-01');print('check 2 ok: blocos e valores fictícios, período e recarga')
   await page.go_back(wait_until='domcontentloaded');await expect(page.get_by_role('tab',name='PIX e disputas',exact=True)).to_have_attribute('data-state','active');await page.go_forward(wait_until='domcontentloaded');await expect(page.get_by_role('tab',name='Cancelamentos e retenção',exact=True)).to_have_attribute('data-state','active')
   await (await link('Recuperação de checkout')).click();await expect(page.get_by_role('heading',name='Recuperação de checkout',exact=True)).to_be_visible();await expect(page.get_by_text('Nenhuma conversa neste filtro.',exact=True)).to_be_visible();await active('Recuperação de checkout')
   await page.get_by_role('button',name=re.compile(r'^Precisa de humano')).click();await expect(page).to_have_url(re.compile('recoveryFilter=needs_human'));await page.reload(wait_until='domcontentloaded');await expect(page.get_by_role('heading',name='Recuperação de checkout',exact=True)).to_be_visible();await active('Recuperação de checkout')
   await (await link('Conversas com a Aura')).click();await expect(page.get_by_role('heading',name='Conversas com a Aura',exact=True)).to_be_visible();await active('Conversas com a Aura')
   await page.go_back(wait_until='domcontentloaded');await expect(page.get_by_role('heading',name='Recuperação de checkout',exact=True)).to_be_visible();await active('Recuperação de checkout');await page.go_forward(wait_until='domcontentloaded');await expect(page.get_by_role('heading',name='Conversas com a Aura',exact=True)).to_be_visible();print('check 3 ok: recuperação com item próprio, filtro, voltar/avançar sem recarga')
   menu=[('Suporte por e-mail','/admin/suporte'),('Conhecimento do suporte','/admin/suporte/conhecimento'),('Perguntas sem cobertura','/admin/suporte/gaps'),('Clientes','/admin/usuarios'),('Degustação','/admin/degustacao'),('Sessões','/admin/sessoes'),('Movimento','/admin/movimento'),('Templates WhatsApp','/admin/templates'),('Modelos de e-mail','/admin/emails'),('Meditações','/admin/meditacoes'),('Instâncias','/admin/instancias'),('Configurações','/admin/configuracoes')]
   for n,path in menu:
    await (await link(n)).click();await expect(page).to_have_url(re.compile(re.escape(path)+'(?:\\?|$)'));await active(n)
    if n == 'Movimento': await expect(page.get_by_role('heading',name='Uso e adesão ao Movimento',exact=True)).to_be_visible()
   print('check 4 ok: todos os itens, suporte/subtelas com destaque único')
   for path in ['/admin/testes','/admin/popup-preview','/admin/instagram','/admin/whatsapp-inbox']:
    assert path not in [await l.get_attribute('href') for l in await page.locator('a[data-sidebar="menu-button"]').all()]
   await page.get_by_role('button',name='Toggle Sidebar',exact=True).click();await expect(page.locator('[data-state="collapsed"][data-collapsible="icon"]')).to_be_visible();await page.get_by_role('button',name='Toggle Sidebar',exact=True).click();await expect(page.get_by_role('link',name='Indicadores',exact=True)).to_be_visible()
   await page.goto('http://localhost:8080/admin/login',wait_until='domcontentloaded');await expect(page.get_by_role('button',name='Entrar',exact=True)).to_be_visible()
   session=await page.evaluate("() => {const k=Object.keys(localStorage).find(k=>k.startsWith('sb-')&&k.endsWith('-auth-token')); return k?JSON.parse(localStorage.getItem(k)):null}")
   assert session is not None
   async def auth_mock(route):await route.fulfill(status=200,content_type='application/json',body=json.dumps(session))
   await context.route('**/auth/v1/token?grant_type=password',auth_mock)
   await page.get_by_label('Email',exact=True).fill('teste@example.com');await page.get_by_label('Senha',exact=True).fill('senha-ficticia');await page.get_by_role('button',name='Entrar',exact=True).click();await expect(page.get_by_role('heading',name='Indicadores do negócio',exact=True)).to_be_visible();await expect(page.get_by_role('tab',name='Visão geral',exact=True)).to_have_attribute('data-state','active');print('check 5 ok: login simulado encaminha para Indicadores')
   await page.set_viewport_size({'width':393,'height':852});await page.get_by_role('button',name='Toggle Sidebar',exact=True).click();await expect(page.get_by_role('link',name='Recuperação de checkout',exact=True).filter(visible=True)).to_be_visible();await page.screenshot(path=str(ROOT/'mobile-menu.png'),animations='disabled');await (await link('Recuperação de checkout')).click();await page.keyboard.press('Escape');await expect(page.get_by_role('heading',name='Recuperação de checkout',exact=True)).to_be_visible();await page.screenshot(path=str(ROOT/'mobile-recovery.png'));print('check 6 ok: celular, acesso à fila e menu recolhido')
   assert not errors,errors
   assert not attempted,attempted
   print('PASS: sem erros de página, sem escrita/envio/IA/provedor; todas as consultas administrativas simuladas')
  except Exception:
   print('FAILED at',page.url);print('PAGEERRORS:',errors);print('ACTIONS:',attempted);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
