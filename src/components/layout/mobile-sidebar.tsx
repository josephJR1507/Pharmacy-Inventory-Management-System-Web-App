"use client";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AnimatedLogo } from "./animated-logo";
import { NavMenu } from "./nav-menu";

export function MobileSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="left" className="w-[270px] gap-0 border-r border-surface-border bg-white p-0">
        <SheetHeader className="flex h-16 justify-center border-b border-surface-border px-5">
          <SheetTitle>
            <AnimatedLogo />
          </SheetTitle>
        </SheetHeader>
        <NavMenu onNavigate={onClose} />
      </SheetContent>
    </Sheet>
  );
}
