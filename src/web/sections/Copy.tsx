import { CheckIcon, CopyIcon } from '@phosphor-icons/react';
import { useState } from 'react';

export function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [state, setState] = useState<string>();
  const show = (next: string) => {
    setState(next);
    window.setTimeout(() => { setState(undefined); }, 1600);
  };
  const copy = () => { void navigator.clipboard.writeText(text).then(() => { show('Copied'); }, () => { show('Not copied'); }); };
  return (
    <button type="button" className="copy" onClick={copy}>
      {state === 'Copied' ? <CheckIcon weight="bold" aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}<span aria-live="polite">{state ?? label}</span>
    </button>
  );
}
