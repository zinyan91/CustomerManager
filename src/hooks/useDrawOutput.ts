import {useSpacingSnapshot} from './useSpacingSnapshot';
import {useDocsFont} from './useDocsFont';
import { useEffect, useRef, useState, useEffectEvent } from 'react';
import type { Data } from '../lib/disbursement/draft';
import type { DrawTemplates, Output } from '../lib/disbursement/output';
import { errorText } from './useDisbursement';

export function useDrawOutput(data: Data, initial: boolean, loadTemplates: () => Promise<DrawTemplates>) {
  const font=useDocsFont();
  const spacing=useSpacingSnapshot();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ids, setIds] = useState<string[]>();
  const frame = useRef<HTMLIFrameElement>(null);
  const printing = useRef(false);
  const current = useRef({ ticket: 0 });
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function run(action: Output, docs?: string[]) {
    setError('');
    if (action === 'print' && url) {
      frame.current?.contentWindow?.print();
      return;
    }
    setBusy(true);
    const ticket = ++current.current.ticket;
    try {
      const { output } = await import('../lib/disbursement/output');
      const blob = await output(data, action, await loadTemplates(), docs ?? ids);
      if (blob && current.current.ticket === ticket) {
        printing.current = action === 'print';
        setIds(docs);
        setUrl(URL.createObjectURL(blob));
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      if (current.current.ticket === ticket) setBusy(false);
    }
  }
  const viewInitial = useEffectEvent(() => {
    if(initial || url) void run('preview',ids);
  });
  useEffect(() => {
    const token = current.current;
    viewInitial();
    return () => {
      token.ticket++;
    };
  }, [initial,spacing,font]);
  function close() {
    setUrl('');
    setIds(undefined);
    setError('');
  }
  function loaded() {
    if (printing.current) {
      printing.current = false;
      frame.current?.contentWindow?.print();
    }
  }
  return { frame, run, busy, error, url, loaded, close };
}
