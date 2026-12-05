import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-input border border-white/[0.08] bg-white/[0.04] px-4 text-base text-foreground transition-all duration-200 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-accent-warm/20 focus-visible:border-accent-warm/30 focus-visible:bg-white/[0.06] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
