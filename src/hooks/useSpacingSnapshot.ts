import {useSyncExternalStore} from 'react';
import {onSpacingChange,spacingSnapshot} from '../lib/docsSpacingStore';

export function useSpacingSnapshot(){
  return useSyncExternalStore(onSpacingChange,spacingSnapshot,()=> '');
}
