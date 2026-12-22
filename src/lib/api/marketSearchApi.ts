import { supabase } from '../supabase';
import type { MarketResult, MarketTopic } from '../ai/marketSearch';

export async function fetchMarket(topic: MarketTopic, question: string): Promise<MarketResult> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('Bạn cần đăng nhập.');
  const params = new URLSearchParams({ topic });
  const currency = question.toUpperCase().match(/\b(USD|EUR|GBP|JPY|CNY|AUD|CAD|CHF|SGD|KRW|THB|HKD)\b/)?.[1];
  if (topic === 'forex' && currency && !/bidv|agribank|vietinbank|techcombank|mbbank|acb|sacombank|trung tâm/i.test(question)) params.set('currency', currency);
  const res = await fetch('/api/market-search?' + params, {
    headers: { Authorization: 'Bearer ' + data.session.access_token, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('Dịch vụ tin thị trường chưa sẵn sàng.');
  const result = await res.json();
  if (!res.ok) throw new Error(result.message || res.statusText);
  return result;
}
