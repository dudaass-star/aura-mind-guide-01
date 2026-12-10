// @ts-ignore — executor Bun do projeto.
import { test,expect } from 'bun:test';
import {completedCheckoutCount} from './admin-funnel-rules';
test('PAGOU usa completed nos dois métodos, nunca paid e remove testes',()=>{const r=[{status:'completed',payment_method:'card',email:'cliente@example.com'},{status:'completed',payment_method:'pix_auto',email:null},{status:'paid',payment_method:'card',email:null},{status:'completed',payment_method:'pix',email:'teste@olaaura.com.br'}];expect(completedCheckoutCount(r,'card')).toBe(1);expect(completedCheckoutCount(r,'pix')).toBe(1);});
