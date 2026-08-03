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
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import AdminRequests from "./AdminRequests";
import AdminUsers from "./AdminUsers";
import AdminCampaigns from "./AdminCampaigns";
import AdminTasks from "./AdminTasks";
import AdminAnalytics from "./AdminAnalytics";
import * as api from "@/lib/api";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { LoadingScreen } from "@/components/LoadingScreen";
import { LogoIcon } from "@/components/BrandLogo";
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [dashboardData, setDashboardData] = useState<api.DashboardData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { theme, setTheme } = useTheme();
  const { isOpen: paletteOpen, open: openPalette, close: closePalette } =
    useCommandPalette();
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

  const setSection = useCallback(
    (s: Section) => {
      setSearchParams({ section: s });
    },
    [setSearchParams],
  );

  const handleNav = useCallback(
    (s: Section | string, extraParams?: Record<string, string>) => {
      const params: Record<string, string> = { section: s };
      if (extraParams) {
        Object.assign(params, extraParams);
      }
      setSearchParams(params);
      if (!isDesktop) closeSidebar();
    },
    [isDesktop, setSearchParams],
  );

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await api.getDashboard();
      setDashboardData(data);
    } catch (err) {
      console.error("Failed to fetch dashboard:", err);
      setLoadError(
        err instanceof Error
          ? err.message
          : t("dashboard.loadError"),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handlers = [
    { entity: "request", action: "updated", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "request", action: "created", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "request", action: "deleted", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "campaign", action: "updated", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "campaign", action: "created", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "campaign", action: "deleted", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "user", action: "updated", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
    { entity: "activity", action: "new", handler: useCallback(() => fetchDashboard(), [fetchDashboard]) },
  ];

  const { connected: wsConnected } = useWebSocket(handlers);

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
    localStorage.removeItem("user_id");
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
    {
      id: "campaigns" as Section,
      label: t("nav.campaigns"),
      icon: Building2,
    },
    {
      id: "tasks" as Section,
      label: t("nav.taskDashboard"),
      icon: ClipboardList,
    },
    {
      id: "analytics" as Section,
      label: t("nav.analytics"),
      icon: BarChart3,
    },
  ].filter((item) => accessibleSections.includes(item.id));

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      resolved:
        "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/30",
      in_progress:
        "bg-green-50 dark:bg-green-950/30 text-green-700 border border-green-200 hover:bg-green-50 dark:bg-green-950/30 dark:hover:bg-green-950/30",
      submitted:
        "bg-amber-50 dark:bg-amber-950/30 text-amber-700 border border-amber-200 hover:bg-amber-50 dark:bg-amber-950/30 dark:hover:bg-amber-950/30",
      completed:
        "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/30",
      active:
        "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/30",
      draft:
        "bg-gray-50 dark:bg-[#1C2A24] text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-[#2C3A33] hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24]",
      published:
        "bg-green-50 dark:bg-green-950/30 text-green-700 border border-green-200 hover:bg-green-50 dark:bg-green-950/30 dark:hover:bg-green-950/30",
    };
    return (
      map[status] ||
      "bg-gray-50 dark:bg-[#1C2A24] text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-[#2C3A33] hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24]"
    );
  };

  const renderSidebar = (mobile: boolean) => {
    const collapsed = !mobile && sidebarCollapsed;
    return (
      <aside
        className={
          mobile
            ? `fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-gray-100 dark:border-[#243029] bg-white dark:bg-[#18211D] flex flex-col transform transition-transform duration-200 ease-in-out ${
                sidebarOpen ? "translate-x-0" : "-translate-x-full"
              }`
            : `hidden lg:flex ${
                collapsed ? "w-[68px]" : "w-64"
              } shrink-0 flex-col border-r border-gray-100 dark:border-[#243029] bg-white dark:bg-[#18211D] h-screen sticky top-0 self-start transition-all duration-200`
        }
      >
        {/* Logo area */}
        <div
          className={`flex h-16 items-center ${
            collapsed ? "justify-center px-2" : "gap-3 px-5"
          } border-b border-gray-100 dark:border-[#243029] shrink-0`}
        >
          <LogoIcon size="sm" className="shrink-0" />
          {!collapsed && (
            <span className="font-bold text-base tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">
              {t("nav.localAid")}
            </span>
          )}
        </div>

        {/* Collapse toggle - desktop only */}
        {!mobile && (
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex items-center justify-center h-8 mx-2 mt-3 rounded-lg text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-300 dark:hover:text-gray-300 hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24] transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}

        {/* Navigation */}
        <nav
          className={`flex-1 ${
            collapsed ? "px-2 pt-3" : "px-3 pt-3"
          } space-y-1 overflow-hidden`}
        >
          {navItems.map((item) => {
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  collapsed ? "justify-center px-2" : "gap-3 px-3"
                } py-2.5 text-sm font-medium rounded-xl transition-all ${
                  isActive
                    ? "bg-[#0B6B4A]/10 dark:bg-[#0B6B4A]/20 text-[#0B6B4A]"
                    : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24] hover:text-gray-900 dark:hover:text-gray-50"
                }`}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {!collapsed && <span>{item.label}</span>}
                {!collapsed && isActive && (
                  <div className="ml-auto h-1.5 w-1.5 rounded-full bg-[#0B6B4A]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* User section */}
        <div
          className={`border-t border-gray-100 dark:border-[#243029] ${
            collapsed ? "p-2" : "p-3"
          } space-y-2 shrink-0`}
        >
          {!collapsed ? (
            <>
              <div className="rounded-xl bg-gray-50 dark:bg-[#1C2A24] px-3 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-medium">
                  {t("nav.signedInAs")}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9] truncate">
                    {roleLabel}
                  </p>
                  <Badge
                    variant={isSuperAdmin ? "default" : "secondary"}
                    className="shrink-0 text-[10px] px-1.5 py-0"
                  >
                    {isSuperAdmin ? "SA" : "Admin"}
                  </Badge>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 transition-all"
              >
                <LogOut className="h-4 w-4" />
                {t("nav.signOut")}
              </button>
            </>
          ) : (
            <button
              onClick={handleLogout}
              title={t("nav.signOut")}
              className="w-full flex items-center justify-center py-2.5 rounded-xl text-gray-400 dark:text-gray-500 hover:bg-red-50 dark:bg-red-950/30 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 transition-all"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>
    );
  };

  if (loading) {
    return <LoadingScreen message={t("dashboard.loading")} />;
  }

  if (loadError && !dashboardData) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F1513] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-[#18211D] rounded-2xl shadow-sm border border-gray-100 dark:border-[#243029] p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-red-50 dark:bg-red-950/30 flex items-center justify-center mb-4">
            <ShieldAlert className="h-6 w-6 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold text-[#0F172A] dark:text-[#E8EDE9] mb-2">
            {t("dashboard.errorTitle")}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{loadError}</p>
          <button
            onClick={fetchDashboard}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B6B4A] text-white text-sm font-medium hover:bg-[#085A3D] transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.refresh")}
          </button>
        </div>
      </div>
    );
  }

  const userName = localStorage.getItem("user_name") || "";
  const userInitials = isSuperAdmin
    ? t("users.initialsSA")
    : isAdmin
      ? t("users.initialsNG")
      : t("users.initialsU");

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F1513]">
      {/* Mobile overlay */}
      {!isDesktop && sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
          onClick={closeSidebar}
        />
      )}

      <div className="flex min-h-screen">
        {renderSidebar(false)}
        {!isDesktop && renderSidebar(true)}

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Sticky top nav */}
          <header className="sticky top-0 z-10 flex h-16 items-center gap-4 bg-white dark:bg-[#18211D] border-b border-gray-100 dark:border-[#243029] px-4 lg:px-6 shadow-sm shadow-gray-100/50 dark:shadow-black/20">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-9 w-9 rounded-xl text-gray-500 dark:text-gray-400"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="lg:hidden flex items-center gap-2">
              <LogoIcon size="sm" />
            </div>

            {/* Page title */}
            <h1 className="text-lg font-semibold text-[#0F172A] dark:text-[#E8EDE9] flex-1">
              {sectionTitle}
            </h1>

            {/* Search bar */}
            <button
              onClick={openPalette}
              className="hidden sm:flex h-9 items-center gap-2 rounded-xl border border-gray-200 dark:border-[#2C3A33] bg-gray-50 dark:bg-[#1C2A24] px-3.5 text-sm text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:bg-[#243029] dark:hover:bg-[#243029] hover:text-gray-500 dark:text-gray-400 transition-all"
            >
              <Search className="h-4 w-4" />
              <span>{t("dashboard.search")}</span>
              <kbd className="ml-2 rounded-md border border-gray-200 dark:border-[#2C3A33] bg-white dark:bg-[#18211D] px-1.5 py-0.5 text-[10px] font-mono text-gray-400 dark:text-gray-500">
                ⌘K
              </kbd>
            </button>

            {/* Right side actions */}
            <div className="flex items-center gap-2">
              {/* WebSocket indicator */}
              <div
                className={`h-2 w-2 rounded-full ${
                  wsConnected ? "bg-emerald-400" : "bg-gray-300"
                }`}
                title={
                  wsConnected
                    ? t("dashboard.live")
                    : t("dashboard.offline")
                }
              />

              {/* Notifications */}
              <button className="relative h-9 w-9 rounded-xl flex items-center justify-center text-gray-400 dark:text-gray-500 hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24] hover:text-gray-600 dark:text-gray-300 dark:hover:text-gray-300 transition-all">
                <Bell className="h-[18px] w-[18px]" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#0B6B4A]" />
              </button>

              {/* Theme toggle */}
              <button
                onClick={() =>
                  setTheme(theme === "dark" ? "light" : "dark")
                }
                className="h-9 w-9 rounded-xl flex items-center justify-center text-gray-400 dark:text-gray-500 hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24] hover:text-gray-600 dark:text-gray-300 dark:hover:text-gray-300 transition-all"
                aria-label={t("common.toggleTheme")}
              >
                {theme === "dark" ? (
                  <Sun className="h-[18px] w-[18px]" />
                ) : (
                  <Moon className="h-[18px] w-[18px]" />
                )}
              </button>

              {/* Language */}
              <LanguageSwitcher />

              {/* Divider */}
              <div className="hidden sm:block h-6 w-px bg-gray-100 dark:bg-[#243029] mx-1" />

              {/* User avatar */}
              <div className="flex items-center gap-2.5">
                <span className="text-sm text-gray-500 dark:text-gray-400 hidden md:block">
                  {userName || roleLabel}
                </span>
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#0B6B4A] to-[#F58A2A] flex items-center justify-center text-sm font-semibold text-white shadow-sm">
                  {userInitials}
                </div>
              </div>
            </div>
          </header>

          {/* Main content */}
          <main className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6 w-full max-w-none">
            {/* SUPER ADMIN DASHBOARD */}
            {section === "dashboard" &&
              isSuperAdmin &&
              dashboardData && (
                <ErrorBoundary>
                  <>
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: t("dashboard.totalUsers"),
                          value: dashboardData.totalUsers || 0,
                          icon: Users,
                          color: "#0B6B4A",
                          bg: "from-[#0B6B4A]/10 to-[#0B6B4A]/5 dark:from-[#0B6B4A]/20 dark:to-[#0B6B4A]/10",
                          onClick: () => handleNav("users", { role: "all" }),
                        },
                        {
                          label: t("dashboard.totalTasks"),
                          value: dashboardData.totalRequests || 0,
                          icon: ClipboardList,
                          color: "#F58A2A",
                          bg: "from-[#F58A2A]/10 to-[#F58A2A]/5 dark:from-[#F58A2A]/20 dark:to-[#F58A2A]/10",
                          onClick: () => handleNav("tasks", { status: "all" }),
                        },
                        {
                          label: "Active Campaigns",
                          value: dashboardData.activeCampaigns || 0,
                          icon: Building2,
                          color: "#0B6B4A",
                          bg: "from-[#0B6B4A]/10 to-[#0B6B4A]/5 dark:from-[#0B6B4A]/20 dark:to-[#0B6B4A]/10",
                          onClick: () =>
                            handleNav("campaigns", { status: "active" }),
                        },
                        {
                          label: t("dashboard.totalVolunteers"),
                          value: dashboardData.totalVolunteers || 0,
                          icon: UserCheck,
                          color: "#F59E0B",
                          bg: "from-[#F59E0B]/10 to-[#F59E0B]/5 dark:from-[#F59E0B]/20 dark:to-[#F59E0B]/10",
                          onClick: () =>
                            handleNav("users", { role: "volunteer" }),
                        },
                      ].map((kpi) => (
                        <button
                          key={kpi.label}
                          onClick={kpi.onClick}
                          className="bg-white dark:bg-[#18211D] rounded-2xl border border-gray-100 dark:border-[#243029] p-5 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left group"
                        >
                          <div className="flex items-center justify-between mb-4">
                            <div
                              className={`p-2.5 rounded-xl bg-gradient-to-br ${kpi.bg}`}
                            >
                              <kpi.icon
                                className="h-5 w-5"
                                style={{ color: kpi.color }}
                              />
                            </div>
                            <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 dark:text-gray-400 transition-colors" />
                          </div>
                          <p className="text-3xl font-bold text-[#0F172A] dark:text-[#E8EDE9] tracking-tight">
                            <AnimatedCounter value={kpi.value} />
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {kpi.label}
                          </p>
                        </button>
                      ))}
                    </div>

                    {/* Secondary stats - Users breakdown */}
                    <div>
                      <h3 className="text-xs font-semibold text-gray-400 dark:text-gray-500 mb-3 uppercase tracking-wider">
                        {t("dashboard.usersOverview")}
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {[
                          {
                            label: t("dashboard.totalUsers"),
                            value: dashboardData.totalUsers || 0,
                            icon: Users,
                            color: "text-gray-600 dark:text-gray-300",
                            bg: "bg-gray-50 dark:bg-[#1C2A24]",
                            nav: () => handleNav("users", { role: "all" }),
                          },
                          {
                            label: t("analytics.citizens"),
                            value: dashboardData.totalCitizens || 0,
                            icon: Users,
                            color: "text-[#0B6B4A]",
                            bg: "bg-[#0B6B4A]/5 dark:bg-[#0B6B4A]/10",
                            nav: () =>
                              handleNav("users", { role: "citizen" }),
                          },
                          {
                            label: t("analytics.volunteers"),
                            value: dashboardData.totalVolunteers || 0,
                            icon: UserCheck,
                            color: "text-[#0B6B4A]",
                            bg: "bg-[#0B6B4A]/5 dark:bg-[#0B6B4A]/10",
                            nav: () =>
                              handleNav("users", { role: "volunteer" }),
                          },
                          {
                            label: t("users.roleAdmin"),
                            value:
                              (dashboardData.totalAdmins || 0) +
                              (dashboardData.totalNgoAdmins || 0),
                            icon: Shield,
                            color: "text-[#F58A2A]",
                            bg: "bg-[#F58A2A]/5 dark:bg-[#F58A2A]/10",
                            nav: () => handleNav("users", { role: "admin" }),
                          },
                          {
                            label: t("dashboard.superAdmins"),
                            value: dashboardData.totalSuperAdmins || 0,
                            icon: ShieldAlert,
                            color: "text-rose-500",
                            bg: "bg-rose-50 dark:bg-rose-950/30",
                            nav: () =>
                              handleNav("users", { role: "superadmin" }),
                          },
                          {
                            label: t("status.suspended"),
                            value:
                              dashboardData.userStatusCounts?.suspended || 0,
                            icon: ShieldAlert,
                            color: "text-amber-500",
                            bg: "bg-amber-50 dark:bg-amber-950/30",
                            nav: () =>
                              handleNav("users", {
                                accountStatus: "suspended",
                              }),
                          },
                        ].map((stat) => (
                          <button
                            key={stat.label}
                            onClick={stat.nav}
                            className="bg-white dark:bg-[#18211D] rounded-xl border border-gray-100 dark:border-[#243029] p-4 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                {stat.label}
                              </span>
                              <div
                                className={`p-1.5 rounded-lg ${stat.bg}`}
                              >
                                <stat.icon
                                  className={`h-3.5 w-3.5 ${stat.color}`}
                                />
                              </div>
                            </div>
                            <p className="text-xl font-bold text-[#0F172A] dark:text-[#E8EDE9]">
                              <AnimatedCounter value={stat.value} />
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Tasks breakdown */}
                    <div>
                      <h3 className="text-xs font-semibold text-gray-400 dark:text-gray-500 mb-3 uppercase tracking-wider">
                        {t("dashboard.tasksOverview")}
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {[
                          {
                            label: t("dashboard.totalTasks"),
                            value: dashboardData.totalRequests || 0,
                            icon: ClipboardList,
                            color: "text-gray-600 dark:text-gray-300",
                            bg: "bg-gray-50 dark:bg-[#1C2A24]",
                            nav: () =>
                              handleNav("tasks", { status: "all" }),
                          },
                          {
                            label: t("status.pending"),
                            value:
                              dashboardData.requestStatusCounts?.submitted ||
                              0,
                            icon: Clock,
                            color: "text-amber-500",
                            bg: "bg-amber-50 dark:bg-amber-950/30",
                            nav: () =>
                              handleNav("tasks", { status: "submitted" }),
                          },
                          {
                            label: t("status.assigned"),
                            value:
                              dashboardData.requestStatusCounts?.assigned ||
                              0,
                            icon: UserCheck,
                            color: "text-[#F58A2A]",
                            bg: "bg-[#F58A2A]/5 dark:bg-[#F58A2A]/10",
                            nav: () =>
                              handleNav("tasks", { status: "assigned" }),
                          },
                          {
                            label: t("status.in_progress"),
                            value:
                              dashboardData.requestStatusCounts
                                ?.in_progress || 0,
                            icon: Activity,
                            color: "text-[#0B6B4A]",
                            bg: "bg-[#0B6B4A]/5 dark:bg-[#0B6B4A]/10",
                            nav: () =>
                              handleNav("tasks", {
                                status: "in_progress",
                              }),
                          },
                          {
                            label: t("status.completed"),
                            value:
                              dashboardData.requestStatusCounts?.completed ||
                              0,
                            icon: CheckCircle2,
                            color: "text-emerald-500",
                            bg: "bg-emerald-50 dark:bg-emerald-950/30",
                            nav: () =>
                              handleNav("tasks", { status: "completed" }),
                          },
                          {
                            label: t("status.cancelled"),
                            value:
                              dashboardData.requestStatusCounts?.cancelled ||
                              0,
                            icon: Clock,
                            color: "text-red-400",
                            bg: "bg-red-50 dark:bg-red-950/30",
                            nav: () =>
                              handleNav("tasks", { status: "cancelled" }),
                          },
                        ].map((stat) => (
                          <button
                            key={stat.label}
                            onClick={stat.nav}
                            className="bg-white dark:bg-[#18211D] rounded-xl border border-gray-100 dark:border-[#243029] p-4 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                {stat.label}
                              </span>
                              <div
                                className={`p-1.5 rounded-lg ${stat.bg}`}
                              >
                                <stat.icon
                                  className={`h-3.5 w-3.5 ${stat.color}`}
                                />
                              </div>
                            </div>
                            <p className="text-xl font-bold text-[#0F172A] dark:text-[#E8EDE9]">
                              <AnimatedCounter value={stat.value} />
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Campaigns breakdown */}
                    <div>
                      <h3 className="text-xs font-semibold text-gray-400 dark:text-gray-500 mb-3 uppercase tracking-wider">
                        {t("dashboard.campaignsOverview")}
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          {
                            label: t("dashboard.totalCampaigns"),
                            value: dashboardData.totalCampaigns || 0,
                            icon: Building2,
                            color: "text-gray-600 dark:text-gray-300",
                            bg: "bg-gray-50 dark:bg-[#1C2A24]",
                            nav: () =>
                              handleNav("campaigns", { status: "all" }),
                          },
                          {
                            label: t("status.active"),
                            value: dashboardData.activeCampaigns || 0,
                            icon: Activity,
                            color: "text-emerald-500",
                            bg: "bg-emerald-50 dark:bg-emerald-950/30",
                            nav: () =>
                              handleNav("campaigns", { status: "active" }),
                          },
                          {
                            label: t("dashboard.upcoming"),
                            value: dashboardData.upcomingCampaigns || 0,
                            icon: Clock,
                            color: "text-[#0B6B4A]",
                            bg: "bg-[#0B6B4A]/5 dark:bg-[#0B6B4A]/10",
                            nav: () =>
                              handleNav("campaigns", { status: "draft" }),
                          },
                          {
                            label: t("status.completed"),
                            value: dashboardData.completedCampaigns || 0,
                            icon: CheckCircle2,
                            color: "text-[#0B6B4A]",
                            bg: "bg-[#0B6B4A]/5 dark:bg-[#0B6B4A]/10",
                            nav: () =>
                              handleNav("campaigns", {
                                status: "completed",
                              }),
                          },
                        ].map((stat) => (
                          <button
                            key={stat.label}
                            onClick={stat.nav}
                            className="bg-white dark:bg-[#18211D] rounded-xl border border-gray-100 dark:border-[#243029] p-4 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                {stat.label}
                              </span>
                              <div
                                className={`p-1.5 rounded-lg ${stat.bg}`}
                              >
                                <stat.icon
                                  className={`h-3.5 w-3.5 ${stat.color}`}
                                />
                              </div>
                            </div>
                            <p className="text-xl font-bold text-[#0F172A] dark:text-[#E8EDE9]">
                              <AnimatedCounter value={stat.value} />
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Recent Requests Table */}
                    <div className="bg-white dark:bg-[#18211D] rounded-2xl border border-gray-100 dark:border-[#243029] overflow-hidden">
                      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50 dark:border-[#243029]/50">
                        <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#E8EDE9]">
                          {t("analytics.recentRequests")}
                        </h3>
                        <button
                          onClick={() => handleNav("tasks")}
                          className="text-sm font-medium text-[#0B6B4A] hover:text-[#085A3D] flex items-center gap-1 transition-colors"
                        >
                          {t("dashboard.viewAll")}
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-50 dark:border-[#243029]/50">
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider">
                                {t("dashboard.tableId")}
                              </th>
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider">
                                {t("dashboard.tableTitle")}
                              </th>
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider hidden sm:table-cell">
                                {t("dashboard.tableRequester")}
                              </th>
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider">
                                {t("dashboard.tableStatus")}
                              </th>
                              <th className="text-right px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider hidden md:table-cell">
                                {t("dashboard.tableDate")}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {(dashboardData.recentRequests || []).map(
                              (req: any) => (
                                <tr
                                  key={req.id}
                                  className="border-b border-gray-50 dark:border-[#243029]/50 last:border-0 hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24]/50 transition-colors"
                                >
                                  <td className="px-6 py-3.5 font-mono text-xs font-medium text-gray-600 dark:text-gray-300">
                                    {req.id}
                                  </td>
                                  <td className="px-6 py-3.5 font-medium text-[#0F172A] dark:text-[#E8EDE9]">
                                    {req.title}
                                  </td>
                                  <td className="px-6 py-3.5 text-gray-500 dark:text-gray-400 hidden sm:table-cell">
                                    {req.citizenName}
                                  </td>
                                  <td className="px-6 py-3.5">
                                    <Badge
                                      variant="secondary"
                                      className={`text-xs rounded-lg px-2 py-0.5 ${statusBadge(req.status)}`}
                                    >
                                      {t("status." + req.status) ||
                                        req.status}
                                    </Badge>
                                  </td>
                                  <td className="px-6 py-3.5 text-right text-gray-500 dark:text-gray-400 hidden md:table-cell">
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
                              dashboardData.recentRequests.length ===
                                0) && (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="px-6 py-12 text-center text-gray-400 dark:text-gray-500"
                                >
                                  {t("dashboard.noRequests")}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <ActivityFeed onNavigate={handleNav} />
                  </>
                </ErrorBoundary>
              )}

            {/* ADMIN DASHBOARD */}
            {section === "dashboard" &&
              isAdmin &&
              dashboardData && (
                <ErrorBoundary>
                  <>
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: t("dashboard.ngoRequests"),
                          value: dashboardData.totalNgoRequests || 0,
                          icon: ClipboardList,
                          color: "#0B6B4A",
                          bg: "from-[#0B6B4A]/10 to-[#0B6B4A]/5 dark:from-[#0B6B4A]/20 dark:to-[#0B6B4A]/10",
                          onClick: () => handleNav("requests"),
                        },
                        {
                          label: t("dashboard.ngoCampaigns"),
                          value: dashboardData.totalNgoCampaigns || 0,
                          icon: Building2,
                          color: "#F58A2A",
                          bg: "from-[#F58A2A]/10 to-[#F58A2A]/5 dark:from-[#F58A2A]/20 dark:to-[#F58A2A]/10",
                          onClick: () => handleNav("campaigns"),
                        },
                        {
                          label: t("dashboard.availableVolunteers"),
                          value:
                            dashboardData.totalVolunteersAvailable || 0,
                          icon: Users,
                          color: "#0B6B4A",
                          bg: "from-[#0B6B4A]/10 to-[#0B6B4A]/5 dark:from-[#0B6B4A]/20 dark:to-[#0B6B4A]/10",
                          onClick: () =>
                            handleNav("users", { role: "volunteer" }),
                        },
                        {
                          label: t("dashboard.totalCitizens"),
                          value: dashboardData.totalCitizens || 0,
                          icon: Users,
                          color: "#F59E0B",
                          bg: "from-[#F59E0B]/10 to-[#F59E0B]/5 dark:from-[#F59E0B]/20 dark:to-[#F59E0B]/10",
                          onClick: () =>
                            handleNav("users", { role: "citizen" }),
                        },
                      ].map((kpi) => (
                        <button
                          key={kpi.label}
                          onClick={kpi.onClick}
                          className="bg-white dark:bg-[#18211D] rounded-2xl border border-gray-100 dark:border-[#243029] p-5 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left group"
                        >
                          <div className="flex items-center justify-between mb-4">
                            <div
                              className={`p-2.5 rounded-xl bg-gradient-to-br ${kpi.bg}`}
                            >
                              <kpi.icon
                                className="h-5 w-5"
                                style={{ color: kpi.color }}
                              />
                            </div>
                            <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 dark:text-gray-400 transition-colors" />
                          </div>
                          <p className="text-3xl font-bold text-[#0F172A] dark:text-[#E8EDE9] tracking-tight">
                            <AnimatedCounter value={kpi.value} />
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {kpi.label}
                          </p>
                        </button>
                      ))}
                    </div>

                    {/* Pending & Resolved */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <button
                        onClick={() =>
                          handleNav("tasks", { status: "submitted" })
                        }
                        className="bg-white dark:bg-[#18211D] rounded-2xl border border-gray-100 dark:border-[#243029] p-5 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            {t("dashboard.pendingRequests")}
                          </span>
                          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30">
                            <Clock className="h-4 w-4 text-amber-500" />
                          </div>
                        </div>
                        <p className="text-3xl font-bold text-amber-600 dark:text-amber-400 tracking-tight">
                          <AnimatedCounter
                            value={dashboardData.pendingNgoRequests || 0}
                          />
                        </p>
                      </button>
                      <button
                        onClick={() =>
                          handleNav("tasks", { status: "completed" })
                        }
                        className="bg-white dark:bg-[#18211D] rounded-2xl border border-gray-100 dark:border-[#243029] p-5 hover:shadow-md hover:border-gray-200 dark:border-[#2C3A33] dark:hover:border-[#2C3A33] transition-all text-left"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            {t("dashboard.resolved")}
                          </span>
                          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          </div>
                        </div>
                        <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">
                          <AnimatedCounter
                            value={dashboardData.resolvedNgoRequests || 0}
                          />
                        </p>
                      </button>
                    </div>

                    {/* Recent Requests Table */}
                    <div className="bg-white dark:bg-[#18211D] rounded-2xl border border-gray-100 dark:border-[#243029] overflow-hidden">
                      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50 dark:border-[#243029]/50">
                        <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#E8EDE9]">
                          {t("analytics.recentRequests")}
                        </h3>
                        <button
                          onClick={() => handleNav("tasks")}
                          className="text-sm font-medium text-[#0B6B4A] hover:text-[#085A3D] flex items-center gap-1 transition-colors"
                        >
                          {t("dashboard.viewAll")}
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-50 dark:border-[#243029]/50">
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider">
                                {t("dashboard.tableId")}
                              </th>
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider">
                                {t("dashboard.tableTitle")}
                              </th>
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider hidden sm:table-cell">
                                {t("dashboard.tableRequester")}
                              </th>
                              <th className="text-left px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider">
                                {t("dashboard.tableStatus")}
                              </th>
                              <th className="text-right px-6 py-3 font-medium text-gray-400 dark:text-gray-500 text-xs uppercase tracking-wider hidden md:table-cell">
                                {t("dashboard.tableDate")}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {(dashboardData.recentNgoRequests || []).map(
                              (req: any) => (
                                <tr
                                  key={req.id}
                                  className="border-b border-gray-50 dark:border-[#243029]/50 last:border-0 hover:bg-gray-50 dark:bg-[#1C2A24] dark:hover:bg-[#1C2A24]/50 transition-colors"
                                >
                                  <td className="px-6 py-3.5 font-mono text-xs font-medium text-gray-600 dark:text-gray-300">
                                    {req.id}
                                  </td>
                                  <td className="px-6 py-3.5 font-medium text-[#0F172A] dark:text-[#E8EDE9]">
                                    {req.title}
                                  </td>
                                  <td className="px-6 py-3.5 text-gray-500 dark:text-gray-400 hidden sm:table-cell">
                                    {req.citizenName}
                                  </td>
                                  <td className="px-6 py-3.5">
                                    <Badge
                                      variant="secondary"
                                      className={`text-xs rounded-lg px-2 py-0.5 ${statusBadge(req.status)}`}
                                    >
                                      {t("status." + req.status) ||
                                        req.status}
                                    </Badge>
                                  </td>
                                  <td className="px-6 py-3.5 text-right text-gray-500 dark:text-gray-400 hidden md:table-cell">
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
                              dashboardData.recentNgoRequests.length ===
                                0) && (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="px-6 py-12 text-center text-gray-400 dark:text-gray-500"
                                >
                                  {t("dashboard.noRequests")}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <ActivityFeed onNavigate={handleNav} />
                  </>
                </ErrorBoundary>
              )}

            {/* No dashboard data state */}
            {section === "dashboard" && !dashboardData && (
              <ErrorBoundary>
                <div className="bg-white dark:bg-[#18211D] rounded-2xl border border-red-100 dark:border-red-950/30 max-w-xl mx-auto mt-8 overflow-hidden">
                  <div className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/30">
                        <ShieldAlert className="h-5 w-5 text-red-500" />
                      </div>
                      <h3 className="text-base font-semibold text-red-600">
                        {t("dashboard.connectionErrorTitle")}
                      </h3>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-5">
                      {t("dashboard.connectionErrorDesc")}
                    </p>
                    <button
                      onClick={() => {
                        setLoading(true);
                        fetchDashboard();
                      }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B6B4A] text-white text-sm font-medium hover:bg-[#085A3D] transition-colors"
                    >
                      <RefreshCw className="h-4 w-4" />
                      {t("dashboard.retry")}
                    </button>
                  </div>
                </div>
              </ErrorBoundary>
            )}

            {/* Section pages */}
            {section === "requests" && (
              <ErrorBoundary>
                <AdminRequests onAction={fetchDashboard} />
              </ErrorBoundary>
            )}
            {section === "users" && (
              <ErrorBoundary>
                <AdminUsers onAction={fetchDashboard} />
              </ErrorBoundary>
            )}
            {section === "campaigns" && (
              <ErrorBoundary>
                <AdminCampaigns onAction={fetchDashboard} />
              </ErrorBoundary>
            )}
            {section === "tasks" && (
              <ErrorBoundary>
                <AdminTasks onAction={fetchDashboard} />
              </ErrorBoundary>
            )}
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
                <div className="flex flex-col items-center justify-center py-24 text-gray-400 dark:text-gray-500">
                  <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#1C2A24] mb-4">
                    <PackageOpen className="h-12 w-12 opacity-40" />
                  </div>
                  <p className="text-lg font-medium text-gray-500 dark:text-gray-400">
                    {t("dashboard.comingSoon")}
                  </p>
                  <p className="text-sm mt-1">
                    {t("dashboard.comingSoonDesc")}
                  </p>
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
