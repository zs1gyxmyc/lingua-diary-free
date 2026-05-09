"use client";
import { AnimatePresence } from "framer-motion";
import { PodcastProvider, usePodcast } from "@/lib/context/podcast-context";
import { PodcastPlayer } from "@/components/diary/podcast-player";
import type { ReactNode } from "react";

function GlobalPodcast() {
  const { translations, isOpen, closePodcast } = usePodcast();
  return (
    <AnimatePresence>
      {isOpen && translations && (
        <PodcastPlayer
          key="global-podcast"
          translations={translations}
          onClose={closePodcast}
        />
      )}
    </AnimatePresence>
  );
}

export function PodcastWrapper({ children }: { children: ReactNode }) {
  return (
    <PodcastProvider>
      {children}
      <GlobalPodcast />
    </PodcastProvider>
  );
}
