import { useState, useEffect, useCallback, useMemo } from "react";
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

const roleBadge = (role: string) => {
  const map: Record<string, string> = {
    admin: "bg-purple-100 text-purple-700 hover:bg-purple-100",
    ngo: "bg-purple-100 text-purple-700 hover:bg-purple-100",
    superadmin: "bg-rose-100 text-rose-700 hover:bg-rose-100",
    volunteer: "bg-blue-100 text-blue-700 hover:bg-blue-100",
    citizen: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100",
  };
  return (
    map[role.toLowerCase()] || "bg-gray-100 text-gray-700 hover:bg-gray-100"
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
      setFetchError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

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
    <div className="space-y-4">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchUsers} />
      )}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("users.search")}
              className="pl-10 h-9"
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
            <SelectTrigger className="w-full sm:w-40 h-9">
              <SelectValue placeholder="All Roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="citizen">Citizens</SelectItem>
              <SelectItem value="volunteer">Volunteers</SelectItem>
              <SelectItem value="admin">Admins</SelectItem>
              <SelectItem value="ngo">NGO Admins</SelectItem>
              <SelectItem value="superadmin">Super Admins</SelectItem>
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
            <SelectTrigger className="w-full sm:w-40 h-9">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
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
            onClick={fetchUsers}
            disabled={loading}
            className="h-9 w-9"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {isSuperAdmin && (
            <Button onClick={openCreate} className="h-9 gap-2 text-xs">
              <UserPlus className="h-4 w-4" /> {t("users.addUser")}
            </Button>
          )}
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
                  {t("users.tableId")} {renderSortIndicator("id")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("name")}
                >
                  {t("users.tableName")} {renderSortIndicator("name")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("email")}
                >
                  {t("users.tableEmail")} {renderSortIndicator("email")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("role")}
                >
                  {t("users.tableRole")} {renderSortIndicator("role")}
                </th>
                <th
                  className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("district")}
                >
                  {t("users.tableDistrict")} {renderSortIndicator("district")}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  Status
                </th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">
                  {t("users.tableActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    {t("users.loading")}
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    {t("users.noUsers")}
                  </td>
                </tr>
              ) : (
                paginated.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      {api.displayUserId(u)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        className="font-medium text-left text-primary hover:underline"
                        onClick={() => setProfileUserId(u.id)}
                      >
                        {u.name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                      {u.email}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="secondary"
                        className={`text-xs ${roleBadge(u.role)}`}
                      >
                        {t("role." + u.role) || u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                      {u.location?.district || u.locationDistrict || "-"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="secondary"
                        className={`text-xs ${
                          (u.accountStatus || "active") === "active"
                            ? "bg-green-100 text-green-700 hover:bg-green-100"
                            : (u.accountStatus || "active") === "suspended"
                              ? "bg-red-100 text-red-700 hover:bg-red-100"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        {(u.accountStatus || "active").charAt(0).toUpperCase() + (u.accountStatus || "active").slice(1)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {isSuperAdmin && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`h-7 px-2 text-xs gap-1 ${
                                (u.accountStatus || "active") === "active"
                                  ? "text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                  : "text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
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
                              className="h-8 w-8"
                              onClick={() => openEdit(u)}
                            >
                              <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => setDeleteId(u.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </>
                        )}
                        {!isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEdit(u)}
                          >
                            <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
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
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <span className="text-sm text-muted-foreground">
              {t("users.page", { page, totalPages })}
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
              {editingId ? t("users.dialogEdit") : t("users.dialogAdd")}
            </DialogTitle>
            <DialogDescription>
              {editingId ? t("users.dialogEditDesc") : t("users.dialogAddDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2 col-span-2">
              <Label htmlFor="name">{t("users.formFullName")}</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("users.placeholderName")}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="email">{t("users.formEmail")}</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder={t("users.placeholderEmail")}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="role">{t("users.formRole")}</Label>
              <Select
                value={form.role}
                onValueChange={(v) => setForm({ ...form, role: v })}
              >
                <SelectTrigger>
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
              <Label htmlFor="phone">{t("users.formPhone")}</Label>
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder={t("users.placeholderPhone")}
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label htmlFor="locationDistrict">
                {t("users.formDistrict")}
              </Label>
              <Input
                id="locationDistrict"
                value={form.locationDistrict}
                onChange={(e) =>
                  setForm({ ...form, locationDistrict: e.target.value })
                }
                placeholder={t("users.placeholderDistrict")}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("users.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSave} disabled={!form.name || !form.email}>
              {editingId ? t("users.update") : t("users.create")}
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
            <DialogTitle>{t("users.deleteTitle")}</DialogTitle>
            <DialogDescription>{t("users.deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("users.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete}>
              {t("users.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!suspendId}
        onOpenChange={(open) => {
          if (!open) setSuspendId(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {suspendAction === "active" ? "Activate User" : suspendAction === "suspended" ? "Suspend User" : "Deactivate User"}
            </DialogTitle>
            <DialogDescription>
              {suspendAction === "active"
                ? "This will restore the user's access to the system."
                : suspendAction === "suspended"
                  ? "This will prevent the user from logging in. Their session will be invalidated."
                  : "This will deactivate the user's account until reactivated."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("users.cancel")}</Button>
            </DialogClose>
            {suspendAction === "active" && (
              <Button
                variant="default"
                onClick={() => suspendId && handleStatusChange(suspendId, "active")}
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
                >
                  Deactivate Instead
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => suspendId && handleStatusChange(suspendId, "suspended")}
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
                >
                  Suspend Instead
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => suspendId && handleStatusChange(suspendId, "inactive")}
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
