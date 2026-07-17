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
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div className="relative w-full max-w-lg rounded-lg border bg-background shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200">
        {/* Search input */}
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command or search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="pointer-events-none hidden select-none rounded-md border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No results found.
            </p>
          )}

          {sectionOrder.map((sectionName) => {
            const items = sections.get(sectionName);
            if (!items || items.length === 0) return null;

            return (
              <div key={sectionName} className="mb-2">
                <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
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
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm outline-none transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "text-foreground hover:bg-accent/50",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span>{item.label}</span>
                      {item.params?.action && (
                        <span className="ml-auto text-xs text-muted-foreground">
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
        <div className="flex items-center justify-between border-t px-4 py-2">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Command className="h-3 w-3" />
            <span>K to open</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <kbd className="rounded border bg-muted px-1 py-0.5 text-[10px]">&#8593;&#8595;</kbd>
            <span>to navigate</span>
            <kbd className="ml-1 rounded border bg-muted px-1 py-0.5 text-[10px]">&#9166;</kbd>
            <span>to select</span>
          </div>
        </div>
      </div>
    </div>
  );
}
