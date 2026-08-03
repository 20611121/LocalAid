import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { I18nContext } from "@/lib/i18n/context";
import type { I18nContextType } from "@/lib/i18n/context";

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  static contextType = I18nContext;
  declare context: I18nContextType;

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      const { t } = this.context;
      return (
        <Card className="border-border bg-card m-4 rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06)] overflow-hidden">
          <CardHeader className="pb-2 pt-6 px-6">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-secondary/10">
                <ShieldAlert className="h-8 w-8 text-primary" />
              </div>
              <CardTitle className="text-lg font-semibold text-foreground tracking-tight">
                {t("errorBoundary.title")}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-6 pb-6 text-center space-y-4">
            <p className="text-sm text-muted-foreground font-medium max-w-md mx-auto">
              {this.state.error?.message || t("errorBoundary.message")}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="gap-2 rounded-xl border-border bg-card text-foreground font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:bg-muted hover:border-primary/30 hover:text-primary transition-all duration-200"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                this.props.onReset?.();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              {t("errorBoundary.retry")}
            </Button>
          </CardContent>
        </Card>
      );
    }
    return this.props.children;
  }
}
