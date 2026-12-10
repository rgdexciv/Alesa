import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `solid` for the one main action in a group, `outline` for the rest. */
  variant?: "solid" | "outline";
  icon?: ReactNode;
}

export function Button({
  variant = "outline",
  icon,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const look =
    variant === "solid" ? "bg-ink text-bg" : "bg-bg text-ink active:bg-surface";
  return (
    <button
      type={type}
      className={`flex min-h-14 items-center justify-center gap-2 rounded-md border-2 border-line px-4 text-control font-bold transition-transform duration-100 active:scale-[0.97] disabled:border-line-soft disabled:bg-surface disabled:text-ink-2 disabled:active:scale-100 ${look} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
