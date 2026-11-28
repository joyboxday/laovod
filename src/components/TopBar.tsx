import React from 'react';
import { User } from 'lucide-react';
import { ZH } from '../i18n/zhCN';
import type { UserProfile } from '../types/vod';

export type NavSection = 'explore' | 'movies' | 'series' | 'anime' | 'library';

interface TopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  user,
  onOpenAuth,
}) => {
  const navItems: Array<{ id: NavSection; label: string }> = [
    { id: 'explore', label: ZH.nav.explore },
    { id: 'movies', label: ZH.nav.movies },
    { id: 'series', label: ZH.nav.series },
    { id: 'anime', label: ZH.nav.anime },
    { id: 'library', label: ZH.nav.library },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/15 bg-white/[0.04] backdrop-blur-2xl shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('explore')}
          className="font-display text-xl font-bold tracking-tight text-white transition-all duration-200 hover:scale-[1.03] hover:text-[#FF8AB4] hover:drop-shadow-[0_0_16px_rgba(255,30,104,0.9)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D88] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {ZH.brand}
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="主导航"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative py-1 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D88] whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#FF78A8] drop-shadow-[0_0_12px_rgba(255,30,104,0.9)]'
                    : 'text-rose-100/80 hover:text-[#FF9AC0] hover:drop-shadow-[0_0_10px_rgba(255,30,104,0.65)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2.5px] bg-[#FF246A] shadow-[0_0_14px_rgba(255,36,106,1)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary neon account action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className="neon-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="max-w-[110px] truncate">
              {user ? user.username : `${ZH.auth.signIn} / ${ZH.auth.signUp}`}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile compact secondary nav row */}
      <nav
        aria-label="移动端导航"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-white/10 px-4 py-2 text-xs font-medium cinema-scroll"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`py-1 transition-all duration-150 hover:scale-105 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'text-[#FF5992] font-semibold' : 'text-rose-100/80 hover:text-[#FF8AB4]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
