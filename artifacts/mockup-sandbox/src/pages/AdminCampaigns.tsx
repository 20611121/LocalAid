import { useState, useEffect, useCallback, useMemo, useRef } from "react";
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
  Megaphone,
  Calendar,
  MapPin,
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
import { useWebSocket } from "@/hooks/useWebSocket";

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    published: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
    ongoing: "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800",
    draft: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
    completed: "bg-slate-50 dark:bg-slate-950/30 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800",
    cancelled: "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800",
  };
  return (
    map[status.toLowerCase()] || "bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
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

  const fetchCampaignsRef = useRef(fetchCampaigns);
  useEffect(() => {
    fetchCampaignsRef.current = fetchCampaigns;
  }, [fetchCampaigns]);

  const wsHandlers = useMemo(
    () => [
      { entity: "campaign", action: "created", handler: () => fetchCampaignsRef.current() },
      { entity: "campaign", action: "updated", handler: () => fetchCampaignsRef.current() },
      { entity: "campaign", action: "deleted", handler: () => fetchCampaignsRef.current() },
    ],
    [],
  );
  useWebSocket(wsHandlers);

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
    <div className="space-y-6">
      {fetchError && !loading && (
        <ApiConnectionError message={fetchError} onRetry={fetchCampaigns} />
      )}

      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#F58A2A]/10">
            <Megaphone className="h-5 w-5 text-[#F58A2A]" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#E8EDE9]">{t("campaigns.title")}</h2>
            <p className="text-sm text-[#64748B] dark:text-gray-400">{t("campaigns.subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCampaignsCSV}
            className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <Download className="h-3.5 w-3.5" /> {t("campaigns.csv")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCampaignsPDF}
            className="h-9 gap-1.5 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <Download className="h-3.5 w-3.5" /> {t("campaigns.pdf")}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={fetchCampaigns}
            disabled={loading}
            className="h-9 w-9 border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            onClick={openCreate}
            className="h-9 gap-2 text-xs bg-[#F58A2A] hover:bg-[#F58A2A]/90 text-white shadow-sm"
          >
            <Plus className="h-4 w-4" /> {t("campaigns.newCampaign")}
          </Button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-gray-400" />
              <Input
                placeholder={t("campaigns.search")}
                className="pl-10 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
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
              <SelectTrigger className="w-full sm:w-40 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
                <SelectValue placeholder={t("campaigns.allStatuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("campaigns.allStatuses")}</SelectItem>
                <SelectItem value="draft">{t("campaigns.statusDraft")}</SelectItem>
                <SelectItem value="published">{t("campaigns.statusPublished")}</SelectItem>
                <SelectItem value="ongoing">{t("campaigns.statusOngoing")}</SelectItem>
                <SelectItem value="completed">{t("campaigns.statusCompleted")}</SelectItem>
                <SelectItem value="cancelled">{t("campaigns.statusCancelled")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Badge variant="secondary" className="bg-[#F58A2A]/10 text-[#F58A2A] border-0 font-medium px-3 py-1">
            {t("campaigns.count", { count: sortedCampaigns.length })}
          </Badge>
        </div>
      </div>

      {/* Campaigns Table */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/80">
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("title")}
                >
                  {t("campaigns.tableTitle")} {renderSortIndicator("title")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("ngoName")}
                >
                  {t("campaigns.tableNgo")} {renderSortIndicator("ngoName")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("location")}
                >
                  {t("campaigns.tableLocation")} {renderSortIndicator("location")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("eventDate")}
                >
                  {t("campaigns.tableDate")} {renderSortIndicator("eventDate")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("maxVolunteers")}
                >
                  {t("campaigns.tableVolunteers")} {renderSortIndicator("maxVolunteers")}
                </th>
                <th
                  className="text-left px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 cursor-pointer hover:text-[#0F172A] dark:text-[#E8EDE9] transition-colors"
                  onClick={() => handleSort("status")}
                >
                  {t("campaigns.tableStatus")} {renderSortIndicator("status")}
                </th>
                <th className="text-right px-5 py-3.5 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.quickActions")} & {t("campaigns.tableActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="h-6 w-6 text-[#F58A2A] animate-spin" />
                      <span className="text-sm text-[#64748B] dark:text-gray-400">{t("campaigns.loading")}</span>
                    </div>
                  </td>
                </tr>
              ) : sortedCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-[#1E2A26] flex items-center justify-center">
                        <Megaphone className="h-8 w-8 text-[#64748B] dark:text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9]">{t("campaigns.noCampaigns")}</p>
                        <p className="text-xs text-[#64748B] dark:text-gray-400 mt-1">{t("campaigns.empty")}</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                sortedCampaigns.map((c) => (
                  <tr key={c.id} className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 dark:hover:bg-[#18211D]/50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#0F172A] dark:text-[#E8EDE9]">{c.title}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className={`text-[10px] font-medium ${statusBadge(c.status)}`}>
                          {t("status." + c.status) || c.status}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-[#64748B] dark:text-gray-400">{c.ngoName}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1 text-[#64748B] dark:text-gray-400">
                        <MapPin className="h-3 w-3" />
                        {c.location?.district || "-"}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1 text-[#64748B] dark:text-gray-400">
                        <Calendar className="h-3 w-3" />
                        {c.eventDate
                          ? new Date(c.eventDate).toLocaleDateString()
                          : "-"}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-[#1E2A26] max-w-[80px]">
                          <div
                            className="h-full rounded-full bg-[#F58A2A]"
                            style={{
                              width: `${Math.min(100, ((c.registeredCount || 0) / (c.maxVolunteers || 1)) * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs text-[#64748B] dark:text-gray-400">
                          {c.registeredCount || 0}/{c.maxVolunteers}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <Badge className={`text-xs font-medium ${statusBadge(c.status)}`}>
                        {t("status." + c.status) || c.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {c.status === "draft" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2.5 text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 gap-1 rounded-lg"
                            onClick={() => handleQuickPublish(c.id)}
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Publish
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:bg-[#1E2A26] dark:hover:bg-[#243029]"
                          onClick={() => openEdit(c)}
                        >
                          <Edit3 className="h-4 w-4 text-[#64748B] dark:text-gray-400" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                            onClick={() => setDeleteId(c.id)}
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
      </div>

      {/* Participants Section */}
      <div className="bg-white dark:bg-[#18211D] rounded-xl border border-[#E2E8F0] dark:border-[#2C3A33] shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] dark:border-[#2C3A33] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-green-50">
                <Users className="h-4 w-4 text-[#0B6B4A]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("campaigns.participants")}</h3>
                <p className="text-xs text-[#64748B] dark:text-gray-400">
                  {t("campaigns.participantsDesc")}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={exportParticipants}
              className="gap-2 h-9 text-xs border-[#E2E8F0] dark:border-[#2C3A33] hover:bg-slate-50 dark:hover:bg-[#243029]"
              disabled={participants.length === 0}
            >
              <Download className="h-3.5 w-3.5" /> {t("campaigns.exportCsv")}
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-gray-400" />
              <Input
                placeholder={t("campaigns.searchParticipants")}
                className="pl-10 h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]"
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
              <SelectTrigger className="h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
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
              <SelectTrigger className="h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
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
              <SelectTrigger className="h-9 bg-[#F8FAFC] dark:bg-[#18211D] border-[#E2E8F0] dark:border-[#2C3A33]">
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
              <tr className="border-b border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D]/80">
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.tableCampaign")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.tableUserId")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.tableName")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.tableRole")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden md:table-cell">
                  {t("campaigns.tableEmail")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400 hidden lg:table-cell">
                  {t("campaigns.tablePhone")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.tableJoined")}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {t("campaigns.tableStatus")}
                </th>
              </tr>
            </thead>
            <tbody>
              {participantLoading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="h-5 w-5 text-[#0B6B4A] animate-spin" />
                      <span className="text-sm text-[#64748B] dark:text-gray-400">{t("campaigns.loadingParticipants")}</span>
                    </div>
                  </td>
                </tr>
              ) : participants.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-sm text-[#64748B] dark:text-gray-400">
                    {t("campaigns.noParticipants")}
                  </td>
                </tr>
              ) : (
                participants.map((p) => (
                      <tr
                        key={`${p.campaignId}-${p.userId}`}
                        className="border-b border-[#E2E8F0] dark:border-[#2C3A33]/60 last:border-0 hover:bg-green-50/30 dark:hover:bg-[#18211D]/50 transition-colors"
                      >
                    <td className="px-5 py-3.5 font-medium text-[#0F172A] dark:text-[#E8EDE9]">{p.campaignTitle}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#64748B] dark:text-gray-400">{p.displayId}</td>
                    <td className="px-5 py-3.5">
                      <button
                        className="font-medium text-[#0B6B4A] hover:underline"
                        onClick={() => setProfileUserId(p.userId)}
                      >
                        {p.fullName}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="secondary" className="text-xs bg-slate-50 dark:bg-slate-950/30 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800">
                        {t("role." + p.role) || p.role}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B] dark:text-gray-400 hidden md:table-cell">
                      {p.email || "-"}
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B] dark:text-gray-400 hidden lg:table-cell">
                      {p.phone || "-"}
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B] dark:text-gray-400 text-xs">
                      {p.joinDate ? new Date(p.joinDate).toLocaleString() : "-"}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge className={`text-[10px] font-medium ${statusBadge(p.status)}`}>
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
          <div className="flex items-center justify-between border-t border-[#E2E8F0] dark:border-[#2C3A33] px-5 py-3.5 bg-[#F8FAFC] dark:bg-[#18211D]/50">
            <span className="text-sm text-[#64748B] dark:text-gray-400">
              {t("campaigns.page", {
                page: participantPage,
                totalPages: participantTotalPages,
              })}
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={participantPage <= 1}
                onClick={() => setParticipantPage((p) => p - 1)}
                className="rounded-lg border-[#E2E8F0] dark:border-[#2C3A33]"
              >
                {t("campaigns.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={participantPage >= participantTotalPages}
                onClick={() => setParticipantPage((p) => p + 1)}
                className="rounded-lg border-[#E2E8F0] dark:border-[#2C3A33]"
              >
                {t("campaigns.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">
              {editingId ? t("campaigns.dialogEdit") : t("campaigns.dialogNew")}
            </DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
              {editingId
                ? t("campaigns.dialogEditDesc")
                : t("campaigns.dialogNewDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formTitle")}</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t("campaigns.placeholderTitle")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formDescription")}</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder={t("campaigns.placeholderDescription")}
                rows={3}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formTags")}</Label>
              <Input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder={t("campaigns.placeholderTags")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formEventDate")}</Label>
                <Input
                  type="date"
                  value={form.eventDate}
                  onChange={(e) =>
                    setForm({ ...form, eventDate: e.target.value })
                  }
                  className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formStatus")}</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v })}
                >
                  <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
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
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formDistrict")}</Label>
              <Select
                value={form.district}
                onValueChange={(v) => setForm({ ...form, district: v })}
              >
                <SelectTrigger className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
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
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formAddress")}</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder={t("campaigns.placeholderAddress")}
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formLatitude")}</Label>
                <Input
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: e.target.value })}
                  placeholder={t("campaigns.placeholderLatitude")}
                  type="number"
                  step="any"
                  className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formLongitude")}</Label>
                <Input
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: e.target.value })}
                  placeholder={t("campaigns.placeholderLongitude")}
                  type="number"
                  step="any"
                  className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#64748B] dark:text-gray-400 uppercase tracking-wider">{t("campaigns.formMaxVolunteers")}</Label>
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
                className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33] focus:border-[#F58A2A] focus:ring-[#F58A2A]/20"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">{t("campaigns.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSave} className="rounded-xl bg-[#F58A2A] hover:bg-[#F58A2A]/90 text-white">
              {editingId ? t("campaigns.update") : t("campaigns.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm rounded-2xl border-[#E2E8F0] dark:border-[#2C3A33] shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDE9]">{t("campaigns.deleteTitle")}</DialogTitle>
            <DialogDescription className="text-sm text-[#64748B] dark:text-gray-400">
              {t("campaigns.deleteConfirm")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteId(null)} className="rounded-xl border-[#E2E8F0] dark:border-[#2C3A33]">
              {t("campaigns.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteId && handleDelete(deleteId)}
              className="rounded-xl"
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
