const IGNORE_RE = /\b(otp|one time password|verification code|do not share|will expire|avail(?:able)? bal(?:ance)? only|statement is ready|due date|emi reminder)\b/i;
const CREDIT_RE = /\b(credited|received|deposited|cashback received|refunded)\b/i;
const DEBIT_RE = /\b(debited|spent|paid|sent|withdrawn|purchase|charged|txn of|trxn|payment of|deducted)\b/i;
const INVESTMENT_HINTS = /\b(zerodha|groww|upstox|angel|kite|coin|kuvera|paytm money|sip|mutual fund|iccl|clearing corp|nse|bse|ppf|nps)\b/i;

const CATEGORY_RULES = [
  [/\b(swiggy|zomato|eats|eatfit|dominos|pizza|mcdonald|kfc|starbucks|cafe|coffee|chai|blinkit|zepto|instamart|bigbasket|dmart|restaurant|bakery)\b/i, 'Food & Dining'],
  [/\b(uber|ola|rapido|metro|irctc|indigo|air india|makemytrip|redbus|petrol|diesel|hpcl|bpcl|iocl|shell|fastag|toll)\b/i, 'Travel & Fuel'],
  [/\b(rent|nobroker|mygate|society|maintenance)\b/i, 'Rent / Housing'],
  [/\b(electricity|bescom|tata power|adani|jio|airtel|vi |vodafone|bsnl|broadband|act fibernet|gas|water|recharge|billdesk)\b/i, 'Bills & Utilities'],
  [/\b(amazon|flipkart|myntra|ajio|nykaa|meesho|croma|reliance digital|apple|decathlon|ikea)\b/i, 'Shopping'],
  [/\b(apollo|pharmeasy|1mg|netmeds|practo|hospital|clinic|medplus|cult\.?fit|gym)\b/i, 'Health'],
  [/\b(sip|mutual fund|iccl|kuvera|coin|amc|nippon|sbi mf|hdfc mf|axis mf|ppf|nps)\b/i, 'SIP - Mutual Fund'],
  [/\b(zerodha|groww|upstox|angel|dhan|nse|bse|stock)\b/i, 'Direct Stocks'],
];

function extractAmount(text) {
  const match = text.match(/(?:rs\.?|inr|₹|\$|usd|eur|€|£)\s*([\d,]+(?:\.\d{1,2})?)/i)
    || text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|debited|spent|paid)\b/i);
  return match ? Number(match[1].replace(/,/g, '')) : 0;
}

function extractMerchant(text) {
  const patterns = [
    /\b(?:to|at|towards|vpa)\s+([A-Za-z0-9@._&\-\s]{2,32}?)(?:\s+(?:on|via|ref|utr|avl|bal|not|if|from|using)|[.,;\n]|$)/i,
    /\binfo[:\s]+(?:upi\/)?([A-Za-z0-9@._&\-\s]{2,28}?)(?:\/|[.,;\n]|$)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const cleaned = m[1].trim().replace(/\s+/g, ' ');
      if (cleaned && !/^(your|a\/c|acct|account|bank|card)$/i.test(cleaned)) return cleaned;
    }
  }
  return 'Bank / UPI Transaction';
}

function extractDate(text) {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const dmy = text.match(/\b(\d{2})[-/](\d{2})[-/](\d{2,4})\b/);
  if (dmy) {
    const [, dd, mm, yyyyRaw] = dmy;
    const yyyy = yyyyRaw.length === 2 ? `20${yyyyRaw}` : yyyyRaw;
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) return `${yyyy}-${mm}-${dd}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function detectMode(text) {
  if (/\b(upi|vpa|gpay|phonepe|paytm|bhim|okaxis|oksbi|okicici|ybl)\b/i.test(text)) return 'UPI';
  if (/\b(card|credit card|debit card|cc |dc |visa|mastercard|rupay)\b/i.test(text)) return 'Card';
  if (/\b(netbanking|neft|imps|rtgs|nach|ecs|auto-debit)\b/i.test(text)) return 'NetBanking';
  if (/\b(atm|cash)\b/i.test(text)) return 'Cash';
  return 'UPI';
}

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return (h >>> 0).toString(16);
}

export function parseBankSmsClient(rawText, categories = []) {
  const text = String(rawText || '').trim();
  if (!text) return { ignored: true, reason: 'Empty message' };
  if (IGNORE_RE.test(text) && !DEBIT_RE.test(text)) return { ignored: true, reason: 'OTP / Balance message' };
  if (CREDIT_RE.test(text) && !DEBIT_RE.test(text)) return { ignored: true, reason: 'Credit / Refund alert' };
  if (!DEBIT_RE.test(text)) return { ignored: true, reason: 'Not a debit transaction' };

  const amount = extractAmount(text);
  if (!(amount > 0)) return { ignored: true, reason: 'Amount not found' };

  const merchant = extractMerchant(text);
  const isInv = INVESTMENT_HINTS.test(`${merchant} ${text}`);
  const fallbackExpense =
    categories.find((c) => c.category === 'Other') || categories.find((c) => c.type === 'Expense');
  let category = fallbackExpense ? fallbackExpense.category : 'Other';
  for (const [re, target] of CATEGORY_RULES) {
    if (re.test(`${merchant} ${text}`)) {
      const found = categories.find((c) => c.category.toLowerCase().includes(target.split(' ')[0].toLowerCase()));
      category = found ? found.category : target;
      break;
    }
  }
  if (isInv) {
    const invCat = categories.find((c) => c.type === 'Investment');
    if (invCat) category = invCat.category;
  }

  const utr = text.match(/\b(?:utr|ref(?:\s*no)?|txn(?:\s*id)?)[:\s#-]*([A-Za-z0-9]{6,22})\b/i);
  const id = `sms_${simpleHash(utr ? utr[1].toLowerCase() : text.toLowerCase())}`;

  return {
    ignored: false,
    merchant,
    transaction: {
      id,
      date: extractDate(text),
      category,
      type: isInv ? 'Investment' : 'Expense',
      amount,
      myShareAmount: amount,
      paymentMode: detectMode(text),
      moodTag: 'None',
      description: `Auto SMS: ${merchant}`.slice(0, 80),
    },
  };
}
