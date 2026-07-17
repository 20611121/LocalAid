import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  History,
  Download,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import AdminUserProfileDialog from "@/components/AdminUserProfileDialog";
import { useTranslation } from "@/lib/i18n/context";
import { toast } from "@/components/ui/toast";
import * as api from "@/lib/api";
import { ApiConnectionError } from "@/components/ApiConnectionError";

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    resolved: "bg-green-100 text-green-700 hover:bg-green-100",
    in_progress: "bg-blue-100 text-blue-700 hover:bg-blue-100",
    submitted: "bg-amber-100 text-amber-700 hover:bg-amber-100",
    assigned: "bg-purple-100 text-purple-700 hover:bg-purple-100",
    cancelled: "bg-red-100 text-red-700 hover:bg-red-100",
  };
  return (
    map[status.toLowerCase()] || "bg-gray-100 text-gray-700 hover:bg-gray-100"
  );
};

const displayStatusGen = (t: (k: string) => string) => (status: string) => {
  const map: Record<string, string> = {
    submitted: t("requests.statusPending"),
    assigned: t("requests.statusAssigned"),
    in_progress: t("requests.statusInProgress"),
    resolved: t("requests.statusResolved"),
    cancelled: t("requests.statusCancelled"),
  };
  return map[status.toLowerCase()] || status;
};

const categories = ["Food", "Medical", "Clothing", "Shelter", "Water", "Other"];

interface FormState {
  title: string;
  description: string;
  category: string;
  citizenName: string;
  address: string;
  district: string;
  urgency: number;
  status: string;
}

const emptyForm: FormState = {
  title: "",
  description: "",
  category: "Food",
  citizenName: "",
  address: "",
  district: "",
  urgency: 1,
  status: "submitted",
};

