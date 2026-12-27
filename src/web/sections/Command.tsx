import { Copy } from './Copy';

export function Command({ text }: { text: string }) {
  return <div className="cmd"><code>{text}</code><Copy text={text} /></div>;
}
