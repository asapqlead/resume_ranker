import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui Button with workspace variants
const buttonVariants = cva(
  "inline-flex shrink-0 justify-center items-center gap-2 rounded-[10px] text-sm font-semibold transition-colors disabled:opacity-55 disabled:pointer-events-none [&_svg]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-orange-800 shadow-sm",
        outline: "bg-white border border-stone-200 hover:bg-stone-50 shadow-xs",
        ghost: "text-stone-600 hover:bg-stone-100",
        destructive: "text-red-700 hover:bg-red-50",
      },
      size: {
        default: "px-4 h-11",
        sm: "px-3 h-11 sm:h-10",
        icon: "size-11",
        lg: "h-12 px-5 [&_svg]:size-[18px]",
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
