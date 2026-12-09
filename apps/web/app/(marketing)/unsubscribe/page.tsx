import type { Metadata } from 'next';
import UnsubscribeForm from '@/components/marketing/UnsubscribeForm';

export const metadata: Metadata = {
  title: 'Unsubscribe — OGMJ BRANDS',
  description: 'Manage your email preferences for OGMJ BRANDS.',
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; done?: string; t?: string }>;
}) {
  const { email, done, t } = await searchParams;
  return <UnsubscribeForm initialEmail={email ?? ''} initiallyDone={done === '1'} token={t ?? null} />;
}
