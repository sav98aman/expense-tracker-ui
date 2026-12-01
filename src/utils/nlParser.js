const MODE_MAP = [
  [/\b(upi|gpay|phonepe|paytm)\b/i, 'UPI'],
  [/\b(card|cc|dc|credit|debit)\b/i, 'Card'],
  [/\b(cash)\b/i, 'Cash'],
  [/\b(netbanking|neft|imps)\b/i, 'NetBanking'],
];

const CATEGORY_HINTS = [
  [/\b(chai|coffee|swiggy|zomato|lunch|dinner|food|pizza|burger|restaurant)\b/i, 'Food & Dining'],
  [/\b(uber|ola|metro|cab|bus|train|flight|petrol|fuel|travel)\b/i, 'Travel & Fuel'],
  [/\b(rent|maintenance)\b/i, 'Rent / Housing'],
  [/\b(bill|electricity|wifi|recharge|jio|airtel|gas|water)\b/i, 'Bills & Utilities'],
  [/\b(amazon|flipkart|myntra|shopping|clothes)\b/i, 'Shopping'],
  [/\b(medicine|doctor|pharmacy|hospital|health|gym)\b/i, 'Health'],
  [/\b(sip|mutual|mf|nifty|index)\b/i, 'SIP - Mutual Fund'],
  [/\b(stock|share|zerodha|groww)\b/i, 'Direct Stocks'],
];

export function parseQuickEntry(text, categories = []) {
  const amtMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
  const amount = amtMatch ? amtMatch[1] : '';

  let paymentMode = 'UPI';
  for (const [re, mode] of MODE_MAP) {
    if (re.test(text)) {
      paymentMode = mode;
      break;
    }
  }

  let matchedCategory = '';
  for (const [re, catName] of CATEGORY_HINTS) {
    if (re.test(text) && categories.some((c) => c.category === catName)) {
      matchedCategory = catName;
      break;
    }
  }

  const description = text
    .replace(/(\d+(?:\.\d{1,2})?)/g, '')
    .replace(/\b(upi|gpay|phonepe|paytm|card|cash|netbanking|paid|for)\b/gi, '')
    .trim();

  return { amount, paymentMode, category: matchedCategory, description };
}
