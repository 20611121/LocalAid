import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/context";

interface Props {
  message?: string;
  onRetry?: () => void;
}

export function ApiConnectionError({ message, onRetry }: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center px-4">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/20 dark:to-red-950/10 border border-red-100 dark:border-red-950/50">
        <WifiOff className="h-7 w-7 text-red-400" />
      </div>
      <h3 className="text-base font-semibold text-foreground mb-1.5 tracking-tight">
        {t("apiConnectionError.title")}
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-6 font-medium leading-relaxed">
        {message || t("apiConnectionError.message")}
      </p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="gap-2 rounded-xl border-border bg-card text-foreground font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:bg-primary hover:text-white hover:border-primary hover:shadow-[0_4px_12px_rgba(11,107,74,0.3)] transition-all duration-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t("apiConnectionError.retry")}
        </Button>
      )}
    </div>
  );
}
