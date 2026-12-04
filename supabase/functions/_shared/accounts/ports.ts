/**
 * @module supabase/functions/_shared/accounts/ports
 * @description The `AuthPort` the AccountSession handlers use (ADR-002), and
 * its adapter over the Supabase Auth client. The adapter depends only on a
 * minimal structural type of the client (`SupabaseAuthLike`,
 * `SupabaseAdminLike`), so no npm dependency is added to the site and tests
 * pass a fake. Every Supabase failure becomes `invalid`, `expired` or
 * `unavailable`; network errors, rate limits and 5xx answers are always
 * `unavailable`, so the handlers can answer `signin_unavailable` (NFR8).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export type AuthFailure = 'invalid' | 'expired' | 'unavailable';

export type AuthResult<T> = { ok: true; value: T } | { ok: false; reason: AuthFailure };

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface VerifiedSignIn {
  session: AuthSession;
  isNewAccount: boolean;
}

export interface AuthPort {
  sendSignInLink(email: string, redirectTo: string): Promise<AuthResult<null>>;
  verifySignInLink(tokenHash: string): Promise<AuthResult<VerifiedSignIn>>;
  refreshSession(refreshToken: string): Promise<AuthResult<AuthSession>>;
  getUser(accessToken: string): Promise<AuthResult<AuthUser>>;
  signOut(tokens: { accessToken?: string; refreshToken?: string }): Promise<AuthResult<null>>;
}

export interface SupabaseErrorLike {
  message: string;
  status?: number;
  name?: string;
  code?: string;
}

export interface SupabaseUserLike {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string;
}

export interface SupabaseSessionLike {
  access_token: string;
  refresh_token: string;
  user: SupabaseUserLike;
}

export interface SupabaseAuthLike {
  signInWithOtp(credentials: {
    email: string;
    options: { emailRedirectTo: string; shouldCreateUser: boolean };
  }): Promise<{ error: SupabaseErrorLike | null }>;
  verifyOtp(params: { token_hash: string; type: 'email' }): Promise<{
    data: { session: SupabaseSessionLike | null; user: SupabaseUserLike | null };
    error: SupabaseErrorLike | null;
  }>;
  refreshSession(current: { refresh_token: string }): Promise<{
    data: { session: SupabaseSessionLike | null };
    error: SupabaseErrorLike | null;
  }>;
  getUser(jwt: string): Promise<{ data: { user: SupabaseUserLike | null }; error: SupabaseErrorLike | null }>;
}

export interface SupabaseAdminLike {
  signOut(jwt: string, scope?: 'global' | 'local' | 'others'): Promise<{ error: SupabaseErrorLike | null }>;
}

/** Lifetime of an email link (`otp_expiry` in `supabase/config.toml`). */
const SIGN_IN_LINK_LIFETIME_MS = 60 * 60 * 1000;

/**
 * Network failures (status 0, `AuthRetryableFetchError`), rate limiting and
 * provider-side errors mean "try again later", never "your link is bad".
 */
function isUnavailable(error: SupabaseErrorLike): boolean {
  if (error.name === 'AuthRetryableFetchError') return true;
  const status = error.status ?? 0;
  return status === 0 || status === 429 || status >= 500;
}

function failure<T>(error: SupabaseErrorLike, otherwise: AuthFailure): AuthResult<T> {
  return { ok: false, reason: isUnavailable(error) ? 'unavailable' : otherwise };
}

function toUser(user: SupabaseUserLike | null): AuthUser | null {
  if (!user || typeof user.email !== 'string' || user.email === '') return null;
  return { id: user.id, email: user.email };
}

function toSession(session: SupabaseSessionLike | null): AuthSession | null {
  const user = toUser(session?.user ?? null);
  if (!session || !user) return null;
  return { accessToken: session.access_token, refreshToken: session.refresh_token, user };
}

/**
 * Email-link sign-in creates the account when the link is requested, so a
 * first sign-in completes within one link lifetime of the account's creation.
 * Only used to label the ops signal `sign_up` rather than `sign_in`.
 */
function isNewAccount(user: SupabaseUserLike): boolean {
  if (!user.created_at || !user.last_sign_in_at) return false;
  const gap = Date.parse(user.last_sign_in_at) - Date.parse(user.created_at);
  return gap >= 0 && gap <= SIGN_IN_LINK_LIFETIME_MS;
}

/** A thrown error from the Supabase client is a network failure. */
async function guarded<T>(call: () => Promise<AuthResult<T>>): Promise<AuthResult<T>> {
  try {
    return await call();
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export function createSupabaseAuthPort(clients: { auth: SupabaseAuthLike; admin: SupabaseAdminLike }): AuthPort {
  const { auth, admin } = clients;

  const refreshSession = (refreshToken: string): Promise<AuthResult<AuthSession>> =>
    guarded(async () => {
      const { data, error } = await auth.refreshSession({ refresh_token: refreshToken });
      if (error) return failure(error, 'expired');
      const session = toSession(data.session);
      return session ? { ok: true, value: session } : { ok: false, reason: 'expired' };
    });

  const revoke = (accessToken: string): Promise<AuthResult<null>> =>
    guarded(async () => {
      const { error } = await admin.signOut(accessToken, 'local');
      if (error) return failure(error, 'expired');
      return { ok: true, value: null };
    });

  return {
    sendSignInLink: (email, redirectTo) =>
      guarded(async () => {
        const { error } = await auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
        });
        if (error) return failure(error, 'invalid');
        return { ok: true, value: null };
      }),

    verifySignInLink: (tokenHash) =>
      guarded(async () => {
        const { data, error } = await auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
        if (error) return failure(error, 'expired');
        const session = toSession(data.session);
        if (!session || !data.session) return { ok: false, reason: 'expired' };
        return { ok: true, value: { session, isNewAccount: isNewAccount(data.session.user) } };
      }),

    refreshSession,

    getUser: (accessToken) =>
      guarded(async () => {
        const { data, error } = await auth.getUser(accessToken);
        if (error) return failure(error, 'expired');
        const user = toUser(data.user);
        return user ? { ok: true, value: user } : { ok: false, reason: 'invalid' };
      }),

    signOut: (tokens) => signOutWith(tokens, { revoke, refreshSession }),
  };
}

/**
 * Revokes the session's refresh token. Supabase revokes by access token, so
 * when the access token is missing or already expired the refresh token is
 * exchanged for a fresh one first. A refresh token that has already expired
 * means there is nothing left to revoke, which counts as signed out.
 */
async function signOutWith(
  tokens: { accessToken?: string; refreshToken?: string },
  ops: {
    revoke: (accessToken: string) => Promise<AuthResult<null>>;
    refreshSession: (refreshToken: string) => Promise<AuthResult<AuthSession>>;
  },
): Promise<AuthResult<null>> {
  const { accessToken, refreshToken } = tokens;
  if (accessToken) {
    const revoked = await ops.revoke(accessToken);
    if (revoked.ok || revoked.reason === 'unavailable' || !refreshToken) return revoked;
  }
  if (!refreshToken) return { ok: true, value: null };
  const refreshed = await ops.refreshSession(refreshToken);
  if (!refreshed.ok) return refreshed.reason === 'expired' ? { ok: true, value: null } : refreshed;
  return ops.revoke(refreshed.value.accessToken);
}
