import { useState, type FormEvent } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { REPORT_TYPES } from '../../config/security';
import type { AppListing } from '../../types/app';
import type { ReportType } from '../../types/moderation';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';

interface ReportModalProps {
  app: AppListing;
  open: boolean;
  onClose: () => void;
}

export function ReportModal({ app, open, onClose }: ReportModalProps) {
  const { submitReport } = useStore();
  const { notify } = useToast();
  const [type, setType] = useState<ReportType>('broken_link');
  const [details, setDetails] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = submitReport(app, type, details, evidenceUrl);
    if (!result.ok) {
      setError(result.error || 'Could not submit report.');
      return;
    }
    setError(null);
    setDetails('');
    setEvidenceUrl('');
    notify(`Report submitted for ${app.name}. Our team will review it.`, 'success');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="glass-panel rounded-2xl w-full max-w-lg p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#DFC27D] shrink-0" />
            <div>
              <h2 id="report-modal-title" className="text-lg font-semibold text-[#F5F5F7]">
                Report {app.name}
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Flag broken links, unauthorized mirrors, or copyright concerns.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="text-[#71717A] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-reason" className="block text-xs font-medium text-[#A1A1AA]">
              Issue category
            </label>
            <select
              id="report-reason"
              value={type}
              onChange={(e) => setType(e.target.value as ReportType)}
              className="glass-input w-full rounded-lg px-3 py-2.5 text-sm"
            >
              {REPORT_TYPES.map((item) => (
                <option key={item.value} value={item.value} className="bg-[#0B0B0F] text-white">
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-details" className="block text-xs font-medium text-[#A1A1AA]">
              Describe what happened
            </label>
            <textarea
              id="report-details"
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Include details such as HTTP error, wrong version, or copyright proof..."
              className="glass-input w-full rounded-lg px-3 py-2.5 text-sm resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-evidence" className="block text-xs font-medium text-[#A1A1AA]">
              Supporting HTTPS link (optional)
            </label>
            <input
              id="report-evidence"
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://..."
              className="glass-input w-full rounded-lg px-3 py-2.5 text-sm"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg gold-button">
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
