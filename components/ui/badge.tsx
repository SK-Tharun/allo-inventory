import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "green" | "yellow" | "red" | "blue" | "gray" | "indigo";
}

const styles = {
  green:  "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  yellow: "bg-amber-50 text-amber-700 ring-amber-600/20",
  red:    "bg-rose-50 text-rose-700 ring-rose-600/20",
  blue:   "bg-blue-50 text-blue-700 ring-blue-600/20",
  gray:   "bg-gray-100 text-gray-600 ring-gray-500/20",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
};

export function Badge({ variant = "gray", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
