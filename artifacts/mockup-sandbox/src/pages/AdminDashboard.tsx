import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  CheckCircle2,
  Clock,
  Menu,
  LogOut,
  PackageOpen,
  ChevronRight,
  Shield,
  Building2,
  Activity,
  BarChart3,
  UserCheck,
  Sun,
  Moon,
  RefreshCw,
  ShieldAlert,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import AdminRequests from "./AdminRequests";
import AdminUsers from "./AdminUsers";
import AdminCampaigns from "./AdminCampaigns";
import AdminTasks from "./AdminTasks";
import AdminAnalytics from "./AdminAnalytics";
import * as api from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { LoadingScreen } from "@/components/LoadingScreen";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "@/lib/i18n/context";
import { CommandPalette } from "@/components/CommandPalette";
import { useCommandPalette } from "@/hooks/useCommandPalette";
import { useWebSocket } from "@/hooks/useWebSocket";
import ActivityFeed from "@/components/ActivityFeed";
import { ErrorBoundary } from "@/components/ErrorBoundary";

type Section =
  | "dashboard"
  | "requests"
  | "users"
  | "volunteers"
  | "inventory"
  | "campaigns"
  | "analytics"
  | "tasks";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = (searchParams.get("section") as Section) || "dashboard";
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [dashboardData, setDashboardData] = useState<api.DashboardData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { theme, setTheme } = useTheme();
  const { isOpen: paletteOpen, open: openPalette, close: closePalette } = useCommandPalette();
  const userRole = (localStorage.getItem("user_role") || "").toLowerCase();
  const isSuperAdmin = userRole === "superadmin";
  const isAdmin = userRole === "admin" || userRole === "ngo";
  const accessibleSections: Section[] =
    isSuperAdmin || isAdmin
      ? ["dashboard", "requests", "users", "campaigns", "tasks", "analytics"]
      : ["dashboard"];
  const defaultSection = accessibleSections[0] || "dashboard";
  const roleLabel = isSuperAdmin
    ? t("nav.superAdmin")
    : isAdmin
      ? t("nav.ngoAdmin")
      : userRole || t("nav.user");

  // Auth guard — redirect to login if not authenticated
  useEffect(() => {
    if (!api.isAuthenticated()) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const closeSidebar = () => setSidebarOpen(false);

  const setSection = useCallback((s: Section) => {
    setSearchParams({ section: s });
  }, [setSearchParams]);

  const handleNav = useCallback((s: Section | string, extraParams?: Record<string, string>) => {
    const params: Record<string, string> = { section: s };
    if (extraParams) {
      Object.assign(params, extraParams);
    }
    setSearchParams(params);
    if (!isDesktop) closeSidebar();
  }, [isDesktop, setSearchParams]);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await api.getDashboard();
      setDashboardData(data);
    } catch (err) {
      console.error("Failed to fetch dashboard:", err);
      setLoadError(err instanceof Error ? err.message : "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleWSMessage = useCallback((msg: { type: string; payload: any }) => {
    // Auto-refresh dashboard when any data changes
    if (["task_updated", "request_updated", "campaign_updated", "user_updated"].includes(msg.type)) {
      fetchDashboard();
    }
  }, [fetchDashboard]);

  const { connected: wsConnected } = useWebSocket("dashboard", handleWSMessage);

  useEffect(() => {
    if (!accessibleSections.includes(section)) {
      setSection(defaultSection);
    }
  }, [accessibleSections, defaultSection, section]);

  const handleLogout = () => {
    console.debug("[AdminDashboard] Logging out - clearing auth state...");
    api.setToken(null);
    localStorage.removeItem("user_role");
    localStorage.removeItem("user_name");
    navigate("/", { replace: true });
    console.debug("[AdminDashboard] Logout complete - redirected to login");
  };

  const sectionTitle =
    section === "dashboard"
      ? t("nav.dashboard")
      : section === "requests"
        ? t("nav.requests")
        : section === "users"
          ? t("nav.users")
          : section === "campaigns"
            ? t("nav.campaigns")
            : section === "tasks"
              ? t("nav.taskDashboard")
              : section === "analytics"
                ? t("nav.analytics")
                : section.charAt(0).toUpperCase() + section.slice(1);

  const navItems = [
    {
      id: "dashboard" as Section,
      label: t("nav.dashboard"),
      icon: LayoutDashboard,
    },
    {
      id: "requests" as Section,
      label: t("nav.requests"),
      icon: ClipboardList,
    },
    { id: "users" as Section, label: t("nav.users"), icon: Users },
    { id: "campaigns" as Section, label: t("nav.campaigns"), icon: Building2 },
    {
      id: "tasks" as Section,
      label: t("nav.taskDashboard"),
      icon: ClipboardList,
    },
    { id: "analytics" as Section, label: t("nav.analytics"), icon: BarChart3 },
  ].filter((item) => accessibleSections.includes(item.id));

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      resolved: "bg-green-100 text-green-700 hover:bg-green-100",
      in_progress: "bg-blue-100 text-blue-700 hover:bg-blue-100",
      submitted: "bg-amber-100 text-amber-700 hover:bg-amber-100",
      completed: "bg-green-100 text-green-700 hover:bg-green-100",
      active: "bg-green-100 text-green-700 hover:bg-green-100",
      draft: "bg-gray-100 text-gray-700 hover:bg-gray-100",
      published: "bg-blue-100 text-blue-700 hover:bg-blue-100",
    };
    return map[status] || "bg-gray-100 text-gray-700 hover:bg-gray-100";
  };

  const renderSidebar = (mobile: boolean) => (
    <aside
      className={
        mobile
          ? `fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r bg-card flex flex-col transform transition-transform duration-200 ease-in-out ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`
          : "hidden lg:flex w-64 shrink-0 flex-col border-r bg-card h-screen sticky top-0 self-start"
      }
    >
      <div className="flex h-14 items-center gap-3 border-b px-6 shrink-0">
        <BrandLogo size="sm" showText={false} />
        <span className="font-bold text-lg tracking-tight">
          {t("nav.localAid")}
        </span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => handleNav(item.id)}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              section === item.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="border-t p-3 space-y-2 shrink-0">
        <div className="rounded-lg border bg-muted/30 px-3 py-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {t("nav.signedInAs")}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="text-sm font-medium truncate">{roleLabel}</p>
            <Badge
              variant={isSuperAdmin ? "default" : "secondary"}
              className="shrink-0"
            >
              {isSuperAdmin ? "SA" : "Admin"}
            </Badge>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-muted-foreground"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          {t("nav.signOut")}
        </Button>
      </div>
    </aside>
  );

  if (loading) {
    return <LoadingScreen message={t("dashboard.loading")} />;
  }

  if (loadError && !dashboardData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center">
          <CardHeader>
            <CardTitle className="text-destructive">Failed to Load Dashboard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <Button onClick={fetchDashboard} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {!isDesktop && sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeSidebar}
        />
      )}

      <div className="flex min-h-screen">
        {renderSidebar(false)}
        {!isDesktop && renderSidebar(true)}

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-card px-4 lg:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="lg:hidden flex items-center gap-2">
              <BrandLogo size="sm" showText={false} />
            </div>
            <h1 className="text-lg font-semibold flex-1">{sectionTitle}</h1>
            <div className="flex items-center gap-3">
              <button
                onClick={openPalette}
                className="hidden sm:flex h-8 items-center gap-2 rounded-full border bg-muted/50 px-3 text-xs text-muted-foreground hover:bg-muted transition-colors"
              >
                <Search className="h-3 w-3" />
                <span>Search...</span>
                <kbd className="ml-1 rounded border bg-background px-1 py-0.5 text-[10px] font-mono">⌘K</kbd>
              </button>
              <div className={`h-2 w-2 rounded-full ${wsConnected ? "bg-green-500" : "bg-red-400"}`} title={wsConnected ? "Live — real-time updates active" : "Offline — updates require refresh"} />
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                aria-label={t("common.toggleTheme")}
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
              <LanguageSwitcher />
              <span className="text-sm text-muted-foreground hidden sm:block">
                {roleLabel}
              </span>
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                {isSuperAdmin
                  ? t("users.initialsSA")
                  : isAdmin
                    ? t("users.initialsNG")
                    : t("users.initialsU")}
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6 w-full max-w-none">
            {/* SUPER ADMIN DASHBOARD */}
            {section === "dashboard" && isSuperAdmin && dashboardData && (
              <ErrorBoundary>
              <>
                {/* Users Overview */}
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Users Overview</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <Card className="cursor-pointer hover:shadow-md transition-shadow bg-gradient-to-br from-white to-gray-50" onClick={() => handleNav("users", { role: "all" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Total Users</CardTitle>
                        <Users className="h-4 w-4 text-gray-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold"><AnimatedCounter value={dashboardData.totalUsers || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow bg-gradient-to-br from-blue-50/80 to-white" onClick={() => handleNav("users", { role: "citizen" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Citizens</CardTitle>
                        <Users className="h-4 w-4 text-blue-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-blue-600"><AnimatedCounter value={dashboardData.totalCitizens || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow bg-gradient-to-br from-emerald-50/80 to-white" onClick={() => handleNav("users", { role: "volunteer" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Volunteers</CardTitle>
                        <UserCheck className="h-4 w-4 text-emerald-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-emerald-600"><AnimatedCounter value={dashboardData.totalVolunteers || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow bg-gradient-to-br from-purple-50/80 to-white" onClick={() => handleNav("users", { role: "admin" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Admins</CardTitle>
                        <Shield className="h-4 w-4 text-purple-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-purple-600"><AnimatedCounter value={(dashboardData.totalAdmins || 0) + (dashboardData.totalNgoAdmins || 0)} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow bg-gradient-to-br from-rose-50/80 to-white" onClick={() => handleNav("users", { role: "superadmin" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Super Admins</CardTitle>
                        <ShieldAlert className="h-4 w-4 text-rose-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-rose-600"><AnimatedCounter value={dashboardData.totalSuperAdmins || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow bg-gradient-to-br from-amber-50/80 to-white border-amber-200" onClick={() => handleNav("users", { accountStatus: "suspended" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-amber-700">Suspended</CardTitle>
                        <ShieldAlert className="h-4 w-4 text-amber-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-amber-600"><AnimatedCounter value={dashboardData.userStatusCounts?.suspended || 0} /></div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Tasks Overview */}
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Tasks Overview</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "all" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Total Tasks</CardTitle>
                        <ClipboardList className="h-4 w-4 text-gray-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold"><AnimatedCounter value={dashboardData.totalRequests || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "submitted" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Pending</CardTitle>
                        <Clock className="h-4 w-4 text-amber-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-amber-600"><AnimatedCounter value={dashboardData.requestStatusCounts?.submitted || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "assigned" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Assigned</CardTitle>
                        <UserCheck className="h-4 w-4 text-purple-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-purple-600"><AnimatedCounter value={dashboardData.requestStatusCounts?.assigned || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "in_progress" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">In Progress</CardTitle>
                        <Activity className="h-4 w-4 text-blue-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-blue-600"><AnimatedCounter value={dashboardData.requestStatusCounts?.in_progress || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "completed" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Completed</CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-green-600"><AnimatedCounter value={dashboardData.requestStatusCounts?.completed || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "cancelled" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Cancelled</CardTitle>
                        <Clock className="h-4 w-4 text-red-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-red-600"><AnimatedCounter value={dashboardData.requestStatusCounts?.cancelled || 0} /></div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Campaigns Overview */}
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Campaigns Overview</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("campaigns", { status: "all" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Total Campaigns</CardTitle>
                        <Building2 className="h-4 w-4 text-gray-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold"><AnimatedCounter value={dashboardData.totalCampaigns || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("campaigns", { status: "active" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Active</CardTitle>
                        <Activity className="h-4 w-4 text-green-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-green-600"><AnimatedCounter value={dashboardData.activeCampaigns || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("campaigns", { status: "draft" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Upcoming</CardTitle>
                        <Clock className="h-4 w-4 text-blue-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-blue-600"><AnimatedCounter value={dashboardData.upcomingCampaigns || 0} /></div>
                      </CardContent>
                    </Card>
                    <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("campaigns", { status: "completed" })}>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Completed</CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-emerald-600"><AnimatedCounter value={dashboardData.completedCampaigns || 0} /></div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg">
                      {t("analytics.recentRequests")}
                    </CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-muted-foreground"
                      onClick={() => handleNav("tasks")}
                    >
                      {t("dashboard.viewAll")}{" "}
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                              {t("dashboard.tableId")}
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                              {t("dashboard.tableTitle")}
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">
                              {t("dashboard.tableRequester")}
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                              {t("dashboard.tableStatus")}
                            </th>
                            <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">
                              {t("dashboard.tableDate")}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(dashboardData.recentRequests || []).map(
                            (req: any) => (
                              <tr
                                key={req.id}
                                className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                              >
                                <td className="px-4 py-3 font-mono text-xs font-medium">
                                  {req.id}
                                </td>
                                <td className="px-4 py-3 font-medium">
                                  {req.title}
                                </td>
                                <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                                  {req.citizenName}
                                </td>
                                <td className="px-4 py-3">
                                  <Badge
                                    variant="secondary"
                                    className={`text-xs ${statusBadge(req.status)}`}
                                  >
                                    {t("status." + req.status) || req.status}
                                  </Badge>
                                </td>
                                <td className="px-4 py-3 text-right text-muted-foreground hidden md:table-cell">
                                  {req.createdAt
                                    ? new Date(
                                        req.createdAt,
                                      ).toLocaleDateString()
                                    : ""}
                                </td>
                              </tr>
                            ),
                          )}
                          {(!dashboardData.recentRequests ||
                            dashboardData.recentRequests.length === 0) && (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-4 py-8 text-center text-muted-foreground"
                              >
                                {t("dashboard.noRequests")}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                <ActivityFeed onNavigate={handleNav} />
              </>
              </ErrorBoundary>
            )}

            {/* ADMIN DASHBOARD */}
            {section === "dashboard" && isAdmin && dashboardData && (
              <ErrorBoundary>
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("requests")}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {t("dashboard.ngoRequests")}
                      </CardTitle>
                      <div className="rounded-lg p-2 bg-blue-100">
                        <ClipboardList className="h-4 w-4 text-blue-600" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold tracking-tight">
                        <AnimatedCounter value={dashboardData.totalNgoRequests || 0} />
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("campaigns")}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {t("dashboard.ngoCampaigns")}
                      </CardTitle>
                      <div className="rounded-lg p-2 bg-purple-100">
                        <Building2 className="h-4 w-4 text-purple-600" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold tracking-tight">
                        <AnimatedCounter value={dashboardData.totalNgoCampaigns || 0} />
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("users", { role: "volunteer" })}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {t("dashboard.availableVolunteers")}
                      </CardTitle>
                      <div className="rounded-lg p-2 bg-emerald-100">
                        <Users className="h-4 w-4 text-emerald-600" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold tracking-tight">
                        <AnimatedCounter value={dashboardData.totalVolunteersAvailable || 0} />
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("users", { role: "citizen" })}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {t("dashboard.totalCitizens")}
                      </CardTitle>
                      <div className="rounded-lg p-2 bg-amber-100">
                        <Users className="h-4 w-4 text-amber-600" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold tracking-tight">
                        <AnimatedCounter value={dashboardData.totalCitizens || 0} />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "submitted" })}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {t("dashboard.pendingRequests")}
                      </CardTitle>
                      <Clock className="h-4 w-4 text-amber-600" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold tracking-tight text-amber-600">
                        <AnimatedCounter value={dashboardData.pendingNgoRequests || 0} />
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleNav("tasks", { status: "completed" })}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {t("dashboard.resolved")}
                      </CardTitle>
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold tracking-tight text-green-600">
                        <AnimatedCounter value={dashboardData.resolvedNgoRequests || 0} />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg">
                      {t("analytics.recentRequests")}
                    </CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-muted-foreground"
                      onClick={() => handleNav("tasks")}
                    >
                      {t("dashboard.viewAll")}{" "}
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                              {t("dashboard.tableId")}
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                              {t("dashboard.tableTitle")}
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">
                              {t("dashboard.tableRequester")}
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                              {t("dashboard.tableStatus")}
                            </th>
                            <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">
                              {t("dashboard.tableDate")}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(dashboardData.recentNgoRequests || []).map(
                            (req: any) => (
                              <tr
                                key={req.id}
                                className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                              >
                                <td className="px-4 py-3 font-mono text-xs font-medium">
                                  {req.id}
                                </td>
                                <td className="px-4 py-3 font-medium">
                                  {req.title}
                                </td>
                                <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                                  {req.citizenName}
                                </td>
                                <td className="px-4 py-3">
                                  <Badge
                                    variant="secondary"
                                    className={`text-xs ${statusBadge(req.status)}`}
                                  >
                                    {t("status." + req.status) || req.status}
                                  </Badge>
                                </td>
                                <td className="px-4 py-3 text-right text-muted-foreground hidden md:table-cell">
                                  {req.createdAt
                                    ? new Date(
                                        req.createdAt,
                                      ).toLocaleDateString()
                                    : ""}
                                </td>
                              </tr>
                            ),
                          )}
                          {(!dashboardData.recentNgoRequests ||
                            dashboardData.recentNgoRequests.length === 0) && (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-4 py-8 text-center text-muted-foreground"
                              >
                                {t("dashboard.noRequests")}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                <ActivityFeed onNavigate={handleNav} />
              </>
              </ErrorBoundary>
            )}

            {section === "dashboard" && !dashboardData && (
              <ErrorBoundary>
              <Card className="border-destructive/50 bg-destructive/5 max-w-xl mx-auto mt-8">
                <CardHeader>
                  <CardTitle className="text-destructive flex items-center gap-2 font-semibold">
                    <ShieldAlert className="h-5 w-5" />
                    {t("dashboard.connectionErrorTitle") || "Database Connection Offline"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {t("dashboard.connectionErrorDesc") || "The portal is unable to connect to the live MongoDB database. Statistics and recent activity cannot be displayed at this moment. Please verify that your API server and database connection are active."}
                  </p>
                  <Button 
                    onClick={() => {
                      setLoading(true);
                      fetchDashboard();
                    }} 
                    className="gap-2 shrink-0"
                  >
                    <RefreshCw className="h-4 w-4" />
                    {t("dashboard.retry") || "Retry Connection"}
                  </Button>
                </CardContent>
              </Card>
              </ErrorBoundary>
            )}

            {section === "requests" && <ErrorBoundary><AdminRequests onAction={fetchDashboard} /></ErrorBoundary>}
            {section === "users" && <ErrorBoundary><AdminUsers onAction={fetchDashboard} /></ErrorBoundary>}

            {section === "campaigns" && <ErrorBoundary><AdminCampaigns onAction={fetchDashboard} /></ErrorBoundary>}
            {section === "tasks" && <ErrorBoundary><AdminTasks onAction={fetchDashboard} /></ErrorBoundary>}

            {section === "analytics" && (
              <ErrorBoundary>
              <AdminAnalytics
                dashboardData={dashboardData}
                isSuperAdmin={isSuperAdmin}
                isNgoAdmin={isAdmin}
                onNavigate={handleNav}
              />
              </ErrorBoundary>
            )}

            {(section === "volunteers" || section === "inventory") && (
              <ErrorBoundary>
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <PackageOpen className="h-16 w-16 mb-4 opacity-30" />
                <p className="text-lg font-medium">
                  {t("dashboard.comingSoon")}
                </p>
                <p className="text-sm">{t("dashboard.comingSoonDesc")}</p>
              </div>
              </ErrorBoundary>
            )}
          </main>
        </div>
      </div>

      <CommandPalette
        isOpen={paletteOpen}
        onClose={closePalette}
        onNavigate={handleNav}
      />
    </div>
  );
}
