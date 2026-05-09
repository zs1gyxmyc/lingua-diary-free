"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Clock, Settings, Library } from "lucide-react";
import { motion } from "framer-motion";

const tabs = [
  { href: "/", label: "日记", icon: BookOpen },
  { href: "/history", label: "历史", icon: Clock },
  { href: "/vocabulary", label: "生词", icon: Library },
  { href: "/settings", label: "语种", icon: Settings },
];

export function BottomNavBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-white/90 backdrop-blur-xl border-t border-[var(--color-border)] pb-[env(safe-area-inset-bottom)] z-40">
      <div className="flex justify-around items-center h-14">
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
              className="flex flex-col items-center gap-1 min-h-[44px] min-w-[44px] justify-center relative px-3"
            >
              <motion.div whileTap={{ scale: 0.88 }}>
                <Icon className={`w-[22px] h-[22px] transition-colors duration-200 ${isActive ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`} />
              </motion.div>
              <span className={`text-[10px] font-semibold tracking-wider transition-colors duration-200 ${isActive ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`}>
                {tab.label}
              </span>
              {isActive && (
                <motion.div layoutId="tab-indicator"
                  className="absolute top-0 left-2 right-2 h-0.5 bg-[var(--color-primary)] rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
