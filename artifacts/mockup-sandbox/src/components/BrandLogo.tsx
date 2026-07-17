interface BrandLogoProps {
  className?: string;
  containerClassName?: string;
  size?: "sm" | "md" | "lg" | "xl";
  inverted?: boolean;
  showText?: boolean;
}

export function BrandLogo({
  className = "",
  containerClassName = "",
  size = "md",
  inverted = false,
  showText = true,
}: BrandLogoProps) {
  const sizes = {
    sm: { icon: "h-8 w-8", text: "text-base", gap: "gap-2" },
    md: { icon: "h-10 w-10", text: "text-xl", gap: "gap-2.5" },
    lg: { icon: "h-14 w-14", text: "text-3xl", gap: "gap-3" },
    xl: { icon: "h-20 w-20", text: "text-4xl", gap: "gap-3" },
  };

  const s = sizes[size];
  const textColor = inverted ? "text-white" : "text-foreground";
  const subtextColor = inverted ? "text-white/70" : "text-muted-foreground";

  return (
    <div className={`flex items-center ${s.gap} ${containerClassName}`}>
      <img
        src="/icon.png"
        alt="LocalAid Logo"
        className={`${s.icon} rounded-full object-cover shrink-0 ${className}`}
      />
      {showText && (
        <div className="flex flex-col">
          <span className={`font-bold tracking-tight ${s.text} ${textColor} leading-tight`}>
            LocalAid
          </span>
          {size === "lg" || size === "xl" ? (
            <span className={`text-xs ${subtextColor} leading-tight`}>
              Community-Centric Social Support
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function LogoIcon({ className = "", size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const iconSizes = { sm: "h-6 w-6", md: "h-8 w-8", lg: "h-10 w-10" };
  return (
    <img
      src="/icon.png"
      alt="LocalAid"
      className={`${iconSizes[size]} rounded-full object-cover ${className}`}
    />
  );
}
