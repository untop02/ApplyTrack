import { avatarTint, cn, initials } from "@/lib/utils";

const SIZES = {
  sm: "size-7 rounded-lg text-[10px]",
  md: "size-9 rounded-[10px] text-xs",
  lg: "size-12 rounded-xl text-sm",
  xl: "size-14 rounded-2xl text-base",
};

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center font-semibold tracking-tight",
        SIZES[size],
        avatarTint(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
