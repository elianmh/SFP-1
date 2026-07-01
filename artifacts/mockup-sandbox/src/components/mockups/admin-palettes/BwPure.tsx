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

export function BwPure() {
  return (
    <div className="flex h-screen font-sans text-sm overflow-hidden bg-white">
      {/* Sidebar — pure black */}
      <aside className="w-44 flex-shrink-0 flex flex-col border-r border-gray-900" style={{ background: "#000000" }}>
        <div className="px-4 py-5 border-b border-white/10">
          <span className="text-xs font-bold tracking-widest text-white uppercase">South Florida Patio</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navItems.map((group) => (
            <div key={group.section}>
              <p className="text-[10px] font-semibold tracking-widest mb-1 px-2 text-gray-500">
                {group.section}
              </p>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  className={`flex items-center gap-2 w-full px-2 py-1.5 rounded text-left text-xs font-medium transition-colors`}
                  style={item.active
                    ? { background: "#ffffff", color: "#000000" }
                    : { color: "#9ca3af" }
                  }
                >
                  <item.icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-white/10">
          <p className="text-xs font-semibold text-white">elianmh21</p>
          <p className="text-[10px] tracking-wider mb-2 text-gray-500">ADMINISTRATOR</p>
          <button className="text-xs text-gray-500 hover:text-white transition-colors">Sign Out</button>
        </div>
      </aside>

      {/* Main — pure white */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-8 py-4 border-b border-gray-200">
          <h1 className="text-lg font-bold tracking-tight text-black">Analytics</h1>
          <a href="#" className="flex items-center gap-1 text-xs text-gray-400 hover:text-black transition-colors">
            View Store <ExternalLink className="w-3 h-3" />
          </a>
        </header>

        <main className="flex-1 overflow-y-auto p-8 bg-white">
          {/* Stats grid */}
          <div className="grid grid-cols-6 gap-4 mb-6">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl p-4 border border-gray-200">
                <p className="text-[10px] font-semibold tracking-wide text-gray-400 uppercase mb-1">{s.label}</p>
                <p className="text-2xl font-black text-black">{s.value}</p>
                {s.sub && <p className="text-[10px] text-gray-400 mt-0.5">{s.sub}</p>}
              </div>
            ))}
          </div>

          {/* Divider */}
          <div className="border-t border-gray-100 mb-6" />

          {/* Charts row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-200 p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-black" />
                <h3 className="text-xs font-bold text-black uppercase tracking-widest">Pipeline</h3>
              </div>
              <div className="h-32 border-2 border-dashed border-gray-100 rounded-lg flex items-center justify-center">
                <p className="text-xs text-gray-300">No data</p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 p-5">
              <div className="flex items-center gap-2 mb-4">
                <Eye className="w-4 h-4 text-black" />
                <h3 className="text-xs font-bold text-black uppercase tracking-widest">Top Pages</h3>
              </div>
              <div className="space-y-3">
                {topPages.map((p, i) => (
                  <div key={p.path} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 flex items-center justify-center text-[10px] font-bold border border-gray-200 rounded text-gray-400">
                        {i + 1}
                      </span>
                      <span className="text-xs font-mono text-gray-700">{p.path}</span>
                    </div>
                    <span className="text-xs font-bold text-black">{p.views}</span>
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
