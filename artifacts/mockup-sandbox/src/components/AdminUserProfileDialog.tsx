import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useTranslation } from "@/lib/i18n/context";
import * as api from "@/lib/api";
import {
  User,
  Calendar,
  MapPin,
  Phone,
  Trophy,
  Target,
  CheckCircle2,
  Megaphone,
} from "lucide-react";

interface Props {
  userId: string | null;
  onOpenChange: (open: boolean) => void;
}

export default function AdminUserProfileDialog({
  userId,
  onOpenChange,
}: Props) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<api.AdminUserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setError("");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    api
      .getAdminUserProfile(userId)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((err) => {
        if (!cancelled)
          setError(
            err instanceof Error ? err.message : t("userProfile.failed"),
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const user = profile?.user;

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  return (
    <Dialog open={!!userId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] rounded-2xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="text-lg font-semibold text-[#0F172A] dark:text-[#E8EDE9] tracking-tight">
            {t("userProfile.title")}
          </DialogTitle>
          <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
            {t("userProfile.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pb-6">
          {loading ? (
            <div className="py-12 text-center text-[#64748B] dark:text-gray-400 font-medium">
              {t("userProfile.loading")}
            </div>
          ) : error ? (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-950/50 p-4 text-sm text-red-600 dark:text-red-400 font-medium mt-4">
              {error}
            </div>
          ) : user && profile ? (
            <div className="space-y-5 mt-4">
              {/* Profile Header */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl bg-[#F8FAFC] dark:bg-[#18211D] border border-[#E2E8F0] dark:border-[#2C3A33] p-5">
                {/* Avatar */}
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B6B4A] to-[#F58A2A] text-white text-xl font-bold shadow-[0_4px_12px_rgba(11,107,74,0.3)]">
                  {getInitials(user.name)}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-mono font-medium text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                    {api.displayUserId(user)}
                  </p>
                  <h3 className="text-xl font-bold text-[#0F172A] dark:text-[#E8EDE9] tracking-tight mt-0.5">
                    {user.name}
                  </h3>
                  <p className="text-sm text-[#64748B] dark:text-gray-400 font-medium">{user.email}</p>
                </div>

                <div className="flex gap-2">
                  <Badge
                    variant="secondary"
                    className="bg-[#F58A2A]/10 text-[#F58A2A] dark:text-orange-400 border-0 font-semibold rounded-lg px-3 py-1"
                  >
                    {t("role." + user.role) || user.role}
                  </Badge>
                  <Badge
                    variant={
                      profile.stats.accountStatus === "Active"
                        ? "default"
                        : "secondary"
                    }
                    className={
                      profile.stats.accountStatus === "Active"
                        ? "bg-[#0B6B4A]/10 text-[#0B6B4A] dark:text-emerald-400 border-0 font-semibold rounded-lg px-3 py-1"
                        : "bg-[#64748B]/10 text-[#64748B] dark:text-gray-400 border-0 font-semibold rounded-lg px-3 py-1"
                    }
                  >
                    {t("userProfile.active")}
                  </Badge>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { icon: Megaphone, label: t("userProfile.campaignsJoined"), value: profile.stats.totalCampaignsJoined, color: "text-[#0B6B4A] dark:text-emerald-400", bg: "bg-[#0B6B4A]/10" },
                  { icon: Target, label: t("userProfile.requestsCreated"), value: profile.stats.totalRequestsCreated, color: "text-[#F58A2A] dark:text-orange-400", bg: "bg-[#F58A2A]/10" },
                  { icon: CheckCircle2, label: t("userProfile.requestsCompleted"), value: profile.stats.totalRequestsCompleted, color: "text-[#0B6B4A] dark:text-emerald-400", bg: "bg-[#0B6B4A]/10" },
                  { icon: Trophy, label: t("userProfile.leaderboardPoints"), value: profile.stats.leaderboardPoints.toLocaleString(), color: "text-[#F59E0B] dark:text-amber-400", bg: "bg-[#F59E0B]/10" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl bg-white dark:bg-[#18211D] border border-[#E2E8F0] dark:border-[#2C3A33] p-3.5 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    <div className={`inline-flex items-center justify-center h-8 w-8 rounded-lg ${stat.bg} mb-2`}>
                      <stat.icon className={`h-4 w-4 ${stat.color}`} />
                    </div>
                    <p className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9] tabular-nums">{stat.value}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-gray-400 font-medium mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <Info
                  icon={<User className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />}
                  label={t("userProfile.userId")}
                  value={api.displayUserId(user)}
                />
                <Info
                  icon={<User className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />}
                  label={t("userProfile.internalId")}
                  value={user.id}
                  mono
                />
                <Info
                  icon={<Phone className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />}
                  label={t("userProfile.phone")}
                  value={user.phone || "-"}
                />
                <Info
                  icon={<MapPin className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />}
                  label={t("userProfile.district")}
                  value={user.location?.district || user.locationDistrict || "-"}
                />
                <Info
                  icon={<Calendar className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />}
                  label={t("userProfile.registrationDate")}
                  value={
                    user.createdAt
                      ? new Date(user.createdAt).toLocaleString()
                      : "-"
                  }
                />
              </div>

              {/* User Activity / History Lists */}
              <div className="border-t border-[#E2E8F0] dark:border-[#2C3A33] pt-5 mt-1 space-y-4">
                <h4 className="font-semibold text-sm text-[#0F172A] dark:text-[#E8EDE9] tracking-tight">
                  {t("userProfile.history")}
                </h4>

                {user.role === "citizen" && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                      {t("userProfile.createdRequests")}
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-2">
                      {(profile as any).requests && (profile as any).requests.length > 0 ? (
                        (profile as any).requests.map((r: any) => (
                          <div
                            key={r.id}
                            className="flex justify-between items-center rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] p-3 bg-[#F8FAFC] dark:bg-[#18211D] text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#0F172A] dark:text-[#E8EDE9]">{r.title}</span>
                              <span className="text-[10px] text-[#64748B] dark:text-gray-400 block mt-0.5">
                                {r.id} · {r.category}
                              </span>
                            </div>
                            <Badge
                              variant="outline"
                              className="text-[10px] capitalize border-[#E2E8F0] dark:border-[#2C3A33] font-semibold rounded-lg"
                            >
                              {r.status}
                            </Badge>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-[#64748B] dark:text-gray-400 italic">{t("userProfile.noRequests")}</p>
                      )}
                    </div>
                  </div>
                )}

                {user.role === "volunteer" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                        {t("userProfile.joinedCampaigns")}
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-2 pr-2">
                        {(profile as any).campaigns && (profile as any).campaigns.length > 0 ? (
                          (profile as any).campaigns.map((c: any) => (
                            <div
                              key={c.id}
                              className="flex justify-between items-center rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] p-3 bg-[#F8FAFC] dark:bg-[#18211D] text-xs"
                            >
                              <span className="font-semibold text-[#0F172A] dark:text-[#E8EDE9] truncate max-w-[150px]">
                                {c.title}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[10px] capitalize border-[#E2E8F0] dark:border-[#2C3A33] font-semibold rounded-lg"
                              >
                                {c.status}
                              </Badge>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-[#64748B] dark:text-gray-400 italic">{t("userProfile.noCampaigns")}</p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                        {t("userProfile.completedTasks")}
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-2 pr-2">
                        {(profile as any).tasks && (profile as any).tasks.length > 0 ? (
                          (profile as any).tasks.map((t: any) => (
                            <div
                              key={t.id}
                              className="flex justify-between items-center rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] p-3 bg-[#F8FAFC] dark:bg-[#18211D] text-xs"
                            >
                              <div>
                                <span className="font-semibold text-[#0F172A] dark:text-[#E8EDE9] truncate max-w-[150px] block">
                                  {t.title}
                                </span>
                                <span className="text-[10px] text-[#64748B] dark:text-gray-400 block mt-0.5">
                                  {t.category}
                                </span>
                              </div>
                              <Badge
                                variant="outline"
                                className="text-[10px] capitalize border-[#E2E8F0] dark:border-[#2C3A33] font-semibold rounded-lg"
                              >
                                {t.status}
                              </Badge>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-[#64748B] dark:text-gray-400 italic">{t("userProfile.noTasks")}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Info({
  icon,
  label,
  value,
  mono = false,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#18211D] border border-[#E2E8F0] dark:border-[#2C3A33] p-3.5">
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <p className="text-[11px] font-medium text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
          {label}
        </p>
      </div>
      <p
        className={`font-semibold text-[#0F172A] dark:text-[#E8EDE9] break-words text-[13px] ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}
