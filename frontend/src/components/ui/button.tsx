import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui Button with workspace variants
const buttonVariants = cva(
  "inline-flex shrink-0 justify-center items-center gap-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-55 disabled:pointer-events-none [&_svg]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-indigo-700 shadow-sm",
        outline: "bg-white border border-slate-200 hover:bg-slate-50 shadow-xs",
        ghost: "text-slate-600 hover:bg-slate-100",
        destructive: "text-red-700 hover:bg-red-50",
      },
      size: {
        default: "px-4 h-10",
        sm: "px-3 h-9",
        icon: "size-9",
        lg: "h-12 px-5 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
