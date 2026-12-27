import { type SyntheticEvent, useState } from 'react';
import { isAddress } from 'viem';
import { BY_USE, MAINNET, NETWORKS } from '../../core/networks';
import { EXIT_IP, YOUR_IP } from '../data';
import { field } from '../field';
import { handOver } from '../handoff';
import { downloadUrl, type System, SYSTEM_IDS, SYSTEMS } from '../install';
import { LOGOS } from '../logos';
import { Choice } from './Choice';
import { Command } from './Command';
import { HeroStage } from './HeroStage';

const CHAINS = BY_USE.map(({ id, name }) => ({ value: id, text: name }));

function InBrowser() {
  const [chain, setChain] = useState(MAINNET.id);
  const [wrong, setWrong] = useState(false);

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = field(new FormData(event.currentTarget), 'address');
    if (address && !isAddress(address)) {
      setWrong(true);
      event.currentTarget.querySelector('input')?.focus();
      return;
    }
    if (isAddress(address)) handOver({ network: NETWORKS.find(({ id }) => id === chain) ?? MAINNET, address, tries: 0 });
    window.location.assign('/app');
  }

  return (
    <form className="way" onSubmit={submit} noValidate>
      <h2>Look up an address here</h2>
      <input name="address" aria-label="Wallet address" placeholder="0x address on BNB Chain" spellCheck={false} autoComplete="off" aria-invalid={wrong} aria-describedby="start-hint" />
      <div className="pair">
        <Choice name="Network" className="chain" value={chain} options={CHAINS} onChoose={setChain} />
        <button type="submit" className="solid">Look up</button>
      </div>
      <p id="start-hint" className={wrong ? 'wrong' : undefined} role="status">{wrong ? 'Not an address. It is 0x and 40 characters.' : <>Free, no wallet needed. <a href="/docs#outside">What we can see</a></>}</p>
    </form>
  );
}

function OnComputer({ system, onChoose }: { system: System; onChoose: (system: System) => void }) {
  const { install, terminal, downloads } = SYSTEMS[system];
  return (
    <div className="way">
      <div className="top">
        <h2>Or use your own wallet</h2>
        <div className="systems" role="group" aria-label="Your system">
          {SYSTEM_IDS.map((id) => <button type="button" key={id} aria-pressed={id === system} onClick={() => { onChoose(id); }}>{SYSTEMS[id].name}</button>)}
        </div>
      </div>
      <Command text={install} />
      <p>{terminal}, then <a href="#wallet">start it</a>. Or download for {downloads.map(({ chip, file }, i) => <span key={file}>{i > 0 && ' or '}<a href={downloadUrl(file)}>{chip}</a></span>)}</p>
    </div>
  );
}

export function Start({ system, onChoose }: { system: System; onChoose: (system: System) => void }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap intro">
        <h1 id="hero-title">Hide your IP from BNB&nbsp;Chain servers</h1>
        <p>Your wallet shows servers your IP address. Quietpipe sends its requests through the Nym mixnet, a network of relays, so they see Nym’s IP instead.</p>
      </div>
      <div className="rig">
        <HeroStage route="nym" trip={0} />
        <div className="wrap ends">
          <p><span>Example wallet</span><code>{YOUR_IP}</code></p>
          <p className="mid"><span><img src={LOGOS.nym} alt="" width="18" height="18" />Nym mixnet</span></p>
          <p><span><img src={LOGOS.bnb} alt="" width="18" height="18" />BNB Chain server sees</span><code className="nym">{EXIT_IP}</code></p>
        </div>
        <div className="wrap"><div className="log ways"><InBrowser /><OnComputer system={system} onChoose={onChoose} /></div></div>
      </div>
    </section>
  );
}
