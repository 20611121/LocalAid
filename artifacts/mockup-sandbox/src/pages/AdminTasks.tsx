import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  RefreshCw,
  Search,
  Trash2,
  AlertCircle,
  Activity,
  UserCheck,
  Zap,
  Download,
  ClipboardList,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import AdminUserProfileDialog from "@/components/AdminUserProfileDialog";
import { useTranslation } from "@/lib/i18n/context";
import * as api from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { ApiConnectionError } from "@/components/ApiConnectionError";
import { useWebSocket } from "@/hooks/useWebSocket";

const statuses = [
  "all",
  "submitted",
  "accepted",
  "assigned",
  "in_progress",
  "completed",
  "resolved",
  "cancelled",
];
const categories = [
  "Food",
  "Medical",
  "Clothing",
  "Shelter",
  "Water",
  "Education",
  "Other",
];

const statusLabelGen = (t: (k: string) => string) => (status: string) =>
  ({
    submitted: t("tasks.statusPending"),
    accepted: t("tasks.statusAccepted"),
    assigned: t("tasks.statusAssigned"),
    in_progress: t("tasks.statusInProgress"),
    completed: t("tasks.statusCompleted"),
    resolved: t("tasks.statusResolved"),
    cancelled: t("tasks.statusCancelled"),
  })[status] || status;

const statusBadge = (status: string) =>
  ({
    submitted: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
    accepted: "bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800",
    assigned: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    in_progress: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    completed: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
    resolved: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    cancelled: "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800",
  })[status] || "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800";

const categoryBadge = (category: string) =>
  ({
    Food: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    Medical: "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
    Clothing: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    Shelter: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    Water: "bg-cyan-50 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800",
    Education: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    Other: "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800",
  })[category] || "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800";

type TaskForm = {
  title: string;
  description: string;
  category: string;
  urgency: number;
  status: string;
  assignedVolunteerId: string;
};

const emptyForm: TaskForm = {
  title: "",
  description: "",
  category: "Other",
  urgency: 1,
  status: "submitted",
  assignedVolunteerId: "unassigned",
};

