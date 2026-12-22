/**
 * Centralized registry of supported languages & styles for Finley.
 * Extensible: add a new language entry here and a matching catalog in ./translations/.
 */
export const DEFAULT_LANGUAGE = 'en';
export const DEFAULT_LANGUAGE_MODE = 'full';

export const LANGUAGES = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    locale: 'en-IN',
    script: 'Latin',
    modes: ['full'],
    defaultMode: 'full',
    badge: 'Default',
    sample: {
      full: {
        addExpense: 'Add Expense',
        monthlyBudget: 'Your monthly budget',
        totalBalance: 'Total balance',
        withinBudget: 'You are within your budget.',
      },
    },
  },
  {
    code: 'hinglish',
    englishName: 'Hinglish (Roman)',
    nativeName: 'Hinglish',
    locale: 'en-IN',
    script: 'Roman',
    modes: ['mixed'],
    defaultMode: 'mixed',
    badge: 'Popular',
    sample: {
      mixed: {
        addExpense: 'Expense add karo',
        monthlyBudget: 'Aapka monthly budget',
        totalBalance: 'Total balance',
        withinBudget: 'Aapka spending budget ke andar hai.',
      },
    },
  },
  {
    code: 'hinglish-dev',
    englishName: 'Hinglish (Devanagari)',
    nativeName: 'हिंग्लिश',
    locale: 'hi-IN',
    script: 'Devanagari',
    modes: ['mixed'],
    defaultMode: 'mixed',
    badge: 'Mixed',
    sample: {
      mixed: {
        addExpense: 'Expense add करो',
        monthlyBudget: 'आपका monthly budget',
        totalBalance: 'Total balance',
        withinBudget: 'आपका spending budget के अंदर है।',
      },
    },
  },
  {
    code: 'hi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    locale: 'hi-IN',
    script: 'Devanagari',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'खर्च जोड़ें',
        monthlyBudget: 'आपका मासिक बजट',
        totalBalance: 'कुल शेष राशि',
        withinBudget: 'आपका खर्च आपके बजट के अंदर है।',
      },
      mixed: {
        addExpense: 'Expense जोड़ें',
        monthlyBudget: 'आपका Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'आपकी spending budget के अंदर है।',
      },
    },
  },
  {
    code: 'te',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    locale: 'te-IN',
    script: 'Telugu',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'ఖర్చు జోడించండి',
        monthlyBudget: 'మీ నెలవారీ బడ్జెట్',
        totalBalance: 'మొత్తం బ్యాలెన్స్',
        withinBudget: 'మీ ఖర్చు మీ బడ్జెట్ లోపలే ఉంది.',
      },
      mixed: {
        addExpense: 'Expense add చేయండి',
        monthlyBudget: 'మీ Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'మీ spending budget లోపలే ఉంది.',
      },
    },
  },
  {
    code: 'kn',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    script: 'Kannada',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'ಖರ್ಚು ಸೇರಿಸಿ',
        monthlyBudget: 'ನಿಮ್ಮ ಮಾಸಿಕ ಬಜೆಟ್',
        totalBalance: 'ಒಟ್ಟು ಬಾಕಿ',
        withinBudget: 'ನಿಮ್ಮ ಖರ್ಚು ಬಜೆಟ್ ಒಳಗಿದೆ.',
      },
      mixed: {
        addExpense: 'Expense add ಮಾಡಿ',
        monthlyBudget: 'ನಿಮ್ಮ Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'ನಿಮ್ಮ spending budget ಒಳಗಿದೆ.',
      },
    },
  },
  {
    code: 'ta',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    locale: 'ta-IN',
    script: 'Tamil',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'செலவைச் சேர்க்கவும்',
        monthlyBudget: 'உங்கள் மாதாந்திர பட்ஜெட்',
        totalBalance: 'மொத்த இருப்பு',
        withinBudget: 'உங்கள் செலவு பட்ஜெட்டிற்குள் உள்ளது.',
      },
      mixed: {
        addExpense: 'Expense add செய்யுங்கள்',
        monthlyBudget: 'உங்கள் Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'உங்கள் spending budget-க்குள் உள்ளது.',
      },
    },
  },
  {
    code: 'ml',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    locale: 'ml-IN',
    script: 'Malayalam',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'ചെലവ് ചേർക്കുക',
        monthlyBudget: 'നിങ്ങളുടെ പ്രതിമാസ ബജറ്റ്',
        totalBalance: 'ആകെ ബാലൻസ്',
        withinBudget: 'നിങ്ങളുടെ ചെലവ് ബജറ്റിനുള്ളിലാണ്.',
      },
      mixed: {
        addExpense: 'Expense add ചെയ്യുക',
        monthlyBudget: 'നിങ്ങളുടെ Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'നിങ്ങളുടെ spending budget-നുള്ളിലാണ്.',
      },
    },
  },
  {
    code: 'mr',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    locale: 'mr-IN',
    script: 'Devanagari',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'खर्च जोडा',
        monthlyBudget: 'तुमचे मासिक बजेट',
        totalBalance: 'एकूण शिल्लक',
        withinBudget: 'तुमचा खर्च बजेटच्या आत आहे.',
      },
      mixed: {
        addExpense: 'Expense add करा',
        monthlyBudget: 'तुमचे Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'तुमची spending budget च्या आत आहे.',
      },
    },
  },
  {
    code: 'bn',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    locale: 'bn-IN',
    script: 'Bengali',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'খরচ যোগ করুন',
        monthlyBudget: 'আপনার মাসিক বাজেট',
        totalBalance: 'মোট ব্যালেন্স',
        withinBudget: 'আপনার খরচ বাজেটের মধ্যেই আছে।',
      },
      mixed: {
        addExpense: 'Expense add করুন',
        monthlyBudget: 'আপনার Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'আপনার spending budget-এর মধ্যেই আছে।',
      },
    },
  },
  {
    code: 'gu',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    locale: 'gu-IN',
    script: 'Gujarati',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'ખર્ચ ઉમેરો',
        monthlyBudget: 'તમારું માસિક બજેટ',
        totalBalance: 'કુલ બેલેન્સ',
        withinBudget: 'તમારો ખર્ચ બજેટની અંદર છે.',
      },
      mixed: {
        addExpense: 'Expense add કરો',
        monthlyBudget: 'તમારું Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'તમારી spending budget ની અંદર છે.',
      },
    },
  },
  {
    code: 'pa',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    locale: 'pa-IN',
    script: 'Gurmukhi',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'ਖਰਚ ਜੋੜੋ',
        monthlyBudget: 'ਤੁਹਾਡਾ ਮਾਸਿਕ ਬਜਟ',
        totalBalance: 'ਕੁੱਲ ਬੈਲੇਂਸ',
        withinBudget: 'ਤੁਹਾਡਾ ਖਰਚ ਬਜਟ ਦੇ ਅੰਦਰ ਹੈ।',
      },
      mixed: {
        addExpense: 'Expense add ਕਰੋ',
        monthlyBudget: 'ਤੁਹਾਡਾ Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'ਤੁਹਾਡੀ spending budget ਦੇ ਅੰਦਰ ਹੈ।',
      },
    },
  },
  {
    code: 'or',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    locale: 'or-IN',
    script: 'Odia',
    modes: ['full', 'mixed'],
    defaultMode: 'full',
    sample: {
      full: {
        addExpense: 'ଖର୍ଚ୍ଚ ଯୋଡ଼ନ୍ତୁ',
        monthlyBudget: 'ଆପଣଙ୍କ ମାସିକ ବଜେଟ୍',
        totalBalance: 'ମୋଟ ବାଲାନ୍ସ',
        withinBudget: 'ଆପଣଙ୍କ ଖର୍ଚ୍ଚ ବଜେଟ୍ ଭିତରେ ଅଛି।',
      },
      mixed: {
        addExpense: 'Expense add କରନ୍ତୁ',
        monthlyBudget: 'ଆପଣଙ୍କ Monthly Budget',
        totalBalance: 'Total Balance',
        withinBudget: 'ଆପଣଙ୍କ spending budget ଭିତରେ ଅଛି।',
      },
    },
  },
];

export function getLanguageMeta(code) {
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
}

export function normalizeLanguageMode(code, mode) {
  const meta = getLanguageMeta(code);
  if (meta.modes.includes(mode)) return mode;
  return meta.defaultMode || DEFAULT_LANGUAGE_MODE;
}
