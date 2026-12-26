/** Everything stays on screen: a limit behind a tab is a limit nobody reads. */
const WATCHERS = [
  { who: 'The BNB Chain server', direct: 'Your IP and the address you ask about', nym: 'Nym’s IP', rest: 'and the address you ask about' },
  { who: 'Your internet provider', direct: 'That you talk to a BNB Chain server', rest: 'That you use Nym, not what for' },
  { who: 'Anyone reading the chain', direct: 'Your payments and amounts', rest: 'The same. Nothing onchain is hidden' },
];

export function Limits() {
  return (
    <section className="limits" id="limits" aria-labelledby="limits-title">
      <div className="wrap">
        <h2 id="limits-title">What Quietpipe can’t hide</h2>
        <table>
          <thead><tr><th scope="col">Who is watching</th><th scope="col">With a normal wallet, sees</th><th scope="col">Through Quietpipe, sees</th></tr></thead>
          <tbody>
            {WATCHERS.map(({ who, direct, nym, rest }) => (
              <tr key={who}><th scope="row">{who}</th><td data-head="Normal wallet">{direct}</td><td data-head="Through Quietpipe">{nym && <b>{nym}</b>} {rest}</td></tr>
            ))}
          </tbody>
        </table>
        <p>Loading this page and reaching Nym use your normal connection. A wallet extension also makes price and token requests of its own, which the proxy never sees. <a href="./docs.html#outside">Everything that travels outside Nym</a></p>
      </div>
    </section>
  );
}
