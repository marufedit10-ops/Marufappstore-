import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  CreditCard,
  Edit3,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { usePromotions } from '../../contexts/PromotionContext';
import { useToast } from '../../contexts/ToastContext';
import type {
  PaymentAccountType,
  PaymentMethodKey,
  PaymentMethodRecord,
} from '../../types/promotion';

interface AdminPaymentMethodsPanelProps {
  embedded?: boolean;
}

const PRESET_METHOD_KEYS = ['bkash', 'nagad', 'rocket'] as const;
const PRESET_ACCOUNT_TYPES = ['personal', 'merchant'] as const;
const CUSTOM_OPTION = '__custom__';

const METHOD_KEY_LABELS: Record<string, string> = {
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  other: 'Other',
};

function getMethodKeyLabel(key: string): string {
  return METHOD_KEY_LABELS[key] || key;
}

export function AdminPaymentMethodsPanel({ embedded = false }: AdminPaymentMethodsPanelProps) {
  const {
    paymentMethods,
    savePaymentMethodAdmin,
    togglePaymentMethodAdmin,
    deletePaymentMethodAdmin,
  } = usePromotions();
  const { notify } = useToast();

  const sortedMethods = useMemo(
    () => [...paymentMethods].sort((a, b) => a.displayOrder - b.displayOrder),
    [paymentMethods],
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [methodKeyChoice, setMethodKeyChoice] = useState<string>('bkash');
  const [customMethodKey, setCustomMethodKey] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountTypeChoice, setAccountTypeChoice] = useState<string>('personal');
  const [customAccountType, setCustomAccountType] = useState('');
  const [supportedPaymentType, setSupportedPaymentType] = useState('Send Money');
  const [logoUrl, setLogoUrl] = useState('');
  const [instructions, setInstructions] = useState('');
  const [displayOrder, setDisplayOrder] = useState(() => String(paymentMethods.length + 1));
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setMethodKeyChoice('bkash');
    setCustomMethodKey('');
    setAccountNumber('');
    setAccountTypeChoice('personal');
    setCustomAccountType('');
    setSupportedPaymentType('Send Money');
    setLogoUrl('');
    setInstructions('');
    setDisplayOrder(String(sortedMethods.length + 1));
    setActive(true);
  };

  const startEdit = (m: PaymentMethodRecord) => {
    setEditingId(m.id);
    setName(m.name);
    if ((PRESET_METHOD_KEYS as readonly string[]).includes(m.methodKey)) {
      setMethodKeyChoice(m.methodKey);
      setCustomMethodKey('');
    } else {
      setMethodKeyChoice(CUSTOM_OPTION);
      setCustomMethodKey(m.methodKey === 'other' ? '' : m.methodKey);
    }
    setAccountNumber(m.accountNumber);
    if ((PRESET_ACCOUNT_TYPES as readonly string[]).includes(m.accountType)) {
      setAccountTypeChoice(m.accountType);
      setCustomAccountType('');
    } else {
      setAccountTypeChoice(CUSTOM_OPTION);
      setCustomAccountType(m.accountType === 'other' ? '' : m.accountType);
    }
    setSupportedPaymentType(m.supportedPaymentType);
    setLogoUrl(m.logoUrl || '');
    setInstructions(m.instructions);
    setDisplayOrder(String(m.displayOrder));
    setActive(m.active);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedMethodKey: PaymentMethodKey =
      methodKeyChoice === CUSTOM_OPTION ? customMethodKey.trim() : methodKeyChoice;
    const resolvedAccountType: PaymentAccountType =
      accountTypeChoice === CUSTOM_OPTION ? customAccountType.trim() : accountTypeChoice;

    if (methodKeyChoice === CUSTOM_OPTION && resolvedMethodKey.length < 2) {
      notify('Please enter a custom gateway name (at least 2 characters).', 'error');
      return;
    }
    if (accountTypeChoice === CUSTOM_OPTION && resolvedAccountType.length < 2) {
      notify('Please enter a custom account type name (at least 2 characters).', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await savePaymentMethodAdmin({
        id: editingId || undefined,
        name,
        methodKey: resolvedMethodKey,
        logoUrl: logoUrl.trim() || undefined,
        accountNumber,
        accountType: resolvedAccountType,
        instructions,
        supportedPaymentType,
        active,
        displayOrder: Math.max(0, Number(displayOrder) || 0),
      });
      if (!res.ok) {
        notify(res.error || 'Could not save payment method.', 'error');
        return;
      }
      notify(editingId ? 'Payment method updated.' : 'Payment method added.', 'success');
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= sortedMethods.length) return;
    const current = sortedMethods[index];
    const target = sortedMethods[swapIdx];

    const currOrder = current.displayOrder === target.displayOrder ? index : current.displayOrder;
    const targOrder = current.displayOrder === target.displayOrder ? swapIdx : target.displayOrder;

    await Promise.all([
      savePaymentMethodAdmin({
        id: current.id,
        name: current.name,
        methodKey: current.methodKey,
        logoUrl: current.logoUrl,
        accountNumber: current.accountNumber,
        accountType: current.accountType,
        instructions: current.instructions,
        supportedPaymentType: current.supportedPaymentType,
        active: current.active,
        displayOrder: targOrder,
      }),
      savePaymentMethodAdmin({
        id: target.id,
        name: target.name,
        methodKey: target.methodKey,
        logoUrl: target.logoUrl,
        accountNumber: target.accountNumber,
        accountType: target.accountType,
        instructions: target.instructions,
        supportedPaymentType: target.supportedPaymentType,
        active: target.active,
        displayOrder: currOrder,
      }),
    ]);
    notify(`Reordered ${current.name}.`, 'info');
  };

  const copyAccount = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="space-y-5">
      {!embedded && (
        <div>
          <h1 className="text-2xl font-bold text-[#F7F7FA] inline-flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-[#F4CF6A]" />
            <span>Payment Methods</span>
          </h1>
          <p className="text-xs text-[#A8A8B3] mt-0.5">
            Configure live Firestore payment gateways shown to developers in the Promotion Center. All account details are dynamically managed here.
          </p>
        </div>
      )}

      <div className={embedded ? 'space-y-5' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'}>
        {/* Existing Gateways List */}
        <div className={embedded ? 'space-y-3' : 'lg:col-span-7 space-y-3'}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#F7F7FA]">
              Configured Payment Channels ({sortedMethods.length})
            </h2>
            <span className="text-[11px] text-[#A8A8B3]">
              {sortedMethods.filter((m) => m.active).length} active for developers
            </span>
          </div>

          {sortedMethods.length > 0 ? (
            <div className="space-y-3">
              {sortedMethods.map((m, idx) => (
                <div
                  key={m.id}
                  className={`rounded-2xl p-4 space-y-2.5 transition-all ${
                    m.active ? 'gold-rimmed-panel' : 'glass-panel opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {m.logoUrl ? (
                        <img
                          src={m.logoUrl}
                          alt={m.name}
                          className="w-10 h-10 rounded-xl object-cover border border-white/15 bg-black/40 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl maruf-icon-well-gold flex items-center justify-center shrink-0">
                          <CreditCard className="w-4 h-4 text-[#F4CF6A]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#F7F7FA]">{m.name}</p>
                          <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/12 text-[10px] font-semibold uppercase text-[#A8A8B3]">
                            {getMethodKeyLabel(m.methodKey)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#D9A438]/15 border border-[#F4CF6A]/35 text-[10px] font-semibold capitalize text-[#F4CF6A]">
                            {m.accountType} · {m.supportedPaymentType}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="font-mono text-xs text-[#F4CF6A] font-semibold">
                            {m.accountNumber}
                          </p>
                          <button
                            type="button"
                            onClick={() => void copyAccount(m.id, m.accountNumber)}
                            aria-label={`Copy ${m.name} account number`}
                            className="text-[#A8A8B3] hover:text-[#F4CF6A]"
                          >
                            {copiedId === m.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="text-[10px] font-mono text-[#74747F]">
                            Order #{m.displayOrder}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMove(idx, -1)}
                        aria-label={`Move ${m.name} up`}
                        title="Move up"
                        className="w-7 h-7 rounded-lg glass-subtle flex items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] disabled:opacity-35"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedMethods.length - 1}
                        onClick={() => void handleMove(idx, 1)}
                        aria-label={`Move ${m.name} down`}
                        title="Move down"
                        className="w-7 h-7 rounded-lg glass-subtle flex items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] disabled:opacity-35"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void togglePaymentMethodAdmin(m.id).then(() =>
                            notify(
                              `${m.name} ${m.active ? 'disabled' : 'enabled'}.`,
                              'info',
                            ),
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          m.active
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            : 'border-white/15 text-[#A8A8B3]'
                        }`}
                      >
                        {m.active ? 'Active' : 'Disabled'}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        aria-label={`Edit ${m.name}`}
                        className="px-2.5 py-1 rounded-lg glass-subtle text-[11px] text-[#F7F7FA] hover:border-[#F4CF6A]/45 inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === m.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void deletePaymentMethodAdmin(m.id).then(() => {
                                notify(`Deleted ${m.name}.`, 'info');
                                if (editingId === m.id) resetForm();
                              });
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[11px] font-semibold text-rose-200"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] text-[#A8A8B3]"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(m.id)}
                          aria-label={`Delete ${m.name}`}
                          className="w-7 h-7 rounded-lg border border-rose-400/25 flex items-center justify-center text-rose-300 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {m.instructions && (
                    <p className="text-xs text-[#A8A8B3] leading-relaxed border-t border-white/[0.06] pt-2">
                      {m.instructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-8 text-center space-y-2">
              <CreditCard className="w-7 h-7 text-[#F4CF6A] mx-auto opacity-80" />
              <p className="text-sm font-semibold text-[#F7F7FA]">No payment methods configured yet</p>
              <p className="text-xs text-[#A8A8B3] max-w-md mx-auto">
                Add your active payment channels (bKash, Nagad, Rocket, or custom gateway) using the form so developers see live payment details when submitting campaigns.
              </p>
            </div>
          )}
        </div>

        {/* Add / Edit Payment Method Form */}
        <div className={embedded ? '' : 'lg:col-span-5'}>
          <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="text-base font-semibold text-[#F7F7FA]">
                {editingId ? 'Edit Payment Method' : 'Add Payment Method'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-[#A8A8B3] hover:text-[#F7F7FA] inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Edit</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label htmlFor="pm-name" className="text-[#A8A8B3]">Method Name *</label>
                <input
                  id="pm-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. bKash Merchant"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pm-key" className="text-[#A8A8B3]">Gateway Type *</label>
                <select
                  id="pm-key"
                  value={methodKeyChoice}
                  onChange={(e) => setMethodKeyChoice(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="bkash" className="bg-[#121216]">bKash</option>
                  <option value="nagad" className="bg-[#121216]">Nagad</option>
                  <option value="rocket" className="bg-[#121216]">Rocket</option>
                  <option value={CUSTOM_OPTION} className="bg-[#121216]">Custom Name...</option>
                </select>
                {methodKeyChoice === CUSTOM_OPTION && (
                  <input
                    id="pm-key-custom"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={customMethodKey}
                    onChange={(e) => setCustomMethodKey(e.target.value)}
                    placeholder="Type custom gateway name (e.g. Upay, Binance Pay)"
                    aria-label="Custom gateway name"
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs mt-1.5"
                  />
                )}
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label htmlFor="pm-acct" className="text-[#F4CF6A] font-medium">
                Account Number / Wallet ID *
              </label>
              <input
                id="pm-acct"
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Enter official receiving number or wallet ID"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label htmlFor="pm-acct-type" className="text-[#A8A8B3]">Account Type *</label>
                <select
                  id="pm-acct-type"
                  value={accountTypeChoice}
                  onChange={(e) => setAccountTypeChoice(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="personal" className="bg-[#121216]">Personal</option>
                  <option value="merchant" className="bg-[#121216]">Merchant</option>
                  <option value={CUSTOM_OPTION} className="bg-[#121216]">Custom Name...</option>
                </select>
                {accountTypeChoice === CUSTOM_OPTION && (
                  <input
                    id="pm-acct-type-custom"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={customAccountType}
                    onChange={(e) => setCustomAccountType(e.target.value)}
                    placeholder="e.g. Agent, Business"
                    aria-label="Custom account type name"
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs mt-1.5"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="pm-supported" className="text-[#A8A8B3]">Payment Action *</label>
                <input
                  id="pm-supported"
                  type="text"
                  required
                  value={supportedPaymentType}
                  onChange={(e) => setSupportedPaymentType(e.target.value)}
                  placeholder="Send Money / Payment"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pm-order" className="text-[#A8A8B3]">Display Order</label>
                <input
                  id="pm-order"
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label htmlFor="pm-logo" className="text-[#A8A8B3]">
                Gateway Logo URL (optional HTTPS)
              </label>
              <input
                id="pm-logo"
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://.../gateway-logo.png"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="space-y-1 text-xs">
              <label htmlFor="pm-instr" className="text-[#A8A8B3]">
                Payment Instructions for Developers
              </label>
              <textarea
                id="pm-instr"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Explain how developers should send payment, add reference, and copy Transaction ID..."
                className="glass-input w-full rounded-xl px-3 py-2 text-xs resize-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-[#D9A438] w-4 h-4"
              />
              <span>Active (visible to developers in Promotion Center)</span>
            </label>

            <div className="pt-2 border-t border-white/[0.08] flex justify-end gap-2">
              <button
                type="submit"
                disabled={saving}
                className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Payment Method'
                      : 'Add Payment Method'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
