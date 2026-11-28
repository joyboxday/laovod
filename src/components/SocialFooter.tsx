import React from 'react';
import { MessageCircle, ExternalLink } from 'lucide-react';
import { ZH } from '../i18n/zhCN';

export const SocialFooter: React.FC = () => {
  return (
    <footer className="border-t border-white/12 bg-white/[0.03] py-8 backdrop-blur-xl">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="glass-card mb-6 flex flex-col items-center justify-between gap-4 rounded-2xl p-6 sm:flex-row">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#25D366] to-[#128C7E] text-white shadow-[0_0_24px_rgba(37,211,102,0.6)] animate-pulse">
              <MessageCircle className="h-6 w-6 fill-current" aria-hidden="true" />
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#FF1860] animate-ping" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                联系官方客服与商务合作
              </h3>
              <p className="mt-0.5 text-xs text-slate-300 font-mono-tabular">
                WhatsApp ID: <span className="text-[#FF8AB4] font-semibold">joybox</span> · 7×24小时在线为您服务
              </p>
            </div>
          </div>

          <a
            href="https://wa.me/joybox"
            target="_blank"
            rel="noopener noreferrer"
            className="neon-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold shadow-[0_0_25px_rgba(37,211,102,0.5)] transition-transform duration-200 hover:scale-105 cursor-pointer whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4 fill-current text-white" aria-hidden="true" />
            <span>立即咨询 WhatsApp</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
          </a>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>{ZH.footer.tagline}</p>
          <p>{ZH.footer.sourceNote}</p>
        </div>
      </div>
    </footer>
  );
};
