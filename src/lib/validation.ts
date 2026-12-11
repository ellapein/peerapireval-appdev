import { CRITERIA, MAX_COMMENT, MAX_NAME, MAX_PROJECT, MIN_COMMENT } from './peer';

export const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
export const STUDENT_ID_REGEX = /^\d{4}-\d{3,5}$/;
export const TEAM_CODE_REGEX = /^[A-Za-z0-9-]{4,20}$/;

export function validateLogin(email, password) {
  const e: Record<string, any> = {};
  if (!EMAIL_REGEX.test(email.trim())) e.email = 'Please enter a valid email address.';
  if (!password) e.password = 'Please enter your password.';
  return e;
}

export function evaluatePasswordStrength(password) {
  const checks = {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const passedCount = Object.values(checks).filter(Boolean).length;
  const percent = Math.round((passedCount / 5) * 100);

  let label = 'Empty';
  let tone = 'neutral';
  if (password.length > 0) {
    if (passedCount === 5) {
      label = 'Strong';
      tone = 'done';
    } else if (passedCount === 4) {
      label = 'Good';
      tone = 'info';
    } else if (passedCount >= 2) {
      label = 'Fair';
      tone = 'warn';
    } else {
      label = 'Weak';
      tone = 'danger';
    }
  }

  return {
    checks,
    passedCount,
    percent,
    label,
    tone,
    isValid: passedCount === 5,
  };
}

export function validateRegister(v) {
  const e: Record<string, any> = {};
  const trimmedName = v.name.trim();
  if (trimmedName.length < 3) e.name = 'Please enter your full name.';
  else if (trimmedName.length > MAX_NAME) e.name = `Name must be ${MAX_NAME} characters or fewer.`;

  if (v.role === 'student') {
    if (!STUDENT_ID_REGEX.test(v.studentId.trim())) e.studentId = 'Use the format 2023-0105.';
    if (!TEAM_CODE_REGEX.test(v.teamCode.trim())) e.teamCode = 'Enter the team code from your adviser or leader.';
  }

  if (!EMAIL_REGEX.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  const strength = evaluatePasswordStrength(v.password);
  if (!strength.isValid) {
    e.password = 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.';
  }
  if (v.confirm !== v.password) e.confirm = 'Passwords do not match.';
  return e;
}

export function validateGoogleOnboarding(v) {
  const e: Record<string, any> = {};
  const trimmedName = v.name.trim();
  if (trimmedName.length < 3) e.name = 'Please enter your full name.';
  else if (trimmedName.length > MAX_NAME) e.name = `Name must be ${MAX_NAME} characters or fewer.`;

  if (v.role === 'student') {
    if (!STUDENT_ID_REGEX.test(v.studentId.trim())) e.studentId = 'Use the format 2023-0105.';
    if (!TEAM_CODE_REGEX.test(v.teamCode.trim())) e.teamCode = 'Enter the team code from your adviser or leader.';
  }
  return e;
}

export function validateEvaluation(ratings, strengths, improvements) {
  const e: Record<string, any> = {};
  for (const c of CRITERIA) {
    const v = ratings[c.id];
    if (!(typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5)) {
      e[c.id] = 'Please choose a rating from 1 to 5.';
    }
  }
  const check = (key, text) => {
    const len = text.trim().length;
    if (len < MIN_COMMENT) e[key] = `Please write at least ${MIN_COMMENT} characters so your feedback is helpful.`;
    else if (len > MAX_COMMENT) e[key] = `Please keep this under ${MAX_COMMENT} characters.`;
  };
  check('strengths', strengths);
  check('improvements', improvements);
  return e;
}

export function validateTeamForm(v, requireCode) {
  const e: Record<string, any> = {};
  const name = v.name.trim();
  const project = v.project.trim();
  if (name.length < 3) e.name = 'Team name must be at least 3 characters.';
  else if (name.length > MAX_NAME) e.name = `Team name must be ${MAX_NAME} characters or fewer.`;

  if (project.length < 5) e.project = 'Please enter the capstone project title.';
  else if (project.length > MAX_PROJECT) e.project = `Project title must be ${MAX_PROJECT} characters or fewer.`;

  if (requireCode && !TEAM_CODE_REGEX.test(v.code.trim())) {
    e.code = 'Use 4–20 letters, numbers or dashes (no spaces).';
  }
  if (v.midtermDeadline && Number.isNaN(new Date(v.midtermDeadline).getTime())) {
    e.midtermDeadline = 'Please enter a valid Midterm deadline date and time.';
  }
  if (v.finalDeadline && Number.isNaN(new Date(v.finalDeadline).getTime())) {
    e.finalDeadline = 'Please enter a valid Final deadline date and time.';
  }
  return e;
}

export function validateProfile(name) {
  const trimmed = name.trim();
  if (trimmed.length < 3) return { name: 'Please enter your full name.' };
  if (trimmed.length > MAX_NAME) return { name: `Name must be ${MAX_NAME} characters or fewer.` };
  return {};
}

export const hasErrors = (e) => Object.keys(e).length > 0;