export default function AdminTasks({ onAction }: { onAction?: () => void }) {
  const { t } = useTranslation();
  const statusLabel = statusLabelGen(t);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const userRole = (localStorage.getItem("user_role") || "").toLowerCase();
  const isSuperAdmin = userRole === "superadmin";

  const [tasks, setTasks] = useState<api.TaskDashboardRequest[]>([]);
  const [volunteers, setVolunteers] = useState<api.User[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [editingTask, setEditingTask] =
    useState<api.TaskDashboardRequest | null>(null);
  const [form, setForm] = useState<TaskForm>(emptyForm);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [autoRouteTaskId, setAutoRouteTaskId] = useState<string | null>(null);
  const [autoRouteResults, setAutoRouteResults] = useState<any>(null);
  const [stats, setStats] = useState<api.TaskStats>({
    total: 0,
    pending: 0,
    inProgress: 0,
    assigned: 0,
    completed: 0,
    overdue: 0,
  });

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [taskResult, statsResult] = await Promise.all([
        api.getTaskDashboard({
          search,
          status: statusFilter,
          page,
          limit: 12,
        }),
        api.getTaskStats(),
      ]);
      setTasks(taskResult.data || []);
      setTotalPages(taskResult.meta?.totalPages || 1);
      setStats(statsResult);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  const fetchVolunteers = useCallback(async () => {
    try {
      const result = await api.getUsers();
      setVolunteers((result.data || []).filter((u) => u.role === "volunteer"));
    } catch (err) {
      console.error("Failed to fetch volunteers:", err);
    }
  }, []);

  // Sync status filter if searchParams change
  useEffect(() => {
    const s = searchParams.get("status");
    if (s) {
      setStatusFilter(s);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);
  useEffect(() => {
    fetchVolunteers();
  }, [fetchVolunteers]);

  const fetchTasksRef = useRef(fetchTasks);
  useEffect(() => {
    fetchTasksRef.current = fetchTasks;
  }, [fetchTasks]);

  const wsHandlers = useMemo(
    () => [
      { entity: "request", action: "created", handler: () => fetchTasksRef.current() },
      { entity: "request", action: "updated", handler: () => fetchTasksRef.current() },
      { entity: "request", action: "deleted", handler: () => fetchTasksRef.current() },
    ],
    [],
  );
  useWebSocket(wsHandlers);

  const openEdit = (task: api.TaskDashboardRequest) => {
    setEditingTask(task);
    setForm({
      title: task.title || "",
      description: task.description || "",
      category: task.category || "Other",
      urgency: task.priority || 1,
      status: task.status || "submitted",
      assignedVolunteerId: task.assignedVolunteer?.id || "unassigned",
    });
  };

  const updateTask = async (id: string, updates: Partial<api.AidRequest>) => {
    await api.updateRequest(id, {
      ...updates,
      allowReassign: true,
    } as Partial<api.AidRequest>);
    await fetchTasks();
  };

  const handleStatusChange = async (
    task: api.TaskDashboardRequest,
    status: string,
  ) => {
    try {
      await updateTask(task.id, { status });
      toast.success("Task status updated");
    } catch (err) {
      console.error("Failed to update task status:", err);
      toast.error("Failed to update task status");
    }
  };

  const handleAssign = async (
    task: api.TaskDashboardRequest,
    volunteerId: string,
  ) => {
    try {
      await updateTask(task.id, {
        assignedVolunteerId: volunteerId === "unassigned" ? "" : volunteerId,
        status:
          volunteerId === "unassigned"
            ? "submitted"
            : task.status === "submitted"
              ? "assigned"
              : task.status,
      });
      toast.success("Volunteer assigned");
      onAction?.();
    } catch (err) {
      console.error("Failed to assign volunteer:", err);
      toast.error("Failed to assign volunteer");
    }
  };

  const handleAutoRoute = async (taskId: string) => {
    setAutoRouteTaskId(taskId);
    try {
      const result = await api.autoRouteTask(taskId);
      setAutoRouteResults(result);
      toast.success(`Found ${result.recommendations?.length || 0} volunteer recommendations`);
    } catch (err) {
      toast.error("Auto-routing failed");
    }
  };

  const handleSave = async () => {
    if (!editingTask) return;
    try {
      await updateTask(editingTask.id, {
        title: form.title,
        description: form.description,
        category: form.category,
        urgency: form.urgency,
        status: form.status,
        assignedVolunteerId:
          form.assignedVolunteerId === "unassigned"
            ? ""
            : form.assignedVolunteerId,
      });
      toast.success("Task updated");
      setEditingTask(null);
      onAction?.();
    } catch (err) {
      console.error("Failed to save task:", err);
      toast.error("Failed to save task");
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.deleteRequest(deleteId);
      toast.success("Task deleted");
      setDeleteId(null);
      await fetchTasks();
      onAction?.();
    } catch (err) {
      console.error("Failed to delete task:", err);
      toast.error("Failed to delete task");
    }
  };

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
  }, [tasks]);

  const handleExportCSV = () => {
    if (sortedTasks.length === 0) return;
    const dataToExport = sortedTasks.map((r) => ({
      ID: r.id,
      Title: r.title || "",
      Category: r.category || "",
      Priority: r.priority || "-",
      Citizen: r.citizen?.name || "Unknown",
      Volunteer: r.assignedVolunteer?.name || "Unassigned",
      Status: r.status || "",
      CreatedDate: r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "-",
    }));

    const headers = Object.keys(dataToExport[0]).join(",");
    const rows = dataToExport.map((row) =>
      Object.values(row)
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );

    const blob = new Blob([[headers, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `localaid_tasks_${statusFilter}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const headers = ["Task ID", "Title", "Category", "Priority", "Citizen", "Volunteer", "Status", "Date"];
    const rows = sortedTasks.map((r) => [
      r.id,
      r.title || "",
      r.category || "",
      String(r.priority || "-"),
      r.citizen?.name || "Unknown",
      r.assignedVolunteer?.name || "Unassigned",
      r.status || "",
      r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "-",
    ]);

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>LocalAid Tasks Report</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 20px; color: #1f2937; }
            h1 { color: #111827; font-size: 24px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 12px; }
            th { background-color: #f9fafb; font-weight: 600; }
            tr:nth-child(even) { background-color: #f9fafb; }
          </style>
        </head>
        <body>
          <h1>LocalAid Tasks Report - ${statusFilter.toUpperCase()}</h1>
          <table>
            <thead>
              <tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              window.close();
            }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchTasks} />
      )}

      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#F58A2A]/10">
            <ClipboardList className="h-5 w-5 text-[#F58A2A]" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">
              {t("tasks.title")}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-gray-400">
              {t("tasks.description")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]" onClick={handleExportCSV} disabled={sortedTasks.length === 0}>
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]" onClick={handleExportPDF} disabled={sortedTasks.length === 0}>
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button
            variant="outline"
            className="h-9 gap-2 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
            onClick={fetchTasks}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />{" "}
            {t("tasks.refresh")}
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { key: "all", label: t("tasks.totalTasks"), value: stats.total, color: "text-[#0B6B4A]", bg: "bg-green-50 dark:bg-green-950/30", border: "border-green-200 dark:border-green-800", Icon: ClipboardCheck },
          { key: "submitted", label: t("tasks.pendingTasks"), value: stats.pending, color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/30", border: "border-amber-200 dark:border-amber-800", Icon: Clock },
          { key: "in_progress", label: t("tasks.inProgress"), value: stats.inProgress, color: "text-[#0B6B4A]", bg: "bg-green-50 dark:bg-green-950/30", border: "border-green-200 dark:border-green-800", Icon: Activity },
          { key: "assigned", label: t("tasks.assigned"), value: stats.assigned, color: "text-[#F58A2A]", bg: "bg-orange-50 dark:bg-orange-950/30", border: "border-orange-200 dark:border-orange-800", Icon: UserCheck },
          { key: "completed", label: t("tasks.completed"), value: stats.completed, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/30", border: "border-emerald-200 dark:border-emerald-800", Icon: CheckCircle2 },
          { key: "overdue", label: t("tasks.overdue"), value: stats.overdue, color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-950/30", border: "border-red-200 dark:border-red-800", Icon: AlertCircle },
        ].map((stat) => (
          <div
            key={stat.key}
            className={`bg-white dark:bg-[#18211D] rounded-xl border shadow-sm p-4 cursor-pointer transition-all hover:shadow-md ${
              statusFilter === stat.key
                ? `ring-2 ring-[#0B6B4A] border-[#0B6B4A]/30`
                : "border-[#E2E8F0] dark:border-[#2C3A33]"
            }`}
            onClick={() => {
              setStatusFilter(stat.key);
              setPage(1);
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                {stat.label}
              </span>
              <div className={`p-2 rounded-lg ${stat.bg}`}>
                <stat.Icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </div>
            <div className={`text-2xl font-bold ${stat.color}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Search & Table */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/50">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-gray-400" />
              <Input
                placeholder={t("tasks.search")}
                className="pl-10 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setPage(1);
                setStatusFilter(v);
                setSearchParams({ section: "tasks", status: v });
              }}
            >
              <SelectTrigger className="h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status === "all"
                      ? t("tasks.allStatuses")
                      : statusLabel(status)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/80">
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("tasks.tableTask")}
                </th>
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden md:table-cell">
                  {t("tasks.tableCitizen")}
                </th>
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("tasks.tableVolunteer")}
                </th>
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden lg:table-cell">
                  {t("tasks.tablePriority")}
                </th>
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("tasks.tableStatus")}
                </th>
                <th className="text-right px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("tasks.tableActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="h-6 w-6 text-[#0B6B4A] animate-spin" />
                      <span className="text-sm text-[#64748B] dark:text-gray-400">{t("tasks.loading")}</span>
                    </div>
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                        <ClipboardList className="h-8 w-8 text-[#64748B] dark:text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9]">{t("tasks.noTasks")}</p>
                        <p className="text-xs text-[#64748B] dark:text-gray-400 mt-1">Try adjusting your filters</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                tasks.map((task) => (
                  <tr
                    key={task.id}
                    className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 dark:hover:bg-[#18211D]/50 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#0F172A] dark:text-[#E8EDE9]">{task.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-[#64748B] dark:text-gray-400 font-mono">{task.id}</span>
                        <Badge variant="secondary" className={`text-[10px] font-medium ${categoryBadge(task.category)}`}>
                          {t("tasks.category" + task.category) || task.category}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-5 py-4 hidden md:table-cell">
                      {task.citizen ? (
                        <button
                          className="text-left hover:underline"
                          onClick={() => setProfileUserId(task.citizen!.id)}
                        >
                          <span className="block font-medium text-[#0F172A] dark:text-[#E8EDE9]">
                            {task.citizen.name}
                          </span>
                          <span className="block font-mono text-xs text-[#64748B] dark:text-gray-400">
                            {api.displayUserId(task.citizen)}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[#64748B] dark:text-gray-400">
                          {t("tasks.unknown")}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 min-w-52">
                      <Select
                        value={task.assignedVolunteer?.id || "unassigned"}
                        onValueChange={(value) => handleAssign(task, value)}
                      >
                        <SelectTrigger className="h-8 rounded-lg border-[#E2E8F0] dark:border-[#2C3A33] text-xs">
                          <SelectValue
                            placeholder={t("tasks.assignVolunteer")}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">
                            {t("tasks.unassigned")}
                          </SelectItem>
                          {volunteers.map((volunteer) => (
                            <SelectItem
                              key={volunteer.id}
                              value={volunteer.id}
                            >
                              {volunteer.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-5 py-4 hidden lg:table-cell text-[#64748B] dark:text-gray-400">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }, (_, i) => (
                          <span
                            key={i}
                            className={`w-2 h-2 rounded-full ${
                              i < (task.priority || 0)
                                ? "bg-[#0B6B4A]"
                                : "bg-slate-200 dark:bg-slate-700"
                            }`}
                          />
                        ))}
                        <span className="ml-1 text-xs">{task.priority || "-"}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 min-w-40">
                      <Select
                        value={task.status}
                        onValueChange={(value) =>
                          handleStatusChange(task, value)
                        }
                      >
                        <SelectTrigger className="h-8 rounded-lg border-[#E2E8F0] dark:border-[#2C3A33] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statuses
                            .filter((s) => s !== "all")
                            .map((status) => (
                              <SelectItem key={status} value={status}>
                                {statusLabel(status)}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      <Badge
                        variant="secondary"
                        className={`mt-2 text-[10px] font-medium ${statusBadge(task.status)}`}
                      >
                        {statusLabel(task.status)}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {task.status === "submitted" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-500 dark:text-amber-400"
                            onClick={() => handleAutoRoute(task.id)}
                            title="AI Auto-Route"
                          >
                            <Zap className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:bg-[#1E2A26] dark:hover:bg-[#243029]"
                          onClick={() => openEdit(task)}
                        >
                          <Edit3 className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                            onClick={() => setDeleteId(task.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500 dark:text-red-400" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] dark:border-[#2C3A33] px-5 py-3.5 bg-[#F8FAFC] dark:bg-[#18211D]/50">
            <span className="text-sm text-[#64748B] dark:text-gray-400">
              {t("tasks.page", { page, totalPages })}
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border-[#E2E8F0] dark:border-[#2C3A33]"
              >
                {t("tasks.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border-[#E2E8F0] dark:border-[#2C3A33]"
              >
                {t("tasks.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog
        open={!!editingTask}
        onOpenChange={(open) => !open && setEditingTask(null)}
      >
        <DialogContent className="max-w-lg rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("tasks.dialogEdit")}</DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">{t("tasks.dialogEditDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("tasks.formTitle")}</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("tasks.formDescription")}</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                rows={3}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("tasks.formCategory")}</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t("tasks.category" + c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("tasks.formPriority")}</Label>
                <Select
                  value={String(form.urgency)}
                  onValueChange={(v) =>
                    setForm({ ...form, urgency: Number(v) })
                  }
                >
                  <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((u) => (
                      <SelectItem key={u} value={String(u)}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("tasks.formStatus")}</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v })}
                >
                  <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statuses
                      .filter((s) => s !== "all")
                      .map((s) => (
                        <SelectItem key={s} value={s}>
                          {statusLabel(s)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("tasks.formVolunteer")}</Label>
                <Select
                  value={form.assignedVolunteerId}
                  onValueChange={(v) =>
                    setForm({ ...form, assignedVolunteerId: v })
                  }
                >
                  <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">
                      {t("tasks.unassigned")}
                    </SelectItem>
                    {volunteers.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("tasks.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSave} className="rounded-xl bg-[#0B6B4A] hover:bg-[#0B6B4A]/90 text-white">{t("tasks.saveChanges")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <DialogContent className="max-w-sm rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("tasks.deleteTitle")}</DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">{t("tasks.deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteId(null)} className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
              {t("tasks.cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDelete} className="rounded-xl">
              {t("tasks.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Auto-Route Dialog */}
      <Dialog
        open={!!autoRouteResults}
        onOpenChange={(open) => {
          if (!open) {
            setAutoRouteResults(null);
            setAutoRouteTaskId(null);
          }
        }}
      >
        <DialogContent className="max-w-lg rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">
              <Zap className="h-5 w-5 text-amber-500" />
              {t("tasks.autoRouteTitle")}
            </DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
              {autoRouteResults?.message || t("tasks.autoRouteDesc")}
            </DialogDescription>
          </DialogHeader>
          {autoRouteResults && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-[#0F172A] dark:text-[#E8EDE9]">{t("tasks.recommendedAction")}</span>
                <Badge
                  variant="secondary"
                  className={
                    autoRouteResults.recommendedAction === "assign"
                      ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      : autoRouteResults.recommendedAction === "escalate"
                        ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
                        : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                  }
                >
                  {autoRouteResults.recommendedAction}
                </Badge>
              </div>
              {autoRouteResults.recommendations?.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {autoRouteResults.recommendations.map((rec: any) => (
                    <div
                      key={rec.volunteerId}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] p-3 hover:bg-slate-50 dark:hover:bg-[#243029] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="font-medium text-[#0F172A] dark:text-[#E8EDE9]">{rec.name}</div>
                        <div className="text-xs text-[#64748B] dark:text-gray-400">
                          {t("tasks.score")} {(rec.score * 100).toFixed(0)}%
                          {rec.experienceMatch && ` · ${t("tasks.experienceMatch")}`}
                          {rec.sameDistrict && ` · ${t("tasks.sameDistrict")}`}
                          {rec.activeAssignments > 0 && ` · ${rec.activeAssignments} ${t("tasks.active")}`}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          const task = tasks.find((t) => t.id === autoRouteTaskId);
                          if (task) {
                            handleAssign(task, rec.volunteerId);
                            setAutoRouteResults(null);
                            setAutoRouteTaskId(null);
                          }
                        }}
                        className="rounded-lg bg-[#0B6B4A] hover:bg-[#0B6B4A]/90 text-white text-xs"
                      >
                        {t("tasks.assign")}
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#64748B] dark:text-gray-400">
                  {t("tasks.noRecommendations")}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("tasks.close")}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AdminUserProfileDialog
        userId={profileUserId}
        onOpenChange={(open) => !open && setProfileUserId(null)}
      />
    </div>
  );
}
