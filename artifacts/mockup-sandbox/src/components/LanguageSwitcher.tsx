import { useTranslation } from "../lib/i18n/context";
import { Button } from "./ui/button";
import { Globe } from "lucide-react";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useTranslation();

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => setLang(lang === "en" ? "ne" : "en")}
      className="gap-2 text-muted-foreground hover:text-foreground hover:bg-muted w-full justify-start rounded-xl px-3 py-2 font-medium transition-all duration-150"
      title={t("common.language")}
    >
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 shrink-0">
        <Globe className="h-3.5 w-3.5 text-primary" />
      </div>
      <span className="text-xs font-semibold">{lang === "en" ? t("common.nepali") : t("common.english")}</span>
    </Button>
  );
}
