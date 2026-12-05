import Link from "next/link";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/shops", label: "Shops" },
  { href: "/cars", label: "Cars" },
  { href: "/models", label: "Models" },
  { href: "/parts", label: "Parts" },
  { href: "/categories", label: "Categories" },
  { href: "/templates", label: "Templates" },
  { href: "/telegram", label: "Telegram" },
  { href: "/database", label: "Database" },
];

export default function Sidebar() {
  return (
    <aside className="flex h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-slate-50">
      <div className="px-6 py-6">
        <Link href="/" className="text-lg font-bold tracking-tight">
          PartsPantas
        </Link>
      </div>

      <nav className="flex-1 px-3">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-200"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-slate-200 px-3 py-3">
        <form action="/api/auth/logout" method="post">
          <button
            type="submit"
            className="w-full rounded-md px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-200"
          >
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
