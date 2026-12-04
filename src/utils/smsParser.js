const IGNORE_RE = /\b(otp|one time password|verification code|do not share|will expire|avail(?:able)? bal(?:ance)? only|statement is ready|due date|emi reminder)\b/i;
const CREDIT_RE = /\b(credited|received|deposited|cashback received|refunded)\b/i;
const DEBIT_RE = /\b(debited|spent|paid|sent|withdrawn|purchase|charged|txn of|trxn|payment of|deducted)\b/i;
const INVESTMENT_HINTS = /\b(zerodha|groww|upstox|angel|kite|coin|kuvera|paytm money|sip|mutual fund|iccl|clearing corp|nse|bse|ppf|nps)\b/i;

const CATEGORY_RULES = [
  [/\b(swiggy|zomato|eats|eatfit|dominos|pizza|mcdonald|kfc|blinkit|zepto|instamart)\b/i, 'Food & Dining', 'Online Order'],
  [/\b(starbucks|cafe|coffee|chai|tea|bakery)\b/i, 'Food & Dining', 'Coffee & Tea'],
  [/\b(bigbasket|dmart|grocery|groceries|supermarket|mart)\b/i, 'Food & Dining', 'Groceries'],
  [/\b(restaurant|dining|dhaba|kitchen|biryani)\b/i, 'Food & Dining', 'Dining Out'],
  [/\b(uber|ola|rapido)\b/i, 'Travel & Fuel', 'Cab / Auto'],
  [/\b(petrol|diesel|hpcl|bpcl|iocl|shell|fuel)\b/i, 'Travel & Fuel', 'Fuel'],
  [/\b(metro|irctc|train|railway)\b/i, 'Travel & Fuel', 'Metro / Train'],
  [/\b(indigo|air india|makemytrip|redbus|flight|fastag|toll)\b/i, 'Travel & Fuel', 'Flights'],
  [/\b(electricity|bescom|tata power|adani)\b/i, 'Bills & Utilities', 'Electricity'],
  [/\b(jio|airtel|vi |vodafone|bsnl|broadband|act fibernet|recharge|wifi)\b/i, 'Bills & Utilities', 'Mobile / WiFi'],
  [/\b(gas|water|billdesk|netflix|spotify|prime|hotstar)\b/i, 'Bills & Utilities', 'Subscriptions'],
  [/\b(amazon|flipkart|myntra|ajio|nykaa|meesho|croma|reliance digital|apple|decathlon|ikea)\b/i, 'Shopping', 'Online Order'],
  [/\b(apollo|pharmeasy|1mg|netmeds|practo|hospital|clinic|medplus|cult\.?fit|gym)\b/i, 'Health', 'Medicine'],
  [/\b(sip|mutual fund|iccl|kuvera|coin|amc|nippon|sbi mf|hdfc mf|axis mf|ppf|nps)\b/i, 'SIP - Mutual Fund', 'Equity SIP'],
  [/\b(zerodha|groww|upstox|angel|dhan|nse|bse|stock)\b/i, 'Direct Stocks', 'Indian Stocks'],
];

function extractAmount(text) {
  const match = text.match(/(?:rs\.?|inr|₹|\$|usd|eur|€|£)\s*([\d,]+(?:\.\d{1,2})?)/i)
    || text.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|debited|spent|paid)\b/i);
  return match ? Number(match[1].replace(/,/g, '')) : 0;
}

function extractMerchant(text) {
  const patterns = [
    /\b(?:to\s+vpa|vpa|paid\s+to|sent\s+to|transfer\s+to|credited\s+to(?:\s+a\/c)?|to|at|towards)\s+([A-Za-z0-9@._&\-\s]{2,40}?)(?:\s+(?:on|via|ref|utr|avl|bal|not|if|from|using)|[.,;\n]|$)/i,
    /\binfo[:\s]+(?:upi\/)?([A-Za-z0-9@._&\-\s]{2,36}?)(?:\/|[.,;\n]|$)/i,
    /\bfor\s+(?:upi\s+to\s+)?([A-Za-z0-9@._&\-\s]{2,36}?)(?:\s+(?:on|via|ref|utr)|[.,;\n]|$)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const cleaned = m[1].trim().replace(/\s+/g, ' ');
      if (cleaned && !/^(your|a\/c|acct|account|bank|card|rs|inr|upi)$/i.test(cleaned)) return cleaned;
    }
  }
  return 'Bank / UPI Merchant';
}

export function formatTime12h(ms) {
  const d = ms ? new Date(ms) : new Date();
  const h = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${min} ${suffix}`;
}

function extractTime(text, fallbackTime) {
  const ampm = text.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)\b/i);
  if (ampm) return `${Number(ampm[1])}:${ampm[2]} ${ampm[3].toUpperCase()}`;
  const t24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\b/);
  if (t24) {
    const h = Number(t24[1]);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${t24[2]} ${suffix}`;
  }
  return fallbackTime || formatTime12h();
}

