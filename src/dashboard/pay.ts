import { startConnectIps } from '../api';

export const PLANS = [
  { plan: 'starter', label: 'Starter', price: 'NPR 3,000' },
  { plan: 'pro', label: 'Pro', price: 'NPR 6,000' },
] as const;

export const RETURNED: Record<string, string> = {
  success: 'Payment received. Your plan is active.',
  failed: 'The payment did not go through. Nothing was charged by Sanchar.',
  pending: 'We could not confirm the payment yet. If money left your account, contact us.',
};

/** Hands the payer to connectIPS: a real form POST, as NCHL's login page expects. */
export const goPay = async (plan: 'starter' | 'pro') => {
  const { url, fields } = await startConnectIps(plan);
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = url;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
};
