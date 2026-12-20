import type { HostReport } from '../core/leaks';

export interface AuditFile {
  url: string;
  capturedAt: string;
  seconds: number;
  /** False when the dApp never read the canary address from the wallet. */
  walletConnected: boolean;
  canary: string;
  hosts: HostReport[];
}
