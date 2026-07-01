import {
  BarChart2, Package, Users, ShoppingCart, Star, KeyRound,
  TrendingUp, Eye, ExternalLink
} from "lucide-react";

const navItems = [
  { section: "DASHBOARD", items: [{ icon: BarChart2, label: "Analytics", active: true }] },
  { section: "STORE", items: [{ icon: Package, label: "Products" }] },
  { section: "CRM", items: [{ icon: Users, label: "Clients" }, { icon: ShoppingCart, label: "Orders" }] },
  { section: "MARKETING", items: [{ icon: Star, label: "Reviews" }, { icon: KeyRound, label: "Users" }] },
];

const stats = [
  { label: "PAGE VIEWS", value: "30", sub: null },
  { label: "INQUIRIES (30D)", value: "0", sub: null },
  { label: "ORDERS (30D)", value: "0", sub: null },
  { label: "REVENUE", value: "$0", sub: "confirmed orders" },
  { label: "TOTAL CLIENTS", value: "0", sub: null },
  { label: "TOTAL INQUIRIES", value: "0", sub: null },
];

const topPages = [
  { path: "/", views: 13 },
  { path: "/store.html", views: 10 },
  { path: "/index.html", views: 8 },
  { path: "/packages.html", views: 1 },
];

export function BlueLight() {
  return (
    <div className="flex h-screen font-sans text-sm overflow-hidden" style={{ background: "#dbeafe" }}>
      {/* Sidebar */}
      <aside
        className="w-44 flex-shrink-0 flex flex-col"
        style={{ background: "#1e3a5f", borderRight: "1px solid #1e3a5f" }}
      >
        <div className="px-4 py-5" style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <span className="text-xs font-bold tracking-widest text-white uppercase">South Florida Patio</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navItems.map((group) => (
            <div key={group.section}>
              <p className="text-[10px] font-semibold tracking-widest mb-1 px-2" style={{ color: "#93c5fd" }}>
                {group.section}
              </p>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  className={`flex items-center gap-2 w-full px-2 py-1.5 rounded text-left text-xs font-medium transition-colors`}
                  style={item.active
                    ? { background: "#2563eb", color: "#ffffff" }
                    : { color: "#93c5fd" }
                  }
                >
                  <item.icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="px-4 py-4" style={{ borderTop: "1px solid rgba(255,255,255,0.1)" }}>
          <p className="text-xs font-semibold text-white">elianmh21</p>
          <p className="text-[10px] tracking-wider mb-2" style={{ color: "#93c5fd" }}>ADMINISTRATOR</p>
          <button className="text-xs hover:text-white transition-colors" style={{ color: "#93c5fd" }}>Sign Out</button>
        </div>
      </aside>

      {/* Main — light blue background */}
      <div className="flex-1 flex flex-col overflow-hidden" style={{ background: "#eff6ff" }}>
        {/* Top bar */}
        <header className="flex items-center justify-between px-8 py-4 bg-white shadow-sm">
          <h1 className="text-lg font-semibold" style={{ color: "#1e3a5f" }}>Analytics</h1>
          <a href="#" className="flex items-center gap-1 text-xs hover:underline transition-colors" style={{ color: "#2563eb" }}>
            View Store <ExternalLink className="w-3 h-3" />
          </a>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          {/* Stats grid */}
          <div className="grid grid-cols-6 gap-4 mb-6">
            {stats.map((s) => (
              <div key={s.label} className="bg-white rounded-xl p-4 shadow-sm" style={{ border: "1px solid #bfdbfe" }}>
                <p className="text-[10px] font-semibold tracking-wide uppercase mb-1" style={{ color: "#3b82f6" }}>{s.label}</p>
                <p className="text-2xl font-bold" style={{ color: "#1e3a5f" }}>{s.value}</p>
                {s.sub && <p className="text-[10px] mt-0.5" style={{ color: "#93c5fd" }}>{s.sub}</p>}
              </div>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded-xl p-5 shadow-sm" style={{ border: "1px solid #bfdbfe" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "#dbeafe" }}>
                  <TrendingUp className="w-3.5 h-3.5" style={{ color: "#2563eb" }} />
                </div>
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#1e3a5f" }}>Pipeline</h3>
              </div>
              <div className="h-32 rounded-lg flex items-center justify-center" style={{ background: "#eff6ff" }}>
                <p className="text-xs" style={{ color: "#bfdbfe" }}>No pipeline data yet</p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-5 shadow-sm" style={{ border: "1px solid #bfdbfe" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "#dbeafe" }}>
                  <Eye className="w-3.5 h-3.5" style={{ color: "#2563eb" }} />
                </div>
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#1e3a5f" }}>Top Pages</h3>
              </div>
              <div className="space-y-2.5">
                {topPages.map((p) => (
                  <div key={p.path} className="flex items-center justify-between py-1" style={{ borderBottom: "1px solid #eff6ff" }}>
                    <span className="text-xs font-mono font-medium" style={{ color: "#2563eb" }}>{p.path}</span>
                    <span className="text-xs" style={{ color: "#60a5fa" }}>{p.views} views</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
