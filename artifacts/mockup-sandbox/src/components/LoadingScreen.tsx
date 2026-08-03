import { BrandLogo } from "./BrandLogo";
import { useTranslation } from "@/lib/i18n/context";

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message }: LoadingScreenProps) {
  const { t } = useTranslation();
  const displayMessage = message || t("loading.message");
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background dark:bg-[#0F1513] gap-8">
      <BrandLogo size="lg" />
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center">
          <div className="absolute h-12 w-12 rounded-full bg-primary/10 animate-ping" />
          <div className="relative h-10 w-10 rounded-full border-[3px] border-primary/15 border-t-primary animate-spin" />
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
          <div className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
          <div className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
        </div>
        <p className="text-sm font-medium text-muted-foreground dark:text-gray-400 tracking-wide">{displayMessage}</p>
      </div>
    </div>
  );
}
