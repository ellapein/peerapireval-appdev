import { getAuthEnvironmentInfo, supabase } from '../lib/supabase';
import { MAX_NAME } from '../lib/peer';

/** Turns Supabase Auth / Postgres errors into short, friendly messages. */
export function friendlyError(err) {
  const code = String(err?.code ?? '');
  const raw = String(err?.message ?? '');
  const msg = raw.toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'Email or password is incorrect, or that account has not been created yet. Create an account first or use "Continue with Google".';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'Please confirm your email first. Open the confirmation link we sent to your inbox, then sign in.';
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'That email is already registered. Try signing in instead.';
  }
  if (code === 'weak_password' || msg.includes('password should be at least')) {
    return 'Password must be at least 8 characters.';
  }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || msg.includes('rate limit')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (msg.includes('database error saving new user')) {
    return 'We could not create your account. Students: check that the team code exists. Advisers: check that your email was approved by the administrator.';
  }
  if (code === 'provider_disabled' || msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'Google sign-in is not enabled yet. Enable it in Supabase under Authentication > Providers.';
  }
  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('network request failed')) {
    return 'Network problem. Please check your internet connection.';
  }
  if (code === '42501' || msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'You do not have permission to do that.';
  }
  if (code === '23505') return 'That record already exists.';
  if (code === '23514') return 'Some values are not valid. Please check the form and try again.';
  if (code === '23503') return 'That record is linked to something that no longer exists. Refresh and try again.';
  if (raw) return raw;
  return 'Something went wrong. Please try again.';
}

export async function login(email, password) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
}

/** Google sign-in (redirects to Google, then back to this site). */
export async function loginWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + '/workspace', queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  return null;
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Sends the password-reset email (the caller shows a neutral message either way). */
export async function sendResetEmail(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin + '/reset-password',
  });
  if (error) throw error;
}

/** Sets a new password for the user who opened the reset link. */
export async function updatePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Can this team code be used? (Anyone may ask; it only answers yes or no.) */
async function assertTeamExists(code) {
  const { data, error } = await supabase.rpc('team_exists', { p_code: code });
  if (error) throw error;
  if (!data) {
    throw new Error('We could not find a team with that code. Ask your adviser or team leader for the correct code.');
  }
}

/** CREATE the student profile for a user who signed in with Google (database function complete_profile). */
export async function completeStudentProfile(_user, v) {
  const teamCode = v.teamCode.trim().toUpperCase();
  await assertTeamExists(teamCode);
  const { error } = await supabase.rpc('complete_profile', {
    p_role: 'student',
    p_name: v.name.trim().slice(0, MAX_NAME),
    p_student_id: v.studentId.trim(),
    p_team_code: teamCode,
    p_project_role: 'Member',
  });
  if (error) throw error;
}

/** CREATE the adviser profile. The database accepts it only when the email was approved in adviser_invites. */
export async function completeAdviserProfile(_user, v) {
  const { error } = await supabase.rpc('complete_profile', {
    p_role: 'adviser',
    p_name: v.name.trim().slice(0, MAX_NAME),
    p_student_id: null,
    p_team_code: null,
    p_project_role: 'Capstone Adviser',
  });
  if (error) {
    if (String(error.message).includes('not approved')) {
      throw new Error('This email has not been approved as an adviser. Ask the administrator to add it to the invite list.');
    }
    throw error;
  }
}

/**
 * Sign up with email + password. The profile row is created by a database trigger from the
 * metadata below, so the account and the profile are saved together or not at all.
 */
async function signUp(email, password, meta) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: meta },
  });
  if (error) throw error;
  if (!data.session) {
    throw new Error('Account created. Please confirm your email using the link we sent, then sign in.');
  }
  return data.user.id;
}

export async function registerStudent(v) {
  const teamCode = v.teamCode.trim().toUpperCase();
  await assertTeamExists(teamCode);
  return signUp(v.email, v.password, {
    role: 'student',
    name: v.name.trim().slice(0, MAX_NAME),
    student_id: v.studentId.trim(),
    team_code: teamCode,
    project_role: 'Member',
  });
}

export async function registerAdviser(v) {
  return signUp(v.email, v.password, {
    role: 'adviser',
    name: v.name.trim().slice(0, MAX_NAME),
    project_role: 'Capstone Adviser',
  });
}
