import { useTranslation } from "@/lib/i18n/context";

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
  const { t } = useTranslation();
  const sizes = {
    sm: { icon: 32, text: "text-base", gap: "gap-2.5" },
    md: { icon: 40, text: "text-xl", gap: "gap-3" },
    lg: { icon: 56, text: "text-3xl", gap: "gap-3.5" },
    xl: { icon: 80, text: "text-4xl", gap: "gap-4" },
  };

  const s = sizes[size];
  const textColor = inverted ? "text-white" : "text-[#0F172A] dark:text-[#E8EDE9]";
  const subtextColor = inverted ? "text-white/60" : "text-[#64748B] dark:text-gray-400";

  return (
    <div className={`flex items-center ${s.gap} ${containerClassName}`}>
      <img
        src="/icon.png"
        alt={t("brandLogo.alt")}
        className={`shrink-0 rounded-xl ${className}`}
        style={{ width: s.icon, height: s.icon, objectFit: "contain" }}
      />
      {showText && (
        <div className="flex flex-col">
          <span
            className={`font-extrabold tracking-tight ${s.text} ${textColor} leading-none`}
          >
            {t("brandLogo.alt")}
          </span>
          {(size === "lg" || size === "xl") && (
            <span className={`text-[11px] font-medium ${subtextColor} leading-tight mt-0.5`}>
              {t("brandLogo.subtitle")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function LogoIcon({ className = "", size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const { t } = useTranslation();
  const iconSizes = { sm: 24, md: 32, lg: 40 };
  const s = iconSizes[size];
  return (
    <img
      src="/icon.png"
      alt={t("brandLogo.alt")}
      className={`shrink-0 rounded-lg ${className}`}
      style={{ width: s, height: s, objectFit: "contain" }}
    />
  );
}
