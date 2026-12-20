import type { Measurement } from '../../audit/measure';
import { median } from '../../audit/render';
import { CLEARNET_EXCEPTIONS } from '../../core/routes';
import { getJson, useJson } from '../useJson';

const load = () => getJson<Measurement>('./report.json');

export function Report() {
  const report = useJson(load);
  return (
    <section id="report" aria-labelledby="report-title">
      <h2 id="report-title">Routing report</h2>
      {report.status !== 'ready' && (
        <p role="status" className="muted">
          {report.status === 'loading' ? 'Loading the measurements' : 'The measurements did not load. ROUTING-REPORT.md in the repository has the same numbers.'}
        </p>
      )}
      {report.status === 'ready' && (
        <>
          <p className="lede">
            Measured {report.data.measuredAt.slice(0, 10)} from a script that uses the same transport as this wallet. Tunnel setup took {(report.data.setupMs / 1000).toFixed(1)} s.{' '}
            {report.data.bypassHosts.length === 0 ? 'The socket monitor saw no connection around the tunnel.' : `The socket monitor saw direct connections to ${report.data.bypassHosts.join(', ')}.`}
          </p>
          <table>
            <caption>Median latency, BSC testnet</caption>
            <thead>
              <tr>
                <th scope="col">Flow</th>
                <th scope="col">Mixnet</th>
                <th scope="col">Direct</th>
              </tr>
            </thead>
            <tbody>
              {report.data.flows.map((flow) => (
                <tr key={flow.label}>
                  <th scope="row">{flow.label}</th>
                  <td>{median(flow.mixnetMs)} ms</td>
                  <td>{median(flow.directMs)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <table className="exceptions">
        <caption>What stays on the clearnet, and why</caption>
        <thead>
          <tr>
            <th scope="col">Flow</th>
            <th scope="col">Destination</th>
            <th scope="col">Reason</th>
          </tr>
        </thead>
        <tbody>
          {CLEARNET_EXCEPTIONS.map((exception) => (
            <tr key={exception.flow}>
              <th scope="row">{exception.flow}</th>
              <td>{exception.host}</td>
              <td>{exception.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Audit your own app</h3>
      <pre>
        <code>pnpm leaks https://your-app.example</code>
      </pre>
      <h3>Route a viem client through Nym</h3>
      <pre>
        <code>{`const request = createRpc({ url: rpcUrl, send: mixFetch });
const client = createPublicClient({ transport: custom({ request }, { retryCount: 0 }) });`}</code>
      </pre>
    </section>
  );
}
