import { AnimatedLogo } from "./animated-logo";
import { NavMenu } from "./nav-menu";

export function Sidebar() {
  return (
    <aside className="hidden lg:flex lg:w-[256px] lg:flex-col border-r border-surface-border bg-white">
      <div className="flex h-16 items-center border-b border-surface-border px-5">
        <AnimatedLogo />
      </div>
      <NavMenu />
    </aside>
  );
}
