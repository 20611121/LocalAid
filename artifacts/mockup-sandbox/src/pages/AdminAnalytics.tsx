import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { useTranslation } from "@/lib/i18n/context";
import { Users, ClipboardList, Activity, Trophy, ShieldAlert, Award, ChevronRight, UserCheck, Building2, UserCog, FileDown, Loader2, Download, BarChart3, Megaphone } from "lucide-react";
import { toast } from "@/components/ui/toast";
import * as api from "@/lib/api";
import { ApiConnectionError } from "@/components/ApiConnectionError";

interface Props {
  dashboardData: any;
  isSuperAdmin: boolean;
  isNgoAdmin: boolean;
  onNavigate?: (section: string, params?: Record<string, string>) => void;
}

const C = ["#0B6B4A", "#F58A2A", "#0B6B4A", "#22C55E", "#F59E0B"];

function CustomTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D]/95 backdrop-blur-sm px-4 py-3 text-xs shadow-xl">
      <p className="font-semibold text-[#0F172A] dark:text-[#E8EDE9] mb-1.5">{label}</p>
      {payload.map((p: any, i: number) => (
        <div
          key={i}
          className="flex items-center gap-2 text-[#64748B] dark:text-gray-400 py-0.5"
        >
          <span
            className="inline-block w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: p.color }}
          />
          <span>
            {p.name || p.dataKey}:{" "}
            <span className="font-semibold text-[#0F172A] dark:text-[#E8EDE9]">{p.value}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AdminAnalytics({
  dashboardData,
  isSuperAdmin,
  isNgoAdmin,
  onNavigate,
}: Props) {
  const { t } = useTranslation();
  const [taskStats, setTaskStats] = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [registrationTrend, setRegistrationTrend] = useState<any[]>([]);
  const [priorityData, setPriorityData] = useState<any[]>([]);
  const [resolutionTimeline, setResolutionTimeline] = useState<any[]>([]);
  const [coverageData, setCoverageData] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"overview" | "requests" | "campaigns" | "impact">("overview");
  const [impactReport, setImpactReport] = useState<api.ImpactReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportDateRange, setReportDateRange] = useState({ start: "", end: "" });
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const handleGenerateReport = async () => {
    if (!reportDateRange.start || !reportDateRange.end) {
      toast.error(t("analytics.dateValidation"));
      return;
    }
    setReportLoading(true);
    try {
      const report = await api.generateImpactReport({
        startDate: reportDateRange.start,
        endDate: reportDateRange.end,
      });
      setImpactReport(report);
      toast.success(t("analytics.reportGenerated"));
    } catch (err) {
      toast.error(t("analytics.reportError"));
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    Promise.allSettled([
      api.getTaskStats().then(setTaskStats),
      api.request("/admin/tasks/completion-metrics").then(setMetrics),
      api.getRegistrationTrend().then(setRegistrationTrend),
      api.getPriorityBreakdown().then(setPriorityData),
      api.getResolutionTimeline().then(setResolutionTimeline),
      api.getDistrictCoverage().then(setCoverageData),
    ]).then((results) => {
      const failures = results.filter((r) => r.status === "rejected");
      if (failures.length === results.length) {
        setAnalyticsError(t("analytics.loadError"));
      }
    }).finally(() => setAnalyticsLoading(false));
  }, []);

  const totalCitizens = dashboardData?.totalCitizens || 0;
  const totalVolunteers = dashboardData?.totalVolunteers || 0;
  const totalNgoAdmins = dashboardData?.totalNgoAdmins || 0;
  const totalSuperAdmins = dashboardData?.totalSuperAdmins || 0;

  // Overview Data
  const superData = [
    { n: t("analytics.citizens"), v: totalCitizens },
    { n: t("analytics.volunteers"), v: totalVolunteers },
    { n: t("analytics.ngoAdmins"), v: totalNgoAdmins },
    { n: t("analytics.superAdmins"), v: totalSuperAdmins },
  ];

  // Category breakdown from API
  const catD = metrics?.categoryBreakdown
    ? Object.entries(metrics.categoryBreakdown).map(
        ([name, d]: [string, any]) => ({
          n: name,
          total: d.total,
          done: d.completed,
        }),
      )
    : [];

  const gridStroke = "#E2E8F0";
  const tickStyle = { fontSize: 11, fill: "#64748B" };

  const exportCSV = (data: Record<string, any>[], filename: string) => {
    if (data.length === 0) return;
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map((row) =>
      Object.values(row)
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[headers, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportPDF = (title: string, html: string) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html><head><title>${title}</title>
      <style>
        body{font-family:system-ui,sans-serif;padding:20px;color:#1f2937}
        h1{font-size:22px;margin-bottom:16px}
        table{width:100%;border-collapse:collapse;margin-top:10px}
        th,td{border:1px solid #e5e7eb;padding:8px;text-align:left;font-size:12px}
        th{background:#f9fafb;font-weight:600}
        tr:nth-child(even){background:#f9fafb}
      </style></head><body>
      <h1>${title}</h1>${html}
      <script>window.onload=function(){window.print();window.close()}</script>
      </body></html>`);
    printWindow.document.close();
  };

  const handleTabExportCSV = () => {
    if (activeTab === "overview") {
      const rows = [
        { Metric: "Total Citizens", Value: totalCitizens },
        { Metric: "Total Volunteers", Value: totalVolunteers },
        { Metric: "NGO Admins", Value: totalNgoAdmins },
        { Metric: "Super Admins", Value: totalSuperAdmins },
        { Metric: "Completion Rate", Value: `${metrics?.completionRate ?? 0}%` },
        { Metric: "Avg Response Time", Value: `${metrics?.averageCompletionTimeHours ?? 0}h` },
        { Metric: "Total Requests", Value: taskStats?.total || 0 },
        { Metric: "Overdue Tasks", Value: taskStats?.overdue || 0 },
      ];
      exportCSV(rows, "localaid_overview.csv");
    } else if (activeTab === "requests") {
      const rows = resolutionTimeline.map((r: any) => ({
        Day: r.day, Submitted: r.submitted, Resolved: r.resolved,
      }));
      exportCSV(rows, "localaid_requests_analytics.csv");
    } else if (activeTab === "campaigns") {
      const rows = coverageData.map((c: any) => ({
        District: c.district || c.name, Campaigns: c.campaigns || c.value, Volunteers: c.volunteers || 0,
      }));
      exportCSV(rows, "localaid_campaigns_analytics.csv");
    }
  };

  const handleTabExportPDF = () => {
    let html = "";
    if (activeTab === "overview") {
      html = `<table><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>
        <tr><td>Total Citizens</td><td>${totalCitizens}</td></tr>
        <tr><td>Total Volunteers</td><td>${totalVolunteers}</td></tr>
        <tr><td>NGO Admins</td><td>${totalNgoAdmins}</td></tr>
        <tr><td>Super Admins</td><td>${totalSuperAdmins}</td></tr>
        <tr><td>Completion Rate</td><td>${metrics?.completionRate ?? 0}%</td></tr>
        <tr><td>Avg Response Time</td><td>${metrics?.averageCompletionTimeHours ?? 0}h</td></tr>
        <tr><td>Total Requests</td><td>${taskStats?.total || 0}</td></tr>
        <tr><td>Overdue Tasks</td><td>${taskStats?.overdue || 0}</td></tr>
        </tbody></table>`;
    } else if (activeTab === "requests") {
      html = `<table><thead><tr><th>Day</th><th>Submitted</th><th>Resolved</th></tr></thead><tbody>
        ${resolutionTimeline.map((r: any) => `<tr><td>${r.day}</td><td>${r.submitted}</td><td>${r.resolved}</td></tr>`).join("")}
        </tbody></table>`;
    } else if (activeTab === "campaigns") {
      html = `<table><thead><tr><th>District</th><th>Campaigns</th><th>Volunteers</th></tr></thead><tbody>
        ${coverageData.map((c: any) => `<tr><td>${c.district || c.name}</td><td>${c.campaigns || c.value}</td><td>${c.volunteers || 0}</td></tr>`).join("")}
        </tbody></table>`;
    }
    if (html) exportPDF(`LocalAid Analytics - ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}`, html);
  };

  return (
    <div className="space-y-6">
      {analyticsError && !analyticsLoading && (
        <ApiConnectionError message={analyticsError} onRetry={() => {
          setAnalyticsLoading(true);
          setAnalyticsError(null);
          Promise.allSettled([
            api.getTaskStats().then(setTaskStats),
            api.request("/admin/tasks/completion-metrics").then(setMetrics),
            api.getRegistrationTrend().then(setRegistrationTrend),
            api.getPriorityBreakdown().then(setPriorityData),
            api.getResolutionTimeline().then(setResolutionTimeline),
            api.getDistrictCoverage().then(setCoverageData),
          ]).then((results) => {
            const failures = results.filter((r) => r.status === "rejected");
            if (failures.length === results.length) {
              setAnalyticsError(t("analytics.loadError"));
            }
          }).finally(() => setAnalyticsLoading(false));
        }} />
      )}

      {analyticsLoading && !analyticsError ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 className="h-8 w-8 text-[#0B6B4A] animate-spin" />
          <p className="text-sm text-[#64748B] dark:text-gray-400 font-medium">{t("analytics.loading")}</p>
        </div>
      ) : (
        <>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B6B4A]/10">
            <BarChart3 className="h-5 w-5 text-[#0B6B4A]" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.dashboard")}</h2>
            <p className="text-sm text-[#64748B] dark:text-gray-400">{t("analytics.subtitle")}</p>
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-1.5 flex flex-wrap gap-1">
        {[
          { key: "overview", label: t("analytics.overviewUsers") },
          { key: "requests", label: t("analytics.requestsTasks") },
          { key: "campaigns", label: t("analytics.campaignsImpact") },
          { key: "impact", label: t("analytics.impactReport") },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
              activeTab === tab.key
                ? "bg-[#0B6B4A] text-white shadow-sm"
                : "text-[#64748B] dark:text-gray-400 hover:text-[#0F172A] dark:text-[#E8EDE9] hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
        {activeTab !== "impact" && (
          <div className="flex items-center gap-1.5 ml-auto">
            <button onClick={handleTabExportCSV} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 transition-colors flex items-center gap-1.5 text-[#64748B] dark:text-gray-400">
              <Download className="h-3.5 w-3.5" /> {t("analytics.csv")}
            </button>
            <button onClick={handleTabExportPDF} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 transition-colors flex items-center gap-1.5 text-[#64748B] dark:text-gray-400">
              <FileDown className="h-3.5 w-3.5" /> {t("analytics.pdf")}
            </button>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            title: t("analytics.completionRate"),
            value: `${metrics?.completionRate ?? 0}%`,
            desc: t("analytics.overallResolutionRate"),
            icon: Trophy,
            color: "text-emerald-600",
            bg: "bg-emerald-50",
            navSection: "tasks",
            navParams: { status: "completed" },
          },
          {
            title: t("analytics.avgTime"),
            value: `${metrics?.averageCompletionTimeHours ?? 0}h`,
            desc: t("analytics.avgResponseTime"),
            icon: Activity,
            color: "text-[#0B6B4A]",
            bg: "bg-green-50",
            navSection: "tasks",
            navParams: { status: "in_progress" },
          },
          {
            title: isNgoAdmin ? t("analytics.myRequests") : t("analytics.totalRequests"),
            value: isNgoAdmin
              ? dashboardData?.totalNgoRequests || 0
              : taskStats?.total || dashboardData?.totalRequests || 0,
            desc: t("analytics.cumulativeRequests"),
            icon: ClipboardList,
            color: "text-[#F58A2A]",
            bg: "bg-orange-50",
            navSection: "tasks",
            navParams: { status: "all" },
          },
          {
            title: t("analytics.overdue"),
            value: taskStats?.overdue || 0,
            desc: t("analytics.overdueTasks"),
            icon: ShieldAlert,
            color: "text-red-500",
            bg: "bg-red-50",
            navSection: "tasks",
            navParams: { status: "submitted" },
          },
        ].map((s, i) => (
          <div
            key={i}
            className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4 flex items-center justify-between cursor-pointer hover:shadow-md transition-all"
            onClick={() => onNavigate?.(s.navSection, s.navParams)}
          >
            <div>
              <p className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider truncate">{s.title}</p>
              <h4 className="text-2xl font-bold tracking-tight mt-1 text-[#0F172A] dark:text-[#E8EDE9]">{s.value}</h4>
              <p className="text-[10px] text-[#64748B] dark:text-gray-400 mt-0.5">{s.desc}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className={`p-3 rounded-xl ${s.bg} ${s.color}`}>
                <s.icon className="h-5 w-5" />
              </div>
              <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
            </div>
          </div>
        ))}
      </div>

      {/* Overview & Demographics Tab */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* User Summary Tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: t("analytics.totalCitizens"), value: totalCitizens, color: "text-[#0B6B4A]", bg: "bg-green-50", Icon: Users, nav: "users", params: { role: "citizen" } },
              { label: t("analytics.totalVolunteers"), value: totalVolunteers, color: "text-emerald-600", bg: "bg-emerald-50", Icon: UserCheck, nav: "users", params: { role: "volunteer" } },
              { label: t("analytics.ngoAdmins"), value: totalNgoAdmins, color: "text-[#F58A2A]", bg: "bg-orange-50", Icon: Building2, nav: "users", params: { role: "admin" } },
              { label: t("analytics.superAdmins"), value: totalSuperAdmins, color: "text-rose-500", bg: "bg-rose-50", Icon: UserCog, nav: "users", params: { role: "superadmin" } },
            ].map((tile, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4 flex items-center justify-between cursor-pointer hover:shadow-md transition-all"
                onClick={() => onNavigate?.(tile.nav, tile.params)}
              >
                <div>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{tile.label}</p>
                  <h4 className={`text-2xl font-bold tracking-tight mt-1 ${tile.color}`}>{tile.value}</h4>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`p-3 rounded-xl ${tile.bg} ${tile.color}`}>
                    <tile.Icon className="h-5 w-5" />
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.userDemographics")}</h3>
                  <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.userDemographicsDesc")}</p>
                </div>
                <button
                  className="text-xs text-[#0B6B4A] hover:text-[#0B6B4A]/80 flex items-center gap-1 font-medium"
                  onClick={() => onNavigate?.("users", { role: "all" })}
                >
                  {t("analytics.viewAll")} <ChevronRight className="h-3 w-3" />
                </button>
              </div>
              <div className="p-5">
                    {registrationTrend.length === 0 ? (
                      <div className="h-72 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                          <BarChart3 className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                        <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                      </div>
                    ) : (
                      <div className="h-72 cursor-pointer" onClick={() => onNavigate?.("users", { role: "all" })}>
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={registrationTrend} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id="colorCitizens" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0B6B4A" stopOpacity={0.15}/>
                                <stop offset="95%" stopColor="#0B6B4A" stopOpacity={0}/>
                              </linearGradient>
                              <linearGradient id="colorVolunteers" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#F58A2A" stopOpacity={0.15}/>
                                <stop offset="95%" stopColor="#F58A2A" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                            <XAxis dataKey="month" tick={tickStyle} axisLine={false} tickLine={false} />
                            <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                            <Tooltip content={<CustomTip />} />
                            <Legend verticalAlign="top" height={36} iconType="circle" />
                            <Area name={t("analytics.citizens")} type="monotone" dataKey="citizens" stroke="#0B6B4A" fillOpacity={1} fill="url(#colorCitizens)" strokeWidth={2} />
                            <Area name={t("analytics.volunteers")} type="monotone" dataKey="volunteers" stroke="#F58A2A" fillOpacity={1} fill="url(#colorVolunteers)" strokeWidth={2} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33]">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.usersShare")}</h3>
                <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.usersShareDesc")}</p>
              </div>
              <div className="p-5 flex flex-col items-center justify-center">
                {superData.every(d => d.v === 0) ? (
                      <div className="h-60 flex flex-col items-center justify-center text-center gap-3 w-full">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                          <Users className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                        <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                      </div>
                    ) : (
                      <>
                    <div className="h-60 w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={superData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={90}
                            paddingAngle={5}
                            dataKey="v"
                            nameKey="n"
                            strokeWidth={2}
                            stroke="#FFFFFF"
                          >
                            {superData.map((_, i) => (
                              <Cell key={i} fill={C[i % C.length]} />
                            ))}
                          </Pie>
                          <Tooltip content={<CustomTip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs w-full mt-2">
                      {[
                        { label: superData[0]?.n, count: superData[0]?.v, role: "citizen" },
                        { label: superData[1]?.n, count: superData[1]?.v, role: "volunteer" },
                        { label: superData[2]?.n, count: superData[2]?.v, role: "admin" },
                        { label: superData[3]?.n, count: superData[3]?.v, role: "superadmin" },
                      ].map((d, i) => (
                        <button
                          key={i}
                          className="flex items-center gap-2 hover:bg-slate-50 rounded-lg px-2 py-1.5 transition-colors text-left"
                          onClick={() => onNavigate?.("users", { role: d.role })}
                        >
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: C[i % C.length] }} />
                          <span className="text-[#64748B] dark:text-gray-400 truncate">{d.label} ({d.count})</span>
                          <ChevronRight className="h-3 w-3 text-[#64748B] dark:text-gray-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                    </>
                    )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Requests & Tasks Tab */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: t("analytics.pendingRequests"), value: dashboardData?.pendingRequests || 0, color: "text-amber-600", bg: "bg-amber-50", nav: "tasks", params: { status: "submitted" } },
              { label: t("analytics.inProgress"), value: dashboardData?.requestStatusCounts?.in_progress || 0, color: "text-[#0B6B4A]", bg: "bg-green-50", nav: "tasks", params: { status: "in_progress" } },
              { label: t("analytics.completedTasks"), value: dashboardData?.requestStatusCounts?.completed || 0, color: "text-emerald-600", bg: "bg-emerald-50", nav: "tasks", params: { status: "completed" } },
              { label: t("analytics.totalRequests"), value: taskStats?.total || dashboardData?.totalRequests || 0, color: "text-[#F58A2A]", bg: "bg-orange-50", nav: "tasks", params: { status: "all" } },
            ].map((tile, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4 flex items-center justify-between cursor-pointer hover:shadow-md transition-all"
                onClick={() => onNavigate?.(tile.nav, tile.params)}
              >
                <div>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{tile.label}</p>
                  <h4 className={`text-2xl font-bold tracking-tight mt-1 ${tile.color}`}>{tile.value}</h4>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition-all" onClick={() => onNavigate?.("tasks", { status: "all" })}>
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.weeklyResolution")}</h3>
                  <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.weeklyResolutionDesc")}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
              </div>
              <div className="p-5">
                {resolutionTimeline.length === 0 ? (
                      <div className="h-72 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                          <ClipboardList className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                        <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                      </div>
                    ) : (
                      <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={resolutionTimeline}>
                          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                          <XAxis dataKey="day" tick={tickStyle} axisLine={false} tickLine={false} />
                          <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                          <Tooltip content={<CustomTip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" />
                          <Line name={t("analytics.submittedRequests")} type="monotone" dataKey="submitted" stroke="#22C55E" strokeWidth={2} activeDot={{ r: 6 }} dot={{ r: 3 }} />
                          <Line name={t("analytics.resolvedRequests")} type="monotone" dataKey="resolved" stroke="#0B6B4A" strokeWidth={2} dot={{ r: 3 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition-all" onClick={() => onNavigate?.("tasks", { status: "all" })}>
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.categoryAllocation")}</h3>
                  <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.categoryAllocationDesc")}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
              </div>
              <div className="p-5">
                {catD.length === 0 ? (
                      <div className="h-72 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                          <BarChart3 className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                        <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                      </div>
                    ) : (
                      <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={catD} barCategoryGap="25%">
                          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                          <XAxis dataKey="n" tick={tickStyle} axisLine={false} tickLine={false} />
                          <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                          <Tooltip content={<CustomTip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" />
                          <Bar dataKey="total" name={t("analytics.totalRequests")} fill="#0B6B4A" radius={[6, 6, 0, 0]} maxBarSize={35} />
                          <Bar dataKey="done" name={t("analytics.resolvedTasks")} fill="#F58A2A" radius={[6, 6, 0, 0]} maxBarSize={35} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition-all lg:col-span-2" onClick={() => onNavigate?.("tasks", { status: "all" })}>
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.priorityMatrix")}</h3>
                  <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.priorityMatrixDesc")}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
              </div>
              <div className="p-5">
                {priorityData.length === 0 ? (
                      <div className="h-72 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                          <BarChart3 className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                        <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                      </div>
                    ) : (
                      <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={priorityData} barCategoryGap="30%">
                          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                          <XAxis dataKey="name" tick={tickStyle} axisLine={false} tickLine={false} />
                          <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                          <Tooltip content={<CustomTip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" />
                          <Bar dataKey="count" name={t("analytics.reportedIncidents")} fill="#22C55E" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="completed" name={t("analytics.completedResponse")} fill="#0B6B4A" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Campaigns & NGO Impact Tab */}
      {activeTab === "campaigns" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: t("analytics.totalCampaigns"), value: dashboardData?.totalCampaigns || 0, color: "text-slate-600", bg: "bg-slate-100", nav: "campaigns", params: { status: "all" } },
              { label: t("analytics.activeCampaigns"), value: dashboardData?.activeCampaigns || 0, color: "text-emerald-600", bg: "bg-emerald-50", nav: "campaigns", params: { status: "active" } },
              { label: t("dashboard.upcoming"), value: dashboardData?.upcomingCampaigns || 0, color: "text-[#0B6B4A]", bg: "bg-green-50", nav: "campaigns", params: { status: "draft" } },
              { label: t("status.completed"), value: dashboardData?.completedCampaigns || 0, color: "text-[#0B6B4A]", bg: "bg-green-50", nav: "campaigns", params: { status: "completed" } },
            ].map((tile, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4 flex items-center justify-between cursor-pointer hover:shadow-md transition-all"
                onClick={() => onNavigate?.(tile.nav, tile.params)}
              >
                <div>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{tile.label}</p>
                  <h4 className={`text-2xl font-bold tracking-tight mt-1 ${tile.color}`}>{tile.value}</h4>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition-all lg:col-span-2" onClick={() => onNavigate?.("campaigns", { status: "all" })}>
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.districtCoverage")}</h3>
                  <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.districtOutreachDesc")}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
              </div>
              <div className="p-5">
                {coverageData.length === 0 ? (
                      <div className="h-80 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                          <Megaphone className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                        <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                      </div>
                    ) : (
                      <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={coverageData}>
                          <PolarGrid stroke={gridStroke} />
                          <PolarAngleAxis dataKey="district" tick={tickStyle} />
                          <PolarRadiusAxis tick={tickStyle} axisLine={false} />
                          <Radar name={t("analytics.activeCampaigns")} dataKey="campaigns" stroke="#22C55E" fill="#22C55E" fillOpacity={0.2} />
                          <Radar name={t("analytics.localVolunteers")} dataKey="volunteers" stroke="#0B6B4A" fill="#0B6B4A" fillOpacity={0.1} />
                          <Tooltip content={<CustomTip />} />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                    )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33]">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.regionalAllocations")}</h3>
                <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.coverageShareDesc")}</p>
              </div>
              <div className="p-5 flex flex-col items-center justify-center">
                {coverageData.length === 0 ? (
                  <div className="h-60 flex flex-col items-center justify-center text-center gap-3 w-full">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                      <Megaphone className="h-6 w-6 text-[#64748B] dark:text-gray-400" />
                    </div>
                    <p className="text-sm font-medium text-[#64748B] dark:text-gray-400">{t("analytics.noData")}</p>
                    <p className="text-xs text-[#64748B]/60 dark:text-gray-500 max-w-[200px]">{t("analytics.noDataDesc")}</p>
                  </div>
                ) : (
                  <>
                <div className="h-60 w-full flex items-center justify-center cursor-pointer" onClick={() => onNavigate?.("campaigns", { status: "all" })}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={coverageData}
                        cx="50%"
                        cy="50%"
                        innerRadius={0}
                        outerRadius={85}
                        dataKey="campaigns"
                        nameKey="district"
                        strokeWidth={2}
                        stroke="#FFFFFF"
                      >
                        {coverageData.map((_, i) => (
                          <Cell key={i} fill={C[i % C.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] w-full mt-3">
                  {coverageData.map((d, i) => (
                    <button
                      key={i}
                      className="flex items-center gap-1.5 hover:bg-slate-50 rounded-lg px-2 py-1 transition-colors text-left"
                      onClick={() => onNavigate?.("campaigns", { status: "active" })}
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: C[i % C.length] }} />
                      <span className="text-[#64748B] dark:text-gray-400 truncate">{d.district} ({d.campaigns})</span>
                    </button>
                  ))}
                </div>
                </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Impact Report Tab */}
      {activeTab === "impact" && (
        <div className="space-y-6">
          {/* Date Range Picker */}
          <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33]">
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.generateReport")}</h3>
              <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.generateReportDesc")}</p>
            </div>
            <div className="p-5">
              <div className="flex flex-col sm:flex-row items-end gap-4">
                <div className="flex-1 w-full">
                  <label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider mb-1.5 block">{t("analytics.startDate")}</label>
                  <input
                    type="date"
                    value={reportDateRange.start}
                    onChange={(e) => setReportDateRange((p) => ({ ...p, start: e.target.value }))}
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6B4A]/30 focus:border-[#0B6B4A]"
                  />
                </div>
                <div className="flex-1 w-full">
                  <label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider mb-1.5 block">{t("analytics.endDate")}</label>
                  <input
                    type="date"
                    value={reportDateRange.end}
                    onChange={(e) => setReportDateRange((p) => ({ ...p, end: e.target.value }))}
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6B4A]/30 focus:border-[#0B6B4A]"
                  />
                </div>
                <button
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                  className="px-6 py-2 rounded-xl bg-[#0B6B4A] text-white text-sm font-semibold hover:bg-[#0B6B4A]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0 shadow-sm"
                >
                  {reportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                  {t("analytics.generateBtn")}
                </button>
              </div>
            </div>
          </div>

          {/* Report Display */}
          {impactReport && (
            <div id="impact-report-content" className="space-y-6">
              {/* Report Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.impactReport")}</h3>
                  <p className="text-sm text-[#64748B] dark:text-gray-400">
                    {impactReport.period.start} to {impactReport.period.end}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (!impactReport) return;
                      const rows = [
                        ...impactReport.topCategories.map((c) => ({ Type: "Category", Name: c.category, Count: c.count, Percentage: `${c.percentage}%` })),
                        ...impactReport.districtBreakdown.map((d) => ({ Type: "District", Name: d.district, Count: d.requests, Percentage: `${d.resolved} resolved` })),
                        ...impactReport.volunteerPerformance.map((v) => ({ Type: "Volunteer", Name: v.name, Count: v.tasksCompleted, Percentage: `Rating: ${v.rating}` })),
                      ];
                      exportCSV(rows, "localaid_impact_report.csv");
                    }}
                    className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] text-sm font-medium hover:bg-slate-50 transition-colors flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    {t("analytics.exportCsv")}
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] text-sm font-medium hover:bg-slate-50 transition-colors flex items-center gap-2"
                  >
                    <FileDown className="h-4 w-4" />
                    {t("analytics.exportPdf")}
                  </button>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: t("analytics.totalRequests"), value: impactReport.summary.totalRequests, color: "text-[#F58A2A]", bg: "bg-orange-50", Icon: ClipboardList },
                  { label: t("analytics.resolutionRate"), value: `${impactReport.summary.resolutionRate}%`, color: "text-emerald-600", bg: "bg-emerald-50", Icon: Trophy },
                  { label: t("analytics.activeVolunteers"), value: impactReport.summary.activeVolunteers, color: "text-[#0B6B4A]", bg: "bg-green-50", Icon: UserCheck },
                  { label: t("analytics.completedCampaigns"), value: impactReport.summary.completedCampaigns, color: "text-amber-600", bg: "bg-amber-50", Icon: Award },
                ].map((card, i) => (
                  <div key={i} className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{card.label}</p>
                      <h4 className={`text-2xl font-bold tracking-tight mt-1 ${card.color}`}>{card.value}</h4>
                    </div>
                    <div className={`p-3 rounded-xl ${card.bg} ${card.color}`}>
                      <card.Icon className="h-5 w-5" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Additional Summary Details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: t("analytics.resolvedRequests"), value: impactReport.summary.resolvedRequests },
                  { label: t("analytics.totalVolunteers"), value: impactReport.summary.totalVolunteers },
                  { label: t("analytics.totalCampaigns"), value: impactReport.summary.totalCampaigns },
                  { label: t("analytics.avgResolutionTime"), value: impactReport.summary.averageResolutionTime },
                ].map((item, i) => (
                  <div key={i} className="rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] p-4 bg-[#F8FAFC]/50">
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{item.label}</p>
                    <p className="text-lg font-bold mt-0.5 text-[#0F172A] dark:text-[#E8EDE9]">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* Top Categories Table */}
              <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33]">
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.topCategories")}</h3>
                  <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.topCategoriesDesc")}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC]/80">
                        <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableHash")}</th>
                        <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableCategory")}</th>
                        <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableRequests")}</th>
                        <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tablePercentage")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {impactReport.topCategories.map((cat, i) => (
                        <tr key={i} className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 transition-colors">
                          <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">{i + 1}</td>
                          <td className="px-5 py-3 font-medium text-[#0F172A] dark:text-[#E8EDE9]">{cat.category}</td>
                          <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">{cat.count}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden max-w-[120px]">
                                <div
                                  className="h-full rounded-full bg-[#0B6B4A]"
                                  style={{ width: `${cat.percentage}%` }}
                                />
                              </div>
                              <span className="text-[#64748B] dark:text-gray-400">{cat.percentage}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* District Breakdown & Volunteer Performance side by side */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33]">
                    <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.districtBreakdown")}</h3>
                    <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.districtBreakdownDesc")}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC]/80">
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableDistrict")}</th>
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableRequests")}</th>
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableResolved")}</th>
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableRate")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {impactReport.districtBreakdown.map((d, i) => (
                          <tr key={i} className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 transition-colors">
                            <td className="px-5 py-3 font-medium text-[#0F172A] dark:text-[#E8EDE9]">{d.district}</td>
                            <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">{d.requests}</td>
                            <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">{d.resolved}</td>
                            <td className="px-5 py-3">
                              <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                d.requests > 0 && (d.resolved / d.requests) >= 0.8
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : d.requests > 0 && (d.resolved / d.requests) >= 0.5
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : "bg-red-50 text-red-700 border border-red-200"
                              }`}>
                                {d.requests > 0 ? Math.round((d.resolved / d.requests) * 100) : 0}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33]">
                    <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.volunteerPerformance")}</h3>
                    <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.volunteerPerformanceDesc")}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC]/80">
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableVolunteer")}</th>
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableTasksCompleted")}</th>
                          <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">{t("analytics.tableRating")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {impactReport.volunteerPerformance.map((v, i) => (
                          <tr key={i} className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 transition-colors">
                            <td className="px-5 py-3 font-medium text-[#0F172A] dark:text-[#E8EDE9]">{v.name}</td>
                            <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">{v.tasksCompleted}</td>
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-1">
                                <Trophy className="h-3 w-3 text-amber-500" />
                                <span className="font-semibold text-[#0F172A] dark:text-[#E8EDE9]">{v.rating}</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!impactReport && !reportLoading && (
            <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm">
              <div className="py-16 flex flex-col items-center justify-center text-center">
                <div className="p-4 rounded-2xl bg-[#F8FAFC] mb-4">
                  <ClipboardList className="h-8 w-8 text-[#64748B] dark:text-gray-400" />
                </div>
                <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#E8EDE9] mb-1">{t("analytics.noReport")}</h4>
                <p className="text-xs text-[#64748B] dark:text-gray-400 max-w-sm">
                  {t("analytics.noReportDesc")}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tables & Recent Actions List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dashboardData?.recentRequests?.length > 0 && (
          <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.incidentTriage")}</h3>
                <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.incidentTriageDesc")}</p>
              </div>
              <button
                className="text-xs text-[#0B6B4A] hover:text-[#0B6B4A]/80 flex items-center gap-1 font-medium"
                onClick={() => onNavigate?.("tasks", { status: "all" })}
              >
                {t("analytics.viewAll")} <ChevronRight className="h-3 w-3" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC]/80">
                    <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                      {t("analytics.tableTitle")}
                    </th>
                    <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                      {t("analytics.tableRequester")}
                    </th>
                    <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                      {t("analytics.tableStatus")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardData.recentRequests.slice(0, 5).map((r: any) => (
                    <tr
                      key={r.id}
                      className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 transition-colors cursor-pointer"
                      onClick={() => onNavigate?.("tasks", { status: r.status || "all" })}
                    >
                      <td className="px-5 py-3 font-medium text-[#0F172A] dark:text-[#E8EDE9] truncate max-w-[160px]">
                        {r.title}
                      </td>
                      <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">
                        {r.citizenName}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            r.status === "completed" || r.status === "resolved"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : r.status === "in_progress" || r.status === "accepted"
                                ? "bg-green-50 text-blue-700 border border-blue-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {t("status." + r.status) || r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {dashboardData?.ngoCampaigns?.length > 0 && (
          <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("analytics.activeNgoCampaigns")}</h3>
                <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5">{t("analytics.activeNgoCampaignsDesc")}</p>
              </div>
              <button
                className="text-xs text-[#0B6B4A] hover:text-[#0B6B4A]/80 flex items-center gap-1 font-medium"
                onClick={() => onNavigate?.("campaigns", { status: "all" })}
              >
                {t("analytics.viewAll")} <ChevronRight className="h-3 w-3" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC]/80">
                    <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                      {t("campaigns.tableTitle")}
                    </th>
                    <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                      {t("campaigns.tableStatus")}
                    </th>
                    <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                      {t("campaigns.tableDate")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardData.ngoCampaigns.slice(0, 5).map((c: any) => (
                    <tr
                      key={c.id}
                      className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 transition-colors cursor-pointer"
                      onClick={() => onNavigate?.("campaigns", { status: c.status || "all" })}
                    >
                      <td className="px-5 py-3 font-medium text-[#0F172A] dark:text-[#E8EDE9] truncate max-w-[160px]">
                        {c.title || c.name}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            c.status === "active" || c.status === "published"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-50 text-slate-600 border border-slate-200"
                          }`}
                        >
                          {t("status." + (c.status || "draft")) || c.status || "draft"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-[#64748B] dark:text-gray-400">
                        {c.eventDate
                          ? new Date(c.eventDate).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })
                          : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
