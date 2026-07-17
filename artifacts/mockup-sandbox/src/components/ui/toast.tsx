import * as React from "react";
import { cva } from "class-variance-authority";
import { CheckCircle, XCircle, AlertTriangle, Info, X } from "lucide-react";

import { cn } from "@/lib/utils";

const TOAST_LIMIT = 3;
const TOAST_DISMISS_DELAY = 3000;

type ToastType = "success" | "error" | "info" | "warning";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toasts: Toast[];
  addToast: (message: string, type: ToastType) => void;
  removeToast: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | undefined>(
  undefined,
);

const toastVariants = cva(
  "group pointer-events-auto relative flex w-full items-center gap-3 overflow-hidden rounded-md border p-4 pr-8 shadow-lg transition-all data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-right-full",
  {
    variants: {
      type: {
        success:
          "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
        error:
          "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
        warning:
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
        info: "border-border bg-background text-foreground",
      },
    },
    defaultVariants: {
      type: "info",
    },
  },
);

const iconMap: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />,
  error: <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />,
  info: <Info className="h-4 w-4 shrink-0 text-muted-foreground" />,
};

interface ToastItemProps {
  toast: Toast;
  onDismiss: (id: string) => void;
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  return (
    <div
      data-state="open"
      className={cn(toastVariants({ type: toast.type }))}
    >
      {iconMap[toast.type]}
      <p className="text-sm font-medium">{toast.message}</p>
      <button
        onClick={() => onDismiss(toast.id)}
        className="absolute right-2 top-2 rounded-md p-1 text-foreground/50 opacity-0 transition-opacity hover:text-foreground focus:opacity-100 focus:outline-none focus:ring-2 group-hover:opacity-100"
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </button>
    </div>
  );
}

interface ToastViewportProps {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}

function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  return (
    <div className="fixed top-0 right-0 z-[100] flex max-h-screen w-full flex-col p-4 sm:max-w-[420px]">
      <div className="flex flex-col gap-2">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
        ))}
      </div>
    </div>
  );
}

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  const removeToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = React.useCallback(
    (message: string, type: ToastType) => {
      const id = Math.random().toString(36).slice(2, 9);
      setToasts((prev) => {
        const next = [...prev, { id, message, type }];
        if (next.length > TOAST_LIMIT) {
          return next.slice(next.length - TOAST_LIMIT);
        }
        return next;
      });

      setTimeout(() => {
        removeToast(id);
      }, TOAST_DISMISS_DELAY);
    },
    [removeToast],
  );

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
}

function useToastContext() {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error("useToastContext must be used within a ToastProvider");
  }
  return context;
}

function toast(message: string, type: ToastType = "info") {
  const event = new CustomEvent("toast", { detail: { message, type } });
  window.dispatchEvent(event);
}

toast.success = (message: string) => toast(message, "success");
toast.error = (message: string) => toast(message, "error");
toast.info = (message: string) => toast(message, "info");
toast.warning = (message: string) => toast(message, "warning");

function ToastListener() {
  const { addToast } = useToastContext();

  React.useEffect(() => {
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent;
      addToast(customEvent.detail.message, customEvent.detail.type);
    };
    window.addEventListener("toast", handler);
    return () => window.removeEventListener("toast", handler);
  }, [addToast]);

  return null;
}

function ToastContainer({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <ToastListener />
      {children}
    </ToastProvider>
  );
}

export {
  type ToastType,
  type Toast,
  ToastProvider,
  ToastViewport,
  ToastItem,
  ToastContainer,
  useToastContext,
  toast,
};
