import { useCallback, useEffect, useRef, useState } from 'react';
import type { AiWriteProposal } from '../types/ai';
import { executeAiWriteProposal, updateProposalFieldValue } from '../lib/ai/actionProposals';

export interface UseAiWriteProposalsOptions {
  userId: string | null;
  userDisplayName?: string | null;
  canWriteInventory?: boolean;
  onSaved?: () => void;
}

export function useAiWriteProposals({ userId, userDisplayName, canWriteInventory, onSaved }: UseAiWriteProposalsOptions) {
  const [proposals, setProposals] = useState<AiWriteProposal[]>([]);
  const mountedRef = useRef(true);
  const proposalsRef = useRef<AiWriteProposal[]>([]);
  proposalsRef.current = proposals;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setProposals([]);
  }, [userId]);

  const addProposal = useCallback((proposal: AiWriteProposal) => {
    setProposals((prev) => [...prev.filter((p) => p.id !== proposal.id), proposal]);
  }, []);

  const editField = useCallback((proposalId: string, fieldKey: string, value: string) => {
    setProposals((prev) =>
      prev.map((p) => (p.id === proposalId ? updateProposalFieldValue(p, fieldKey, value) : p))
    );
  }, []);

  const confirmProposal = useCallback(
    async (proposalId: string) => {
      const current = proposalsRef.current.find((p) => p.id === proposalId);
      if (!current || current.status === 'saving' || current.status === 'saved') return;

      setProposals((prev) =>
        prev.map((p) => (p.id === proposalId ? { ...p, status: 'saving', error: null, summary: null } : p))
      );

      try {
        const { summary } = await executeAiWriteProposal(current, { userDisplayName, canWriteInventory });
        if (current.target === 'hang-ton-kho') {
          window.dispatchEvent(new CustomEvent('inventory-saved', { detail: current.payload.CategoryName }));
        }
        if (!mountedRef.current) return;
        setProposals((prev) =>
          prev.map((p) => (p.id === proposalId ? { ...p, status: 'saved', summary, error: null } : p))
        );
        onSaved?.();
      } catch (err) {
        if (!mountedRef.current) return;
        const msg = err instanceof Error ? err.message : 'Không lưu được dữ liệu.';
        setProposals((prev) =>
          prev.map((p) => (p.id === proposalId ? { ...p, status: 'error', error: msg } : p))
        );
      }
    },
    [userDisplayName, canWriteInventory, onSaved]
  );

  const dismissProposal = useCallback((proposalId: string) => {
    setProposals((prev) => prev.filter((p) => p.id !== proposalId));
  }, []);

  return {
    proposals,
    addProposal,
    editField,
    confirmProposal,
    dismissProposal,
  };
}
