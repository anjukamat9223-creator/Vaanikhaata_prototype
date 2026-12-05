// Deterministic, dependency-free fallback NLU for KiranaVoice.
// Mirrors the Gemini structured-parse schema/behaviour so the UI needs zero changes
// when the Gemini API key / billing isn't available. Not as smart as real Gemini,
// but keeps the whole experience fully working offline / without API credits.

export interface MockCustomer {
  id: string;
  name: string;
  balance: number;
  limit: number;
}

export interface MockInventoryItem {
  sku: string;
  name: string;
  aliases: string[];
  stock: number;
  minThreshold: number;
  unitPrice: number;
  unitLabel: string;
  supplier: string;
}

export interface MockParsedCommand {
  intent: 'add_udhaar' | 'record_payment' | 'check_stock' | 'cash_sale' | 'daily_summary' | 'unknown';
  customerId: string;
  customerName: string;
  amount: number;
  items: Array<{ sku: string; name: string; qty: number; lineTotal: number }>;
  confidence: number;
  detectedLang: string;
  summaryBadge: string;
  readbackText: string;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

const NEW_CUSTOMER_KEYWORDS = /(naya account|nayi customer|naya customer|new customer|account start|naya khata|account banao|customer add|naam\s)/;
const NAME_STOP_WORDS = new Set([
  'customer', 'account', 'naya', 'nayi', 'naam', 'walk', 'cash', 'start', 'karo', 'banao',
]);

export function mockParseIntent(
  transcript: string,
  languageMode: 'hinglish' | 'kanglish',
  customers: MockCustomer[],
  inventory: MockInventoryItem[],
  context: { todaySales?: number } = {}
): MockParsedCommand {
  const t = transcript.toLowerCase();
  const confirmWord = languageMode === 'kanglish' ? 'Confirm maadona?' : 'Confirm karein?';

  // ---------------------------------------------------------------- intent
  let intent: MockParsedCommand['intent'] = 'unknown';
  if (/(hisaab sunao|hisaab batao|aaj ka hisaab|din ka hisaab|business summary|summary sunao|summary batao|lekka heli|lekka sunao|aaj ka report)/.test(t)) {
    intent = 'daily_summary';
  } else if (/(jama|paid|vaapas|wapas|vapas|settle|kottru|kottidru|vaangi|return|lauta|laut|chukta|chuka|bhar diya|bhar diye)/.test(t)) {
    intent = 'record_payment';
  } else if (/(cash|nagad|upi|gpay|paytm|phonepe)/.test(t)) {
    intent = 'cash_sale';
  } else if (
    /(stock|kitna|estu|bacha|ide|order|reorder|queue)/.test(t) &&
    !/(udhaar|udhar|khata|account)/.test(t)
  ) {
    intent = 'check_stock';
  } else if (/(udhaar|udhar|khata|account|daal|add|liya|diy|maadi)/.test(t)) {
    intent = 'add_udhaar';
  }

  // ------------------------------------------------------- customer match
  let customerId = '';
  let customerName = '';
  for (const c of customers) {
    const first = c.name.split(' ')[0].toLowerCase();
    if (first.length >= 3 && t.includes(first)) {
      customerId = c.id;
      customerName = c.name;
      break;
    }
  }

  // Not an existing customer — try to pick up a brand-new spoken name instead of
  // silently dropping it (e.g. "Anjali ne 100 ka saman liya" or "naam Anjali, naya
  // account start karo"). customerId is deliberately left blank: the caller treats
  // "a name with no id" as a new customer to create, same as Gemini's own schema does.
  if (!customerId && intent !== 'daily_summary' && intent !== 'check_stock') {
    const naamMatch = t.match(/naam\s+([a-z]{3,})/i);
    const genericNameMatch = transcript.match(/\b([A-Za-z]{3,})\s+(?:ne|ko|ka|ke|ki|ney|nay)\b/i);
    const candidate = naamMatch?.[1] || genericNameMatch?.[1];
    if (candidate && !NAME_STOP_WORDS.has(candidate.toLowerCase())) {
      customerName = capitalize(candidate);
    }
  }

  // ------------------------------------------------------- inventory match (with qty)
  const items: MockParsedCommand['items'] = [];
  for (const inv of inventory) {
    const candidates = [...inv.aliases, inv.name].map((a) => a.toLowerCase());
    const hitAlias = candidates.find((a) => t.includes(a));
    if (!hitAlias) continue;
    const esc = escapeRegExp(hitAlias);
    const qtyBefore = t.match(new RegExp(`(\\d+)\\s*(?:kilo|kg|packet|pack|pouch|bag|litre|liter)?\\s*${esc}`, 'i'));
    const qtyAfter = t.match(new RegExp(`${esc}[^\\d]{0,12}(\\d+)`, 'i'));
    const qty = qtyBefore ? parseInt(qtyBefore[1], 10) : qtyAfter ? parseInt(qtyAfter[1], 10) : 1;
    items.push({ sku: inv.sku, name: inv.name, qty, lineTotal: qty * inv.unitPrice });
  }

  // If no business-action keyword matched above but we clearly found priced items,
  // settle on add_udhaar now — before computing amount below, which depends on the
  // final intent. Doing this upgrade after the amount calculation (as before) left
  // amount stuck at ₹0 even though matching items (with correct lineTotals) existed.
  if (intent === 'unknown' && items.length > 0) {
    intent = 'add_udhaar';
  }

  // ------------------------------------------------------- amount
  let amount = 0;
  if (items.length > 0 && (intent === 'add_udhaar' || intent === 'cash_sale')) {
    amount = items.reduce((sum, it) => sum + it.lineTotal, 0);
  } else {
    const directAmount = t.match(/(?:rs\.?|rupaye|rupees?|₹)?\s*(\d{2,6})\s*(?:rupaye|rupees?|rs)?/);
    if (directAmount) amount = parseInt(directAmount[1], 10);
  }

  if (
    intent === 'unknown' &&
    (amount > 0 || (customerName && NEW_CUSTOMER_KEYWORDS.test(t)))
  ) {
    intent = 'add_udhaar';
  }

  const itemsDesc = items.map((i) => `${i.qty} ${i.name}`).join(', ');
  const isUnlistedCustomer =
    !!customerName && !customers.some((c) => c.name.toLowerCase() === customerName.toLowerCase());
  let summaryBadge = 'Unclear';
  let readbackText =
    languageMode === 'kanglish' ? 'Gottagalilla, thirugi heli.' : 'Samajh nahi aaya, dobara boliye.';

  switch (intent) {
    case 'add_udhaar':
      if (amount === 0 && items.length === 0 && isUnlistedCustomer) {
        // Pure "create a new customer account" request, no purchase amount involved.
        summaryBadge = 'New A/c';
        readbackText =
          languageMode === 'kanglish'
            ? `${customerName} ge hosa account open maadtini, ₹2000 credit limit jothe. ${confirmWord}`
            : `${customerName} ka naya khata khol raha hoon, ₹2000 ki credit limit ke saath. ${confirmWord}`;
        break;
      }
      summaryBadge = `+₹${amount}`;
      readbackText = `${customerName || 'Customer'} ${
        languageMode === 'kanglish' ? 'account nalli' : 'ke khaate mein'
      } ₹${amount} add kar raha hoon${itemsDesc ? ` (${itemsDesc})` : ''}. ${confirmWord}`;
      break;
    case 'record_payment':
      summaryBadge = `-₹${amount}`;
      readbackText = `${customerName || 'Customer'} ${
        languageMode === 'kanglish' ? 'kottru' : 'ne jama kiye'
      } ₹${amount}. ${confirmWord}`;
      break;
    case 'check_stock': {
      const invItem = items[0] ? inventory.find((i) => i.sku === items[0].sku) : undefined;
      summaryBadge = invItem ? `${invItem.stock} left` : 'Checked';
      readbackText = invItem
        ? `${invItem.name} ${invItem.stock} ${invItem.unitLabel} bacha hai${
            invItem.stock < invItem.minThreshold ? '. Reorder queue kar raha hoon.' : '.'
          }`
        : languageMode === 'kanglish'
          ? 'Yaava product gottilla, matte heli.'
          : 'Kaunsa product, phir se boliye.';
      break;
    }
    case 'cash_sale':
      summaryBadge = `₹${amount} Cash`;
      readbackText = `₹${amount} cash sale record kar raha hoon${itemsDesc ? ` (${itemsDesc})` : ''}. ${confirmWord}`;
      break;
    case 'daily_summary': {
      const todaySales = context.todaySales ?? 0;
      const totalOutstanding = customers.reduce((sum, c) => sum + c.balance, 0);
      const breachCount = customers.filter((c) => c.balance > c.limit).length;
      const lowStockCount = inventory.filter((i) => i.stock < i.minThreshold).length;
      summaryBadge = `₹${todaySales} Today`;
      readbackText =
        languageMode === 'kanglish'
          ? `Ivattu ₹${todaySales} vyapara aagide. Total udhaar outstanding ₹${totalOutstanding} ide${
              breachCount > 0 ? `, ${breachCount} customer limit dati hogide` : ''
            }. ${lowStockCount} item stock kam ide.`
          : `Aaj ₹${todaySales} ki bikri hui hai. Total udhaar outstanding ₹${totalOutstanding} hai${
              breachCount > 0 ? `, ${breachCount} customer apni limit se zyada hain` : ''
            }. ${lowStockCount} items stock mein kam hain.`;
      break;
    }
    default:
      break;
  }

  return {
    intent,
    customerId,
    customerName,
    amount,
    items,
    confidence: customerName || items.length || intent === 'daily_summary' ? 0.8 : 0.42,
    detectedLang: languageMode === 'kanglish' ? 'kn-en' : 'hi-en',
    summaryBadge,
    readbackText,
  };
}
