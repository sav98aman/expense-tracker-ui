import validator from 'validator';

export const PASSWORD_RULES = [
  {
    key: 'length',
    label: '8+ characters',
    test: (pw) => pw.length >= 8 && pw.length <= 128,
  },
  {
    key: 'upper',
    label: '1 uppercase (A-Z)',
    test: (pw) => /[A-Z]/.test(pw),
  },
  {
    key: 'lower',
    label: '1 lowercase (a-z)',
    test: (pw) => /[a-z]/.test(pw),
  },
  {
    key: 'number',
    label: '1 number (0-9)',
    test: (pw) => /[0-9]/.test(pw),
  },
  {
    key: 'special',
    label: '1 special (!@#$)',
    test: (pw) => /[^A-Za-z0-9\s]/.test(pw),
  },
  {
    key: 'noSpaces',
    label: 'No spaces',
    test: (pw) => pw.length > 0 && !/\s/.test(pw),
  },
];

export function validateFullName(rawName) {
  const name = String(rawName || '').trim();
  if (!name) {
    return { valid: false, name, error: 'Full name is required.' };
  }
  if (!validator.isLength(name, { min: 2, max: 80 })) {
    return { valid: false, name, error: 'Name must be between 2 and 80 characters.' };
  }
  return { valid: true, name, error: '' };
}

export function validateEmailAddress(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) {
    return { valid: false, email, error: 'Email address is required.' };
  }
  if (
    email.length > 254 ||
    !validator.isEmail(email, {
      allow_utf8_local_part: false,
      require_tld: true,
      allow_ip_domain: false,
    })
  ) {
    return {
      valid: false,
      email,
      error: 'Enter a valid email address (e.g. name@example.com).',
    };
  }
  return { valid: true, email, error: '' };
}

export function validateLoginPassword(rawPassword) {
  return validateStrongPassword(rawPassword);
}

export function evaluatePasswordRules(rawPassword) {
  const password = String(rawPassword || '');
  const checks = PASSWORD_RULES.map((rule) => ({
    key: rule.key,
    label: rule.label,
    passed: rule.test(password),
  }));
  const passedCount = checks.filter((c) => c.passed).length;
  const allPassed = passedCount === PASSWORD_RULES.length;

  let strengthLabel = 'Weak';
  let strengthLevel = 1;
  if (!password) {
    strengthLabel = '';
    strengthLevel = 0;
  } else if (allPassed) {
    strengthLabel = 'Strong';
    strengthLevel = 4;
  } else if (passedCount >= 4) {
    strengthLabel = 'Good';
    strengthLevel = 3;
  } else if (passedCount >= 2) {
    strengthLabel = 'Fair';
    strengthLevel = 2;
  }

  return {
    checks,
    passedCount,
    totalCount: PASSWORD_RULES.length,
    allPassed,
    strengthLabel,
    strengthLevel,
  };
}

export function validateStrongPassword(rawPassword) {
  const password = String(rawPassword || '');
  if (!password) {
    return { valid: false, error: 'Password is required.' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  const evalResult = evaluatePasswordRules(password);
  if (!evalResult.allPassed) {
    const missing = evalResult.checks.filter((c) => !c.passed).map((c) => c.label);
    return {
      valid: false,
      error: `Not accepted — missing: ${missing.join(', ')}.`,
    };
  }
  return { valid: true, error: '' };
}
