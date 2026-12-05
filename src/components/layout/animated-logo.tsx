export function AnimatedLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand">
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
          <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#FFFFFF" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col">
          <span className="text-base font-bold leading-tight text-foreground">Woodwards</span>
          <span className="text-xs font-bold uppercase tracking-wide text-brand">Pharmacy</span>
        </div>
      )}
    </div>
  );
}
