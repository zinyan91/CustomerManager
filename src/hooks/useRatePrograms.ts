import { useEffect, useMemo, useState } from 'react';
import type {
  DepositRateAuthority, RateProgram, RateProgramCondition,
  RateProgramFeeOption, RateProgramKind, RateProgramPrepaymentFee, RateProgramTier,
} from '../lib/rateQuote';
import {
  fetchDepositRateAuthoritiesAPI, fetchRateProgramConditionsAPI,
  fetchRateProgramFeeOptionsAPI, fetchRateProgramPrepaymentFeesAPI, fetchRateProgramTiersAPI,
  fetchRateProgramsAPI,
} from '../lib/api';
import { buildDepositRateRows, depositChannelsPresent, findActiveProgram, listSheetPrograms } from '../lib/rateQuote';

function scoped<T extends { ProgramId: number }>(program: RateProgram | null, rows: T[]) {
  return program ? rows.filter(row => row.ProgramId === program.Id) : [];
}

export function useRatePrograms(kind: RateProgramKind, onDate: string, sheetProgramId: number | null) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [programs, setPrograms] = useState<RateProgram[]>([]);
  const [tiers, setTiers] = useState<RateProgramTier[]>([]);
  const [prepayFees, setPrepayFees] = useState<RateProgramPrepaymentFee[]>([]);
  const [authorities, setAuthorities] = useState<DepositRateAuthority[]>([]);
  const [feeOptions, setFeeOptions] = useState<RateProgramFeeOption[]>([]);
  const [conditions, setConditions] = useState<RateProgramCondition[]>([]);

  const loadAll = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const progs = await fetchRateProgramsAPI();
      setPrograms(progs);
      const ids = progs.map(p => p.Id);
      const [t, f, a, o, k] = await Promise.all([
        fetchRateProgramTiersAPI(ids),
        fetchRateProgramPrepaymentFeesAPI(ids),
        fetchDepositRateAuthoritiesAPI(ids),
        fetchRateProgramFeeOptionsAPI(ids),
        fetchRateProgramConditionsAPI(ids),
      ]);
      setTiers(t);
      setPrepayFees(f);
      setAuthorities(a);
      setFeeOptions(o);
      setConditions(k);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setLoadError(message || 'Không tải được chương trình lãi suất.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const program = useMemo(() => findActiveProgram(programs, kind, onDate), [programs, kind, onDate]);

  const programTiers = useMemo(() => scoped(program, tiers), [tiers, program]);
  const programPrepayFees = useMemo(() => scoped(program, prepayFees), [prepayFees, program]);
  const programAuthorities = useMemo(() => scoped(program, authorities), [authorities, program]);
  const programFeeOptions = useMemo(() => scoped(program, feeOptions), [feeOptions, program]);
  const programConditions = useMemo(() => scoped(program, conditions), [conditions, program]);

  const depositChannels = useMemo(() => depositChannelsPresent(programTiers), [programTiers]);
  const depositRows = useMemo(() => buildDepositRateRows(programTiers), [programTiers]);

  const sheetPrograms = useMemo(
    () => listSheetPrograms(programs, kind, onDate, program),
    [programs, kind, onDate, program]
  );
  const sheetProgram = sheetPrograms.find(p => p.Id === sheetProgramId) ?? sheetPrograms[0];
  const sheetData = useMemo(() => {
    if (!sheetProgram || loadError) return null;
    return {
      program: sheetProgram,
      tiers: scoped(sheetProgram, tiers),
      prepaymentFees: scoped(sheetProgram, prepayFees),
      feeOptions: scoped(sheetProgram, feeOptions),
      conditions: scoped(sheetProgram, conditions),
    };
  }, [sheetProgram, loadError, tiers, prepayFees, feeOptions, conditions]);

  return {
    loading, loadError, reload: loadAll,
    programs, tiers, setTiers,
    program,
    programTiers,
    programPrepayFees,
    programAuthorities,
    programFeeOptions,
    programConditions,
    depositChannels,
    depositRows,
    sheetPrograms, sheetData,
  };
}
