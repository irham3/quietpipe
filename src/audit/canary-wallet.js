/*
 * Injected before any page script: a wallet that reveals one empty address and
 * never signs. Plain JavaScript on purpose: it is loaded into the page verbatim,
 * so no transpiler helpers may be added to it.
 */
(() => {
  const address = window.quietpipeCanary;
  const provider = {
    isMetaMask: true,
    on: () => provider,
    removeListener: () => provider,
    request: ({ method }) => {
      if (/_(requestAccounts|accounts|requestPermissions)$/.test(method)) window.canaryAsked = true;
      if (method === 'wallet_requestPermissions' || method === 'wallet_getPermissions') return Promise.resolve([{ parentCapability: 'eth_accounts' }]);
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return Promise.resolve([address]);
      if (method === 'eth_chainId') return Promise.resolve('0x38');
      if (method === 'net_version') return Promise.resolve('56');
      if (method === 'wallet_switchEthereumChain') return Promise.resolve(null);
      return Promise.reject(Object.assign(new Error('the canary wallet does not sign'), { code: 4200 }));
    },
  };
  window.ethereum = provider;
  const detail = Object.freeze({
    info: {
      uuid: '6f1f2a52-9f7e-4d2b-9b8a-2c8a5d0c7e11',
      name: 'MetaMask',
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
      rdns: 'io.metamask',
    },
    provider,
  });
  const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail }));
  window.addEventListener('eip6963:requestProvider', announce);
  announce();
})();
