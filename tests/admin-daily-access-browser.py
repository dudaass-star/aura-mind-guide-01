import asyncio
import sys
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

# Uso: após haver uma linha real, rodar como admin, nonadmin e anon com a sessão adequada.
async def main():
    mode = sys.argv[1]
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await browser.new_context() if mode == 'anon' else await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
        result = await page.evaluate("""async () => {
            const { supabase } = await import('/src/integrations/supabase/client.ts');
            const response = await supabase.from('admin_metrics_daily').select('day', { count: 'exact' });
            return { status: response.status, rows: response.data?.length ?? null, count: response.count, error: response.error?.code ?? null };
        }""")
        print(mode, result)
        if mode == 'admin':
            assert not result['error'] and (result['count'] or 0) > 0, result
        elif mode == 'nonadmin':
            assert result['rows'] == 0 and result['count'] == 0, result
        else:
            assert result['error'] or result['rows'] == 0, result
        await browser.close()

asyncio.run(main())
