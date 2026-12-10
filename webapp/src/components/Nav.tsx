import type { NavTab } from "../dashboardData";

interface Props {
  activeTab: NavTab;
  onChange: (tab: NavTab) => void;
}

const ITEMS: { id: NavTab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "integrations", label: "Integrations" },
  { id: "profile", label: "Profile" },
];

export function Nav({ activeTab, onChange }: Props) {
  return (
    <nav aria-label="Dashboard sections" className="flex items-center gap-1">
      {ITEMS.map((item) => {
        const active = item.id === activeTab;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-current={active ? "page" : undefined}
            className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
              active
                ? "bg-primary text-white shadow-xs"
                : "text-stone-600 hover:bg-stone-100 hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