function extractDate(text, fallbackDate) {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const dmy = text.match(/\b(\d{2})[-/](\d{2})[-/](\d{2,4})\b/);
  if (dmy) {
    const [, dd, mm, yyyyRaw] = dmy;
    const yyyy = yyyyRaw.length === 2 ? `20${yyyyRaw}` : yyyyRaw;
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) return `${yyyy}-${mm}-${dd}`;
  }
  return fallbackDate || new Date().toISOString().slice(0, 10);
}

function detectMode(text) {
  if (/\b(upi|vpa|gpay|phonepe|paytm|bhim|okaxis|oksbi|okicici|ybl|ibl)\b/i.test(text)) return 'UPI';
  if (/\b(card|credit card|debit card|cc |dc |visa|mastercard|rupay|pos )\b/i.test(text)) return 'Card';
  if (/\b(netbanking|neft|imps|rtgs|nach|ecs|auto-debit)\b/i.test(text)) return 'NetBanking';
  if (/\b(atm|cash)\b/i.test(text)) return 'Cash';
  return 'UPI';
}

function simpleHash(str) {
  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 16777619);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function buildSmsId(text) {
  const utrMatch = text.match(/\b(?:utr|ref(?:\s*no)?|txn(?:\s*id)?)[:\s#-]*([A-Za-z0-9]{6,22})\b/i);
  const basis = utrMatch ? `utr:${utrMatch[1].toLowerCase()}` : text.trim().toLowerCase().replace(/\s+/g, ' ');
  return `sms_${simpleHash(basis)}`;
}

function escapeRegExp(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchCustomCategory(combined, categories = []) {
  for (const cat of categories) {
    if (cat?.active === false || !cat?.category) continue;
    for (const sub of cat.subcategories || []) {
      const cleanSub = String(sub || '').trim();
      if (cleanSub.length < 3) continue;
      if (new RegExp(`\\b${escapeRegExp(cleanSub)}\\b`, 'i').test(combined)) {
        return { category: cat.category, subCategory: cleanSub };
      }
    }
    const cleanCat = String(cat.category).trim();
    if (cleanCat.length >= 3 && !/^other$/i.test(cleanCat)) {
      if (new RegExp(`\\b${escapeRegExp(cleanCat)}\\b`, 'i').test(combined)) {
        return { category: cat.category, subCategory: '' };
      }
    }
  }
  return null;
}

export function parseBankSmsClient(rawText, categories = [], { fallbackDate, fallbackTime } = {}) {
  const text = String(rawText || '').trim();
  if (!text) return { ignored: true, reason: 'Empty message' };
  if (IGNORE_RE.test(text) && !DEBIT_RE.test(text)) return { ignored: true, reason: 'OTP / Balance message' };
  if (CREDIT_RE.test(text) && !DEBIT_RE.test(text)) return { ignored: true, reason: 'Credit / Refund alert' };
  if (!DEBIT_RE.test(text)) return { ignored: true, reason: 'Not a debit transaction' };

  const amount = extractAmount(text);
  if (!(amount > 0)) return { ignored: true, reason: 'Amount not found' };

  const merchant = extractMerchant(text);
  const combined = `${merchant} ${text}`;
  const isInv = INVESTMENT_HINTS.test(combined);
  const fallbackExpense =
    categories.find((c) => c.category === 'Other') || categories.find((c) => c.type === 'Expense');
  let category = fallbackExpense ? fallbackExpense.category : 'Other';
  let subCategory = '';

  const customMatch = matchCustomCategory(combined, categories);
  if (customMatch) {
    category = customMatch.category;
    subCategory = customMatch.subCategory;
  } else {
    for (const [re, target, targetSub] of CATEGORY_RULES) {
      if (re.test(combined)) {
        const found = categories.find((c) => c.category.toLowerCase().includes(target.split(' ')[0].toLowerCase()));
        category = found ? found.category : target;
        subCategory = targetSub || '';
        break;
      }
    }
  }
  if (isInv) {
    const invCat = categories.find((c) => c.type === 'Investment');
    if (invCat) category = invCat.category;
    if (!subCategory) subCategory = 'Investment';
  }

  const id = buildSmsId(text);
  const txTime = extractTime(text, fallbackTime);
  const whyLabel = subCategory ? `${category} › ${subCategory}` : category;

  return {
    ignored: false,
    merchant,
    transaction: {
      id,
      date: extractDate(text, fallbackDate),
      txTime,
      category,
      subCategory,
      merchant,
      type: isInv ? 'Investment' : 'Expense',
      amount,
      myShareAmount: amount,
      paymentMode: detectMode(text),
      moodTag: 'None',
      description: `Auto SMS: ${merchant} (${whyLabel})`.slice(0, 120),
    },
  };
}
