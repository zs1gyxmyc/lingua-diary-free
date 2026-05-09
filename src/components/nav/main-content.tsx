"use client";
import { motion } from "framer-motion";
import { useSidebar } from "@/lib/context/sidebar-context";

export function MainContent({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <>
      {/* Mobile: full width, no extra bottom padding (bottom nav removed) */}
      <main className="flex-1 relative z-10 md:hidden overflow-hidden">
        {children}
      </main>
      {/* Desktop: margin animates with sidebar width */}
      <motion.main
        animate={{ marginLeft: collapsed ? 56 : 240 }}
        transition={{ type: "spring" as const, stiffness: 320, damping: 32 }}
        className="hidden md:block flex-1 relative z-10 overflow-hidden"
        style={{ minWidth: 0 }}
      >
        {children}
      </motion.main>
    </>
  );
}
