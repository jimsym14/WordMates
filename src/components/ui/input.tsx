import * as React from "react"

import { cn } from "@/lib/utils"

import { useSound } from "@/components/sound-provider"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const { playSound } = useSound()
    
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-lg border-[1.5px] border-ink bg-card px-3 py-2 text-base text-foreground shadow-[inset_2px_2px_0_hsl(var(--ink)/0.08)] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-ink-soft/70 focus-visible:outline-none focus-visible:border-cobalt focus-visible:shadow-[0_0_0_3px_hsl(var(--cobalt)/0.25)] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        onInput={(e) => {
          playSound('tap');
          props.onInput?.(e);
        }}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
