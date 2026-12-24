import React, { useState } from 'react';
import {
  ChevronLeft,
  Eye,
  GraduationCap,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { UserRole } from '../../types/university';
import { formatShamsiToday } from '../../lib/shamsi';

export interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

const ROLE_TITLES: Record<UserRole, string> = {
  [UserRole.ADMIN]: 'پنل مدیریت آموزش',
  [UserRole.PROFESSOR]: 'پنل اساتید',
  [UserRole.STUDENT]: 'پنل دانشجو',
  [UserRole.PENDING]: 'در انتظار تایید',
};

export function AppShell({
  brandRole,
  userDisplayName,
  userSubtitle,
  navItems,
  activeKey,
  onSelectNav,
  pageTitle,
  onSignOut,
  isRealAdmin,
  previewRole,
  onChangePreviewRole,
  headerAction,
  children,
}: {
  brandRole: UserRole;
  userDisplayName: string;
  userSubtitle: string;
  navItems: NavItem[];
  activeKey: string;
  onSelectNav: (key: string) => void;
  pageTitle: string;
  onSignOut: () => void;
  isRealAdmin?: boolean;
  previewRole?: UserRole;
  onChangePreviewRole?: (role: UserRole) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-l border-[#E2E8F0]">
      <div className="px-6 h-16 flex items-center justify-between border-b border-[#E2E8F0] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <span className="text-base font-bold text-[#0F172A] whitespace-nowrap truncate">
            آکادمیا
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-[#64748B] hover:text-[#0F172A]"
          aria-label="بستن منو"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-4 flex-1 overflow-y-auto">
        <div className="px-3 mb-3 text-[11px] font-medium text-[#64748B]">
          {ROLE_TITLES[brandRole]}
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = item.key === activeKey;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelectNav(item.key);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1E3A5F]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className={active ? 'text-[#2563EB]' : 'text-[#64748B]'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="text-xs font-semibold text-[#DC2626] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#E2E8F0] shrink-0 space-y-3">
        <div className="px-2">
          <div className="text-sm font-semibold text-[#0F172A] truncate">
            {userDisplayName}
          </div>
          <div className="text-xs text-[#64748B] truncate mt-0.5">
            {userSubtitle}
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg hover:text-[#DC2626] hover:border-red-200 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          خروج از حساب کاربری
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop fixed right sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-[260px] h-full shadow-xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -mr-2 text-[#475569] hover:text-[#0F172A] shrink-0"
              aria-label="باز کردن منو"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="text-[#64748B] whitespace-nowrap hidden sm:inline">
                {ROLE_TITLES[brandRole]}
              </span>
              <ChevronLeft className="w-4 h-4 text-[#CBD5E1] hidden sm:inline shrink-0" />
              <h1 className="font-semibold text-[#0F172A] truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden xl:inline text-xs text-[#64748B] whitespace-nowrap">
              {formatShamsiToday()}
            </span>
            {isRealAdmin && onChangePreviewRole && previewRole && (
              <div className="hidden md:flex items-center gap-1.5 text-xs text-[#475569] bg-[#F1F5F9] px-2.5 py-1.5 rounded-lg">
                <Eye className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                <select
                  value={previewRole}
                  onChange={(e) => onChangePreviewRole(e.target.value as UserRole)}
                  className="bg-transparent text-xs font-medium text-[#0F172A] focus:outline-none cursor-pointer"
                  aria-label="تغییر نمای پنل"
                >
                  <option value={UserRole.ADMIN}>نمای مدیر آموزش</option>
                  <option value={UserRole.PROFESSOR}>نمای تست استاد</option>
                  <option value={UserRole.STUDENT}>نمای تست دانشجو</option>
                </select>
              </div>
            )}
            {headerAction}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
