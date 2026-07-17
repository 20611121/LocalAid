import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  RefreshCw,
  Download,
  Users,
  CheckCircle,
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
import { Textarea } from "@/components/ui/textarea";
import AdminUserProfileDialog from "@/components/AdminUserProfileDialog";
import { useTranslation } from "@/lib/i18n/context";
import * as api from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { ApiConnectionError } from "@/components/ApiConnectionError";

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    published: "bg-green-100 text-green-700 hover:bg-green-100",
    ongoing: "bg-blue-100 text-blue-700 hover:bg-blue-100",
    draft: "bg-amber-100 text-amber-700 hover:bg-amber-100",
    completed: "bg-gray-100 text-gray-700 hover:bg-gray-100",
    cancelled: "bg-red-100 text-red-700 hover:bg-red-100",
  };
  return (
    map[status.toLowerCase()] || "bg-gray-100 text-gray-700 hover:bg-gray-100"
  );
};

const districts = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
  "Kaski",
  "Chitwan",
  "Biratnagar",
  "Pokhara",
  "Other",
];

interface CampaignForm {
  title: string;
  description: string;
  tags: string;
  eventDate: string;
  district: string;
  address: string;
  lat: string;
  lng: string;
  maxVolunteers: number;
  status: string;
}

const emptyForm: CampaignForm = {
  title: "",
  description: "",
  tags: "",
  eventDate: "",
  district: "Kathmandu",
  address: "",
  lat: "",
  lng: "",
  maxVolunteers: 10,
  status: "draft",
};

