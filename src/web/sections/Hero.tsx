import { useState } from 'react';
import { Field } from './Field';

/** What holds true while the followed request is in each stretch of the route. */
const READOUT = [
  ['Leaving your browser', 'Your network sees a Nym gateway, not the RPC server.'],
  ['Past the entry gateway', 'The gateway knows your IP. It does not know where this goes.'],
  ['Past mix node 1', 'A mix node knows only the hop before it and the hop after.'],
  ['Past mix node 2', 'Packets wait here for different times and leave in a new order.'],
  ['Past mix node 3', 'Nothing in the packet says who sent it.'],
  ['Past the exit', 'The RPC server gets the request from the exit’s address.'],
] as const;

export function Hero() {
  const [stretch, setStretch] = useState(0);
  const [where, knows] = READOUT[stretch] ?? READOUT[0];
  return (
    <section className="hero" aria-labelledby="hero-title">
      <Field onStretch={setStretch} />
      <div className="hero-foot">
        <div>
          <h1 id="hero-title">See which servers get your IP and wallet address</h1>
          <p>Quietpipe audits BNB Chain apps, and gives you a testnet wallet that reaches the chain only through the Nym mixnet.</p>
          <p className="actions">
            <a className="button primary" href="#observe">
              Try it, no wallet needed
            </a>
            <a className="button" href="#route">
              See how it hides you
            </a>
          </p>
        </div>
        <dl className="readout">
          <dt>The teal request, now</dt>
          <dd className="where">{where}</dd>
          <dd>{knows}</dd>
          <dd className="hops" aria-hidden="true">
            {READOUT.map(([label], i) => (
              <i key={label} className={i <= stretch ? 'done' : undefined} />
            ))}
          </dd>
        </dl>
      </div>
    </section>
  );
}
