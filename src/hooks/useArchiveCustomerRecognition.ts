import { useState } from 'react';
import type { DispatchDocument } from '../types/dispatch';
import type { ArchiveCustomerResult } from '../lib/ai/archiveCustomer';

type RecognitionState =
  | { status: 'idle' }
  | { status: 'reading' }
  | { status: 'done'; result: ArchiveCustomerResult }
  | { status: 'error'; message: string };

export function useArchiveCustomerRecognition() {
  const [state, setState] = useState<RecognitionState>({ status: 'idle' });

  async function recognize(doc: DispatchDocument, fileUrl: string) {
    if (!fileUrl || state.status === 'reading') return;
    setState({ status: 'reading' });
    try {
      const { recognizeArchiveCustomer } = await import('../lib/ai/archiveCustomer');
      const result = await recognizeArchiveCustomer(fileUrl, doc.fileName, doc.fileType, doc.fileSize);
      setState({ status: 'done', result });
    } catch (error) {
      const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error);
      setState({ status: 'error', message });
    }
  }

  return { state, recognize };
}
