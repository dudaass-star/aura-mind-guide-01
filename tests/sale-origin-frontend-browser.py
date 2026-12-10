import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright,expect
OUT=Path('/tmp/browser/sale-origin-lot3');OUT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,393,320]:
   context=await browser.new_context(viewport={'width':width,'height':1800})
   calls=[];events=[];errors=[]
   async def intercept(route):
    req=route.request;path=urlparse(req.url).path
    if '/functions/v1/' in path:
     name=path.split('/functions/v1/')[1];body=req.post_data_json or {};calls.append((name,body))
     # Todos os acessos à Cloud são simulados, incluindo warmup e CAPI.
     data={'warmed':True} if name=='create-checkout' and body.get('warmup') else {}
    elif '/rest/v1/' in path:
     if req.method=='POST' and path.endswith('/checkout_funnel_events'):events.append(req.post_data_json)
     data=[]
    else:data={}
    await route.fulfill(status=200,content_type='application/json',body=json.dumps(data))
   await context.route(re.compile(r'https://[^/]+/(rest/v1|functions/v1|auth/v1)/.*'),intercept)
   await context.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
   await context.route(re.compile(r'https://(www\.)?(facebook\.com|connect\.facebook\.net|google-analytics\.com|www\.googletagmanager\.com|js\.stripe\.com)/.*'),lambda r:r.abort())
   page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    await page.goto('http://localhost:8080/v6?utm_campaign=Ol%C3%A1%2B%7C&email=fixture%40example.invalid&token=privado&fbclid=segredo',wait_until='domcontentloaded')
    await expect(page.get_by_role('heading',name='Entenda o que sente. Mude sua vida.',exact=True)).to_be_visible()
    await page.wait_for_function("sessionStorage.getItem('aura_sale_first_entry') !== null")
    first=await page.evaluate("sessionStorage.getItem('aura_sale_first_entry')")
    assert json.loads(first)['lp']=='v6';assert 'privado' not in first and 'segredo' not in first
    await page.wait_for_function("sessionStorage.getItem('aura_landing_marks')?.includes('landing_view_v6')")
    # Captura da requisição é um estado sem locator, não uma espera visual.
    assert any(e.get('step')=='landing_view' and 'token' not in (e.get('meta',{}).get('search') or '') for e in events)
    await page.screenshot(path=str(OUT/f'landing-{width}.png'),animations='disabled')
    await page.goto('http://localhost:8080/v6/checkout?src=hero&lp=v6&utm_campaign=Outra',wait_until='domcontentloaded')
    await expect(page.get_by_label('Nome',exact=True)).to_be_visible()
    await expect(page.get_by_label('Email',exact=True)).to_be_visible()
    assert await page.evaluate("sessionStorage.getItem('aura_sale_first_entry')")==first
    await expect(page.get_by_label('Nome',exact=True)).to_have_value('')
    await expect(page.get_by_label('Email',exact=True)).to_have_value('')
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    await page.screenshot(path=str(OUT/f'checkout-{width}.png'),animations='disabled')
    await page.goto('http://localhost:8080/oracoes',wait_until='domcontentloaded')
    await expect(page.get_by_role('heading',name='Escolha como começar',exact=True)).to_be_visible()
    await expect(page.get_by_label('Seu nome',exact=True)).to_have_value('')
    await page.get_by_role('heading',name='Escolha como começar',exact=True).scroll_into_view_if_needed()
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    await page.screenshot(path=str(OUT/f'oracoes-{width}.png'),animations='disabled')
    assert await page.evaluate("sessionStorage.getItem('aura_sale_first_entry')")==first
    await page.evaluate('sessionStorage.clear()')
    await page.goto('http://localhost:8080/quiz?utm_campaign=Quiz',wait_until='domcontentloaded')
    await expect(page.get_by_role('heading').filter(has_text='O que')).to_be_visible()
    await page.wait_for_function("JSON.parse(sessionStorage.getItem('aura_sale_first_entry') || 'null')?.lp === 'quiz'")
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    await page.screenshot(path=str(OUT/f'quiz-{width}.png'),animations='disabled')
    forbidden=[name for name,body in calls if name in ['criar-pix-recorrente-woovi','checkout-app-access'] or name=='create-checkout' and body!={'warmup':True}]
    assert not forbidden,forbidden
    assert not errors,errors
    print(f'OK {width}px: primeira entrada, URLs limpas, quatro páginas; zero criação de compra')
   except Exception:
    print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/f'failure-{width}.png'));raise
   finally:await context.close()
  await browser.close()
asyncio.run(main())
