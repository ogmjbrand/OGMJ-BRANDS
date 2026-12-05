/**
 * OGMJ BRANDS — Unsubscribe token encode/decode (server-only)
 *
 * Kept out of app/api/email/unsubscribe/route.ts because Next.js route
 * files may only export HTTP method handlers and route config — any other
 * export fails the build ("is not a valid Route export field").
 */

export function encodeUnsubscribeToken(businessId: string, email: string): string {
  return Buffer.from(`${businessId}:${email}`, 'utf-8').toString('base64url');
}

export function decodeUnsubscribeToken(token: string): { businessId: string; email: string } | null {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf-8');
    const sepIndex = decoded.indexOf(':');
    if (sepIndex === -1) return null;
    const businessId = decoded.slice(0, sepIndex);
    const email = decoded.slice(sepIndex + 1);
    if (!businessId || !email) return null;
    return { businessId, email };
  } catch {
    return null;
  }
}
