import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  BarChart3,
  CheckSquare,
  Megaphone,
  Plus,
  RefreshCw,
  UserPlus,
  Search,
  Command,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (section: string, params?: Record<string, string>) => void;
}

interface CommandItem {
  id: string;
  label: string;
  section: "Navigation" | "Actions";
  icon: React.ElementType;
  params?: Record<string, string>;
}

const COMMANDS: CommandItem[] = [
  { id: "nav-dashboard", label: "Dashboard", section: "Navigation", icon: LayoutDashboard, params: { section: "dashboard" } },
  { id: "nav-requests", label: "Requests", section: "Navigation", icon: ClipboardList, params: { section: "requests" } },
  { id: "nav-users", label: "Users", section: "Navigation", icon: Users, params: { section: "users" } },
  { id: "nav-campaigns", label: "Campaigns", section: "Navigation", icon: Megaphone, params: { section: "campaigns" } },
  { id: "nav-tasks", label: "Tasks", section: "Navigation", icon: CheckSquare, params: { section: "tasks" } },
  { id: "nav-analytics", label: "Analytics", section: "Navigation", icon: BarChart3, params: { section: "analytics" } },
  { id: "act-create-task", label: "Create Task", section: "Actions", icon: Plus, params: { section: "tasks", action: "create" } },
  { id: "act-create-campaign", label: "Create Campaign", section: "Actions", icon: Plus, params: { section: "campaigns", action: "create" } },
  { id: "act-create-user", label: "Create User", section: "Actions", icon: UserPlus, params: { section: "users", action: "create" } },
  { id: "act-refresh", label: "Refresh Dashboard", section: "Actions", icon: RefreshCw, params: { section: "dashboard", action: "refresh" } },
];

function fuzzyMatch(query: string, label: string): boolean {
  const lowerQuery = query.toLowerCase();
  const lowerLabel = label.toLowerCase();
  if (lowerLabel.includes(lowerQuery)) return true;
  let qi = 0;
  for (let li = 0; li < lowerLabel.length && qi < lowerQuery.length; li++) {
    if (lowerLabel[li] === lowerQuery[qi]) qi++;
  }
  return qi === lowerQuery.length;
}

export function CommandPalette({ isOpen, onClose, onNavigate }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    if (!query.trim()) return COMMANDS;
    return COMMANDS.filter((cmd) => fuzzyMatch(query, cmd.label));
  }, [query]);

  const sections = useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      const arr = map.get(item.section) ?? [];
      arr.push(item);
      map.set(item.section, arr);
    }
    return map;
  }, [filtered]);

  const sectionOrder = ["Navigation", "Actions"];

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const selectItem = useCallback(
    (item: CommandItem) => {
      onClose();
      if (item.params) {
        const { section, ...rest } = item.params;
        onNavigate(section, Object.keys(rest).length ? rest : undefined);
      }
    },
    [onClose, onNavigate],
  );

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % filtered.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
        return;
      }
      if (e.key === "Enter" && filtered.length > 0) {
        e.preventDefault();
        selectItem(filtered[activeIndex]);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, activeIndex, filtered, onClose, selectItem]);

  useEffect(() => {
    if (!isOpen) return;
    const activeEl = listRef.current?.querySelector(`[data-index="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen]);

  if (!isOpen) return null;

  let flatIndex = -1;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#0F172A]/40 dark:bg-[#0F172A]/60 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div className="relative w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] animate-in fade-in-0 zoom-in-95 duration-200 overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-3 border-b border-[#E2E8F0] dark:border-[#2C3A33] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B6B4A]/10 shrink-0">
            <Search className="h-4 w-4 text-[#0B6B4A]" />
          </div>
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command or search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent py-4 text-sm text-[#0F172A] dark:text-[#E8EDE9] outline-none placeholder:text-[#64748B] dark:placeholder:text-gray-400 font-medium"
          />
          <kbd className="pointer-events-none hidden select-none rounded-lg border border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC] dark:bg-[#18211D] px-2 py-1 text-[10px] font-semibold text-[#64748B] dark:text-gray-400 sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-[#64748B] dark:text-gray-400 font-medium">
              No results found.
            </p>
          )}

          {sectionOrder.map((sectionName) => {
            const items = sections.get(sectionName);
            if (!items || items.length === 0) return null;

            return (
              <div key={sectionName} className="mb-1.5">
                <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-gray-400">
                  {sectionName}
                </p>
                {items.map((item) => {
                  flatIndex++;
                  const isActive = flatIndex === activeIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      data-index={flatIndex}
                      onClick={() => selectItem(item)}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none transition-all duration-100",
                        isActive
                          ? "bg-[#0B6B4A] text-white shadow-[0_4px_12px_rgba(11,107,74,0.3)]"
                          : "text-[#0F172A] dark:text-[#E8EDE9] hover:bg-[#F8FAFC] dark:hover:bg-[#243029]",
                      )}
                    >
                      <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-white/80" : "text-[#64748B] dark:text-gray-400")} />
                      <span className="font-medium">{item.label}</span>
                      {item.params?.action && (
                        <span className={cn("ml-auto text-xs font-medium", isActive ? "text-white/60" : "text-[#64748B] dark:text-gray-400")}>
                          {item.params.action}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-[#E2E8F0] dark:border-[#2C3A33] bg-[#F8FAFC]/50 dark:bg-[#18211D]/50 px-5 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-gray-400 font-medium">
            <Command className="h-3.5 w-3.5" />
            <span>K to open</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-gray-400 font-medium">
            <kbd className="rounded-md border border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] px-1.5 py-0.5 text-[10px] font-semibold shadow-sm">&#8593;&#8595;</kbd>
            <span>to navigate</span>
            <kbd className="ml-1 rounded-md border border-[#E2E8F0] dark:border-[#2C3A33] bg-white dark:bg-[#18211D] px-1.5 py-0.5 text-[10px] font-semibold shadow-sm">&#9166;</kbd>
            <span>to select</span>
          </div>
        </div>
      </div>
    </div>
  );
}
