import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-input border border-input bg-white px-4 py-3 text-base text-foreground transition-all duration-200 outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:border-brand disabled:cursor-not-allowed disabled:opacity-40 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
