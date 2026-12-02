import * as React from "react"

import { cn } from "@/lib/utils"

// The default padding steps up at sm and md, and tailwind-merge only drops a default at the same
// breakpoint, so a page's own `p-6` used to lose to `md:pt-0` (no top padding from 768px up).
// Carrying the page's own padding up to sm and md lets it win at every width.
const PADDING = /^(sm:|md:)?(p[xytblr]?-\S+)$/
const carryPadding = (className?: string) => {
  if (!className) return className
  const own: Record<string, string[]> = { "": [], "sm:": [], "md:": [] }
  for (const c of className.split(/\s+/)) {
    const m = PADDING.exec(c)
    if (m) own[m[1] ?? ""].push(m[2])
  }
  const sm = own["sm:"].length ? own["sm:"] : own[""]
  const carried = [
    ...(own["sm:"].length ? [] : own[""].map((c) => `sm:${c}`)),
    ...(own["md:"].length ? [] : sm.map((c) => `md:${c}`)),
  ]
  return carried.length ? `${carried.join(" ")} ${className}` : className
}

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-lg border bg-card text-card-foreground shadow-sm",
      className
    )}
    {...props}
  />
))
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-3 sm:p-4 md:p-6", carryPadding(className))}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-2xl font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-3 pt-0 sm:p-4 sm:pt-0 md:p-6 md:pt-0", carryPadding(className))} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-3 pt-0 sm:p-4 sm:pt-0 md:p-6 md:pt-0", carryPadding(className))}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
