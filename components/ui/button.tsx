import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva("cs-btn", {
  variants: {
    variant: {
      default: "cs-btn-primary",
      outline: "cs-btn-secondary",
      secondary: "cs-btn-secondary",
      ghost: "cs-btn-ghost",
      destructive: "cs-btn-danger",
      link: "cs-link",
    },
    size: {
      default: "",
      xs: "cs-btn-sm",
      sm: "cs-btn-sm",
      lg: "cs-btn-lg",
      icon: "cs-btn-icon",
      "icon-xs": "cs-btn-icon cs-btn-sm",
      "icon-sm": "cs-btn-icon cs-btn-sm",
      "icon-lg": "cs-btn-icon cs-btn-lg",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
})

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(
        variant === "link" ? "cs-link" : buttonVariants({ variant, size }),
        className,
      )}
      {...props}
    />
  )
}

export { Button, buttonVariants }
