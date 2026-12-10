export const projectDemos = {
  outfitdiaries: "OutfitDiaries guest demo",
  "netflix-eda": "Netflix catalogue explorer",
  "obesity-dashboard": "Obesity data explorer",
  "sap-procurement-analytics": "SAP report explorer",
} as const;

export type DemoSlug = keyof typeof projectDemos;

export function isDemoSlug(slug: string): slug is DemoSlug {
  return Object.hasOwn(projectDemos, slug);
}
