import { useCallback, useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    submitted: "bg-amber-100 text-amber-700 hover:bg-amber-100",
    accepted: "bg-sky-100 text-sky-700 hover:bg-sky-100",
    assigned: "bg-purple-100 text-purple-700 hover:bg-purple-100",
    in_progress: "bg-blue-100 text-blue-700 hover:bg-blue-100",
    completed: "bg-green-100 text-green-700 hover:bg-green-100",
    resolved: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100",
    cancelled: "bg-red-100 text-red-700 hover:bg-red-100",
  })[status] || "bg-gray-100 text-gray-700 hover:bg-gray-100";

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
    <div className="space-y-5">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchTasks} />
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t("tasks.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("tasks.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={handleExportCSV} disabled={sortedTasks.length === 0}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={handleExportPDF} disabled={sortedTasks.length === 0}>
            <Download className="h-4 w-4" /> PDF
          </Button>
          <Button
            variant="outline"
            className="gap-2"
            onClick={fetchTasks}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />{" "}
            {t("tasks.refresh")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { key: "all", label: t("tasks.totalTasks"), value: stats.total, color: "text-primary", Icon: ClipboardCheck },
          { key: "submitted", label: t("tasks.pendingTasks"), value: stats.pending, color: "text-amber-600", Icon: Clock },
          { key: "in_progress", label: t("tasks.inProgress"), value: stats.inProgress, color: "text-blue-600", Icon: Activity },
          { key: "assigned", label: t("tasks.assigned"), value: stats.assigned, color: "text-purple-600", Icon: UserCheck },
          { key: "completed", label: t("tasks.completed"), value: stats.completed, color: "text-green-600", Icon: CheckCircle2 },
          { key: "overdue", label: t("tasks.overdue"), value: stats.overdue, color: "text-red-600", Icon: AlertCircle },
        ].map((stat) => (
          <Card
            key={stat.key}
            className={`cursor-pointer hover:shadow-md transition-shadow ${statusFilter === stat.key ? "ring-2 ring-primary" : ""}`}
            onClick={() => {
              setStatusFilter(stat.key);
              setPage(1);
            }}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stat.color}`}>
                {stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("tasks.search")}
                className="pl-10"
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
              <SelectTrigger>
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
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y bg-muted/50">
                  <th className="text-left p-3 font-medium">
                    {t("tasks.tableTask")}
                  </th>
                  <th className="text-left p-3 font-medium hidden md:table-cell">
                    {t("tasks.tableCitizen")}
                  </th>
                  <th className="text-left p-3 font-medium">
                    {t("tasks.tableVolunteer")}
                  </th>
                  <th className="text-left p-3 font-medium hidden lg:table-cell">
                    {t("tasks.tablePriority")}
                  </th>
                  <th className="text-left p-3 font-medium">
                    {t("tasks.tableStatus")}
                  </th>
                  <th className="text-right p-3 font-medium">
                    {t("tasks.tableActions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="p-8 text-center text-muted-foreground"
                    >
                      {t("tasks.loading")}
                    </td>
                  </tr>
                ) : tasks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="p-8 text-center text-muted-foreground"
                    >
                      {t("tasks.noTasks")}
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => (
                    <tr
                      key={task.id}
                      className="border-b last:border-0 hover:bg-muted/30"
                    >
                      <td className="p-3">
                        <div className="font-medium">{task.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {task.id} ·{" "}
                          {t("tasks.category" + task.category) || task.category}
                        </div>
                      </td>
                      <td className="p-3 hidden md:table-cell">
                        {task.citizen ? (
                          <button
                            className="text-left hover:underline"
                            onClick={() => setProfileUserId(task.citizen!.id)}
                          >
                            <span className="block font-medium">
                              {task.citizen.name}
                            </span>
                            <span className="block font-mono text-xs text-muted-foreground">
                              {api.displayUserId(task.citizen)}
                            </span>
                          </button>
                        ) : (
                          <span className="text-muted-foreground">
                            {t("tasks.unknown")}
                          </span>
                        )}
                      </td>
                      <td className="p-3 min-w-52">
                        <Select
                          value={task.assignedVolunteer?.id || "unassigned"}
                          onValueChange={(value) => handleAssign(task, value)}
                        >
                          <SelectTrigger className="h-8">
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
                      <td className="p-3 hidden lg:table-cell">
                        {t("tasks.priority", { n: task.priority || "-" })}
                      </td>
                      <td className="p-3 min-w-40">
                        <Select
                          value={task.status}
                          onValueChange={(value) =>
                            handleStatusChange(task, value)
                          }
                        >
                          <SelectTrigger className="h-8">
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
                          className={`mt-2 text-xs ${statusBadge(task.status)}`}
                        >
                          {statusLabel(task.status)}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        {task.status === "submitted" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-amber-500"
                            onClick={() => handleAutoRoute(task.id)}
                            title="AI Auto-Route"
                          >
                            <Zap className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(task)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleteId(task.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3">
              <span className="text-sm text-muted-foreground">
                {t("tasks.page", { page, totalPages })}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {t("tasks.previous")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("tasks.next")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!editingTask}
        onOpenChange={(open) => !open && setEditingTask(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("tasks.dialogEdit")}</DialogTitle>
            <DialogDescription>{t("tasks.dialogEditDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                rows={3}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t("tasks.formCategory")}</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger>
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
                <Label>{t("tasks.formPriority")}</Label>
                <Select
                  value={String(form.urgency)}
                  onValueChange={(v) =>
                    setForm({ ...form, urgency: Number(v) })
                  }
                >
                  <SelectTrigger>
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
                <Label>{t("tasks.formStatus")}</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v })}
                >
                  <SelectTrigger>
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
                <Label>{t("tasks.formVolunteer")}</Label>
                <Select
                  value={form.assignedVolunteerId}
                  onValueChange={(v) =>
                    setForm({ ...form, assignedVolunteerId: v })
                  }
                >
                  <SelectTrigger>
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
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("tasks.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSave}>{t("tasks.saveChanges")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("tasks.deleteTitle")}</DialogTitle>
            <DialogDescription>{t("tasks.deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              {t("tasks.cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              {t("tasks.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!autoRouteResults}
        onOpenChange={(open) => {
          if (!open) {
            setAutoRouteResults(null);
            setAutoRouteTaskId(null);
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500" />
              AI Auto-Route Results
            </DialogTitle>
            <DialogDescription>
              {autoRouteResults?.message || "Recommended volunteer assignments"}
            </DialogDescription>
          </DialogHeader>
          {autoRouteResults && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">Recommended action:</span>
                <Badge
                  variant="secondary"
                  className={
                    autoRouteResults.recommendedAction === "assign"
                      ? "bg-green-100 text-green-700"
                      : autoRouteResults.recommendedAction === "escalate"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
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
                      className="flex items-center justify-between rounded-md border p-3"
                    >
                      <div className="space-y-1">
                        <div className="font-medium">{rec.name}</div>
                        <div className="text-xs text-muted-foreground">
                          Score: {(rec.score * 100).toFixed(0)}%
                          {rec.experienceMatch && " · Experience match"}
                          {rec.sameDistrict && " · Same district"}
                          {rec.activeAssignments > 0 && ` · ${rec.activeAssignments} active`}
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
                      >
                        Assign
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No volunteer recommendations available.
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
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
