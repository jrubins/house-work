import { PAYMENT_METHOD_LABELS, type Payment } from '@app/shared';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatDate, formatMoney } from '@/lib/format';

/** "Zelle", "Check (1042)", "Card (Amex …1001)". */
const paymentMethodText = (payment: Pick<Payment, 'method' | 'methodDetail'>) =>
  payment.methodDetail
    ? `${PAYMENT_METHOD_LABELS[payment.method]} (${payment.methodDetail})`
    : PAYMENT_METHOD_LABELS[payment.method];

interface PaymentListProps {
  payments: readonly Payment[];
  /** Show the vendor each payment went to (off on a project's page). */
  showVendor?: boolean;
  onDelete?: (payment: Payment) => void;
  /** Extra controls for each payment, such as matching it to a job. */
  actions?: (payment: Payment) => ReactNode;
}

/** Payments with their date, amount, method, account and reference. */
export function PaymentList({ payments, showVendor = false, onDelete, actions }: PaymentListProps) {
  return (
    <ul className="divide-y">
      {payments.map((payment) => {
        const details = [
          paymentMethodText(payment),
          payment.account,
          payment.reference ? `Ref ${payment.reference}` : null,
          payment.servicePlan ? `${payment.servicePlan.name} fee` : null,
          showVendor ? (payment.vendor?.name ?? 'No vendor') : null,
        ].filter(Boolean);
        return (
          <li key={payment.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">
                {formatDate(payment.paidOn)} ·{' '}
                <span className="tabular-nums">{formatMoney(payment.amountCents)}</span>
              </span>
              <span className="text-muted-foreground text-xs">{details.join(' · ')}</span>
              {payment.note ? <span className="text-sm">{payment.note}</span> : null}
            </span>
            {actions?.(payment)}
            {onDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                aria-label={`Delete payment of ${formatMoney(payment.amountCents)} on ${formatDate(payment.paidOn)}`}
                onClick={() => onDelete(payment)}
              >
                Delete
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
