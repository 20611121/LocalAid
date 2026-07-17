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
  { icon: typeof CheckCircle; color: string; bgColor: string }
> = {
  task_created: {
    icon: PlusCircle,
    color: "text-blue-600",
    bgColor: "bg-blue-100",
  },
  task_updated: {
    icon: Edit3,
    color: "text-amber-600",
    bgColor: "bg-amber-100",
  },
  task_completed: {
    icon: CheckCircle,
    color: "text-green-600",
    bgColor: "bg-green-100",
  },
  user_created: {
    icon: UserPlus,
    color: "text-purple-600",
    bgColor: "bg-purple-100",
  },
  campaign_published: {
    icon: Megaphone,
    color: "text-sky-600",
    bgColor: "bg-sky-100",
  },
  request_resolved: {
    icon: CheckSquare,
    color: "text-emerald-600",
    bgColor: "bg-emerald-100",
  },
};

function getRelativeTime(timestamp: string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diff = Math.max(0, now - then);
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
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
        err instanceof Error ? err.message : "Failed to load activity feed",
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
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base font-semibold">
          Recent Activity
        </CardTitle>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className={cn(
                "h-2 w-2 rounded-full bg-green-500",
                refreshing && "animate-pulse",
              )}
            />
            Live
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Clock className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="ml-2 text-sm text-muted-foreground">
              Loading activity...
            </span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center p-8">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <span className="mt-2 text-sm text-destructive">{error}</span>
            <button
              onClick={() => fetchActivities()}
              className="mt-2 text-xs text-muted-foreground underline hover:text-foreground"
            >
              Retry
            </button>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <span className="mt-2 text-sm text-muted-foreground">
              No recent activity
            </span>
          </div>
        ) : (
          <div className="max-h-[400px] overflow-y-auto">
            <ul className="divide-y">
              {activities.map((item) => {
                const config = ACTIVITY_CONFIG[item.type] || ACTIVITY_CONFIG.task_updated;
                const Icon = config.icon;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => handleItemClick(item)}
                      className={cn(
                        "flex w-full items-start gap-3 px-6 py-3 text-left transition-colors",
                        onNavigate &&
                          item.navigateSection &&
                          "cursor-pointer hover:bg-accent/50",
                      )}
                    >
                      <div
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                          config.bgColor,
                        )}
                      >
                        <Icon className={cn("h-4 w-4", config.color)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug text-foreground line-clamp-2">
                          {item.description}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {getRelativeTime(item.timestamp)}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
