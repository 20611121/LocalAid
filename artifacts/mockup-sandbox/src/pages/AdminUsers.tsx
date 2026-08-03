import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  Edit3,
  Trash2,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Download,
  ShieldAlert,
  ShieldCheck,
  Users,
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
import * as api from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { ApiConnectionError } from "@/components/ApiConnectionError";
import { useWebSocket } from "@/hooks/useWebSocket";

const roleBadge = (role: string) => {
  const map: Record<string, string> = {
    admin: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    ngo: "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800",
    superadmin: "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
    volunteer: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    citizen: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
  };
  return (
    map[role.toLowerCase()] || "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
  );
};

interface FormState {
  name: string;
  email: string;
  role: string;
  locationDistrict: string;
  phone: string;
}

const emptyForm: FormState = {
  name: "",
  email: "",
  role: "citizen",
  locationDistrict: "",
  phone: "",
};

export default function AdminUsers({ onAction }: { onAction?: () => void }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRole = searchParams.get("role") || "all";
  const initialStatus = searchParams.get("accountStatus") || "all";

  const userRole = (localStorage.getItem("user_role") || "").toLowerCase();
  const isSuperAdmin = userRole === "superadmin";

  const [users, setUsers] = useState<api.User[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState(initialRole);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [sortField, setSortField] = useState<string>("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [suspendId, setSuspendId] = useState<string | null>(null);
  const [suspendAction, setSuspendAction] = useState<"suspended" | "inactive" | "active">("suspended");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  // Sync role/status filter if URL search param changes
  useEffect(() => {
    const r = searchParams.get("role");
    setRoleFilter(r || "all");
    const s = searchParams.get("accountStatus");
    setStatusFilter(s || "all");
  }, [searchParams]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const result = await api.getUsers({ limit: 1000 });
      setUsers(result.data || []);
      setTotalPages((result as any).meta?.totalPages || 1);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : t("users.loadError"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const fetchUsersRef = useRef(fetchUsers);
  useEffect(() => {
    fetchUsersRef.current = fetchUsers;
  }, [fetchUsers]);

  const wsHandlers = useMemo(
    () => [
      { entity: "user", action: "created", handler: () => fetchUsersRef.current() },
      { entity: "user", action: "updated", handler: () => fetchUsersRef.current() },
      { entity: "user", action: "deleted", handler: () => fetchUsersRef.current() },
    ],
    [],
  );
  useWebSocket(wsHandlers);

  const handleStatusChange = async (userId: string, newStatus: "active" | "inactive" | "suspended") => {
    try {
      await api.updateUserStatus(userId, newStatus);
      setUsers((prev) =>
        prev.map((item) =>
          item.id === userId ? { ...item, accountStatus: newStatus } : item,
        ),
      );
      setSuspendId(null);
      onAction?.();
      toast.success("User status updated");
    } catch (err) {
      console.error("Failed to update user status:", err);
      toast.error("Failed to update user status");
    }
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const searchStr = search.toLowerCase();
      const matchesSearch =
        u.name?.toLowerCase().includes(searchStr) ||
        u.email?.toLowerCase().includes(searchStr) ||
        u.locationDistrict?.toLowerCase().includes(searchStr) ||
        (u.location?.district &&
          u.location.district.toLowerCase().includes(searchStr));

      const matchesRole =
        roleFilter === "all" ||
        u.role?.toLowerCase() === roleFilter.toLowerCase();

      const matchesStatus =
        statusFilter === "all" ||
        (u.accountStatus || "active") === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a: any, b: any) => {
      let valA = a[sortField] || "";
      let valB = b[sortField] || "";
      if (sortField === "district") {
        valA = a.location?.district || a.locationDistrict || "";
        valB = b.location?.district || b.locationDistrict || "";
      }

      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [filtered, sortField, sortOrder]);

  const paginated = useMemo(() => {
    const itemsPerPage = 10;
    const start = (page - 1) * itemsPerPage;
    return sorted.slice(start, start + itemsPerPage);
  }, [sorted, page]);

  useEffect(() => {
    const itemsPerPage = 10;
    setTotalPages(Math.max(1, Math.ceil(sorted.length / itemsPerPage)));
  }, [sorted]);

  const handleExportCSV = () => {
    if (sorted.length === 0) return;
    const dataToExport = sorted.map((u) => ({
      ID: api.displayUserId(u),
      Name: u.name,
      Email: u.email,
      Role: u.role,
      District: u.location?.district || u.locationDistrict || "-",
      Phone: u.phone || "-",
      Status: u.accountStatus || "active",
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
    link.setAttribute("download", `localaid_users_${roleFilter}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const headers = ["User ID", "Name", "Email", "Role", "District", "Phone", "Status"];
    const rows = sorted.map((u) => [
      api.displayUserId(u),
      u.name || "",
      u.email || "",
      u.role || "",
      u.location?.district || u.locationDistrict || "-",
      u.phone || "-",
      u.accountStatus || "active",
    ]);

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>LocalAid Users Report</title>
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
          <h1>LocalAid Users Report - ${roleFilter.toUpperCase()}</h1>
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

  const openEdit = (u: api.User) => {
    setEditingId(u.id);
    setForm({
      name: u.name || "",
      email: u.email || "",
      role: u.role || "citizen",
      locationDistrict: u.location?.district || u.locationDistrict || "",
      phone: u.phone || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      const body = {
        name: form.name,
        email: form.email,
        role: form.role,
        location: {
          district: form.locationDistrict,
          address: form.locationDistrict,
        },
        phone: form.phone,
      };
      if (editingId) {
        await api.updateUser(editingId, body);
      } else {
        await api.createUser({ ...body, password: "changeme123" });
      }
      setDialogOpen(false);
      resetForm();
      fetchUsers();
      onAction?.();
      toast.success(editingId ? "User updated" : "User created");
    } catch (err) {
      console.error("Failed to save user:", err);
      toast.error("Failed to save user");
    }
  };

  const handleDelete = async () => {
    if (deleteId) {
      try {
        await api.deleteUser(deleteId);
        setUsers((prev) => prev.filter((u) => u.id !== deleteId));
        setDeleteId(null);
        onAction?.();
        toast.success("User deleted");
      } catch (err) {
        console.error("Failed to delete user:", err);
        toast.error("Failed to delete user");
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
        <ApiConnectionError message={fetchError} onRetry={fetchUsers} />
      )}

      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-green-50">
            <Users className="h-5 w-5 text-[#0B6B4A]" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">{t("users.title")}</h2>
            <p className="text-sm text-[#64748B] dark:text-gray-400">{t("users.subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <Download className="h-3.5 w-3.5" /> {t("users.csv")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <Download className="h-3.5 w-3.5" /> {t("users.pdf")}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={fetchUsers}
            disabled={loading}
            className="h-9 w-9 border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {isSuperAdmin && (
            <Button
              onClick={openCreate}
              className="h-9 gap-2 text-xs bg-[#0B6B4A] hover:bg-[#0B6B4A]/90 text-white shadow-sm"
            >
              <UserPlus className="h-4 w-4" /> {t("users.addUser")}
            </Button>
          )}
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-gray-400" />
              <Input
                placeholder={t("users.search")}
                className="pl-10 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={roleFilter}
              onValueChange={(v) => {
                setPage(1);
                setRoleFilter(v);
                setSearchParams({ section: "users", role: v, accountStatus: statusFilter });
              }}
            >
              <SelectTrigger className="w-full sm:w-40 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
                <SelectValue placeholder={t("users.allRoles")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("users.allRoles")}</SelectItem>
                <SelectItem value="citizen">{t("users.roleCitizen")}</SelectItem>
                <SelectItem value="volunteer">{t("users.roleVolunteer")}</SelectItem>
                <SelectItem value="admin">{t("users.roleAdmin")}</SelectItem>
                <SelectItem value="ngo">{t("users.roleNgo")}</SelectItem>
                <SelectItem value="superadmin">{t("users.roleSuperAdmin")}</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setPage(1);
                setStatusFilter(v);
                setSearchParams({ section: "users", role: roleFilter, accountStatus: v });
              }}
            >
              <SelectTrigger className="w-full sm:w-40 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
                <SelectValue placeholder={t("users.allStatuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("users.allStatuses")}</SelectItem>
                <SelectItem value="active">{t("status.active")}</SelectItem>
                <SelectItem value="inactive">{t("status.inactive")}</SelectItem>
                <SelectItem value="suspended">{t("status.suspended")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-[#0B6B4A]/10 text-[#0B6B4A] border-0 font-medium px-3 py-1">
              {t("users.count", { count: sorted.length })}
            </Badge>
          </div>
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
                  onClick={() => handleSort("name")}
                >
                  {t("users.tableName")} {renderSortIndicator("name")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden sm:table-cell cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("email")}
                >
                  {t("users.tableEmail")} {renderSortIndicator("email")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("role")}
                >
                  {t("users.tableRole")} {renderSortIndicator("role")}
                </th>
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden lg:table-cell">
                  {t("users.tablePhone")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden md:table-cell cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("district")}
                >
                  {t("users.tableDistrict")} {renderSortIndicator("district")}
                </th>
                <th className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  Status
                </th>
                <th className="text-right px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("users.tableActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="h-6 w-6 text-[#0B6B4A] animate-spin" />
                      <span className="text-sm text-[#64748B] dark:text-gray-400">{t("users.loading")}</span>
                    </div>
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                        <Users className="h-8 w-8 text-[#64748B] dark:text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9]">{t("users.noUsers")}</p>
                        <p className="text-xs text-[#64748B] dark:text-gray-400 mt-1">Try adjusting your filters or search terms</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 dark:hover:bg-[#18211D]/50 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0B6B4A] to-[#F58A2A] flex items-center justify-center text-white text-sm font-semibold shrink-0">
                          {(u.name || "?")[0]?.toUpperCase()}
                        </div>
                        <div>
                          <button
                            className="font-semibold text-[#0F172A] dark:text-[#E8EDE9] hover:text-[#0B6B4A] text-left transition-colors"
                            onClick={() => setProfileUserId(u.id)}
                          >
                            {u.name}
                          </button>
                          <p className="text-xs text-[#64748B] dark:text-gray-400 font-mono">{api.displayUserId(u)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-[#64748B] dark:text-gray-400 hidden sm:table-cell">
                      {u.email}
                    </td>
                    <td className="px-5 py-4">
                      <Badge
                        variant="secondary"
                        className={`text-xs font-medium ${roleBadge(u.role)}`}
                      >
                        {t("role." + u.role) || u.role}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-[#64748B] dark:text-gray-400 text-xs hidden lg:table-cell">
                      {u.phone || "-"}
                    </td>
                    <td className="px-5 py-4 text-[#64748B] dark:text-gray-400 hidden md:table-cell">
                      {u.location?.district || u.locationDistrict || "-"}
                    </td>
                    <td className="px-5 py-4">
                      <Badge
                        variant="secondary"
                        className={`text-xs font-medium ${
                          (u.accountStatus || "active") === "active"
                            ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                            : (u.accountStatus || "active") === "suspended"
                              ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
                              : "bg-slate-50 dark:bg-slate-950/30 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 inline-block ${
                          (u.accountStatus || "active") === "active"
                            ? "bg-emerald-500"
                            : (u.accountStatus || "active") === "suspended"
                              ? "bg-red-500"
                              : "bg-slate-400"
                        }`} />
                        {(u.accountStatus || "active").charAt(0).toUpperCase() + (u.accountStatus || "active").slice(1)}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isSuperAdmin && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`h-8 px-2.5 text-xs gap-1 rounded-lg ${
                                (u.accountStatus || "active") === "active"
                                  ? "text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                  : "text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                              }`}
                              onClick={() => {
                                setSuspendId(u.id);
                                setSuspendAction((u.accountStatus || "active") === "active" ? "suspended" : "active");
                              }}
                            >
                              {(u.accountStatus || "active") === "active" ? (
                                <>
                                  <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="h-3.5 w-3.5" /> Activate
                                </>
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:bg-[#1E2A26] dark:hover:bg-[#243029]"
                              onClick={() => openEdit(u)}
                            >
                              <Edit3 className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                              onClick={() => setDeleteId(u.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
                            </Button>
                          </>
                        )}
                        {!isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:bg-[#1E2A26] dark:hover:bg-[#243029]"
                            onClick={() => openEdit(u)}
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#64748B] dark:text-gray-400" />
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
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/50">
            <span className="text-sm text-[#64748B] dark:text-gray-400">
              {t("users.page", { page, totalPages })}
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
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .map((p, i, arr) => (
                  <span key={p} className="flex items-center">
                    {i > 0 && arr[i - 1] !== p - 1 && (
                      <span className="px-1 text-[#64748B] dark:text-gray-400">...</span>
                    )}
                    <Button
                      variant={p === page ? "default" : "outline"}
                      size="icon"
                      className={`h-8 w-8 rounded-lg ${
                        p === page
                          ? "bg-[#0B6B4A] text-white hover:bg-[#0B6B4A]/90 border-[#0B6B4A]"
                          : "border-[#E2E8F0] dark:border-[#2C3A33]"
                      }`}
                      onClick={() => setPage(p)}
                    >
                      {p}
                    </Button>
                  </span>
                ))}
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
              {editingId ? t("users.dialogEdit") : t("users.dialogAdd")}
            </DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
              {editingId ? t("users.dialogEditDesc") : t("users.dialogAddDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2 col-span-2">
              <Label htmlFor="name" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("users.formFullName")}</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("users.placeholderName")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="email" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("users.formEmail")}</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder={t("users.placeholderEmail")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="role" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("users.formRole")}</Label>
              <Select
                value={form.role}
                onValueChange={(v) => setForm({ ...form, role: v })}
              >
                <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="citizen">
                    {t("users.roleCitizen")}
                  </SelectItem>
                  <SelectItem value="volunteer">
                    {t("users.roleVolunteer")}
                  </SelectItem>
                  {isSuperAdmin && (
                    <>
                      <SelectItem value="ngo">{t("users.roleAdmin")}</SelectItem>
                      <SelectItem value="superadmin">
                        {t("users.roleSuperAdmin")}
                      </SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="phone" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("users.formPhone")}</Label>
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder={t("users.placeholderPhone")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="locationDistrict" className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">
                {t("users.formDistrict")}
              </Label>
              <Input
                id="locationDistrict"
                value={form.locationDistrict}
                onChange={(e) =>
                  setForm({ ...form, locationDistrict: e.target.value })
                }
                placeholder={t("users.placeholderDistrict")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("users.cancel")}</Button>
            </DialogClose>
            <Button
              onClick={handleSave}
              disabled={!form.name || !form.email}
              className="rounded-xl bg-[#0B6B4A] hover:bg-[#0B6B4A]/90 text-white"
            >
              {editingId ? t("users.update") : t("users.create")}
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
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("users.deleteTitle")}</DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">{t("users.deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("users.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete} className="rounded-xl">
              {t("users.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend/Activate Dialog */}
      <Dialog
        open={!!suspendId}
        onOpenChange={(open) => {
          if (!open) setSuspendId(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">
              {suspendAction === "active" ? "Activate User" : suspendAction === "suspended" ? "Suspend User" : "Deactivate User"}
            </DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
              {suspendAction === "active"
                ? "This will restore the user's access to the system."
                : suspendAction === "suspended"
                  ? "This will prevent the user from logging in. Their session will be invalidated."
                  : "This will deactivate the user's account until reactivated."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("users.cancel")}</Button>
            </DialogClose>
            {suspendAction === "active" && (
              <Button
                variant="default"
                onClick={() => suspendId && handleStatusChange(suspendId, "active")}
                className="rounded-xl bg-[#0B6B4A] hover:bg-[#0B6B4A]/90"
              >
                Activate
              </Button>
            )}
            {suspendAction === "suspended" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSuspendAction("inactive");
                  }}
                  className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]"
                >
                  Deactivate Instead
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => suspendId && handleStatusChange(suspendId, "suspended")}
                  className="rounded-xl"
                >
                  Suspend
                </Button>
              </>
            )}
            {suspendAction === "inactive" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSuspendAction("suspended");
                  }}
                  className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]"
                >
                  Suspend Instead
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => suspendId && handleStatusChange(suspendId, "inactive")}
                  className="rounded-xl"
                >
                  Deactivate
                </Button>
              </>
            )}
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
