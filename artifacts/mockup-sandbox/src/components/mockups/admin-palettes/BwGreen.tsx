import {
  BarChart2, Package, Users, ShoppingCart, Star, KeyRound,
  TrendingUp, Eye, MessageSquare, DollarSign, ExternalLink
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

export function BwGreen() {
  return (
    <div className="flex h-screen bg-white font-sans text-sm overflow-hidden">
      {/* Sidebar */}
      <aside className="w-44 flex-shrink-0 flex flex-col border-r border-gray-200" style={{ background: "#0f2318" }}>
        <div className="px-4 py-5 border-b border-white/10">
          <span className="text-xs font-bold tracking-widest text-white uppercase">South Florida Patio</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navItems.map((group) => (
            <div key={group.section}>
              <p className="text-[10px] font-semibold tracking-widest mb-1 px-2" style={{ color: "#6aab7e" }}>
                {group.section}
              </p>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  className={`flex items-center gap-2 w-full px-2 py-1.5 rounded text-left text-xs font-medium transition-colors ${
                    item.active
                      ? "text-white"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                  style={item.active ? { background: "#1e4d30", color: "white" } : {}}
                >
                  <item.icon className="w-3.5 h-3.5" style={item.active ? { color: "#4ade80" } : {}} />
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-white/10">
          <p className="text-xs font-semibold text-white">elianmh21</p>
          <p className="text-[10px] tracking-wider mb-2" style={{ color: "#6aab7e" }}>ADMINISTRATOR</p>
          <button className="text-xs text-gray-400 hover:text-white transition-colors">Sign Out</button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
        {/* Top bar */}
        <header className="flex items-center justify-between px-8 py-4 bg-white border-b border-gray-200">
          <h1 className="text-lg font-semibold text-gray-900">Analytics</h1>
          <a href="#" className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 transition-colors">
            View Store <ExternalLink className="w-3 h-3" />
          </a>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          {/* Stats grid */}
          <div className="grid grid-cols-6 gap-4 mb-6">
            {stats.map((s) => (
              <div key={s.label} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                <p className="text-[10px] font-semibold tracking-wide text-gray-400 uppercase mb-1">{s.label}</p>
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                {s.sub && <p className="text-[10px] text-gray-400 mt-0.5">{s.sub}</p>}
              </div>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-2 gap-4">
            {/* Pipeline */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: "#dcfce7" }}>
                  <TrendingUp className="w-3.5 h-3.5" style={{ color: "#166534" }} />
                </div>
                <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Pipeline</h3>
              </div>
              <div className="h-32 flex items-center justify-center">
                <p className="text-xs text-gray-300">No pipeline data yet</p>
              </div>
            </div>

            {/* Top Pages */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: "#dcfce7" }}>
                  <Eye className="w-3.5 h-3.5" style={{ color: "#166534" }} />
                </div>
                <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Top Pages</h3>
              </div>
              <div className="space-y-2.5">
                {topPages.map((p) => (
                  <div key={p.path} className="flex items-center justify-between">
                    <span className="text-xs font-mono" style={{ color: "#166534" }}>{p.path}</span>
                    <span className="text-xs text-gray-400">{p.views} views</span>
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
