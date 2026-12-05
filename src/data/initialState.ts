import type {
  CustomerAccount,
  InventoryItem,
  LanguageMode,
  OwnerApprovalItem,
  PendingVoiceCommand,
  TraceStep,
  UndoEntry,
} from '../types';

export const INITIAL_TODAY_SALES = 14820;
export const OTHER_RECEIVABLES_BASE = 10690; // ₹18,640 total receivable - (3420 + 2850 + 1680)

export const INITIAL_CUSTOMERS: CustomerAccount[] = [
  {
    id: 'cust_suresh_01',
    name: 'Suresh Sharma',
    balance: 3420,
    limit: 3000,
    lastPaidLabel: 'Last paid 9d ago',
    phone: '+91 98201 44120',
    featured: true,
    transactions: [
      { id: 'txn_s1', type: 'account_opened', amount: 0, description: 'Account opened', timestamp: '3w ago', balanceAfter: 0 },
      { id: 'txn_s2', type: 'credit', amount: 2200, description: 'Groceries on credit', timestamp: '2w ago', balanceAfter: 2200 },
      { id: 'txn_s3', type: 'payment', amount: 800, description: 'Partial payment', timestamp: '9d ago', balanceAfter: 1400 },
      { id: 'txn_s4', type: 'credit', amount: 2020, description: 'Monthly ration + supplies', timestamp: '2d ago', balanceAfter: 3420 },
    ],
  },
  {
    id: 'cust_meena_04',
    name: 'Anjali',
    balance: 2850,
    limit: 3000,
    lastPaidLabel: 'Last paid 4d ago',
    phone: '+91 98192 77310',
    featured: true,
    transactions: [
      { id: 'txn_m1', type: 'account_opened', amount: 0, description: 'Account opened', timestamp: '1mo ago', balanceAfter: 0 },
      { id: 'txn_m2', type: 'credit', amount: 1900, description: 'Household supplies', timestamp: '3w ago', balanceAfter: 1900 },
      { id: 'txn_m3', type: 'payment', amount: 650, description: 'Partial payment', timestamp: '4d ago', balanceAfter: 1250 },
      { id: 'txn_m4', type: 'credit', amount: 1600, description: 'Groceries on credit', timestamp: '1d ago', balanceAfter: 2850 },
    ],
  },
  {
    id: 'cust_ramesh_09',
    name: 'Ramesh Kumar',
    balance: 1680,
    limit: 2500,
    lastPaidLabel: 'Last paid 2d ago',
    phone: '+91 97690 12845',
    featured: true,
    transactions: [
      { id: 'txn_r1', type: 'account_opened', amount: 0, description: 'Account opened', timestamp: '2mo ago', balanceAfter: 0 },
      { id: 'txn_r2', type: 'credit', amount: 2100, description: 'Monthly ration', timestamp: '3w ago', balanceAfter: 2100 },
      { id: 'txn_r3', type: 'payment', amount: 420, description: 'Partial payment', timestamp: '2d ago', balanceAfter: 1680 },
    ],
  },
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    sku: 'PARLE-G-200G',
    name: 'Parle-G Gold 200g',
    aliases: ['parle-g', 'parle g', 'parleg', 'biscuit'],
    stock: 4,
    minThreshold: 12,
    unitPrice: 20,
    unitLabel: 'packs',
    supplier: 'Metro Cash & Carry',
    queuedPoQty: 24,
    queuedPoId: 'PO #408',
    featured: true,
  },
  {
    sku: 'TATA-SALT-1KG',
    name: 'Tata Salt 1kg',
    aliases: ['tata salt', 'namak', 'salt', 'uppu'],
    stock: 6,
    minThreshold: 15,
    unitPrice: 28,
    unitLabel: 'packs',
    supplier: 'Udaan Wholesale',
    queuedPoQty: 20,
    queuedPoId: 'PO #409',
    featured: true,
  },
  {
    sku: 'FORTUNE-OIL-1L',
    name: 'Fortune Sunlite 1L',
    aliases: ['fortune', 'oil', 'tel', 'sunlite', 'ennai'],
    stock: 18,
    minThreshold: 10,
    unitPrice: 145,
    unitLabel: 'pouches',
    supplier: 'Metro Cash & Carry',
    featured: true,
  },
  {
    sku: 'INDIAGATE-BASMATI-1KG',
    name: 'Basmati Rice 1kg',
    aliases: ['basmati', 'chawal', 'rice', 'arisi'],
    stock: 26,
    minThreshold: 8,
    unitPrice: 120,
    unitLabel: 'kg',
    supplier: 'Udaan Wholesale',
    featured: false,
  },
  {
    sku: 'AASHIRVAAD-ATTA-5KG',
    name: 'Aashirvaad Atta 5kg',
    aliases: ['atta', 'aata', 'flour', 'maavu'],
    stock: 14,
    minThreshold: 6,
    unitPrice: 240,
    unitLabel: 'bags',
    supplier: 'Metro Cash & Carry',
    featured: false,
  },
];