export default function AdminCampaigns({ onAction }: { onAction?: () => void }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const userRole = (localStorage.getItem("user_role") || "").toLowerCase();
  const isSuperAdmin = userRole === "superadmin";

  const [campaigns, setCampaigns] = useState<api.Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [sortField, setSortField] = useState<string>("eventDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm);
  const [participants, setParticipants] = useState<api.CampaignParticipant[]>(
    [],
  );
  const [participantCampaigns, setParticipantCampaigns] = useState<
    Array<{ id: string; title: string; totalParticipants: number }>
  >([]);
  const [participantLoading, setParticipantLoading] = useState(true);
  const [participantSearch, setParticipantSearch] = useState("");
  const [participantRole, setParticipantRole] = useState("all");
  const [participantCampaign, setParticipantCampaign] = useState("all");
  const [participantSort, setParticipantSort] = useState<"asc" | "desc">(
    "desc",
  );
  const [participantPage, setParticipantPage] = useState(1);
  const [participantTotalPages, setParticipantTotalPages] = useState(1);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  // Sync status filter if searchParams change
  useEffect(() => {
    const s = searchParams.get("status");
    setStatusFilter(s || "all");
  }, [searchParams]);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const result = await api.getCampaigns();
      setCampaigns(result.data || []);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleQuickPublish = async (id: string) => {
    try {
      await api.updateCampaign(id, { status: "published" });
      toast.success("Campaign published");
      fetchCampaigns();
    } catch (err) {
      toast.error("Failed to publish campaign");
      console.error("Failed to quick publish campaign:", err);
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

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      const searchStr = search.toLowerCase();
      const matchesSearch =
        c.title?.toLowerCase().includes(searchStr) ||
        c.ngoName?.toLowerCase().includes(searchStr) ||
        c.location?.district?.toLowerCase().includes(searchStr);

      const matchesStatus =
        statusFilter === "all" ||
        c.status?.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [campaigns, search, statusFilter]);

  const sortedCampaigns = useMemo(() => {
    return [...filteredCampaigns].sort((a: any, b: any) => {
      let valA = a[sortField] || "";
      let valB = b[sortField] || "";
      if (sortField === "location") {
        valA = a.location?.district || "";
        valB = b.location?.district || "";
      }

      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredCampaigns, sortField, sortOrder]);

  const handleExportCampaignsCSV = () => {
    if (sortedCampaigns.length === 0) return;
    const dataToExport = sortedCampaigns.map((c) => ({
      ID: c.id,
      Title: c.title,
      NGO: c.ngoName || "-",
      District: c.location?.district || "-",
      Address: c.location?.address || "-",
      EventDate: c.eventDate ? new Date(c.eventDate).toLocaleDateString() : "-",
      RegisteredVolunteers: c.registeredCount || 0,
      MaxVolunteers: c.maxVolunteers || 0,
      Status: c.status,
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
    link.setAttribute("download", `localaid_campaigns_${statusFilter}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportCampaignsPDF = () => {
    const headers = ["Campaign Title", "NGO Partner", "District", "Date", "Volunteers", "Status"];
    const rows = sortedCampaigns.map((c) => [
      c.title || "",
      c.ngoName || "-",
      c.location?.district || "-",
      c.eventDate ? new Date(c.eventDate).toLocaleDateString() : "-",
      `${c.registeredCount || 0}/${c.maxVolunteers}`,
      c.status || "",
    ]);

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>LocalAid Campaigns Report</title>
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
          <h1>LocalAid Campaigns Report - ${statusFilter.toUpperCase()}</h1>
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

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const fetchParticipants = useCallback(async () => {
    setParticipantLoading(true);
    try {
      const result = await api.getCampaignParticipants({
        search: participantSearch,
        role: participantRole,
        campaignId: participantCampaign,
        sort: participantSort,
        page: participantPage,
        limit: 10,
      });
      setParticipants(result.data || []);
      setParticipantCampaigns(result.campaigns || []);
      setParticipantTotalPages(result.meta?.totalPages || 1);
    } catch (err) {
      console.error("Failed to fetch campaign participants:", err);
    } finally {
      setParticipantLoading(false);
    }
  }, [
    participantSearch,
    participantRole,
    participantCampaign,
    participantSort,
    participantPage,
  ]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (c: api.Campaign) => {
    setEditingId(c.id);
    setForm({
      title: c.title,
      description: c.description,
      tags: (c.tags || []).join(", "),
      eventDate: c.eventDate ? c.eventDate.slice(0, 10) : "",
      district: c.location?.district || "Kathmandu",
      address: c.location?.address || "",
      lat: c.location?.lat?.toString() || "",
      lng: c.location?.lng?.toString() || "",
      maxVolunteers: c.maxVolunteers,
      status: c.status,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const payload: Partial<api.Campaign> = {
      title: form.title,
      description: form.description,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      eventDate: form.eventDate
        ? new Date(form.eventDate).toISOString()
        : new Date().toISOString(),
      location: {
        district: form.district,
        address: form.address,
        lat: form.lat ? parseFloat(form.lat) : undefined,
        lng: form.lng ? parseFloat(form.lng) : undefined,
      },
      maxVolunteers: form.maxVolunteers,
      status: form.status,
    };
    try {
      if (editingId) {
        await api.updateCampaign(editingId, payload);
      } else {
        await api.createCampaign(payload);
      }
      toast.success(editingId ? "Campaign updated" : "Campaign created");
      setDialogOpen(false);
      fetchCampaigns();
      onAction?.();
    } catch (err) {
      toast.error("Failed to save campaign");
      console.error("Failed to save campaign:", err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteCampaign(id);
      toast.success("Campaign deleted");
      setDeleteId(null);
      fetchCampaigns();
      onAction?.();
    } catch (err) {
      toast.error("Failed to delete campaign");
      console.error("Failed to delete campaign:", err);
    }
  };

  const renderSortIndicator = (field: string) => {
    if (sortField !== field) return null;
    return sortOrder === "asc" ? " ▴" : " ▾";
  };

  const exportParticipants = () => {
    const headers = [
      t("campaigns.tableCampaign"),
      t("campaigns.tableUserId"),
      t("campaigns.tableName"),
      t("campaigns.tableRole"),
      t("campaigns.tableEmail"),
      t("campaigns.tablePhone"),
      t("campaigns.tableJoined"),
      t("campaigns.tableStatus"),
    ];
    const rows = participants.map((p) => [
      p.campaignTitle,
      p.displayId,
      p.fullName,
      p.role,
      p.email,
      p.phone || "",
      p.joinDate ? new Date(p.joinDate).toLocaleString() : "",
      p.status,
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "campaign-participants.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchCampaigns} />
      )}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("campaigns.search")}
              className="pl-10 h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setSearchParams({ section: "campaigns", status: v });
            }}
          >
            <SelectTrigger className="w-full sm:w-40 h-9">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="ongoing">Ongoing</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCampaignsCSV}
            className="h-9 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCampaignsPDF}
            className="h-9 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={fetchCampaigns}
            disabled={loading}
            className="h-9 w-9"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button onClick={openCreate} className="h-9 gap-2 text-xs">
            <Plus className="h-4 w-4" /> {t("campaigns.newCampaign")}
          </Button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th
                  className="text-left p-3 font-medium cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("title")}
                >
                  {t("campaigns.tableTitle")} {renderSortIndicator("title")}
                </th>
                <th
                  className="text-left p-3 font-medium cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("ngoName")}
                >
                  {t("campaigns.tableNgo")} {renderSortIndicator("ngoName")}
                </th>
                <th
                  className="text-left p-3 font-medium cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("location")}
                >
                  {t("campaigns.tableLocation")} {renderSortIndicator("location")}
                </th>
                <th
                  className="text-left p-3 font-medium cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("eventDate")}
                >
                  {t("campaigns.tableDate")} {renderSortIndicator("eventDate")}
                </th>
                <th
                  className="text-left p-3 font-medium cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("maxVolunteers")}
                >
                  {t("campaigns.tableVolunteers")} {renderSortIndicator("maxVolunteers")}
                </th>
                <th
                  className="text-left p-3 font-medium cursor-pointer hover:text-foreground"
                  onClick={() => handleSort("status")}
                >
                  {t("campaigns.tableStatus")} {renderSortIndicator("status")}
                </th>
                <th className="text-right p-3 font-medium">
                  Quick Actions & {t("campaigns.tableActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="p-6 text-center text-muted-foreground"
                  >
                    {t("campaigns.loading")}
                  </td>
                </tr>
              ) : sortedCampaigns.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="p-6 text-center text-muted-foreground"
                  >
                    {t("campaigns.noCampaigns")}
                  </td>
                </tr>
              ) : (
                sortedCampaigns.map((c) => (
                  <tr key={c.id} className="border-b hover:bg-muted/30">
                    <td className="p-3 font-medium">{c.title}</td>
                    <td className="p-3 text-muted-foreground">{c.ngoName}</td>
                    <td className="p-3 text-muted-foreground">
                      {c.location?.district || "-"}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {c.eventDate
                        ? new Date(c.eventDate).toLocaleDateString()
                        : "-"}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {c.registeredCount || 0}/{c.maxVolunteers}
                    </td>
                    <td className="p-3">
                      <Badge className={statusBadge(c.status)}>
                        {t("status." + c.status) || c.status}
                      </Badge>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {c.status === "draft" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 gap-0.5"
                            onClick={() => handleQuickPublish(c.id)}
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Publish
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(c)}
                        >
                          <Edit3 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleteId(c.id)}
                          >
                            <Trash2 className="h-4 w-4" />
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
      </div>

      <div className="rounded-md border bg-card">
        <div className="border-b p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Users className="h-4 w-4" /> {t("campaigns.participants")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("campaigns.participantsDesc")}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={exportParticipants}
              className="gap-2"
              disabled={participants.length === 0}
            >
              <Download className="h-4 w-4" /> {t("campaigns.exportCsv")}
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("campaigns.searchParticipants")}
                className="pl-10"
                value={participantSearch}
                onChange={(e) => {
                  setParticipantPage(1);
                  setParticipantSearch(e.target.value);
                }}
              />
            </div>
            <Select
              value={participantRole}
              onValueChange={(v) => {
                setParticipantPage(1);
                setParticipantRole(v);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("campaigns.allRoles")}</SelectItem>
                <SelectItem value="citizen">
                  {t("campaigns.citizens")}
                </SelectItem>
                <SelectItem value="volunteer">
                  {t("campaigns.volunteers")}
                </SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={participantCampaign}
              onValueChange={(v) => {
                setParticipantPage(1);
                setParticipantCampaign(v);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Campaign" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t("campaigns.allCampaigns")}
                </SelectItem>
                {participantCampaigns.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={participantSort}
              onValueChange={(v: "asc" | "desc") => setParticipantSort(v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">
                  {t("campaigns.newestFirst")}
                </SelectItem>
                <SelectItem value="asc">
                  {t("campaigns.oldestFirst")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3 font-medium">
                  {t("campaigns.tableCampaign")}
                </th>
                <th className="text-left p-3 font-medium">
                  {t("campaigns.tableUserId")}
                </th>
                <th className="text-left p-3 font-medium">
                  {t("campaigns.tableName")}
                </th>
                <th className="text-left p-3 font-medium">
                  {t("campaigns.tableRole")}
                </th>
                <th className="text-left p-3 font-medium hidden md:table-cell">
                  {t("campaigns.tableEmail")}
                </th>
                <th className="text-left p-3 font-medium hidden lg:table-cell">
                  {t("campaigns.tablePhone")}
                </th>
                <th className="text-left p-3 font-medium">
                  {t("campaigns.tableJoined")}
                </th>
                <th className="text-left p-3 font-medium">
                  {t("campaigns.tableStatus")}
                </th>
              </tr>
            </thead>
            <tbody>
              {participantLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="p-6 text-center text-muted-foreground"
                  >
                    {t("campaigns.loadingParticipants")}
                  </td>
                </tr>
              ) : participants.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="p-6 text-center text-muted-foreground"
                  >
                    {t("campaigns.noParticipants")}
                  </td>
                </tr>
              ) : (
                participants.map((p) => (
                  <tr
                    key={`${p.campaignId}-${p.userId}`}
                    className="border-b hover:bg-muted/30"
                  >
                    <td className="p-3 font-medium">{p.campaignTitle}</td>
                    <td className="p-3 font-mono text-xs">{p.displayId}</td>
                    <td className="p-3">
                      <button
                        className="font-medium text-primary hover:underline"
                        onClick={() => setProfileUserId(p.userId)}
                      >
                        {p.fullName}
                      </button>
                    </td>
                    <td className="p-3">
                      <Badge variant="secondary">
                        {t("role." + p.role) || p.role}
                      </Badge>
                    </td>
                    <td className="p-3 text-muted-foreground hidden md:table-cell">
                      {p.email || "-"}
                    </td>
                    <td className="p-3 text-muted-foreground hidden lg:table-cell">
                      {p.phone || "-"}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {p.joinDate ? new Date(p.joinDate).toLocaleString() : "-"}
                    </td>
                    <td className="p-3">
                      <Badge className={statusBadge(p.status)}>
                        {t("status." + p.status) || p.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {participantTotalPages > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            <span className="text-sm text-muted-foreground">
              {t("campaigns.page", {
                page: participantPage,
                totalPages: participantTotalPages,
              })}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={participantPage <= 1}
                onClick={() => setParticipantPage((p) => p - 1)}
              >
                {t("campaigns.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={participantPage >= participantTotalPages}
                onClick={() => setParticipantPage((p) => p + 1)}
              >
                {t("campaigns.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId ? t("campaigns.dialogEdit") : t("campaigns.dialogNew")}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? t("campaigns.dialogEditDesc")
                : t("campaigns.dialogNewDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t("campaigns.formTitle")}</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t("campaigns.placeholderTitle")}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("campaigns.formDescription")}</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder={t("campaigns.placeholderDescription")}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("campaigns.formTags")}</Label>
              <Input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder={t("campaigns.placeholderTags")}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t("campaigns.formEventDate")}</Label>
                <Input
                  type="date"
                  value={form.eventDate}
                  onChange={(e) =>
                    setForm({ ...form, eventDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>{t("campaigns.formStatus")}</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">
                      {t("campaigns.statusDraft")}
                    </SelectItem>
                    <SelectItem value="published">
                      {t("campaigns.statusPublished")}
                    </SelectItem>
                    <SelectItem value="ongoing">
                      {t("campaigns.statusOngoing")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t("campaigns.formDistrict")}</Label>
              <Select
                value={form.district}
                onValueChange={(v) => setForm({ ...form, district: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {districts.map((d) => (
                    <SelectItem key={d} value={d}>
                      {t("campaigns.district" + d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("campaigns.formAddress")}</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder={t("campaigns.placeholderAddress")}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t("campaigns.formLatitude")}</Label>
                <Input
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: e.target.value })}
                  placeholder={t("campaigns.placeholderLatitude")}
                  type="number"
                  step="any"
                />
              </div>
              <div className="space-y-2">
                <Label>{t("campaigns.formLongitude")}</Label>
                <Input
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: e.target.value })}
                  placeholder={t("campaigns.placeholderLongitude")}
                  type="number"
                  step="any"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t("campaigns.formMaxVolunteers")}</Label>
              <Input
                value={form.maxVolunteers}
                onChange={(e) =>
                  setForm({
                    ...form,
                    maxVolunteers: parseInt(e.target.value) || 0,
                  })
                }
                type="number"
                min={1}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("campaigns.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSave}>
              {editingId ? t("campaigns.update") : t("campaigns.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("campaigns.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("campaigns.deleteConfirm")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              {t("campaigns.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteId && handleDelete(deleteId)}
            >
              {t("campaigns.delete")}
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
