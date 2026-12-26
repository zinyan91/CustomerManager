import type { StudioFormat } from '../../lib/ai/studio';
import { PersonalFelix } from './PersonalFelix';
import { useContractDirectory } from '../../hooks/useContractProposal';
import { AiContractCard } from './AiContractCard';
import { useAiInventoryImport } from '../../hooks/useAiInventoryImport';
import { useAiKpiImport } from '../../hooks/useAiKpiImport';
import { AiKpiImportCard } from './AiKpiImportCard';
import { useFelixFiles } from '../../hooks/useFelixFiles';
import { AiExportFiles } from './AiExportFiles';
import { AiInventoryImportCard } from './AiInventoryImportCard';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import {
  X, Plus, Trash2, MessageSquare, Sparkles, Brain,
  Maximize2, Minimize2, PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { FelixAiAvatar } from './FelixAiAvatar';
import { AiConversation } from './AiConversation';
import { AiComposer, type AiComposerHandle } from './AiComposer';
import { AiActionProposalCard } from './AiActionProposalCard';
import { AiDocProposalCard } from './AiDocProposalCard';
import { AiMemoryPanel } from './AiMemoryPanel';
import { AiRateProgramCard } from './AiRateProgramCard';
import { useAiRateProposals } from '../../hooks/useAiRateProposals';
import { AiCreditProposalCard } from './AiCreditProposalCard';
import { useAiAssistant } from '../../hooks/useAiAssistant';
import { useAiKqkdImport } from '../../hooks/useAiKqkdImport';
import { useAiDisbursementImport } from '../../hooks/useAiDisbursementImport';
import { useAiLoanTrackingImport } from '../../hooks/useAiLoanTrackingImport';
import { AiKqkdImportCard } from './AiKqkdImportCard';
import { AiDisbursementImportCard } from './AiDisbursementImportCard';
import { AiLoanTrackingImportCard } from './AiLoanTrackingImportCard';
import { canOpenScreen } from '../../lib/modules';
import { useAiProvider } from '../../hooks/useAiProvider';
import { useAiDocProposals } from '../../hooks/useAiDocProposals';
import { useAiCreditProposals } from '../../hooks/useAiCreditProposals';
import { useAiMemories } from '../../hooks/useAiMemories';
import { useAiWriteProposals } from '../../hooks/useAiWriteProposals';
import { useFileDrop } from '../../hooks/useFileDrop';
import { useResizableWidth } from '../../hooks/useResizableWidth';
import { useAuth } from '../../context/AuthContext';
import { useOptionalModules } from '../../context/ModulesContext';
import type { DispatchDocument } from '../../types/dispatch';
import type { CorporateFinancialProfile } from '../../types/corporateFinancial';

interface ChatOptions {
  isOpen: boolean;
  availableDispatches?: DispatchDocument[];
  initialAttachedDoc?: DispatchDocument | null;
  reportPrompts?: boolean;
  /** AI đọc tệp gửi kèm và đề xuất ghi nhận vào Văn thư. Mặc định theo quyền dispatch.upload của tài khoản. */
  canRecordDocs?: boolean;
  onDocRecorded?: () => void;
  /** Báo cáo tài chính doanh nghiệp đang nhập trực tiếp trên màn hình */
  liveFinancialProfile?: CorporateFinancialProfile | null;
}

type AiChatDialogProps = ChatOptions & (
  | { mode: 'studio'; studioFormat: StudioFormat; onClose?: never }
  | { mode?: 'sidebar' | 'drawer'; studioFormat?: never; onClose: () => void }
);

function useSafePathname(): string | undefined {
  try {
    return useLocation().pathname;
  } catch {
    return undefined;
  }
}

export function AiChatDialog({
  isOpen,
  onClose,
  availableDispatches = [],
  initialAttachedDoc,
  studioFormat,
  reportPrompts = false,
  mode = 'sidebar',
  canRecordDocs,
  onDocRecorded,
  liveFinancialProfile,
}: AiChatDialogProps) {
  const { user, role, can, isAdmin } = useAuth();
  const currentPath = useSafePathname();
  const modulesCtx = useOptionalModules();
  const allowedModules = modulesCtx ? (modulesCtx.ready ? modulesCtx.allowed : []) : undefined;
  const userId = user?.id ?? null;
  const kqkd = useAiKqkdImport(userId, can('report.editAll'));
  const disbursements = useAiDisbursementImport(userId);
  const canImportInventory = Boolean(userId && allowedModules && canOpenScreen(allowedModules, 'inventory', modulesCtx?.disabledFeatures));
  const inventory = useAiInventoryImport(userId, canImportInventory);
  const canImportKqkd = Boolean(userId && allowedModules && canOpenScreen(allowedModules, 'reports', modulesCtx?.disabledFeatures));
  const canImportLoanTracking = canImportKqkd && can('report.editAll');
  const loanTracking = useAiLoanTrackingImport(userId, canImportLoanTracking);
  const kpi = useAiKpiImport(userId, canImportKqkd && can('report.editAll'));
  const [draftKey, setDraftKey] = useState(0);
  const draftRevision = useRef(0);
  const importReports = async (files: readonly File[]) => {
    const { splitChatReportFiles } = await import('../../lib/reports/splitChatReportFiles');
    const reports = await splitChatReportFiles(files);
    if (draftRevision.current !== draftKey) return;
    if (reports.unclassified?.length === files.length) return reports.unclassified;
    if (files.length === 1 && reports.kqkd.length && (reports.loanTracking || reports.disbursements.length)) {
      const { publishCombinedReports } = await import('../../hooks/publishCombinedReports');
      if (draftRevision.current !== draftKey) return;
      loanTracking.reset();
      kqkd.reset();
      const reportReply = await publishCombinedReports(reports.loanTracking, files[0], kqkd.prepare, loanTracking.prepare, reports.disbursements, () => draftRevision.current === draftKey);
      if (draftRevision.current === draftKey) {
        await assistant.sendMessage(files[0].name, null, undefined, { reportReply });
      }
      return;
    }
    if (reports.loanTracking && !canImportLoanTracking) throw new Error('Bạn không có quyền nạp báo cáo khoản vay.');
    if (reports.kpi?.length) await kpi.prepare(reports.kpi);
    if (draftRevision.current !== draftKey) return;
    if (reports.loanTracking) await loanTracking.prepare(reports.loanTracking);
    if (draftRevision.current !== draftKey) return;
    if (reports.kqkd.length) {
      const result = await kqkd.prepare(reports.kqkd, reports.disbursements);
      if (result && draftRevision.current === draftKey) {
        const { depositReply } = await import('../../lib/businessResult/depositReply');
        const reportReply = result.error ? 'Chưa lưu KQKD và Huy động. ' + result.error
          : 'deposit' in result ? depositReply(result.deposit, undefined, result.crm) : '';
        if (reportReply && draftRevision.current === draftKey) {
          await assistant.sendMessage(reports.kqkd[0].name, null, undefined, { reportReply });
        }
      }
    }
    if (draftRevision.current === draftKey && reports.disbursements.length) disbursements.prepare(reports.disbursements);
    if (draftRevision.current === draftKey && reports.unclassified?.length) return reports.unclassified;
  };
  const provider = useAiProvider(userId, isOpen).status?.provider;
  const memory = useAiMemories(userId);
  const actions = useAiWriteProposals({
    userId, userDisplayName: user?.email ?? null,
    canWriteInventory: canImportInventory,
  });
  // Chat riêng theo tài khoản: nhân viên khác đăng nhập trên cùng máy không thấy chat của nhau
  const exportsState = useFelixFiles(userId, currentPath);
  const canReviewContract = !allowedModules || canOpenScreen(allowedModules, 'credit-contracts', modulesCtx?.disabledFeatures);
  const assistant = useAiAssistant(userId, {
    canReadPayments: canImportKqkd && can('department.dashboard'),
    exportBridge: exportsState.bridge,
    liveFinancialProfile,
    freshAnswers: true,
    currentPath,
    studioFormat,
    allowedModules,
    disabledFeatures: modulesCtx?.disabledFeatures,
    userRole: role,
    userDisplayName: user?.email ?? null,
    userMemories: memory.memories,
    onMemoryChange: memory.setMemories,
    onProposeAction: actions.addProposal,
    onCreditFiles: canReviewContract || !allowedModules || canOpenScreen(allowedModules, 'customers', modulesCtx?.disabledFeatures) || canOpenScreen(allowedModules, 'collaterals', modulesCtx?.disabledFeatures)
      ? (files): void => credit.propose(files) : undefined,
  });
  const composerRef = useRef<AiComposerHandle>(null);
  const recordAllowed = canRecordDocs ?? can('dispatch.upload');
  const docs = useAiDocProposals({ enabled: recordAllowed, model: assistant.model, onRecorded: onDocRecorded });
  const credit = useAiCreditProposals({ model: assistant.model });
  const contractDirectory = useContractDirectory(isOpen && canReviewContract && credit.proposals.some(p => !!p.data?.contract), credit.revision);
  const rate = useAiRateProposals({ model: assistant.model, enabled: isAdmin });
  const { isDragging, dropHandlers } = useFileDrop((items) => composerRef.current?.addItems(items));
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => mode === 'studio' && window.innerWidth >= 1100);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const resize = useResizableWidth({ storageKey: 'cm_ai_chat_width', defaultWidth: 480, minWidth: 380, wideWidth: 800 });
  const isMaximized = resize.isWide;

  const { setAttachedDoc } = assistant;
  const appliedInitialDocIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      appliedInitialDocIdRef.current = null;
      return;
    }
    const nextId = initialAttachedDoc?.id ?? null;
    if (nextId === appliedInitialDocIdRef.current) return;
    appliedInitialDocIdRef.current = nextId;
    if (initialAttachedDoc) setAttachedDoc(initialAttachedDoc);
  }, [isOpen, initialAttachedDoc, setAttachedDoc]);

  function resetChatDraft() {
    draftRevision.current += 1;
    setDraftKey(draftRevision.current);
    inventory.reset();
    kqkd.reset();
    disbursements.reset();
    loanTracking.reset();
    kpi.reset();
    exportsState.reset();
  }

  function startNewChat() {
    resetChatDraft();
    if (mode === 'studio' && window.innerWidth < 1024) setIsSidebarOpen(false);
    assistant.createNewThread();
  }

  if (!isOpen) return null;

  const chatContent = (
    <>
      {/* Header */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 shrink-0 gap-2 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            aria-expanded={isSidebarOpen}
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            title="Danh sách phiên hội thoại"
          >
            {isSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <FelixAiAvatar
              size="sm"
              status={assistant.isStreaming ? 'thinking' : 'idle'}
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                <span className="truncate">Trợ lý Felix</span>
                {provider === 'antigravity' && <span className="text-[10px] font-medium text-teal-800 dark:text-teal-300">Antigravity</span>}
              </div>
              {(assistant.attachedDoc || liveFinancialProfile) && (
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[200px] sm:max-w-xs">
                  {assistant.attachedDoc
                    ? `Đang xem: ${assistant.attachedDoc.title}`
                    : `Đang đọc BCTC: ${liveFinancialProfile?.name || 'Doanh nghiệp'} (${liveFinancialProfile?.year})`}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsMemoryOpen((v) => !v)}
            className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs shrink-0 cursor-pointer ${
              isMemoryOpen || memory.memories.length > 0
                ? 'text-teal-700 dark:text-teal-300 bg-teal-500/10 hover:bg-teal-500/20'
                : 'text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Bộ nhớ dài hạn của AI"
          >
            <Brain className="w-4 h-4 shrink-0" />
            {memory.memories.length > 0 && (
              <span className="text-[10px] font-semibold">{memory.memories.length}</span>
            )}
          </button>

          <button
            type="button"
            onClick={startNewChat}
            className="p-1.5 text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1 text-xs shrink-0 cursor-pointer"
            title="Tạo cuộc trò chuyện mới"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline text-[11px] font-medium">Đoạn chat mới</span>
          </button>

          {mode !== 'studio' && <>
          <button
            type="button"
            onClick={resize.toggleWide}
            className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0 cursor-pointer"
            title={isMaximized ? 'Thu nhỏ' : 'Phóng to'}
          >
            {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0 cursor-pointer"
            title="Đóng cửa sổ"
          >
            <X className="w-4 h-4" />
          </button>
          </>}
        </div>
      </div>

      {/* Khung chính: Sidebar lịch sử + Vùng trò chuyện */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Sidebar danh sách threads */}
        {isSidebarOpen && (
          <div className={(mode === 'studio' ? 'max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-30 shrink-0 ' : '') + "w-64 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col p-2 space-y-1"}>
            <div className="px-2 py-1 text-sm font-semibold text-ink flex items-center justify-between">
              <span>Lịch sử trò chuyện</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {assistant.threads.length === 0 ? (
                <div className="px-2 py-4 text-sm text-ink-muted">Chưa có cuộc trò chuyện</div>
              ) : (
                assistant.threads.map((t) => (
                  <div
                    key={t.id}
                    className={`group flex items-center justify-between p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      t.id === assistant.activeThreadId
                        ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-medium'
                        : 'hover:bg-slate-200/50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                    onClick={() => {
                      if (mode === 'studio' && window.innerWidth < 1024) setIsSidebarOpen(false);
                      if (t.id === assistant.activeThreadId) return;
                      resetChatDraft();
                      assistant.selectThread(t.id);
                    }}
                  >
                    <div className="flex items-center gap-2 truncate pr-1">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" />
                      <span className="truncate">{t.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (t.id === assistant.activeThreadId) resetChatDraft();
                        assistant.deleteThread(t.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity"
                      title="Xóa phiên này"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Vùng trò chuyện */}
        <div {...dropHandlers} className="flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-900 relative">
          {isMemoryOpen && (
            <AiMemoryPanel
              memories={memory.memories}
              canSave={Boolean(userId)}
              onAdd={memory.addMemory}
              onRemove={memory.removeMemory}
              onClearAll={memory.clearMemories}
              onClose={() => setIsMemoryOpen(false)}
            />
          )}
          {isDragging && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/10 dark:bg-slate-100/10 border-2 border-dashed border-teal-600 rounded-lg pointer-events-none">
              <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 shadow">
                Thả tệp để đính kèm
              </span>
            </div>
          )}
          <AiConversation
            welcome={<PersonalFelix />}
            studio={mode === 'studio'}
            messages={assistant.messages}
            isStreaming={assistant.isStreaming}
            streamingText={assistant.streamingText}
            statusText={assistant.statusText}
            scrollKey={(inventory.preview?.filename ?? '') + [...actions.proposals, ...docs.proposals, ...credit.proposals, ...rate.proposals].map((p) => `${p.id}:${p.status}`).join('|') + (kqkd.proposal?.periods.map((period) => period.day).join('|') ?? '') + disbursements.reports.map((report) => report.fileName).join('|')}
            onRefreshAnswer={(id) => void assistant.refreshAnswer(id)}
            onSelectPrompt={reportPrompts ? (p) => assistant.sendMessage(p) : undefined}
            onClearHistory={() => { exportsState.reset(); assistant.clearMessages(); }}
            footer={[
              ...(exportsState.files.length || exportsState.commands.length ? [<AiExportFiles key="exports" state={exportsState} />] : []),
              ...(inventory.preview && canImportInventory ? [<AiInventoryImportCard key="inventory-import" state={inventory} />] : []),
              ...(kpi.draft ? [<AiKpiImportCard key="kpi-import" state={kpi} />] : []),
              ...(kqkd.proposal ? [<AiKqkdImportCard key="kqkd-import" state={kqkd} />] : []),
              ...(loanTracking.draft ? [<AiLoanTrackingImportCard key="loan-tracking-import" state={loanTracking} />] : []),
              ...disbursements.reports.map((report) => <AiDisbursementImportCard key={report.period} report={report}
                state={disbursements} bundled={kqkd.proposal?.disbursements.includes(report)} />),
              ...actions.proposals.map((p) => (
                <AiActionProposalCard
                  key={p.id}
                  proposal={p}
                  onEditField={actions.editField}
                  onConfirm={(id) => void actions.confirmProposal(id)}
                  onDismiss={actions.dismissProposal}
                />
              )),
              ...rate.proposals.map((p) => (
                <AiRateProgramCard key={p.id} proposal={p} onRecord={(id) => void rate.record(id)} onDismiss={rate.dismiss} />
              )),
              ...credit.proposals.map((p) => p.data?.contract ? (
                canReviewContract
                  ? <AiContractCard key={p.id} document={p.data.contract} directory={contractDirectory} dismiss={() => credit.dismiss(p.id)} />
                  : <p key={p.id} role="alert">Tài khoản chưa có quyền xem HĐTD.</p>
              ) : (
                <AiCreditProposalCard
                  key={p.id}
                  proposal={p}
                  onSelectCif={credit.selectCif}
                  onChooseCustomer={credit.chooseCustomer}
                  onEditCustomer={credit.editCustomer}
                  onEditCollateral={credit.editCollateral}
                  onRemoveCollateral={credit.removeCollateral}
                  onLookup={(id) => void credit.lookup(id)}
                  onRecord={(id, customerOnly) => void credit.record(id, customerOnly)}
                  onReopen={credit.reopen}
                  onDismiss={credit.dismiss}
                />
              )),
              ...docs.proposals.map((p) => (
              <AiDocProposalCard
                key={p.id}
                proposal={p}
                onEdit={docs.edit}
                onRecord={docs.record}
                onDismiss={docs.dismiss}
                onRemoveForm={docs.removeForm}
                onResearchForms={docs.researchForms}
              />
              )),
            ]}
          />

          {assistant.error && (
            <div role="alert" className="shrink-0 flex flex-wrap items-center gap-2 px-3 py-2 text-xs border-t border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200">
              <span className="flex-1 min-w-0">{assistant.error}</span>
              {assistant.messages[assistant.messages.length - 1]?.role === 'user' && (
                <button type="button" onClick={() => void assistant.retryLast()} className="px-2 py-1 rounded-md border border-rose-300 dark:border-rose-800 font-medium hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer">
                  Thử lại
                </button>
              )}
              <button type="button" onClick={assistant.dismissError} aria-label="Đóng thông báo lỗi" className="px-2 py-1 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer">
                ×
              </button>
            </div>
          )}

          <AiComposer
            key={draftKey}
            ref={composerRef}
            canRecord={recordAllowed}
            canEditRates={isAdmin}
            onImportInventory={canImportInventory ? inventory.prepare : undefined}
            onImportReports={canImportKqkd ? importReports : undefined}
            onSend={(msg, atts, intent, formFiles, appendices) => {
              if (draftRevision.current !== draftKey) return;
              // "Thêm văn bản mới": AI chỉ trích các trường để người dùng xem rồi xác nhận, không trả lời trong chat
              if (intent === 'record') {
                if (atts) docs.propose(atts, formFiles ?? [], appendices ?? []);
                return;
              }
              // "Nhập hồ sơ tín dụng": AI trích khách hàng và tài sản bảo đảm để người dùng xem rồi ghi, không trả lời trong chat
              if (intent === 'credit') {
                if (atts) credit.propose(atts);
                return;
              }
              // "Nhập công văn lãi suất": AI đọc và soát lại thành thẻ, admin bấm ghi bản nháp rồi xác nhận ở Chào lãi suất
              if (intent === 'rate') {
                if (atts) rate.propose(atts);
                return;
              }
              void assistant.sendMessage(msg, undefined, atts);
            }}
            onStop={assistant.stopStreaming}
            isStreaming={assistant.isStreaming}
            attachedDoc={assistant.attachedDoc}
            onRemoveAttachedDoc={() => assistant.setAttachedDoc(null)}
            availableDispatches={availableDispatches}
            onSelectDispatch={(doc) => assistant.setAttachedDoc(doc)}
          />
        </div>
      </div>
    </>
  );

  // Thanh kéo ở mép trái: kéo để đổi độ rộng, nhấp đúp để về mặc định
  const resizeHandle = (
    <div
      {...resize.handleProps}
      className={`absolute inset-y-0 left-0 z-30 w-1.5 cursor-col-resize touch-none transition-colors hover:bg-teal-500/50 focus-visible:bg-teal-500/60 focus:outline-hidden ${
        resize.isDragging ? 'bg-teal-500/60' : ''
      }`}
    />
  );

  if (mode === 'studio') return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{chatContent}</div>;

  if (mode === 'sidebar') {
    return (
      <aside
        aria-label="Trợ lý Felix"
        style={{ width: resize.width }}
        className="relative h-full max-w-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 z-20 max-md:fixed max-md:inset-0 max-md:z-50 max-md:w-full! max-md:border-l-0"
      >
        {resizeHandle}
        {chatContent}
      </aside>
    );
  }

  return (
    <div className="fixed top-[56px] bottom-0 right-0 z-40 flex pointer-events-none animate-in slide-in-from-right duration-200">
      <div
        style={{ width: resize.width }}
        className="pointer-events-auto isolate relative h-full max-w-full bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
      >
        {resizeHandle}
        {chatContent}
      </div>
    </div>
  );
}

/**
 * Nút neo sát mép phải màn hình mở trợ lý AI, gọn gàng không che nội dung bảng
 */
export function FloatingAiAssistantButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Trợ lý Felix"
      className="fixed right-0 bottom-16 z-30 h-9 pl-2.5 pr-2 rounded-l-full bg-panel/95 hover:bg-accent-soft text-accent border border-r-0 border-line-strong shadow-md flex items-center gap-1.5 group cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-accent"
    >
      <Sparkles className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-xs font-semibold text-ink group-hover:max-w-[76px] group-focus-visible:max-w-[76px] transition-all duration-150">
        Trợ lý Felix
      </span>
    </button>
  );
}
