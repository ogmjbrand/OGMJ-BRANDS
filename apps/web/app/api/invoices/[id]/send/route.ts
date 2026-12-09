import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';
import { getResendClient, isResendConfigured, RESEND_FROM_EMAIL } from '@/lib/email/resend';
import { logEmailSend } from '@/lib/email/log-email';

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function buildInvoiceEmailHtml(invoice: any, businessName: string) {
  const items = (invoice.invoice_items || []) as Array<{ description: string; quantity: number; unit_price: number; total: number }>;
  const rows = items
    .map(
      (item) => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #eee;">${item.description}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${item.quantity}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${formatCurrency(item.unit_price, invoice.currency)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${formatCurrency(item.total, invoice.currency)}</td>
        </tr>`
    )
    .join('');

  const dueDateLine = invoice.due_date
    ? `<p>Due date: <strong>${new Date(invoice.due_date).toLocaleDateString()}</strong></p>`
    : '';
  const notesLine = invoice.notes ? `<p>${invoice.notes}</p>` : '';

  return `
    <div style="font-family:sans-serif;color:#111;">
      <p>You have a new invoice from <strong>${businessName}</strong>.</p>
      <h2>Invoice ${invoice.invoice_number}</h2>
      ${dueDateLine}
      <table style="width:100%;border-collapse:collapse;margin-top:16px;">
        <thead>
          <tr>
            <th style="text-align:left;padding:8px;border-bottom:2px solid #333;">Description</th>
            <th style="text-align:right;padding:8px;border-bottom:2px solid #333;">Qty</th>
            <th style="text-align:right;padding:8px;border-bottom:2px solid #333;">Unit price</th>
            <th style="text-align:right;padding:8px;border-bottom:2px solid #333;">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin-top:16px;text-align:right;font-size:18px;"><strong>Total due: ${formatCurrency(invoice.total, invoice.currency)}</strong></p>
      ${notesLine}
    </div>
  `;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: invoiceId } = await params;
    const supabase = await createServerClient();

    const { data: invoice, error: fetchError } = await supabase
      .from('client_invoices')
      .select('*, clients(id, name, email), invoice_items(description, quantity, unit_price, total)')
      .eq('id', invoiceId)
      .single();

    if (fetchError || !invoice) {
      return createErrorResponse('Invoice not found', 404);
    }

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (invoice as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) {
      return createErrorResponse('Access denied', 403);
    }

    const clientEmail = (invoice as any).clients?.email;
    if (!clientEmail) {
      return createErrorResponse('This invoice has no client email on file', 400);
    }

    if (!isResendConfigured()) {
      return createErrorResponse('Email sending is not configured', 503);
    }

    const { data: business } = await supabase
      .from('businesses')
      .select('name')
      .eq('id', (invoice as any).business_id)
      .single();
    const businessName = (business as any)?.name || 'your service provider';

    const subject = `Invoice ${(invoice as any).invoice_number} from ${businessName}`;
    try {
      const { data: sendResult, error: sendError } = await getResendClient().emails.send({
        from: RESEND_FROM_EMAIL,
        to: clientEmail,
        subject,
        html: buildInvoiceEmailHtml(invoice, businessName),
      });
      await logEmailSend(supabase, {
        businessId: (invoice as any).business_id,
        toEmail: clientEmail,
        toName: (invoice as any).clients?.name ?? null,
        subject,
        template: 'invoice_send',
        status: sendError ? 'failed' : 'sent',
        providerId: sendResult?.id ?? null,
        metadata: { invoice_id: invoiceId, invoice_number: (invoice as any).invoice_number },
      });
    } catch (emailError) {
      console.error('Error sending invoice email:', emailError);
      return createErrorResponse('Failed to send invoice email', 502);
    }

    const { data: updated, error: updateError } = await (supabase as any)
      .from('client_invoices')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', invoiceId)
      .select('*, clients(id, name, email), invoice_items(*)')
      .single();

    if (updateError) {
      return createErrorResponse('Invoice email sent, but failed to update its status', 500);
    }

    return createSuccessResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
