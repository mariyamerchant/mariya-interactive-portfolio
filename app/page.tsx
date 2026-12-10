import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { MuseumEntry } from "@/components/museum/museum-entry";
import { QuickPortfolio } from "@/components/museum/quick-portfolio";
import { museumExhibits } from "@/components/museum/content";
import { rooms } from "@/components/museum/layout";
import { getPortfolioSnapshot } from "@/lib/portfolio-content";
import { premiumSpeechEnabled } from "@/lib/premium-speech";
import styles from "@/components/museum/museum.module.css";

export const metadata = { title: "The Mariya Merchant Museum" };

async function Collection({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  await connection();
  const [{ content, published }, query] = await Promise.all([getPortfolioSnapshot(), searchParams]);
  const exhibits = museumExhibits(content);
  const gallery = rooms.find(({ id }) => id === query.gallery)?.id;
  const selected = exhibits.find(({ id, room }) => id === query.exhibit && room === gallery);
  const marks = typeof query.marks === "string" && query.marks.length <= 1500 ? new Set(query.marks.split(",")) : new Set<string>();
  const guided = selected && !selected.tool && (query.guide === "1" || query.guide === "wall" && selected.room === "innovation")
    ? { exhibit: selected, inspect: query.guide === "1", marks: exhibits.filter(item => item.room === "innovation" && marks.has(item.id)).map(item => item.id) }
    : undefined;
  const name = content.profile.display_name;
  return <MuseumEntry name={name} exhibits={exhibits} gallery={gallery} selected={guided ? undefined : selected} guided={guided} published={published}
    personalizedAvatar={process.env.MUSEUM_PERSONALIZED_AVATAR === "1"} premiumVoice={premiumSpeechEnabled()} forceTour={query.view === "3d"}>
    <QuickPortfolio name={name} exhibits={exhibits} gallery={gallery} published={published} />
  </MuseumEntry>;
}

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<main className={styles.loading}><p role="status">Opening the museum…</p><Link href="/quick">Quick portfolio</Link></main>}>
      <Collection searchParams={searchParams} />
    </Suspense>
  );
}
