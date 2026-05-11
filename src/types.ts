/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface QueueItem {
  id: string;
  number: string; // e.g., "A-01"
  prefix: string; // "A", "B", etc.
  serviceName: string;
  status: 'waiting' | 'calling' | 'serving' | 'finished' | 'skipped';
  createdAt: any; // Firestore Timestamp
  calledAt?: any;
  finishedAt?: any;
  loketId?: string; // The loket currently handling it (e.g., "Loket 1")
  transferHistory: TransferLog[];
}

export interface TransferLog {
  fromService: string;
  toService: string;
  timestamp: any;
}

export interface LoketConfig {
  id: string;
  name: string;
  defaultPrefixes: string[];
}
