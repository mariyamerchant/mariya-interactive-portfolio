"use client";

import { useState } from "react";
import styles from "./demo.module.css";

type Counts = Record<string, number>;
type NetflixData = Record<string, { total: number; genres: Counts; countries: Counts }>;
type Props = { kind: "outfits"; records: string[][] } | { kind: "netflix"; records: NetflixData }
  | { kind: "obesity"; records: Record<string, Counts> } | { kind: "sap"; records: [string, string[]][] };

const unique = (items: string[]) => [...new Set(items)];

function Select({ label, values, value, change }: {
  label: string; values: string[]; value: string; change: (value: string) => void;
}) {
  return <label>{label}<select value={value} onChange={event => change(event.target.value)}>
    {values.map(item => <option key={item}>{item}</option>)}
  </select></label>;
}

function add(target: Counts, values: Counts) {
  for (const [key, count] of Object.entries(values)) target[key] = (target[key] ?? 0) + count;
}

function Bars({ title, counts }: { title: string; counts: Counts }) {
  const items = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12);
  const max = items[0]?.[1] ?? 1;
  return <section><h2>{title}</h2>
    {items.length ? <ul className={styles.bars}>{items.map(([label, amount]) => <li key={label}>
      <span>{label}</span><strong>{amount.toLocaleString()}</strong>
      <meter min={0} max={max} value={amount} aria-label={label} aria-valuetext={amount.toLocaleString()} />
    </li>)}</ul> : <p>No records match these filters.</p>}
  </section>;
}

function OutfitGuest({ records }: { records: string[][] }) {
  const [guest, setGuest] = useState(false);
  const [occasion, setOccasion] = useState("Workwear");
  const [season, setSeason] = useState("Summer");
  const [look, setLook] = useState("Formal");
  const [saved, setSaved] = useState<string[]>([]);
  const byOccasion = records.filter(row => row[1] === occasion);
  const seasons = unique(byOccasion.map(row => row[2]));
  const activeSeason = seasons.includes(season) ? season : seasons[0];
  const stylesForSeason = unique(byOccasion.filter(row => row[2] === activeSeason).map(row => row[3]));
  const activeLook = stylesForSeason.includes(look) ? look : stylesForSeason[0];
  const visible = byOccasion.filter(row => row[2] === activeSeason && row[3] === activeLook);
  return <>
    <p>Web recreation of the original Python and SQLite outfit recommendations. Filters and captions come from the project’s outfit dataset.</p>
    {!guest ? <button type="button" onClick={() => setGuest(true)}>Continue as guest</button> : <>
      <p>Guest favorites stay in this tab.</p>
      <div className={styles.filters}>
        <Select label="Occasion" values={unique(records.map(row => row[1]))} value={occasion} change={setOccasion} />
        <Select label="Season" values={seasons} value={activeSeason} change={setSeason} />
        <Select label="Style" values={stylesForSeason} value={activeLook} change={setLook} />
      </div>
      <p role="status">{visible.length} recommendations · {saved.length} saved</p>
      <ul className={styles.cards}>{visible.map(([id, , , , caption]) => <li key={id}>
        <p>{caption}</p><button type="button" aria-pressed={saved.includes(id)} onClick={() =>
          setSaved(items => items.includes(id) ? items.filter(item => item !== id) : [...items, id])}>
          {saved.includes(id) ? "Remove favorite" : "Save favorite"}
        </button>
      </li>)}</ul>
      {saved.length > 0 && <details><summary>Guest favorites</summary><ul>
        {records.filter(row => saved.includes(row[0])).map(([id, , , , caption]) => <li key={id}>{caption}</li>)}
      </ul></details>}
    </>}
  </>;
}

