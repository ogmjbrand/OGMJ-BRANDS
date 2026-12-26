import { NextResponse } from 'next/server';
import { isPaystackConfigured } from '@/lib/payments/paystack';
import { isFlutterwaveConfigured } from '@/lib/payments/flutterwave';

/**
 * Tells the client which payment provider to use without naming it in the
 * UI. PAYMENT_PROVIDER (server-only) picks a preference when both are
 * configured; otherwise whichever one actually has its secret key set
 * wins, so a deployment that only configured Flutterwave doesn't get
 * steered toward a Paystack button that 500s at click-time.
 */
export async function GET() {
  const paystackConfigured = isPaystackConfigured();
  const flutterwaveConfigured = isFlutterwaveConfigured();
  const preferred = process.env.PAYMENT_PROVIDER === 'flutterwave' ? 'flutterwave' : 'paystack';

  let provider: 'paystack' | 'flutterwave' | null = null;
  if (preferred === 'flutterwave' && flutterwaveConfigured) {
    provider = 'flutterwave';
  } else if (preferred === 'paystack' && paystackConfigured) {
    provider = 'paystack';
  } else if (paystackConfigured) {
    provider = 'paystack';
  } else if (flutterwaveConfigured) {
    provider = 'flutterwave';
  }

  return NextResponse.json({ success: true, data: { provider } });
}