export const INITIAL_APPROVALS: OwnerApprovalItem[] = [
  {
    id: 'approval-1',
    type: 'dispatch_po',
    title: 'Dispatch PO #408: Parle-G Gold',
    subtitle: '24 packs · Metro Cash & Carry · ₹480',
    holdLabel: 'Hold',
    approveLabel: 'Approve PO',
    status: 'pending',
    sku: 'PARLE-G-200G',
    poQty: 24,
  },
  {
    id: 'approval-2',
    type: 'limit_override',
    title: 'Limit Override: Suresh Sharma',
    subtitle: 'Allow +₹500 grace above ₹3,000 cap',
    holdLabel: 'Decline',
    approveLabel: 'Grant Grace',
    status: 'pending',
    customerId: 'cust_suresh_01',
    graceAmount: 500,
  },
];

export const INITIAL_UNDO_ENTRIES: UndoEntry[] = [
  {
    id: 'undo-1',
    title: 'Anjali · +₹185 Udhaar',
    remainingSeconds: 252, // 04:12
    reverted: false,
    undoPayload: {
      salesDelta: -185,
      customerId: 'cust_meena_04',
      balanceDelta: -185,
    },
  },
  {
    id: 'undo-2',
    title: 'Stock -4: Parle-G Gold 200g',
    remainingSeconds: 167, // 02:47
    reverted: false,
    undoPayload: {
      salesDelta: -80,
      itemDeltas: [{ sku: 'PARLE-G-200G', qtyDelta: 4 }],
    },
  },
];

export const INITIAL_TRACE_STEPS: TraceStep[] = [
  {
    id: 'trace-1',
    stepNumber: 1,
    toolName: 'audio.denoise_anc',
    durationMs: 38,
    status: 'OK',
    payload: 'input_db: 64.2, snr_gain: +18.4dB, speech_prob: 0.96',
    tone: 'neutral',
  },
  {
    id: 'trace-2',
    stepNumber: 2,
    toolName: 'asr.transcribe_bilingual',
    durationMs: 142,
    status: 'OK',
    payload: 'lang: "hi-en", conf: 0.94, text: "Ramesh bhai ke khate mein 2 kilo basmati aur 4 Parle-G daal do"',
    tone: 'neutral',
  },
  {
    id: 'trace-3',
    stepNumber: 3,
    toolName: 'udhaar.check_limit',
    durationMs: 24,
    status: 'PASS',
    payload: 'customer_id: "cust_ramesh_09", current: 1680, delta: 320, limit: 2500',
    tone: 'neutral',
  },
  {
    id: 'trace-4',
    stepNumber: 4,
    toolName: 'inventory.decrement_and_check',
    durationMs: 31,
    status: 'REORDER_QUEUED',
    payload: 'sku: "PARLE-G-200G", remaining: 4, threshold: 12, po_draft: "PO-408"',
    tone: 'warning',
  },
];

export const PRESET_COMMANDS: Record<
  LanguageMode,
  Record<'udhaar' | 'stock' | 'summary', Omit<PendingVoiceCommand, 'id' | 'committed'>>
