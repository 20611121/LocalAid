import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Download,
  CheckCircle,
  XCircle,
  HelpCircle,
  Inbox,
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
import { useWebSocket } from "@/hooks/useWebSocket";

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    resolved: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
    in_progress: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    submitted: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
    assigned: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    cancelled: "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800",
  };
  return (
    map[status.toLowerCase()] || "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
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

const categoryBadge = (category: string) =>
  ({
    Food: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    Medical: "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
    Clothing: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    Shelter: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    Water: "bg-cyan-50 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800",
    Other: "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800",
  })[category] || "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800";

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

  const fetchRequestsRef = useRef(fetchRequests);
  useEffect(() => {
    fetchRequestsRef.current = fetchRequests;
  }, [fetchRequests]);

  const wsHandlers = useMemo(
    () => [
      { entity: "request", action: "created", handler: () => fetchRequestsRef.current() },
      { entity: "request", action: "updated", handler: () => fetchRequestsRef.current() },
      { entity: "request", action: "deleted", handler: () => fetchRequestsRef.current() },
    ],
    [],
  );
  useWebSocket(wsHandlers);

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
    <div className="space-y-6">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchRequests} />
      )}

      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B6B4A]/10">
            <HelpCircle className="h-5 w-5 text-[#0B6B4A]" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">{t("requests.title")}</h2>
            <p className="text-sm text-[#64748B] dark:text-gray-400">{t("requests.subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <Download className="h-3.5 w-3.5" /> {t("requests.csv")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <Download className="h-3.5 w-3.5" /> {t("requests.pdf")}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={fetchRequests}
            disabled={loading}
            className="h-9 w-9 border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            onClick={openCreate}
            className="h-9 gap-2 text-xs bg-[#0B6B4A] hover:bg-[#0B6B4A]/90 text-white shadow-sm"
          >
            <Plus className="h-4 w-4" /> {t("requests.newRequest")}
          </Button>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-gray-400" />
              <Input
                placeholder={t("requests.search")}
                className="pl-10 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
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
              <SelectTrigger className="w-full sm:w-40 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
                <SelectValue placeholder={t("requests.allStatuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("requests.allStatuses")}</SelectItem>
                <SelectItem value="submitted">{t("requests.statusPending")}</SelectItem>
                <SelectItem value="assigned">{t("requests.statusAssigned")}</SelectItem>
                <SelectItem value="in_progress">{t("requests.statusInProgress")}</SelectItem>
                <SelectItem value="resolved">{t("requests.statusResolved")}</SelectItem>
                <SelectItem value="cancelled">{t("requests.statusCancelled")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Badge variant="secondary" className="bg-[#0B6B4A]/10 text-[#0B6B4A] border-0 font-medium px-3 py-1">
            {t("requests.count", { count: sorted.length })}
          </Badge>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/80">
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("id")}
                >
                  {t("requests.tableId")} {renderSortIndicator("id")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("title")}
                >
                  {t("requests.tableTitle")} {renderSortIndicator("title")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden md:table-cell cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("category")}
                >
                  {t("requests.tableCategory")} {renderSortIndicator("category")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden sm:table-cell cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("citizen")}
                >
                  {t("requests.tableCitizen")} {renderSortIndicator("citizen")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden lg:table-cell cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("volunteer")}
                >
                  {t("requests.tableVolunteer")} {renderSortIndicator("volunteer")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("status")}
                >
                  {t("requests.tableStatus")} {renderSortIndicator("status")}
                </th>
                <th className="text-right px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  Quick Actions & Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="h-6 w-6 text-[#0B6B4A] animate-spin" />
                      <span className="text-sm text-[#64748B] dark:text-gray-400">{t("requests.loading")}</span>
                    </div>
                  </td>
                </tr>
              ) : sorted.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                        <Inbox className="h-8 w-8 text-[#64748B] dark:text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9]">{t("requests.noRequests")}</p>
                        <p className="text-xs text-[#64748B] dark:text-gray-400 mt-1">Try adjusting your filters or create a new request</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                sorted.map((req) => (
                  <tr
                    key={req.id}
                    className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 dark:hover:bg-[#18211D]/50 transition-colors"
                  >
                    <td className="px-5 py-4 font-mono text-xs font-medium text-[#64748B] dark:text-gray-400">
                      {req.id}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#0F172A] dark:text-[#E8EDE9]">{req.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className={`text-[10px] font-medium ${categoryBadge(req.category)}`}>
                          {req.category}
                        </Badge>
                        <span className="text-xs text-[#64748B] dark:text-gray-400">
                          {t("requests.priority", { n: req.priority || "-" })}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-[#64748B] dark:text-gray-400 hidden md:table-cell">
                      {req.category}
                    </td>
                    <td className="px-5 py-4 hidden sm:table-cell">
                      {req.citizen ? (
                        <button
                          className="text-left hover:underline"
                          onClick={() => setProfileUserId(req.citizen!.id)}
                        >
                          <span className="block font-medium text-[#0F172A] dark:text-[#E8EDE9]">
                            {req.citizen.name}
                          </span>
                          <span className="block font-mono text-xs text-[#64748B] dark:text-gray-400">
                            {api.displayUserId(req.citizen)}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[#64748B] dark:text-gray-400">
                          {t("requests.unknownCitizen")}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 hidden lg:table-cell">
                      {req.assignedVolunteer ? (
                        <button
                          className="text-left hover:underline"
                          onClick={() =>
                            setProfileUserId(req.assignedVolunteer!.id)
                          }
                        >
                          <span className="block font-medium text-[#0F172A] dark:text-[#E8EDE9]">
                            {req.assignedVolunteer.name}
                          </span>
                          <span className="block font-mono text-xs text-[#64748B] dark:text-gray-400">
                            {api.displayUserId(req.assignedVolunteer)}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[#64748B] dark:text-gray-400">
                          {t("requests.unassigned")}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Badge
                        variant="secondary"
                        className={`text-xs font-medium ${statusBadge(req.status)}`}
                      >
                        {displayStatus(req.status)}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {req.status === "submitted" && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2.5 text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 gap-1 rounded-lg"
                              onClick={() => handleQuickStatus(req.id, "accepted")}
                            >
                              <CheckCircle className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2.5 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 gap-1 rounded-lg"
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
                            className="h-8 px-2.5 text-xs text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 hover:bg-green-50 dark:hover:bg-green-950/30 gap-1 rounded-lg"
                            onClick={() => handleQuickStatus(req.id, "resolved")}
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Resolve
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:bg-[#1E2A26] dark:hover:bg-[#243029]"
                          onClick={() => openEdit(req)}
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                          onClick={() => setDeleteId(req.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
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
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/50">
            <span className="text-sm text-[#64748B] dark:text-gray-400">
              {t("requests.page", { page, totalPages })}
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg border-[#E2E8F0] dark:border-[#2C3A33]"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg border-[#E2E8F0] dark:border-[#2C3A33]"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) resetForm();
          setDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">
              {editingId ? t("requests.dialogEdit") : t("requests.dialogNew")}
            </DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
              {editingId
                ? t("requests.dialogEditDesc")
                : t("requests.dialogNewDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2 col-span-2">
              <Label htmlFor="title" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formTitle")}</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t("requests.placeholderTitle")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label htmlFor="description" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                {t("requests.formDescription")}
              </Label>
              <Input
                id="description"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder={t("requests.placeholderDescription")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="category" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formCategory")}</Label>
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
                      {t("requests.category" + c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="urgency" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formUrgency")}</Label>
              <Select
                value={String(form.urgency)}
                onValueChange={(v) => setForm({ ...form, urgency: Number(v) })}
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
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="status" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formStatus")}</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v })}
              >
                <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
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
              <Label htmlFor="citizenName" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formRequester")}</Label>
              <Input
                id="citizenName"
                value={form.citizenName}
                onChange={(e) =>
                  setForm({ ...form, citizenName: e.target.value })
                }
                placeholder={t("requests.placeholderRequester")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="address" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formAddress")}</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder={t("requests.placeholderAddress")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="district" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("requests.formDistrict")}</Label>
              <Input
                id="district"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder={t("requests.placeholderDistrict")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("requests.cancel")}</Button>
            </DialogClose>
            <Button
              onClick={handleSave}
              disabled={!form.title || !form.citizenName}
              className="rounded-xl bg-[#0B6B4A] hover:bg-[#0B6B4A]/90 text-white"
            >
              {editingId ? t("requests.update") : t("requests.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("requests.deleteTitle")}</DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">{t("requests.deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("requests.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete} className="rounded-xl">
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
