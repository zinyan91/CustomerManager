// @vitest-environment jsdom

import { useCallback, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { DispatchDocument } from '../../../types/dispatch';

const state = vi.hoisted(() => ({
  setAttachedDocSpy: vi.fn(),
  callsDuringRender: 0,
  phase: 'idle' as 'idle' | 'render' | 'post-render',
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'test@example.com' }, role: 'user', can: () => false, isAdmin: false }),
}));

vi.mock('../../../context/ModulesContext', () => ({
  useOptionalModules: () => ({ allowed: ['credit'], disabledFeatures: [], ready: true, error: null, reload: () => {} }),
}));

vi.mock('../../../hooks/useAiAssistant', () => ({
  useAiAssistant: () => {
    state.phase = 'render';
    const [attachedDoc, setDoc] = useState<DispatchDocument | null>(null);
    const setAttachedDoc = useCallback((doc: DispatchDocument | null) => {
      if (state.phase === 'render') state.callsDuringRender += 1;
      state.setAttachedDocSpy(doc);
      setDoc(doc);
    }, []);
    return {
      threads: [],
      activeThreadId: null,
      messages: [],
      isStreaming: false,
      streamingText: '',
      statusText: '',
      attachedDoc,
      model: 'gemini-3.6-flash',
      error: null,
      setModel: vi.fn(),
      setAttachedDoc,
      sendMessage: vi.fn(),
      refreshAnswer: vi.fn(),
      retryLast: vi.fn(),
      dismissError: vi.fn(),
      stopStreaming: vi.fn(),
      clearMessages: vi.fn(),
      createNewThread: vi.fn(),
      selectThread: vi.fn(),
      deleteThread: vi.fn(),
      askAboutDocument: vi.fn(),
    };
  },
}));

vi.mock('../../../hooks/useAiKqkdImport', () => ({ useAiKqkdImport: () => ({ proposal: null, prepare: vi.fn(), reset: vi.fn() }) }));
vi.mock('../../../hooks/useAiDisbursementImport', () => ({ useAiDisbursementImport: () => ({ reports: [], prepare: vi.fn(), reset: vi.fn() }) }));
vi.mock('../../../hooks/useAiLoanTrackingImport', () => ({ useAiLoanTrackingImport: () => ({ draft: null, prepare: vi.fn(), reset: vi.fn() }) }));
vi.mock('../../../hooks/useAiKpiImport', () => ({ useAiKpiImport: () => ({ draft: null, prepare: vi.fn(), reset: vi.fn() }) }));
vi.mock('../../../hooks/useAiInventoryImport', () => ({ useAiInventoryImport: () => ({ preview: null, prepare: vi.fn(), reset: vi.fn() }) }));
vi.mock('../../../hooks/useAiProvider', () => ({ useAiProvider: () => ({ status: null }) }));
vi.mock('../../../hooks/useAiMemories', () => ({ useAiMemories: () => ({ memories: [], setMemories: vi.fn(), addMemory: vi.fn(), removeMemory: vi.fn(), clearMemories: vi.fn() }) }));
vi.mock('../../../hooks/useAiWriteProposals', () => ({ useAiWriteProposals: () => ({ proposals: [], addProposal: vi.fn(), editField: vi.fn(), confirmProposal: vi.fn(), dismissProposal: vi.fn() }) }));
vi.mock('../../../hooks/useFelixFiles', () => ({ useFelixFiles: () => ({ files: [], commands: [], bridge: { deliver: vi.fn(), current: vi.fn() }, reset: vi.fn() }) }));
vi.mock('../../../hooks/useAiDocProposals', () => ({ useAiDocProposals: () => ({ proposals: [], propose: vi.fn(), edit: vi.fn(), record: vi.fn(), dismiss: vi.fn(), removeForm: vi.fn(), researchForms: vi.fn() }) }));
vi.mock('../../../hooks/useAiCreditProposals', () => ({ useAiCreditProposals: () => ({ proposals: [], revision: 0, propose: vi.fn(), selectCif: vi.fn(), chooseCustomer: vi.fn(), editCustomer: vi.fn(), editCollateral: vi.fn(), removeCollateral: vi.fn(), lookup: vi.fn(), record: vi.fn(), reopen: vi.fn(), dismiss: vi.fn() }) }));
vi.mock('../../../hooks/useContractProposal', () => ({ useContractDirectory: () => ({}) }));
vi.mock('../../../hooks/useAiRateProposals', () => ({ useAiRateProposals: () => ({ proposals: [], propose: vi.fn(), record: vi.fn(), dismiss: vi.fn() }) }));
vi.mock('../../../hooks/useFileDrop', () => ({ useFileDrop: () => ({ isDragging: false, dropHandlers: {} }) }));
vi.mock('../../../hooks/useResizableWidth', () => ({ useResizableWidth: () => ({ width: 480, isWide: false, isDragging: false, toggleWide: vi.fn(), handleProps: {} }) }));

vi.mock('../PersonalFelix', () => ({ PersonalFelix: () => null }));
vi.mock('../FelixAiAvatar', () => ({ FelixAiAvatar: () => null }));
vi.mock('../AiConversation', () => ({
  AiConversation: () => {
    state.phase = 'post-render';
    return <div data-testid="conversation" />;
  },
}));
vi.mock('../AiComposer', () => ({
  AiComposer: ({ attachedDoc, onRemoveAttachedDoc }: { attachedDoc?: DispatchDocument | null; onRemoveAttachedDoc: () => void }) => (
    <div>
      <span data-testid="attached-doc">{attachedDoc?.title ?? 'none'}</span>
      <button type="button" onClick={onRemoveAttachedDoc}>Gỡ tài liệu</button>
    </div>
  ),
}));

import { AiChatDialog } from '../AiChatDialog';

const makeDoc = (id: string, title: string): DispatchDocument => ({
  id,
  documentNumber: `VB-${id}`,
  title,
  documentType: 'thong_bao',
  issuer: 'Hội sở',
  documentDate: '2026-12-01',
  receivedDate: '2026-12-01',
  customerId: null,
  fileName: `${id}.pdf`,
  fileSize: 100,
  fileType: 'application/pdf',
  fileUrl: '',
  storageProvider: 'local',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
});

afterEach(() => {
  cleanup();
  state.setAttachedDocSpy.mockReset();
  state.callsDuringRender = 0;
  state.phase = 'idle';
});

describe('AiChatDialog initialAttachedDoc', () => {
  it('gắn tài liệu ban đầu trong useEffect (không gọi trong thân render), cho phép gỡ mà không bị gắn lại khi re-render', () => {
    const docA = makeDoc('1', 'Thông báo A');
    const docB = makeDoc('2', 'Thông báo B');

    const { rerender } = render(
      <MemoryRouter>
        <AiChatDialog isOpen onClose={() => {}} initialAttachedDoc={docA} />
      </MemoryRouter>,
    );

    expect(state.callsDuringRender).toBe(0);
    expect(screen.getByTestId('attached-doc').textContent).toBe('Thông báo A');

    fireEvent.click(screen.getByRole('button', { name: 'Gỡ tài liệu' }));
    expect(screen.getByTestId('attached-doc').textContent).toBe('none');

    rerender(
      <MemoryRouter>
        <AiChatDialog isOpen onClose={() => {}} initialAttachedDoc={{ ...docA }} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('attached-doc').textContent).toBe('none');

    rerender(
      <MemoryRouter>
        <AiChatDialog isOpen onClose={() => {}} initialAttachedDoc={docB} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('attached-doc').textContent).toBe('Thông báo B');
  });
});
