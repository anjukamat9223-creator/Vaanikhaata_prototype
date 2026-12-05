export type LanguageMode = 'hinglish' | 'kanglish';

export type IntentType =
  | 'add_udhaar'
  | 'record_payment'
  | 'check_stock'
  | 'cash_sale'
  | 'daily_summary'
  | 'unknown';

export interface ParsedLineItem {
  sku: string;
  name: string;
  qty: number;
  lineTotal: number;
}

export interface PendingVoiceCommand {
  id: string;
  locale: string;
  timestamp: string;
  confidence: number;
  transcript: string;
  readbackText: string;
  summaryBadge: string;
  intent: IntentType;
  customerId: string;
  customerName: string;
  amount: number;
  items: ParsedLineItem[];
  committed: boolean;
}

export interface Transaction {
  id: string;
  type: 'credit' | 'payment' | 'account_opened';
  amount: number;
  description: string;
  timestamp: string;
  balanceAfter: number;
}

export interface CustomerAccount {
  id: string;
  name: string;
  balance: number;
  limit: number;
  lastPaidLabel: string;
  phone: string;
  featured: boolean;
  transactions: Transaction[];
}

export interface InventoryItem {
  sku: string;
  name: string;
  aliases: string[];
  stock: number;
  minThreshold: number;
  unitPrice: number;
  unitLabel: string;
  supplier: string;
  queuedPoQty?: number;
  queuedPoId?: string;
  featured: boolean;
}

export interface OwnerApprovalItem {
  id: string;
  type: 'dispatch_po' | 'limit_override';
  title: string;
  subtitle: string;
  holdLabel: string;
  approveLabel: string;
  status: 'pending' | 'approved' | 'held';
  sku?: string;
  poQty?: number;
  customerId?: string;
  graceAmount?: number;
}

export interface UndoEntry {
  id: string;
  title: string;
  remainingSeconds: number;
  reverted: boolean;
  undoPayload: {
    salesDelta: number;
    customerId?: string;
    balanceDelta?: number;
    itemDeltas?: Array<{ sku: string; qtyDelta: number }>;
  };
}

export interface TraceStep {
  id: string;
  stepNumber: number;
  toolName: string;
  durationMs: number;
  status: 'OK' | 'PASS' | 'REORDER_QUEUED' | 'APPROVAL_PAUSED' | 'REVERTED' | 'ERROR';
  payload: string;
  tone: 'neutral' | 'warning' | 'error';
}
