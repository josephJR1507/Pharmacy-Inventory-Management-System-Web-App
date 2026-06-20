"use client";

export function AnimatedLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative w-10 h-10 flex items-center justify-center">
        {/* Outer glow ring — slow pulse */}
        <div className="absolute inset-0 rounded-2xl bg-white/10 animate-[pulse-glow_3s_ease-in-out_infinite]" />

        {/* Capsule body */}
        <div className="relative w-9 h-9 rounded-[12px] bg-gradient-to-br from-white/25 to-white/8 backdrop-blur-sm border border-white/15 flex items-center justify-center overflow-hidden">
          {/* Animated pill inside */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="w-5 h-5 animate-[pill-float_4s_ease-in-out_infinite]"
          >
            {/* Pill shape — two-tone capsule */}
            <path
              d="M10.5 20.5l10-10a4.95 4.95 0 10-7-7l-10 10a4.95 4.95 0 107 7z"
              fill="rgba(255,255,255,0.9)"
              stroke="rgba(255,255,255,0.4)"
              strokeWidth="0.5"
            />
            {/* Divider line */}
            <path
              d="M8.5 8.5l7 7"
              stroke="rgba(62,122,116,0.5)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Top half tint */}
            <path
              d="M10.5 20.5l10-10a4.95 4.95 0 00-7-7l-3 3 7 7-7 7z"
              fill="rgba(155,200,230,0.3)"
            />
          </svg>

          {/* Subtle shine sweep */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-[shine_5s_ease-in-out_infinite] -skew-x-12" />
        </div>
      </div>

      {!collapsed && (
        <div className="flex flex-col">
          <span className="font-semibold text-white text-[15px] tracking-tight leading-tight">
            Woodwards
          </span>
          <span className="text-[11px] text-white/50 font-medium tracking-wide uppercase">
            Pharmacy
          </span>
        </div>
      )}
    </div>
  );
}
