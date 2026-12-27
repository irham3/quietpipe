const REPO = 'https://github.com/irham3/quietpipe';

export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <p>Free and open source. The BNB Chain and Nym logos belong to their owners, who do not endorse this project.</p>
        <nav aria-label="Links">
          <a href="/docs">Docs</a>
          <a href={REPO}>GitHub</a>
          <a href={`${REPO}/blob/main/ROUTING-REPORT.md`}>Routing report</a>
          <a href={`${REPO}/blob/main/THREAT-MODEL.md`}>Threat model</a>
        </nav>
      </div>
    </footer>
  );
}
