import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { useSound } from "@/components/sound-provider"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[0.95rem] font-semibold disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 select-none",
  {
    variants: {
      variant: {
        default: "btn-press bg-primary text-primary-foreground",
        destructive: "btn-press bg-destructive text-destructive-foreground",
        outline: "btn-press bg-card text-foreground",
        secondary: "btn-press bg-cobalt text-accent-foreground",
        ghost: "text-foreground hover:bg-ink/[0.06] active:bg-ink/10 transition-colors",
        link: "text-cobalt underline decoration-2 underline-offset-4 hover:decoration-pink",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 px-3 text-sm",
        lg: "h-12 px-7 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, onPointerDown, ...props }, ref) => {
    const { triggerHaptic } = useSound()
    const Comp = asChild ? Slot : "button"

    const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
      triggerHaptic('light')
      onPointerDown?.(e)
    }

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        onPointerDown={handlePointerDown}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
