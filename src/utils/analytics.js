export function buildRichAnalytics(data) {
  const { summary, transactions = [], categories = [], settings = {}, rollups = [] } = data;
  const salary = Number(settings.MonthlySalary ?? summary.salary ?? 0);
  const activeExpenses = transactions.filter((t) => !t.deleted && t.type === 'Expense');

  const needs = summary.categories
    .filter((c) => c.type === 'Expense' && c.isFixed)
    .reduce((s, c) => s + c.actual, 0);
  const wants = summary.categories
    .filter((c) => c.type === 'Expense' && !c.isFixed)
    .reduce((s, c) => s + c.actual, 0);
  const wealth = summary.totalInvested + Math.max(0, summary.left);

  // Payment Mode Breakdown
  const modeMap = new Map();
  for (const t of transactions) {
    if (t.deleted) continue;
    const mode = t.paymentMode || 'UPI';
    const cur = modeMap.get(mode) || { mode, amount: 0, count: 0 };
    cur.amount += Number(t.myShareAmount ?? t.amount);
    cur.count += 1;
    modeMap.set(mode, cur);
  }
  const paymentModes = Array.from(modeMap.values()).sort((a, b) => b.amount - a.amount);

  // Weekday vs Weekend + Daily Heatmap + Week-wise Breakdown (W1..W4)
  let weekdaySum = 0;
  const weekdayDays = new Set();
  let weekendSum = 0;
  const weekendDays = new Set();
  const dailyMap = new Map();
  const dailyInvMap = new Map();
  const dailyTxMap = new Map();
  const weeks = [
    { key: 'W1', label: 'Week 1 (1–7)', spent: 0, invested: 0, count: 0 },
    { key: 'W2', label: 'Week 2 (8–14)', spent: 0, invested: 0, count: 0 },
    { key: 'W3', label: 'Week 3 (15–21)', spent: 0, invested: 0, count: 0 },
    { key: 'W4', label: 'Week 4 (22–31)', spent: 0, invested: 0, count: 0 },
  ];

  for (const t of transactions) {
    if (t.deleted) continue;
    const amt = Number(t.myShareAmount ?? t.amount);
    const dayNum = Number(t.date.slice(8, 10));
    const wIdx = dayNum <= 7 ? 0 : dayNum <= 14 ? 1 : dayNum <= 21 ? 2 : 3;
    weeks[wIdx].count += 1;
    if (t.type === 'Investment') {
      weeks[wIdx].invested += amt;
      dailyInvMap.set(dayNum, (dailyInvMap.get(dayNum) || 0) + amt);
    } else {
      weeks[wIdx].spent += amt;
    }
    const list = dailyTxMap.get(dayNum) || [];
    list.push(t);
    dailyTxMap.set(dayNum, list);
  }

  for (const t of activeExpenses) {
    const amt = Number(t.myShareAmount ?? t.amount);
    const dayNum = Number(t.date.slice(8, 10));
    dailyMap.set(dayNum, (dailyMap.get(dayNum) || 0) + amt);
    const dow = new Date(`${t.date}T12:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) {
      weekendSum += amt;
      weekendDays.add(t.date);
    } else {
      weekdaySum += amt;
      weekdayDays.add(t.date);
    }
  }

  const weekdayAvg = weekdayDays.size ? Math.round(weekdaySum / weekdayDays.size) : 0;
  const weekendAvg = weekendDays.size ? Math.round(weekendSum / weekendDays.size) : 0;

  // Micro-leaks (< 500) & Payday Burn Spike (Days 1-7)
  const microLeaks = activeExpenses.filter((t) => Number(t.myShareAmount ?? t.amount) < 500);
  const microLeakTotal = microLeaks.reduce((s, t) => s + Number(t.myShareAmount ?? t.amount), 0);
  const first7DaysSpend = activeExpenses
    .filter((t) => Number(t.date.slice(8, 10)) <= 7)
    .reduce((s, t) => s + Number(t.myShareAmount ?? t.amount), 0);
  const paydayBurnPct = summary.totalSpent > 0 ? Math.round((first7DaysSpend / summary.totalSpent) * 100) : 0;

  // Mood / Happiness ROI
  const moodTotals = { Essential: 0, Joy: 0, Regret: 0, None: 0 };
  for (const t of activeExpenses) {
    const k = moodTotals[t.moodTag] !== undefined ? t.moodTag : 'None';
    moodTotals[k] += Number(t.myShareAmount ?? t.amount);
  }

  // Pareto 80/20 on Variable Spend
  const varCats = summary.categories
    .filter((c) => c.type === 'Expense')
    .sort((a, b) => b.actual - a.actual);
  const totalExp = Math.max(1, summary.totalSpent);
  let cumulative = 0;
  const paretoTop = [];
  for (const c of varCats) {
    if (c.actual <= 0) continue;
    cumulative += c.actual;
    paretoTop.push({ category: c.category, icon: c.icon, amount: c.actual, sharePct: Math.round((c.actual / totalExp) * 100) });
    if (cumulative / totalExp >= 0.8 && paretoTop.length >= 2) break;
  }

  // Burn Forecast
  const daysElapsed = Math.max(1, summary.daysElapsed || 1);
  const daysRemaining = Math.max(1, summary.daysRemaining || 1);
  const dailyVarRate = wants / daysElapsed;
  const projectedMonthSpend = Math.round(needs + wants + dailyVarRate * (daysRemaining - 1));
  const totalExpenseBudget = categories
    .filter((c) => c.type === 'Expense')
    .reduce((s, c) => s + Number(c.monthlyBudget || 0), 0);

  // Health Score (0-100) + transparent sub-scores
  const hasAnyActiveTx = transactions.some((t) => !t.deleted);
  const hasActivity = hasAnyActiveTx || salary > 0;
  const savingsRate = salary > 0
    ? Math.min(1, Math.max(0, (salary - summary.totalSpent) / salary))
    : 0;
  const budgetAdherence =
    totalExpenseBudget > 0
      ? Math.max(0, 1 - Math.max(0, summary.totalSpent - totalExpenseBudget) / totalExpenseBudget)
      : (salary > 0 ? Math.max(0, 1 - Math.max(0, summary.totalSpent - salary) / salary) : 1);
  const invTarget = categories
    .filter((c) => c.type === 'Investment')
    .reduce((s, c) => s + Number(c.monthlyBudget || 0), 0);
  const invRatio = invTarget > 0 ? Math.min(1, summary.totalInvested / invTarget) : (summary.totalInvested > 0 ? 1 : 0.4);
  const cashCoverage =
    salary > 0 && summary.totalSpent > salary
      ? Math.max(0.25, Math.min(1, salary / summary.totalSpent))
      : 1;
  const savingsScore = hasActivity ? Math.round(savingsRate * 35) : 0;
  const budgetScore = hasActivity ? Math.round(budgetAdherence * 35) : 0;
  const investingScore = hasActivity ? Math.round(invRatio * cashCoverage * 20) : 0;
  const trackingScore = hasAnyActiveTx
    ? (summary.left < 0 && salary > 0 && summary.totalSpent > salary ? 5 : 10)
    : (salary > 0 ? 5 : 0);
  const healthScore = hasActivity
    ? Math.min(100, savingsScore + budgetScore + investingScore + trackingScore)
    : 0;
  const healthBreakdown = {
    savingsScore,
    savingsMax: 35,
    budgetScore,
    budgetMax: 35,
    investingScore,
    investingMax: 20,
    trackingScore,
    trackingMax: 10,
  };

  // Continuous 6-Month Trend ending at summary.monthKey
  const [curYear, curMon] = String(summary.monthKey || '2026-01').split('-').map(Number);
  const trendMap = new Map();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(curYear, (curMon - 1) - i, 1));
    const mk = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    trendMap.set(mk, { monthKey: mk, spent: 0, invested: 0 });
  }
  for (const r of rollups) {
    const row = trendMap.get(r.monthKey);
    if (!row) continue;
    if (r.type === 'Investment') row.invested += Number(r.totalMyShare || 0);
    else row.spent += Number(r.totalMyShare || 0);
  }
  if (trendMap.has(summary.monthKey)) {
    trendMap.set(summary.monthKey, {
      monthKey: summary.monthKey,
      spent: summary.totalSpent,
      invested: summary.totalInvested,
    });
  }
  const sixMonthTrend = Array.from(trendMap.values());

  // Day-of-week & ticket-size distribution (for Pro AI)
  const dowNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dowSpent = [0, 0, 0, 0, 0, 0, 0];
  const dowCount = [0, 0, 0, 0, 0, 0, 0];
  let midTicketTotal = 0;
  let midTicketCount = 0;
  let highTicketTotal = 0;
  let highTicketCount = 0;
  for (const t of activeExpenses) {
    const share = Number(t.myShareAmount ?? t.amount);
    if (share >= 500 && share <= 2500) {
      midTicketTotal += share;
      midTicketCount += 1;
    } else if (share > 2500) {
      highTicketTotal += share;
      highTicketCount += 1;
    }
    const utcDow = new Date(`${t.date}T12:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
    const idx = utcDow === 0 ? 6 : utcDow - 1;
    dowSpent[idx] += share;
    dowCount[idx] += 1;
  }
  const dayOfWeekSpend = dowNames.map((day, idx) => ({
    day,
    amount: dowSpent[idx],
    count: dowCount[idx],
  }));
  const ticketDistribution = [
    {
      key: 'micro',
      label: 'Micro',
      range: '< 500',
      amount: microLeakTotal,
      count: microLeaks.length,
      sharePct: summary.totalSpent > 0 ? Math.round((microLeakTotal / summary.totalSpent) * 100) : 0,
    },
    {
      key: 'standard',
      label: 'Standard',
      range: '500 – 2500',
      amount: midTicketTotal,
      count: midTicketCount,
      sharePct: summary.totalSpent > 0 ? Math.round((midTicketTotal / summary.totalSpent) * 100) : 0,
    },
    {
      key: 'high',
      label: 'High-Ticket',
      range: '> 2500',
      amount: highTicketTotal,
      count: highTicketCount,
      sharePct: summary.totalSpent > 0 ? Math.round((highTicketTotal / summary.totalSpent) * 100) : 0,
    },
  ];
  const avgDailySpend = Math.round(summary.totalSpent / Math.max(1, daysElapsed));
  const targetCeiling = totalExpenseBudget > 0 ? totalExpenseBudget : salary;
  const recommendedDailyCap = targetCeiling > 0
    ? Math.max(0, Math.round((targetCeiling - summary.totalSpent) / Math.max(1, daysRemaining)))
    : 0;

  const momComparison = varCats.map((c) => ({
    category: c.category,
    icon: c.icon,
    current: c.actual,
    previous: 0,
    changePct: c.actual > 0 ? 100 : 0,
  }));

  // Top Merchants ("Where") & Sub-Categories ("Why")
  const merchantMap = new Map();
  const subCatMap = new Map();
  for (const t of activeExpenses) {
    const share = Number(t.myShareAmount ?? t.amount);
    const mName = String(t.merchant || '').trim();
    if (mName) {
      const mRow = merchantMap.get(mName) || { merchant: mName, category: t.category, amount: 0, count: 0 };
      mRow.amount += share;
      mRow.count += 1;
      merchantMap.set(mName, mRow);
    }
    const scName = String(t.subCategory || '').trim();
    if (scName) {
      const key = `${t.category}::${scName}`;
      const scRow = subCatMap.get(key) || { category: t.category, subCategory: scName, amount: 0, count: 0 };
      scRow.amount += share;
      scRow.count += 1;
      subCatMap.set(key, scRow);
    }
  }
  const topMerchants = Array.from(merchantMap.values()).sort((a, b) => b.amount - a.amount).slice(0, 6);
  const subCategoryBreakdown = Array.from(subCatMap.values()).sort((a, b) => b.amount - a.amount).slice(0, 8);

  return {
    healthScore,
    healthBreakdown,
    needs,
    wants,
    wealth,
    needsPct: salary > 0 ? Math.round((needs / salary) * 100) : 0,
    wantsPct: salary > 0 ? Math.round((wants / salary) * 100) : 0,
    wealthPct: salary > 0 ? Math.round((wealth / salary) * 100) : 0,
    paymentModes,
    topMerchants,
    subCategoryBreakdown,
    weekdayAvg,
    weekendAvg,
    avgDailySpend,
    recommendedDailyCap,
    dailyMap,
    dailyInvMap,
    dailyTxMap,
    weeklyBreakdown: weeks,
    microLeakCount: microLeaks.length,
    microLeakTotal,
    paydayBurnPct,
    moodTotals,
    paretoTop,
    ticketDistribution,
    dayOfWeekSpend,
    aiFindings: [],
    projectedMonthSpend,
    totalExpenseBudget,
    momComparison,
    sixMonthTrend,
  };
}
