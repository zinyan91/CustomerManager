import { useEffect, useState } from 'react';
import { fetchRateProgramsAPI, fetchRateProgramTiersAPI } from '../lib/api/rateQuoteApi';
import { findActiveProgram, type RateProgramTier } from '../lib/rateQuote';

export function useVietbankDepositRates(onDate: string) {
  const [snapshot, setSnapshot] = useState<{
    date: string;
    tiers: RateProgramTier[];
    documentNumber?: string;
    error?: string;
  }>();

  useEffect(() => {
    if (!onDate) return;
    let cancelled = false;

    async function load() {
      try {
        const programs = await fetchRateProgramsAPI();
        if (cancelled) return;
        const program = findActiveProgram(programs, 'huy_dong', onDate);
        const tiers = program ? await fetchRateProgramTiersAPI([program.Id]) : [];
        if (!cancelled) setSnapshot({ date: onDate, tiers, documentNumber: program?.DocumentNumber });
      } catch (error) {
        const message = error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : 'Không tải được biểu lãi Vietbank.';
        if (!cancelled) setSnapshot({ date: onDate, tiers: [], error: message });
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [onDate]);

  const current = snapshot?.date === onDate ? snapshot : undefined;
  return {
    tiers: current?.tiers ?? [], documentNumber: current?.documentNumber,
    error: current?.error, loading: Boolean(onDate && !current),
  };
}
