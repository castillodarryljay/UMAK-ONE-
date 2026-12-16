import React from 'react';
import { CaretRight, Checks } from '@phosphor-icons/react';
import type { AppNotification } from '../data/news';
import { BottomSheet } from './BottomSheet';
import { HeronMascot } from './HeronMascot';

interface NotificationSheetProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

export const NotificationSheet: React.FC<NotificationSheetProps> = ({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Notification Center"
      subtitle={unreadCount > 0 ? `${unreadCount} unread alert${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
    >
      <div className="space-y-3">
        {unreadCount > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition cursor-pointer"
            >
              <Checks className="h-4 w-4" weight="bold" aria-hidden="true" />
              Mark all read
            </button>
          </div>
        )}

        {notifications.length === 0 ? (
          <div className="py-8 text-center">
            <HeronMascot
              pose="listening-headphones-notes"
              decorative
              className="mx-auto h-28 w-28"
            />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              No campus alerts right now
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {notifications.map((notif) => (
              <li key={notif.id}>
                <button
                  type="button"
                  onClick={() => onSelectNotification(notif)}
                  className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-4 text-left transition active:scale-[0.98] cursor-pointer ${
                    notif.unread
                      ? 'bg-blue-50/70 dark:bg-blue-500/12 border-blue-200/80 dark:border-blue-400/25'
                      : 'bg-slate-50/70 dark:bg-white/5 border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {notif.title}
                      </p>
                      {notif.unread && (
                        <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#FACC15]">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {notif.body}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                      {notif.timeAgo}
                    </p>
                  </div>
                  <CaretRight className="h-4 w-4 shrink-0 text-slate-400 mt-1" weight="bold" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BottomSheet>
  );
};
