"use client";

export function AnimatedLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative w-10 h-10 flex items-center justify-center">
        <div className="absolute inset-0 rounded-2xl bg-accent-warm/10 animate-[pulse-glow_3s_ease-in-out_infinite]" />
        <div className="relative w-9 h-9 rounded-2xl bg-gradient-to-br from-accent-warm/20 to-accent-amber/10 border border-accent-warm/15 flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 animate-[pill-float_4s_ease-in-out_infinite]">
            <path d="M10.5 20.5l10-10a4.95 4.95 0 10-7-7l-10 10a4.95 4.95 0 107 7z" fill="rgba(232,134,74,0.9)" stroke="rgba(232,134,74,0.4)" strokeWidth="0.5" />
            <path d="M8.5 8.5l7 7" stroke="rgba(26,18,16,0.5)" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M10.5 20.5l10-10a4.95 4.95 0 00-7-7l-3 3 7 7-7 7z" fill="rgba(212,147,92,0.3)" />
          </svg>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-[shine_5s_ease-in-out_infinite] -skew-x-12" />
        </div>
      </div>
      {!collapsed && (
        <div className="flex flex-col">
          <span className="font-semibold text-foreground text-[15px] tracking-tight leading-tight">Woodwards</span>
          <span className="text-[11px] text-accent-warm/60 font-medium tracking-wide uppercase">Pharmacy</span>
        </div>
      )}
    </div>
  );
}