export default function AdminRequests({ onAction }: { onAction?: () => void }) {
  const { t } = useTranslation();
  const displayStatus = displayStatusGen(t);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const [requests, setRequests] = useState<api.RequestEngagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [sortField, setSortField] = useState<string>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  // Sync status filter if searchParams change
  useEffect(() => {
    const s = searchParams.get("status");
    setStatusFilter(s || "all");
  }, [searchParams]);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const result = await api.getRequestEngagement({
        search,
        status: statusFilter,
        page,
        limit: 10,
      });
      setRequests(result.data || []);
      setTotalPages(result.meta?.totalPages || 1);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load requests");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleQuickStatus = async (id: string, status: string) => {
    try {
      await api.updateRequest(id, { status });
      toast.success("Status updated");
      fetchRequests();
    } catch (err) {
      console.error("Failed to update status quickly:", err);
      toast.error("Failed to update status");
    }
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const sorted = useMemo(() => {
    return [...requests].sort((a: any, b: any) => {
      let valA = a[sortField] || "";
      let valB = b[sortField] || "";
      if (sortField === "citizen") {
        valA = a.citizen?.name || "";
        valB = b.citizen?.name || "";
      } else if (sortField === "volunteer") {
        valA = a.assignedVolunteer?.name || "";
        valB = b.assignedVolunteer?.name || "";
      }

      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [requests, sortField, sortOrder]);

  const handleExportCSV = () => {
    if (sorted.length === 0) return;
    const dataToExport = sorted.map((r) => ({
      ID: r.id,
      Title: r.title,
      Category: r.category,
      Priority: r.priority || "-",
      Citizen: r.citizen?.name || "Unknown",
      Volunteer: r.assignedVolunteer?.name || "Unassigned",
      Status: r.status,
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
    link.setAttribute("download", `localaid_requests_${statusFilter}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const headers = ["Request ID", "Title", "Category", "Priority", "Citizen", "Volunteer", "Status", "Date"];
    const rows = sorted.map((r) => [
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
          <title>LocalAid Requests Report</title>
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
          <h1>LocalAid Requests Report - ${statusFilter.toUpperCase()}</h1>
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

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (req: api.RequestEngagement) => {
    setEditingId(req.id);
    setForm({
      title: req.title || "",
      description: req.description || "",
      category: req.category || "Other",
      citizenName: req.citizen?.name || "",
      address: "",
      district: req.citizen?.location?.district || "",
      urgency: req.priority || 1,
      status: req.status || "submitted",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingId) {
        await api.updateRequest(editingId, form);
      } else {
        await api.createRequest(form);
      }
      toast.success(editingId ? "Request updated" : "Request created");
      setDialogOpen(false);
      resetForm();
      fetchRequests();
      onAction?.();
    } catch (err) {
      console.error("Failed to save request:", err);
      toast.error("Failed to save request");
    }
  };

  const handleDelete = async () => {
    if (deleteId) {
      try {
        await api.deleteRequest(deleteId);
        toast.success("Request deleted");
        setDeleteId(null);
        fetchRequests();
        onAction?.();
      } catch (err) {
        console.error("Failed to delete request:", err);
        toast.error("Failed to delete request");
      }
    }
  };

  const renderSortIndicator = (field: string) => {
    if (sortField !== field) return null;
    return sortOrder === "asc" ? " ▴" : " ▾";
  };

  return (
    <div className="space-y-4">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchRequests} />
      )}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("requests.search")}
              className="pl-10 h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setPage(1);
              setStatusFilter(v);
              setSearchParams({ section: "requests", status: v });
            }}
          >
            <SelectTrigger className="w-full sm:w-40 h-9">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="submitted">Pending</SelectItem>
              <SelectItem value="assigned">Assigned</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-9 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            className="h-9 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={fetchRequests}
            disabled={loading}
            className="h-9 w-9"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button onClick={openCreate} className="h-9 gap-2 text-xs">
            <Plus className="h-4 w-4" /> {t("requests.newRequest")}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("id")}
                >
                  {t("requests.tableId")} {renderSortIndicator("id")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("title")}
                >
                  {t("requests.tableTitle")} {renderSortIndicator("title")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("category")}
                >
                  {t("requests.tableCategory")} {renderSortIndicator("category")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("citizen")}
                >
                  {t("requests.tableCitizen")} {renderSortIndicator("citizen")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("volunteer")}
                >
                  {t("requests.tableVolunteer")} {renderSortIndicator("volunteer")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("status")}
                >
                  {t("requests.tableStatus")} {renderSortIndicator("status")}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden xl:table-cell">
                  {t("requests.tableEngagement")}
                </th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">
                  Quick Actions & Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-8 text-muted-foreground"
                  >
                    {t("requests.loading")}
                  </td>
                </tr>
              ) : sorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-8 text-muted-foreground"
                  >
                    {t("requests.noRequests")}
                  </td>
                </tr>
              ) : (
                sorted.map((req) => (
                  <tr
                    key={req.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      {req.id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{req.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {t("requests.priority", { n: req.priority || "-" })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                      {req.category}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {req.citizen ? (
                        <button
                          className="text-left hover:underline"
                          onClick={() => setProfileUserId(req.citizen!.id)}
                        >
                          <span className="block font-medium text-foreground">
                            {req.citizen.name}
                          </span>
                          <span className="block font-mono text-xs text-muted-foreground">
                            {api.displayUserId(req.citizen)}
                          </span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground">
                          {t("requests.unknownCitizen")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {req.assignedVolunteer ? (
                        <button
                          className="text-left hover:underline"
                          onClick={() =>
                            setProfileUserId(req.assignedVolunteer!.id)
                          }
                        >
                          <span className="block font-medium text-foreground">
                            {req.assignedVolunteer.name}
                          </span>
                          <span className="block font-mono text-xs text-muted-foreground">
                            {api.displayUserId(req.assignedVolunteer)}
                          </span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground">
                          {t("requests.unassigned")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="secondary"
                        className={`text-xs ${statusBadge(req.status)}`}
                      >
                        {displayStatus(req.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 hidden xl:table-cell">
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div>
                          {t("requests.accepted", {
                            date: req.acceptedAt
                              ? new Date(req.acceptedAt).toLocaleDateString()
                              : "-",
                          })}
                        </div>
                        <div>
                          {t("requests.completed", {
                            date: req.completedAt
                              ? new Date(req.completedAt).toLocaleDateString()
                              : "-",
                          })}
                        </div>
                        <div className="flex items-center gap-1">
                          <History className="h-3 w-3" />{" "}
                          {t("requests.events", {
                            n: req.volunteerHistory?.length || 0,
                          })}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {req.status === "submitted" && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 gap-0.5"
                              onClick={() => handleQuickStatus(req.id, "accepted")}
                            >
                              <CheckCircle className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 gap-0.5"
                              onClick={() => handleQuickStatus(req.id, "cancelled")}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </>
                        )}
                        {["accepted", "assigned", "in_progress"].includes(req.status) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50 gap-0.5"
                            onClick={() => handleQuickStatus(req.id, "resolved")}
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Resolve
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(req)}
                        >
                          <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setDeleteId(req.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <span className="text-sm text-muted-foreground">
              {t("requests.page", { page, totalPages })}
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) resetForm();
          setDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? t("requests.dialogEdit") : t("requests.dialogNew")}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? t("requests.dialogEditDesc")
                : t("requests.dialogNewDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2 col-span-2">
              <Label htmlFor="title">{t("requests.formTitle")}</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t("requests.placeholderTitle")}
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label htmlFor="description">
                {t("requests.formDescription")}
              </Label>
              <Input
                id="description"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder={t("requests.placeholderDescription")}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="category">{t("requests.formCategory")}</Label>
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
                      {t("requests.category" + c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="urgency">{t("requests.formUrgency")}</Label>
              <Select
                value={String(form.urgency)}
                onValueChange={(v) => setForm({ ...form, urgency: Number(v) })}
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
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="status">{t("requests.formStatus")}</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="submitted">
                    {t("requests.statusPending")}
                  </SelectItem>
                  <SelectItem value="assigned">
                    {t("requests.statusAssigned")}
                  </SelectItem>
                  <SelectItem value="in_progress">
                    {t("requests.statusInProgress")}
                  </SelectItem>
                  <SelectItem value="resolved">
                    {t("requests.statusResolved")}
                  </SelectItem>
                  <SelectItem value="cancelled">
                    {t("requests.statusCancelled")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="citizenName">{t("requests.formRequester")}</Label>
              <Input
                id="citizenName"
                value={form.citizenName}
                onChange={(e) =>
                  setForm({ ...form, citizenName: e.target.value })
                }
                placeholder={t("requests.placeholderRequester")}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="address">{t("requests.formAddress")}</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder={t("requests.placeholderAddress")}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="district">{t("requests.formDistrict")}</Label>
              <Input
                id="district"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder={t("requests.placeholderDistrict")}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("requests.cancel")}</Button>
            </DialogClose>
            <Button
              onClick={handleSave}
              disabled={!form.title || !form.citizenName}
            >
              {editingId ? t("requests.update") : t("requests.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("requests.deleteTitle")}</DialogTitle>
            <DialogDescription>{t("requests.deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("requests.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete}>
              {t("requests.delete")}
            </Button>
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
