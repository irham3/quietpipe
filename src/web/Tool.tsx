import { MARK } from './logos';
import { Footer } from './sections/Footer';
import { Lookup } from './sections/Lookup';
import { Wallet } from './sections/Wallet';
import { useSmoothScroll } from './smooth';
import { useWallet } from './wallet';

export function Tool() {
  useSmoothScroll();
  const wallet = useWallet();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <div className="wrap">
          <a className="logo" href="/"><img src={MARK} alt="" width="30" height="30" />Quietpipe</a>
          <nav className="always" aria-label="App">
            <a className="wide" href="#main">Look up</a>
            <a href="#pay">Test payment</a>
            <a className="wide" href="/#wallet">Your own wallet</a>
            <a href="/docs">Docs</a>
          </nav>
        </div>
      </header>
      <main id="main"><Lookup wallet={wallet} /><Wallet wallet={wallet} /></main>
      <Footer />
    </>
  );
}
