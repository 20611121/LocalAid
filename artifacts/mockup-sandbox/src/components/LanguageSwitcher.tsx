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
      className="gap-1.5 text-muted-foreground hover:text-foreground w-full justify-start"
      title={t("common.language")}
    >
      <Globe className="h-4 w-4" />
      <span className="text-xs">{lang === "en" ? "नेपाली" : "English"}</span>
    </Button>
  );
}