> = {
  hinglish: {
    udhaar: {
      locale: 'hi-IN',
      timestamp: '19:48:12',
      confidence: 0.94,
      transcript: '“Ramesh bhai ke khate mein 2 kilo basmati aur 4 Parle-G daal do.”',
      summaryBadge: '+₹320',
      readbackText:
        '“Ramesh Kumar ke khate mein ₹320 add kar raha hoon (2kg Basmati, 4 Parle-G). Confirm karein?”',
      intent: 'add_udhaar',
      customerId: 'cust_ramesh_09',
      customerName: 'Ramesh Kumar',
      amount: 320,
      items: [
        { sku: 'INDIAGATE-BASMATI-1KG', name: 'Basmati Rice 1kg', qty: 2, lineTotal: 240 },
        { sku: 'PARLE-G-200G', name: 'Parle-G Gold 200g', qty: 4, lineTotal: 80 },
      ],
    },
    stock: {
      locale: 'hi-IN',
      timestamp: '19:49:04',
      confidence: 0.96,
      transcript: '“Parle-G kitna bacha hai aur naya order lagao.”',
      summaryBadge: '4 left',
      readbackText:
        '“Parle-G Gold 200g sirf 4 packet bache hain. 24 packet ka PO #408 approval ke liye ready hai.”',
      intent: 'check_stock',
      customerId: '',
      customerName: '',
      amount: 0,
      items: [{ sku: 'PARLE-G-200G', name: 'Parle-G Gold 200g', qty: 24, lineTotal: 480 }],
    },
    summary: {
      locale: 'hi-IN',
      timestamp: '19:50:21',
      confidence: 0.97,
      transcript: '“Aaj ka hisaab sunao.”',
      summaryBadge: '₹14,820 Today',
      readbackText:
        '“Aaj ₹14,820 ki bikri hui hai. Total udhaar outstanding ₹7,950 hai, 1 customer apni limit se zyada hain. 2 items stock mein kam hain.”',
      intent: 'daily_summary',
      customerId: '',
      customerName: '',
      amount: 0,
      items: [],
    },
  },
  kanglish: {
    udhaar: {
      locale: 'kn-IN',
      timestamp: '19:48:12',
      confidence: 0.93,
      transcript: '“Ramesh anna ge 2 kg basmati mattu 4 Parle-G add maadi.”',
      summaryBadge: '+₹320',
      readbackText:
        '“Ramesh Kumar ge ₹320 add maadtini (2kg Basmati, 4 Parle-G). Confirm maadona?”',
      intent: 'add_udhaar',
      customerId: 'cust_ramesh_09',
      customerName: 'Ramesh Kumar',
      amount: 320,
      items: [
        { sku: 'INDIAGATE-BASMATI-1KG', name: 'Basmati Rice 1kg', qty: 2, lineTotal: 240 },
        { sku: 'PARLE-G-200G', name: 'Parle-G Gold 200g', qty: 4, lineTotal: 80 },
      ],
    },
    stock: {
      locale: 'kn-IN',
      timestamp: '19:49:04',
      confidence: 0.95,
      transcript: '“Parle-G stock estu ide? Reorder queue maadi.”',
      summaryBadge: '4 left',
      readbackText:
        '“Parle-G Gold 200g 4 packet matra ide. 24 packet PO #408 approval ge ready ide.”',
      intent: 'check_stock',
      customerId: '',
      customerName: '',
      amount: 0,
      items: [{ sku: 'PARLE-G-200G', name: 'Parle-G Gold 200g', qty: 24, lineTotal: 480 }],
    },
    summary: {
      locale: 'kn-IN',
      timestamp: '19:50:21',
      confidence: 0.96,
      transcript: '“Indu lekka heli, business summary batao.”',
      summaryBadge: '₹14,820 Today',
      readbackText:
        '“Ivattu ₹14,820 vyapara aagide. Total udhaar outstanding ₹7,950 ide, 1 customer limit dati hogide. 2 item stock kam ide.”',
      intent: 'daily_summary',
      customerId: '',
      customerName: '',
      amount: 0,
      items: [],
    },
  },
};
