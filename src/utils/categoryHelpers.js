const SUBCATEGORY_PRESETS = {
  'food & dining': ['Online Order', 'Dining Out', 'Groceries', 'Coffee & Tea'],
  swiggy: ['Lunch', 'Dinner', 'Snacks', 'Instamart'],
  zomato: ['Lunch', 'Dinner', 'Snacks', 'Blinkit'],
  'travel & fuel': ['Fuel', 'Cab / Auto', 'Metro / Train', 'Flights'],
  'bills & utilities': ['Electricity', 'Mobile / WiFi', 'Subscriptions', 'Gas / Water'],
  'rent / housing': ['Monthly Rent', 'Maintenance', 'Society Fee', 'Home Repair'],
  shopping: ['Online Order', 'Clothing', 'Electronics', 'Home'],
  health: ['Medicine', 'Doctor', 'Lab Test', 'Gym & Fitness'],
  'emi & loans': ['Home Loan', 'Personal Loan', 'Credit Card EMI'],
  entertainment: ['Movies', 'Gaming', 'Events', 'Streaming'],
  'sip - mutual fund': ['Equity SIP', 'ELSS / Tax Saver', 'Index Fund', 'Flexi Cap', 'Debt Fund'],
  'direct stocks': ['Indian Stocks', 'US Stocks', 'ETF', 'Dividend'],
  other: ['Misc', 'Gifts', 'Personal'],
};

const GENERIC_EXPENSE_SUGGESTIONS = ['General', 'Online', 'Offline', 'Essential'];
const GENERIC_INVEST_SUGGESTIONS = ['SIP', 'Lump Sum', 'Tax Saver', 'Long Term'];

/**
 * Combines user-saved sub-categories for a category with smart default presets
 * so every category (including custom/legacy categories) offers selectable options.
 */
export function buildSubCategoryOptions(categoryObj) {
  const saved = Array.isArray(categoryObj?.subcategories)
    ? categoryObj.subcategories.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const savedLower = new Set(saved.map((s) => s.toLowerCase()));

  const catName = String(categoryObj?.category || '').trim().toLowerCase();
  const matchedKey = Object.keys(SUBCATEGORY_PRESETS).find(
    (k) => k === catName || catName.includes(k) || k.includes(catName)
  );
  const fallbackList =
    categoryObj?.type === 'Investment' ? GENERIC_INVEST_SUGGESTIONS : GENERIC_EXPENSE_SUGGESTIONS;
  const presetNames = matchedKey ? SUBCATEGORY_PRESETS[matchedKey] : fallbackList;

  const options = saved.map((name) => ({
    key: name,
    label: name,
    meta: 'Custom / Saved',
  }));

  for (const preset of presetNames) {
    if (!savedLower.has(preset.toLowerCase())) {
      options.push({
        key: preset,
        label: preset,
        badgeLabel: 'Suggested',
        badgeTone: 'primary',
        isSuggested: true,
      });
    }
  }

  return options;
}
