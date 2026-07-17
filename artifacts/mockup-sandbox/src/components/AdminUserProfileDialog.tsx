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

  return (
    <Dialog open={!!userId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("userProfile.title")}</DialogTitle>
          <DialogDescription>{t("userProfile.description")}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="py-10 text-center text-muted-foreground">
            {t("userProfile.loading")}
          </div>
        ) : error ? (
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : user && profile ? (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border p-4">
              <div>
                <p className="font-mono text-xs text-muted-foreground">
                  {api.displayUserId(user)}
                </p>
                <h3 className="text-xl font-semibold">{user.name}</h3>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>
              <div className="flex gap-2">
                <Badge variant="secondary">
                  {t("role." + user.role) || user.role}
                </Badge>
                <Badge
                  variant={
                    profile.stats.accountStatus === "Active"
                      ? "default"
                      : "secondary"
                  }
                >
                  {t("userProfile.active")}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <Info
                label={t("userProfile.userId")}
                value={api.displayUserId(user)}
              />
              <Info label={t("userProfile.internalId")} value={user.id} mono />
              <Info label={t("userProfile.phone")} value={user.phone || "-"} />
              <Info
                label={t("userProfile.district")}
                value={user.location?.district || user.locationDistrict || "-"}
              />
              <Info
                label={t("userProfile.registrationDate")}
                value={
                  user.createdAt
                    ? new Date(user.createdAt).toLocaleString()
                    : "-"
                }
              />
              <Info
                label={t("userProfile.campaignsJoined")}
                value={profile.stats.totalCampaignsJoined}
              />
              <Info
                label={t("userProfile.requestsCreated")}
                value={profile.stats.totalRequestsCreated}
              />
              <Info
                label={t("userProfile.requestsCompleted")}
                value={profile.stats.totalRequestsCompleted}
              />
              <Info
                label={t("userProfile.leaderboardPoints")}
                value={profile.stats.leaderboardPoints.toLocaleString()}
              />
            </div>

            {/* User Activity / History Lists */}
            <div className="border-t pt-4 mt-2 space-y-4">
              <h4 className="font-semibold text-sm">User History & Engagements</h4>
              
              {user.role === "citizen" && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">Created Requests</p>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-2">
                    {(profile as any).requests && (profile as any).requests.length > 0 ? (
                      (profile as any).requests.map((r: any) => (
                        <div key={r.id} className="flex justify-between items-center rounded-lg border p-2 bg-muted/20 text-xs">
                          <div>
                            <span className="font-medium">{r.title}</span>
                            <span className="text-[10px] text-muted-foreground block">{r.id} · {r.category}</span>
                          </div>
                          <Badge variant="outline" className="text-[10px] capitalize">{r.status}</Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground italic">No requests created yet.</p>
                    )}
                  </div>
                </div>
              )}

              {user.role === "volunteer" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Joined Campaigns</p>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-2">
                      {(profile as any).campaigns && (profile as any).campaigns.length > 0 ? (
                        (profile as any).campaigns.map((c: any) => (
                          <div key={c.id} className="flex justify-between items-center rounded-lg border p-2 bg-muted/20 text-xs">
                            <span className="font-medium truncate max-w-[150px]">{c.title}</span>
                            <Badge variant="outline" className="text-[10px] capitalize">{c.status}</Badge>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground italic">No campaigns joined yet.</p>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Completed Tasks</p>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-2">
                      {(profile as any).tasks && (profile as any).tasks.length > 0 ? (
                        (profile as any).tasks.map((t: any) => (
                          <div key={t.id} className="flex justify-between items-center rounded-lg border p-2 bg-muted/20 text-xs">
                            <div>
                              <span className="font-medium truncate max-w-[150px] block">{t.title}</span>
                              <span className="text-[10px] text-muted-foreground block">{t.category}</span>
                            </div>
                            <Badge variant="outline" className="text-[10px] capitalize">{t.status}</Badge>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground italic">No tasks completed yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Info({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="rounded-md bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={`font-medium break-words ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}
