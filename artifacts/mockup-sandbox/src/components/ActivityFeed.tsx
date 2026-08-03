import { useEffect, useState, useCallback, useRef } from "react";
import {
  CheckCircle,
  Edit3,
  PlusCircle,
  UserPlus,
  Megaphone,
  CheckSquare,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { request, getDashboard, type AidRequest } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";

type ActivityType =
  | "task_created"
  | "task_updated"
  | "task_completed"
  | "user_created"
  | "campaign_published"
  | "request_resolved";

interface ActivityItem {
  id: string;
  type: ActivityType;
  description: string;
  timestamp: string;
  navigateSection?: string;
  navigateParams?: Record<string, string>;
}

interface ActivityFeedProps {
  onNavigate?: (section: string, params?: Record<string, string>) => void;
}

const ACTIVITY_CONFIG: Record<
  ActivityType,
  { icon: typeof CheckCircle; dotColor: string; iconColor: string; bgColor: string; avatar: string }
> = {
  task_created: {
    icon: PlusCircle,
    dotColor: "bg-[#0B6B4A]",
    iconColor: "text-[#0B6B4A] dark:text-emerald-400",
    bgColor: "bg-[#0B6B4A]/10",
    avatar: "TC",
  },
  task_updated: {
    icon: Edit3,
    dotColor: "bg-[#F59E0B]",
    iconColor: "text-[#F59E0B] dark:text-amber-400",
    bgColor: "bg-[#F59E0B]/10",
    avatar: "TU",
  },
  task_completed: {
    icon: CheckCircle,
    dotColor: "bg-[#0B6B4A]",
    iconColor: "text-[#0B6B4A] dark:text-emerald-400",
    bgColor: "bg-[#0B6B4A]/10",
    avatar: "TK",
  },
  user_created: {
    icon: UserPlus,
    dotColor: "bg-[#F58A2A]",
    iconColor: "text-[#F58A2A] dark:text-orange-400",
    bgColor: "bg-[#F58A2A]/10",
    avatar: "UC",
  },
  campaign_published: {
    icon: Megaphone,
    dotColor: "bg-[#0B6B4A]",
    iconColor: "text-[#0B6B4A] dark:text-emerald-400",
    bgColor: "bg-[#0B6B4A]/10",
    avatar: "CP",
  },
  request_resolved: {
    icon: CheckSquare,
    dotColor: "bg-[#0B6B4A]",
    iconColor: "text-[#0B6B4A] dark:text-emerald-400",
    bgColor: "bg-[#0B6B4A]/10",
    avatar: "RS",
  },
};

function getRelativeTime(timestamp: string, t: (key: string, params?: Record<string, string | number>) => string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diff = Math.max(0, now - then);
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return t("activity.justNow");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t("activity.minutesAgo", { minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("activity.hoursAgo", { hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("activity.daysAgo", { days });
  return new Date(timestamp).toLocaleDateString();
}

function mapRequestToActivity(req: AidRequest): ActivityItem {
  const status = req.status?.toLowerCase();
  let type: ActivityType = "task_updated";
  if (status === "resolved" || status === "completed") {
    type = "request_resolved";
  } else if (status === "pending") {
    type = "task_created";
  }

  const volunteer =
    req.assignedVolunteerId && status !== "pending"
      ? ` by ${req.assignedVolunteerId}`
      : "";

  return {
    id: req.id,
    type,
    description: `Request "${req.title}" was ${status}${volunteer}`,
    timestamp: req.createdAt || new Date().toISOString(),
    navigateSection: "requests",
    navigateParams: { id: req.id },
  };
}

export default function ActivityFeed({ onNavigate }: ActivityFeedProps) {
  const { t } = useTranslation();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);

  const fetchActivities = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      let items: ActivityItem[];
      try {
        const res = await request<ActivityItem[]>("/activity-feed");
        items = (res || []).slice(0, 20);
      } catch {
        // Endpoint doesn't exist yet — build from dashboard data
        const dashboard = await getDashboard();
        items = (dashboard.recentRequests || [])
          .slice(0, 20)
          .map(mapRequestToActivity)
          .sort(
            (a, b) =>
              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
          );
      }

      setActivities(items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("activity.loadError"),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities();
    intervalRef.current = setInterval(() => fetchActivities(true), 30_000);
    return () => clearInterval(intervalRef.current);
  }, [fetchActivities]);

  const handleItemClick = (item: ActivityItem) => {
    if (onNavigate && item.navigateSection) {
      onNavigate(item.navigateSection, item.navigateParams);
    }
  };

  return (
    <Card className="overflow-hidden border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06)]">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 pt-5 px-5">
        <CardTitle className="text-[15px] font-semibold text-[#0F172A] dark:text-[#E8EDE9] tracking-tight">
          {t("activity.recentActivity")}
        </CardTitle>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-gray-400">
            <span
              className={cn(
                "h-2 w-2 rounded-full bg-[#0B6B4A] dark:bg-emerald-400 shadow-[0_0_6px_rgba(11,107,74,0.5)]",
                refreshing && "animate-pulse",
              )}
            />
            {t("activity.live")}
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Clock className="h-5 w-5 text-[#64748B] dark:text-gray-400 animate-spin" />
            <span className="text-sm text-[#64748B] dark:text-gray-400 font-medium">
              {t("activity.loading")}
            </span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="rounded-full bg-red-50 dark:bg-red-950/30 p-3">
              <AlertCircle className="h-5 w-5 text-red-500 dark:text-red-400" />
            </div>
            <span className="text-sm text-red-500 dark:text-red-400 font-medium">{error}</span>
            <button
              onClick={() => fetchActivities()}
              className="text-xs font-medium text-[#0B6B4A] dark:text-emerald-400 hover:text-[#084D35] dark:hover:text-emerald-300 transition-colors"
            >
              {t("activity.retry")}
            </button>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="rounded-full bg-[#F8FAFC] dark:bg-[#18211D] p-3">
              <Clock className="h-5 w-5 text-[#64748B] dark:text-gray-400" />
            </div>
            <span className="text-sm text-[#64748B] dark:text-gray-400 font-medium">
              {t("activity.noActivity")}
            </span>
          </div>
        ) : (
          <div className="max-h-[400px] overflow-y-auto">
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-[38px] top-0 bottom-0 w-px bg-[#E2E8F0] dark:bg-[#2C3A33]" />

              <ul>
                {activities.map((item, idx) => {
                  const config = ACTIVITY_CONFIG[item.type] || ACTIVITY_CONFIG.task_updated;
                  const Icon = config.icon;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => handleItemClick(item)}
                        className={cn(
                          "flex w-full items-start gap-3 px-5 py-3 text-left transition-all duration-150",
                          onNavigate &&
                            item.navigateSection &&
                            "cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#243029]",
                        )}
                      >
                        {/* Timeline dot */}
                        <div className="relative z-10 mt-0.5 shrink-0">
                          <div
                            className={cn(
                              "h-8 w-8 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-[#18211D]",
                              config.bgColor,
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", config.iconColor)} />
                          </div>
                        </div>

                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="text-[13px] leading-snug text-[#0F172A] dark:text-[#E8EDE9] line-clamp-2 font-medium">
                            {item.description}
                          </p>
                          <p className="mt-1 text-[11px] text-[#64748B] dark:text-gray-400 font-medium">
                            {getRelativeTime(item.timestamp, t)}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
