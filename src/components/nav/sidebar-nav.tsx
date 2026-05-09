"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Clock, Settings, ChevronLeft, ChevronRight, Library } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSidebar } from "@/lib/context/sidebar-context";

const tabs = [
  { href: "/", label: "今日日记", icon: BookOpen },
  { href: "/history", label: "历史记录", icon: Clock },
  { href: "/vocabulary", label: "生词本", icon: Library },
  { href: "/settings", label: "语种管理", icon: Settings },
];

export function SidebarNav() {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebar();

  return (
    <motion.aside
      animate={{ width: collapsed ? 56 : 240 }}
      transition={{ type: "spring" as const, stiffness: 320, damping: 32 }}
      className="hidden md:flex md:flex-col md:fixed md:inset-y-0 bg-white/85 backdrop-blur border-r border-[var(--color-border)] z-40 overflow-hidden"
    >
      <div className="flex flex-col flex-1 py-6 gap-1 relative">
        {/* Toggle button */}
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={toggle}
          className="absolute -right-3 top-8 w-6 h-6 rounded-full bg-white border border-[var(--color-border)] flex items-center justify-center text-[var(--color-text-muted)] shadow-sm hover:text-[var(--color-primary)] transition-colors z-10"
          aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"}
        >
          {collapsed ? (
            <ChevronRight className="w-3 h-3" />
          ) : (
            <ChevronLeft className="w-3 h-3" />
          )}
        </motion.button>

        {/* Logo */}
        <div className="mb-6 px-4 overflow-hidden">
          <AnimatePresence mode="wait">
            {collapsed ? (
              <motion.div
                key="icon"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-7 h-7 rounded-xl bg-[var(--color-primary)]/15 flex items-center justify-center"
              >
                <BookOpen className="w-4 h-4 text-[var(--color-primary)]" />
              </motion.div>
            ) : (
              <motion.div
                key="full"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="font-[family:var(--font-heading)] text-lg font-semibold text-[var(--color-text-primary)] tracking-widest whitespace-nowrap">
                  多语种日记
                </div>
                <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5 tracking-widest">
                  LINGUA DIARY
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Nav items */}
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            tab.href === "/"
              ? pathname === "/" || pathname.startsWith("/deck")
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              title={collapsed ? tab.label : undefined}
              className={`flex items-center gap-3 mx-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative ${
                isActive
                  ? "bg-[var(--color-primary)]/12 text-[var(--color-primary)]"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-accent)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <AnimatePresence>
                {!collapsed && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    className="whitespace-nowrap overflow-hidden"
                  >
                    {tab.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {/* Tooltip when collapsed */}
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-[var(--color-text-primary)] text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                  {tab.label}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </motion.aside>
  );
}
