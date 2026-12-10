"use client";

import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { usePortfolioRefresh } from "./portfolio-refresh";
import { Museum } from "./museum";
import type { Exhibit, RoomId } from "./layout";

const mobileQuery = "(max-width: 767px), (pointer: coarse)";
const isMobile = () => matchMedia(mobileQuery).matches;
const serverViewport = () => true;

function subscribe(onChange: () => void) {
  const media = matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function MuseumEntry({ children, name, exhibits, gallery, selected, guided, published, forceTour, personalizedAvatar, premiumVoice }: {
  children: ReactNode;
  name: string;
  exhibits: Exhibit[];
  gallery?: RoomId;
  selected?: Exhibit;
  guided?: { exhibit: Exhibit; inspect: boolean; marks: string[] };
  published: boolean;
  forceTour: boolean;
  personalizedAvatar: boolean;
  premiumVoice: boolean;
}) {
  usePortfolioRefresh();
  const contentKey = JSON.stringify(exhibits);
  const catalogue = useMemo(() => JSON.parse(contentKey) as Exhibit[], [contentKey]);

  const mobile = useSyncExternalStore(subscribe, isMobile, serverViewport);
  const showQuick = mobile && !forceTour;
  useEffect(() => {
    if (!showQuick || !isMobile() || !gallery || location.hash) return;
    const target = selected ? "quick-" + selected.id : "gallery-" + gallery;
    document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
  }, [showQuick, gallery, selected]);
  return showQuick ? children : <Museum name={name} exhibits={catalogue} gallery={gallery} selected={selected} guided={guided} published={published} personalizedAvatar={personalizedAvatar} premiumVoice={premiumVoice} />;
}
