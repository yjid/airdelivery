const FOLLOW_KEY = 'airdelivery:followed-on-x:v1';
const FOLLOW_COOKIE = 'ad_followed_x=1; path=/; max-age=31536000; samesite=lax';

/**
 * The follow step is satisfied by the click itself. We cannot verify a follow
 * through X without the user authorising our app, so the click + redirect is
 * the condition, and we remember it locally so it is never asked twice.
 */
export function hasFollowedOnX(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(FOLLOW_KEY) === '1') return true;
  } catch {
    // Storage can be unavailable (locked-down browsers); fall through to cookie.
  }
  return document.cookie.split('; ').includes('ad_followed_x=1');
}

export function markFollowedOnX(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FOLLOW_KEY, '1');
  } catch {
    // Ignore: the cookie below is the fallback.
  }
  document.cookie = FOLLOW_COOKIE;
}
