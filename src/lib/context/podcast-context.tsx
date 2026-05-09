"use client";
import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type { PodcastTranslation } from "@/components/diary/podcast-player";

interface PodcastContextValue {
  translations: PodcastTranslation[] | null;
  isOpen: boolean;
  openPodcast: (translations: PodcastTranslation[]) => void;
  closePodcast: () => void;
}

const PodcastContext = createContext<PodcastContextValue>({
  translations: null,
  isOpen: false,
  openPodcast: () => {},
  closePodcast: () => {},
});

export function PodcastProvider({ children }: { children: ReactNode }) {
  const [translations, setTranslations] = useState<PodcastTranslation[] | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openPodcast = useCallback((t: PodcastTranslation[]) => {
    setTranslations(t);
    setIsOpen(true);
  }, []);

  const closePodcast = useCallback(() => {
    setIsOpen(false);
    setTranslations(null);
  }, []);

  return (
    <PodcastContext.Provider value={{ translations, isOpen, openPodcast, closePodcast }}>
      {children}
    </PodcastContext.Provider>
  );
}

export function usePodcast() {
  return useContext(PodcastContext);
}
