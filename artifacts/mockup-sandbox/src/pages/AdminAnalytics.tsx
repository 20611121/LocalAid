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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useTranslation } from "@/lib/i18n/context";
import { Users, ClipboardList, Activity, Trophy, ShieldAlert, Award, ChevronRight, UserCheck, Building2, UserCog, FileDown, Loader2, Download } from "lucide-react";
import { toast } from "@/components/ui/toast";
import * as api from "@/lib/api";
import { ApiConnectionError } from "@/components/ApiConnectionError";

interface Props {
  dashboardData: any;
  isSuperAdmin: boolean;
  isNgoAdmin: boolean;
  onNavigate?: (section: string, params?: Record<string, string>) => void;
}

const C = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

function CustomTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-background/95 backdrop-blur-sm px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-foreground mb-0.5">{label}</p>
      {payload.map((p: any, i: number) => (
        <div
          key={i}
          className="flex items-center gap-1.5 text-muted-foreground"
        >
          <span
            className="inline-block w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: p.color }}
          />
          <span>
            {p.name || p.dataKey}:{" "}
            <span className="font-semibold text-foreground">{p.value}</span>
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
      toast.error("Please select start and end dates");
      return;
    }
    setReportLoading(true);
    try {
      const report = await api.generateImpactReport({
        startDate: reportDateRange.start,
        endDate: reportDateRange.end,
      });
      setImpactReport(report);
      toast.success("Impact report generated");
    } catch (err) {
      toast.error("Failed to generate report");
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
        setAnalyticsError("Failed to load analytics data");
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

  const gridStroke = "hsl(var(--border))";
  const tickStyle = { fontSize: 11, fill: "hsl(var(--muted-foreground))" };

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
              setAnalyticsError("Failed to load analytics data");
            }
          }).finally(() => setAnalyticsLoading(false));
        }} />
      )}
      {/* Tab Select Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-4 gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Analytics Dashboard</h2>
          <p className="text-sm text-muted-foreground">Comprehensive system-wide performance, demographics, and response coverage metrics.</p>
        </div>
        <div className="flex bg-muted p-1 rounded-lg shrink-0">
          <button
            onClick={() => setActiveTab("overview")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "overview" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Overview & Users
          </button>
          <button
            onClick={() => setActiveTab("requests")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "requests" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Requests & Tasks
          </button>
          <button
            onClick={() => setActiveTab("campaigns")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "campaigns" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Campaigns & NGO Impact
          </button>
          <button
            onClick={() => setActiveTab("impact")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "impact" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Impact Report
          </button>
        </div>
        {activeTab !== "impact" && (
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleTabExportCSV} className="px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:bg-muted transition-colors flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button onClick={handleTabExportPDF} className="px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:bg-muted transition-colors flex items-center gap-1.5">
              <FileDown className="h-3.5 w-3.5" /> PDF
            </button>
          </div>
        )}
      </div>

      {/* KPI card statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            title: t("analytics.completionRate"),
            value: `${metrics?.completionRate ?? 0}%`,
            desc: "Overall request resolution rate",
            icon: Trophy,
            color: "text-emerald-600",
            navSection: "tasks",
            navParams: { status: "completed" },
          },
          {
            title: t("analytics.avgTime"),
            value: `${metrics?.averageCompletionTimeHours ?? 0}h`,
            desc: "Average volunteer response window",
            icon: Activity,
            color: "text-blue-600",
            navSection: "tasks",
            navParams: { status: "in_progress" },
          },
          {
            title: isNgoAdmin ? t("analytics.myRequests") : t("analytics.totalRequests"),
            value: isNgoAdmin
              ? dashboardData?.totalNgoRequests || 0
              : taskStats?.total || dashboardData?.totalRequests || 0,
            desc: "Cumulative requests created",
            icon: ClipboardList,
            color: "text-purple-600",
            navSection: "tasks",
            navParams: { status: "all" },
          },
          {
            title: t("analytics.overdue"),
            value: taskStats?.overdue || 0,
            desc: "Tasks pending beyond deadline",
            icon: ShieldAlert,
            color: "text-rose-600",
            navSection: "tasks",
            navParams: { status: "submitted" },
          },
        ].map((s, i) => (
          <Card
            key={i}
            className="border shadow-sm cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => onNavigate?.(s.navSection, s.navParams)}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground truncate">{s.title}</p>
                <h4 className="text-2xl font-bold tracking-tight mt-1">{s.value}</h4>
                <p className="text-[10px] text-muted-foreground mt-0.5">{s.desc}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className={`p-3 rounded-lg bg-muted/40 ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Overview & Demographics Tab */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* User Summary Tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Citizens", value: totalCitizens, color: "text-blue-600", bg: "bg-blue-100", Icon: Users, nav: "users", params: { role: "citizen" } },
              { label: "Total Volunteers", value: totalVolunteers, color: "text-emerald-600", bg: "bg-emerald-100", Icon: UserCheck, nav: "users", params: { role: "volunteer" } },
              { label: "NGO Admins", value: totalNgoAdmins, color: "text-purple-600", bg: "bg-purple-100", Icon: Building2, nav: "users", params: { role: "admin" } },
              { label: "Super Admins", value: totalSuperAdmins, color: "text-rose-600", bg: "bg-rose-100", Icon: UserCog, nav: "users", params: { role: "superadmin" } },
            ].map((tile, i) => (
              <Card
                key={i}
                className="shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => onNavigate?.(tile.nav, tile.params)}
              >
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{tile.label}</p>
                    <h4 className={`text-2xl font-bold tracking-tight mt-1 ${tile.color}`}>{tile.value}</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`p-3 rounded-lg ${tile.bg} ${tile.color}`}>
                      <tile.Icon className="h-5 w-5" />
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">User Demographics & Platform Growth</CardTitle>
                  <CardDescription>Monthly registration volume breakdown for volunteers and citizens.</CardDescription>
                </div>
                <button
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                  onClick={() => onNavigate?.("users", { role: "all" })}
                >
                  View all <ChevronRight className="h-3 w-3" />
                </button>
              </CardHeader>
              <CardContent>
                <div className="h-72 cursor-pointer" onClick={() => onNavigate?.("users", { role: "all" })}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={registrationTrend} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCitizens" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorVolunteers" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="month" tick={tickStyle} axisLine={false} tickLine={false} />
                      <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTip />} />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Area name="Citizens" type="monotone" dataKey="citizens" stroke="hsl(var(--chart-1))" fillOpacity={1} fill="url(#colorCitizens)" />
                      <Area name="Volunteers" type="monotone" dataKey="volunteers" stroke="hsl(var(--chart-2))" fillOpacity={1} fill="url(#colorVolunteers)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Platform Users Share</CardTitle>
                  <CardDescription>Breakdown of role distributions.</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center">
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
                        stroke="hsl(var(--background))"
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
                      className="flex items-center gap-2 hover:bg-muted/50 rounded px-1 py-0.5 transition-colors text-left"
                      onClick={() => onNavigate?.("users", { role: d.role })}
                    >
                      <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: C[i % C.length] }} />
                      <span className="text-muted-foreground truncate">{d.label} ({d.count})</span>
                      <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Requests & Tasks Tab */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          {/* Request Summary Tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Pending Requests", value: dashboardData?.pendingRequests || 0, color: "text-amber-600", bg: "bg-amber-100", nav: "tasks", params: { status: "submitted" } },
              { label: "In Progress", value: dashboardData?.requestStatusCounts?.in_progress || 0, color: "text-blue-600", bg: "bg-blue-100", nav: "tasks", params: { status: "in_progress" } },
              { label: "Completed Tasks", value: dashboardData?.requestStatusCounts?.completed || 0, color: "text-green-600", bg: "bg-green-100", nav: "tasks", params: { status: "completed" } },
              { label: "Total Requests", value: taskStats?.total || dashboardData?.totalRequests || 0, color: "text-purple-600", bg: "bg-purple-100", nav: "tasks", params: { status: "all" } },
            ].map((tile, i) => (
              <Card
                key={i}
                className="shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => onNavigate?.(tile.nav, tile.params)}
              >
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{tile.label}</p>
                    <h4 className={`text-2xl font-bold tracking-tight mt-1 ${tile.color}`}>{tile.value}</h4>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => onNavigate?.("tasks", { status: "all" })}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Weekly Requests Resolution vs Submissions</CardTitle>
                  <CardDescription>Daily comparison of submitted aid requests versus resolved events.</CardDescription>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={resolutionTimeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="day" tick={tickStyle} axisLine={false} tickLine={false} />
                      <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTip />} />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Line name="Submitted Requests" type="monotone" dataKey="submitted" stroke="hsl(var(--chart-4))" strokeWidth={2} activeDot={{ r: 8 }} />
                      <Line name="Resolved Requests" type="monotone" dataKey="resolved" stroke="hsl(var(--chart-2))" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => onNavigate?.("tasks", { status: "all" })}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Emergency Requests Category Allocation</CardTitle>
                  <CardDescription>Volume of requests categorized by critical priority and fulfillment status.</CardDescription>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={catD} barCategoryGap="25%">
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="n" tick={tickStyle} axisLine={false} tickLine={false} />
                      <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTip />} />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Bar dataKey="total" name="Total Requests" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} maxBarSize={35} />
                      <Bar dataKey="done" name="Resolved Tasks" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} maxBarSize={35} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm lg:col-span-2 cursor-pointer hover:shadow-md transition-shadow" onClick={() => onNavigate?.("tasks", { status: "all" })}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Priority & Urgency Matrix Fulfillment</CardTitle>
                  <CardDescription>Breakdown of completion ratios across different urgency levels.</CardDescription>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priorityData} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="name" tick={tickStyle} axisLine={false} tickLine={false} />
                      <YAxis tick={tickStyle} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTip />} />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      <Bar dataKey="count" name="Reported Incidents" fill="hsl(var(--chart-4))" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="completed" name="Completed Response" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Campaigns & NGO Impact Tab */}
      {activeTab === "campaigns" && (
        <div className="space-y-4">
          {/* Campaign Summary Tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Campaigns", value: dashboardData?.totalCampaigns || 0, color: "text-gray-600", bg: "bg-gray-100", nav: "campaigns", params: { status: "all" } },
              { label: "Active Campaigns", value: dashboardData?.activeCampaigns || 0, color: "text-green-600", bg: "bg-green-100", nav: "campaigns", params: { status: "active" } },
              { label: "Upcoming", value: dashboardData?.upcomingCampaigns || 0, color: "text-blue-600", bg: "bg-blue-100", nav: "campaigns", params: { status: "draft" } },
              { label: "Completed", value: dashboardData?.completedCampaigns || 0, color: "text-emerald-600", bg: "bg-emerald-100", nav: "campaigns", params: { status: "completed" } },
            ].map((tile, i) => (
              <Card
                key={i}
                className="shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => onNavigate?.(tile.nav, tile.params)}
              >
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{tile.label}</p>
                    <h4 className={`text-2xl font-bold tracking-tight mt-1 ${tile.color}`}>{tile.value}</h4>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => onNavigate?.("campaigns", { status: "all" })}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Nepal Districts Outreach Coverage</CardTitle>
                  <CardDescription>Active campaigns and local volunteer densities by region.</CardDescription>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="80%" data={coverageData}>
                      <PolarGrid stroke={gridStroke} />
                      <PolarAngleAxis dataKey="district" tick={tickStyle} />
                      <PolarRadiusAxis tick={tickStyle} axisLine={false} />
                      <Radar name="Active Campaigns" dataKey="campaigns" stroke="hsl(var(--chart-4))" fill="hsl(var(--chart-4))" fillOpacity={0.25} />
                      <Radar name="Local Volunteers" dataKey="volunteers" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.15} />
                      <Tooltip content={<CustomTip />} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Regional Campaign Allocations</CardTitle>
                  <CardDescription>Coverage density share map.</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center">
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
                        stroke="hsl(var(--background))"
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
                      className="flex items-center gap-1.5 hover:bg-muted/50 rounded px-1 py-0.5 transition-colors text-left"
                      onClick={() => onNavigate?.("campaigns", { status: "active" })}
                    >
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: C[i % C.length] }} />
                      <span className="text-muted-foreground truncate">{d.district} ({d.campaigns})</span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Impact Report Tab */}
      {activeTab === "impact" && (
        <div className="space-y-6">
          {/* Date Range Picker */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Generate Impact Report</CardTitle>
              <CardDescription>Select a date range to generate a comprehensive impact analysis report.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row items-end gap-4">
                <div className="flex-1 w-full">
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Start Date</label>
                  <input
                    type="date"
                    value={reportDateRange.start}
                    onChange={(e) => setReportDateRange((p) => ({ ...p, start: e.target.value }))}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="flex-1 w-full">
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">End Date</label>
                  <input
                    type="date"
                    value={reportDateRange.end}
                    onChange={(e) => setReportDateRange((p) => ({ ...p, end: e.target.value }))}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <button
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                  className="px-5 py-2 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
                >
                  {reportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                  Generate Report
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Report Display */}
          {impactReport && (
            <div id="impact-report-content" className="space-y-6">
              {/* Report Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Impact Report</h3>
                  <p className="text-sm text-muted-foreground">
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
                    className="px-4 py-2 rounded-md border border-border bg-background text-sm font-medium hover:bg-muted transition-colors flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export CSV
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-md border border-border bg-background text-sm font-medium hover:bg-muted transition-colors flex items-center gap-2"
                  >
                    <FileDown className="h-4 w-4" />
                    Export PDF
                  </button>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Total Requests", value: impactReport.summary.totalRequests, color: "text-purple-600", bg: "bg-purple-100", Icon: ClipboardList },
                  { label: "Resolution Rate", value: `${impactReport.summary.resolutionRate}%`, color: "text-emerald-600", bg: "bg-emerald-100", Icon: Trophy },
                  { label: "Active Volunteers", value: impactReport.summary.activeVolunteers, color: "text-blue-600", bg: "bg-blue-100", Icon: UserCheck },
                  { label: "Completed Campaigns", value: impactReport.summary.completedCampaigns, color: "text-amber-600", bg: "bg-amber-100", Icon: Award },
                ].map((card, i) => (
                  <Card key={i} className="shadow-sm">
                    <CardContent className="p-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
                        <h4 className={`text-2xl font-bold tracking-tight mt-1 ${card.color}`}>{card.value}</h4>
                      </div>
                      <div className={`p-3 rounded-lg ${card.bg} ${card.color}`}>
                        <card.Icon className="h-5 w-5" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Additional Summary Details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Resolved Requests", value: impactReport.summary.resolvedRequests },
                  { label: "Total Volunteers", value: impactReport.summary.totalVolunteers },
                  { label: "Total Campaigns", value: impactReport.summary.totalCampaigns },
                  { label: "Avg Resolution Time", value: impactReport.summary.averageResolutionTime },
                ].map((item, i) => (
                  <div key={i} className="rounded-lg border border-border p-3 bg-muted/20">
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">{item.label}</p>
                    <p className="text-lg font-bold mt-0.5">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* Top Categories Table */}
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base font-semibold">Top Request Categories</CardTitle>
                  <CardDescription>Most frequently requested aid categories during this period.</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-t border-border bg-muted/20">
                        <th className="text-left px-4 py-2 font-medium text-muted-foreground">#</th>
                        <th className="text-left px-4 py-2 font-medium text-muted-foreground">Category</th>
                        <th className="text-left px-4 py-2 font-medium text-muted-foreground">Requests</th>
                        <th className="text-left px-4 py-2 font-medium text-muted-foreground">Percentage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {impactReport.topCategories.map((cat, i) => (
                        <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-2.5 text-muted-foreground">{i + 1}</td>
                          <td className="px-4 py-2.5 font-medium text-foreground">{cat.category}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">{cat.count}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden max-w-[120px]">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${cat.percentage}%` }}
                                />
                              </div>
                              <span className="text-muted-foreground">{cat.percentage}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              {/* District Breakdown & Volunteer Performance side by side */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">District Breakdown</CardTitle>
                    <CardDescription>Request volume and resolution by district.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-t border-border bg-muted/20">
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">District</th>
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Requests</th>
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Resolved</th>
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {impactReport.districtBreakdown.map((d, i) => (
                          <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-2.5 font-medium text-foreground">{d.district}</td>
                            <td className="px-4 py-2.5 text-muted-foreground">{d.requests}</td>
                            <td className="px-4 py-2.5 text-muted-foreground">{d.resolved}</td>
                            <td className="px-4 py-2.5">
                              <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                d.requests > 0 && (d.resolved / d.requests) >= 0.8
                                  ? "bg-green-100 text-green-700"
                                  : d.requests > 0 && (d.resolved / d.requests) >= 0.5
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-rose-100 text-rose-700"
                              }`}>
                                {d.requests > 0 ? Math.round((d.resolved / d.requests) * 100) : 0}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>

                <Card className="shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Volunteer Performance</CardTitle>
                    <CardDescription>Top performing volunteers by task completion.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-t border-border bg-muted/20">
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Volunteer</th>
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Tasks Completed</th>
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground">Rating</th>
                        </tr>
                      </thead>
                      <tbody>
                        {impactReport.volunteerPerformance.map((v, i) => (
                          <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-2.5 font-medium text-foreground">{v.name}</td>
                            <td className="px-4 py-2.5 text-muted-foreground">{v.tasksCompleted}</td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1">
                                <Trophy className="h-3 w-3 text-amber-500" />
                                <span className="font-semibold">{v.rating}</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!impactReport && !reportLoading && (
            <Card className="shadow-sm">
              <CardContent className="py-16 flex flex-col items-center justify-center text-center">
                <div className="p-4 rounded-full bg-muted/50 mb-4">
                  <ClipboardList className="h-8 w-8 text-muted-foreground" />
                </div>
                <h4 className="text-sm font-semibold mb-1">No Report Generated</h4>
                <p className="text-xs text-muted-foreground max-w-sm">
                  Select a start and end date above, then click "Generate Report" to view a comprehensive impact analysis.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Tables & Recent Actions List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dashboardData?.recentRequests?.length > 0 && (
          <Card className="border shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Platform Incident Triage</CardTitle>
                <CardDescription>Recent aid requests logged on the system.</CardDescription>
              </div>
              <button
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                onClick={() => onNavigate?.("tasks", { status: "all" })}
              >
                View all <ChevronRight className="h-3 w-3" />
              </button>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-t border-border bg-muted/20">
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                      {t("analytics.tableTitle")}
                    </th>
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                      {t("analytics.tableRequester")}
                    </th>
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                      {t("analytics.tableStatus")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardData.recentRequests.slice(0, 5).map((r: any) => (
                    <tr
                      key={r.id}
                      className="border-t border-border hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => onNavigate?.("tasks", { status: r.status || "all" })}
                    >
                      <td className="px-4 py-2.5 font-medium text-foreground truncate max-w-[160px]">
                        {r.title}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {r.citizenName}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            r.status === "completed" || r.status === "resolved"
                              ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                              : r.status === "in_progress" || r.status === "accepted"
                                ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
                                : "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {t("status." + r.status) || r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {dashboardData?.ngoCampaigns?.length > 0 && (
          <Card className="border shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Active NGO Campaigns</CardTitle>
                <CardDescription>Recently published and ongoing community campaigns.</CardDescription>
              </div>
              <button
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                onClick={() => onNavigate?.("campaigns", { status: "all" })}
              >
                View all <ChevronRight className="h-3 w-3" />
              </button>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-t border-border bg-muted/20">
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                      {t("campaigns.tableTitle")}
                    </th>
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                      {t("campaigns.tableStatus")}
                    </th>
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                      {t("campaigns.tableDate")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardData.ngoCampaigns.slice(0, 5).map((c: any) => (
                    <tr
                      key={c.id}
                      className="border-t border-border hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => onNavigate?.("campaigns", { status: c.status || "all" })}
                    >
                      <td className="px-4 py-2.5 font-medium text-foreground truncate max-w-[160px]">
                        {c.title || c.name}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            c.status === "active" || c.status === "published"
                              ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {t("status." + (c.status || "draft")) || c.status || "draft"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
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
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