function Netflix({ records }: { records: NetflixData }) {
  const [type, setType] = useState("All types");
  const [decade, setDecade] = useState("All decades");
  const [group, setGroup] = useState("Genre");
  const totals: Counts = {};
  const years: Counts = {};
  let total = 0;
  const decades = unique(Object.keys(records).map(key => Math.floor(Number(key.split("|")[1]) / 10) * 10 + "s")).sort().reverse();
  for (const [key, row] of Object.entries(records)) {
    const [kind, year] = key.split("|");
    if (type !== "All types" && kind !== type) continue;
    if (decade !== "All decades" && Math.floor(Number(year) / 10) * 10 + "s" !== decade) continue;
    total += row.total;
    years[year] = (years[year] ?? 0) + row.total;
    add(totals, group === "Genre" ? row.genres : row.countries);
  }
  return <>
    <p>Interactive recreation of the Netflix exploratory analysis using the original catalogue dataset. A title may appear under more than one genre or country.</p>
    <div className={styles.filters}>
      <Select label="Title type" values={["All types", "Movie", "TV Show"]} value={type} change={setType} />
      <Select label="Release decade" values={["All decades", ...decades]} value={decade} change={setDecade} />
      <Select label="Group by" values={["Genre", "Production country"]} value={group} change={setGroup} />
    </div>
    <p role="status">{total.toLocaleString()} titles</p>
    <div className={styles.columns}><Bars title={group} counts={totals} /><Bars title="Release years with the most titles" counts={years} /></div>
  </>;
}

const obesityLabels: Record<string, string> = {
  Insufficient_Weight: "Insufficient weight", Normal_Weight: "Normal weight",
  Overweight_Level_I: "Overweight I", Overweight_Level_II: "Overweight II",
  Obesity_Type_I: "Obesity I", Obesity_Type_II: "Obesity II", Obesity_Type_III: "Obesity III",
};

function Obesity({ records }: { records: Record<string, Counts> }) {
  const [gender, setGender] = useState("All categories");
  const [age, setAge] = useState("All ages");
  const totals: Counts = {};
  for (const [key, row] of Object.entries(records)) {
    const [category, bracket] = key.split("|");
    if ((gender === "All categories" || category === gender) && (age === "All ages" || bracket === age)) add(totals, row);
  }
  const labels = Object.fromEntries(Object.entries(totals).map(([key, count]) => [obesityLabels[key] ?? key, count]));
  return <>
    <p>Web recreation using aggregate counts from the original analysis dataset. Categories describe this dataset and should not be used for individual assessment.</p>
    <div className={styles.filters}>
      <Select label="Recorded gender" values={["All categories", ...unique(Object.keys(records).map(key => key.split("|")[0])).sort()]} value={gender} change={setGender} />
      <Select label="Age group" values={["All ages", "Under 20", "20–29", "30–39", "40 and over"]} value={age} change={setAge} />
    </div>
    <p role="status">{Object.values(totals).reduce((sum, count) => sum + count, 0).toLocaleString()} dataset records</p>
    <Bars title="Recorded weight categories" counts={labels} />
  </>;
}

const visualLabels: Record<string, string> = {
  cardVisual: "KPI card", barChart: "Bar chart", pieChart: "Pie chart", columnChart: "Column chart",
  donutChart: "Doughnut chart", lineChart: "Line chart",
};

function Sap({ records }: { records: [string, string[]][] }) {
  const [kind, setKind] = useState("All visuals");
  const items = records.filter(([type]) => kind === "All visuals" || kind === (visualLabels[type] ?? type));
  return <>
    <p>Explore the visual definitions and fields extracted from the original Power BI workbook. Interactive report values require a shareable export of the procurement data.</p>
    <div className={styles.filters}><Select label="Visual type" values={["All visuals", ...unique(records.map(([type]) => visualLabels[type] ?? type))]} value={kind} change={setKind} /></div>
    <p role="status">{items.length} report visuals</p>
    <ul className={styles.cards}>{items.map(([type, fields]) => <li key={type + fields.join("|")}>
      <h2>{visualLabels[type] ?? type}</h2>
      <ul>{fields.map(field => <li key={field}>{field.replaceAll("online_retail.", "").replaceAll("_", " ").replace("CountNonNull", "Count")}</li>)}</ul>
    </li>)}</ul>
  </>;
}

export function Demo(props: Props) {
  switch (props.kind) {
    case "outfits": return <OutfitGuest records={props.records} />;
    case "netflix": return <Netflix records={props.records} />;
    case "obesity": return <Obesity records={props.records} />;
    case "sap": return <Sap records={props.records} />;
  }
}
