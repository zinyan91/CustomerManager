import { useEffect, useRef, useState } from 'react';
import { availableExports } from '../lib/ai/exports/availableExports';
import type { FelixFile } from '../lib/ai/exports/pageFile';
import type { ExportBridge } from '../lib/ai/tools/xuatTepFelix';

export function useFelixFiles(userId: string | null, path?: string) {
  const [files,setFiles] = useState<FelixFile[]>([]);
  const [commands,setCommands] = useState<ReturnType<typeof availableExports>>([]);
  const [error,setError] = useState('');
  const revision = useRef(0);
  const started = revision.current;
  function reset() {
    revision.current++;
    setFiles([]);
    setCommands([]);
    setError('');
  }
  useEffect(() => {
    reset();
    const session = revision;
    return () => { session.current++; };
  }, [userId,path]);
  const bridge: ExportBridge = {
    deliver(file) {
      if (!userId || started !== revision.current) return false;
      setFiles(previous => [...previous.filter(item => item.filename !== file.filename),file]);
      return true;
    },
    current(format) {
      if (!userId || started !== revision.current) return 0;
      const matches = availableExports(format);
      setCommands(matches);
      return matches.length;
    },
  };
  function run(command: typeof commands[number]) {
    setError('');
    try { command.run(); setCommands([]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }
  return { bridge, files, commands, error, reset, run };
}

export function useFileUrl(file: FelixFile) {
  const [url,setUrl] = useState('');
  useEffect(() => {
    const link = URL.createObjectURL(file.blob);
    setUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [file]);
  return url;
}

export function printFelixPdf(url: string) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;bottom:0;right:0;width:1px;height:1px;border:0';
  frame.title = 'In PDF';
  frame.onload = () => {
    const target = frame.contentWindow;
    if (!target) return;
    target.focus();
    target.print();
  };
  frame.src = url;
  document.body.appendChild(frame);
  window.setTimeout(() => frame.remove(), 120000);
}
