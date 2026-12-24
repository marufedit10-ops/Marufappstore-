import { Link } from 'react-router-dom';
import { Bell, X, ShieldCheck, Megaphone, Sparkles } from 'lucide-react';
import type { PlatformNotification } from '../../types/moderation';
import { formatRelativeDate } from '../../utils/catalog';
import { toSafeInternalPath } from '../../utils/urlValidator';

interface NotificationSheetProps {
  open: boolean;
  onClose: () => void;
  notifications: PlatformNotification[];
}

export function NotificationSheet({ open, onClose, notifications }: NotificationSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end p-3 sm:p-5 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-2xl w-full max-w-sm mt-12 p-5 space-y-4 max-h-[78vh] overflow-y-auto page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#C9A962]" />
            <h2 className="text-sm font-semibold text-[#F5F5F7]">Notifications</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="text-[#71717A] hover:text-[#F5F5F7] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {notifications.length > 0 ? (
          <div className="space-y-3">
            {notifications.map((item) => {
              const safePath = toSafeInternalPath(item.linkPath);
              const Icon =
                item.category === 'security'
                  ? ShieldCheck
                  : item.category === 'release'
                    ? Sparkles
                    : Megaphone;
              return (
                <div
                  key={item.id}
                  className="rounded-xl p-3.5 glass-subtle space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-[#C9A962] shrink-0" />
                      <p className="text-xs font-semibold text-[#F5F5F7] truncate">{item.title}</p>
                    </div>
                    <span className="text-[10px] text-[#71717A] whitespace-nowrap shrink-0">
                      {formatRelativeDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.body}</p>
                  {safePath && (
                    <Link
                      to={safePath}
                      onClick={onClose}
                      className="inline-block text-[11px] font-medium text-[#DFC27D] hover:underline pt-0.5"
                    >
                      Learn more
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[#A1A1AA] py-6 text-center">
            No announcements or release alerts right now.
          </p>
        )}
      </div>
    </div>
  );
}
