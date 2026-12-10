export const portfolioRoutes = [
  { href: "/portfolio", label: "Home", title: "Home" },
  { href: "/about", label: "About", title: "About Me" },
  { href: "/skills", label: "Skills", title: "Skills & Tools" },
  { href: "/projects", label: "Projects", title: "Projects" },
  { href: "/lab", label: "AI Lab", title: "AI Lab" },
  { href: "/certifications", label: "Certifications", title: "Certifications" },
  { href: "/research", label: "Research", title: "Research & Writing" },
  { href: "/contact", label: "Contact", title: "Contact" },
] as const;

export type PortfolioRoute = (typeof portfolioRoutes)[number]["href"];
export const profileUrl = "https://in.linkedin.com/in/mariya-merchant-3932612b1";
export type ContactChannel = "LinkedIn" | "GitHub" | "Medium" | "Email" | "Résumé";
export const contactChannels: { name: ContactChannel; href?: string }[] = [
  { name: "LinkedIn", href: profileUrl },
  { name: "GitHub" },
  { name: "Medium" },
  { name: "Email" },
  { name: "Résumé" },
];

export const skills = [
  { id: "python", label: "Python", description: "A programming language used for data analysis, automation, and application development." },
  { id: "sql", label: "SQL", description: "A language for querying and working with relational databases." },
  { id: "power-bi", label: "Power BI", description: "A tool for visualizing data and building interactive reports." },
  { id: "ai", label: "AI / ML", description: "Methods for building systems that learn patterns from data or assist with tasks." },
  { id: "cloud", label: "Cloud", description: "On-demand infrastructure and services for running applications and storing data." },
  { id: "development", label: "Development", description: "Designing, implementing, and maintaining software." },
  { id: "dbms", label: "DBMS", description: "Database management systems organize, store, and retrieve data." },
  { id: "testing", label: "Testing", description: "Checking software behavior against requirements and catching regressions." },
  { id: "git", label: "Git", description: "A version control tool for recording and reviewing changes to code." },
] as const;

export type SkillId = (typeof skills)[number]["id"];
export type Project = {
  slug: string;
  title: string;
  summary: string;
  tools: string[];
  skills: string[];
  description?: string;
  features?: string[];
  thumbnail?: string;
  repository?: string;
  demo?: string;
};

export const projects: Project[] = [
  { slug: "outfitdiaries", title: "OutfitDiaries", summary: "A fashion styling application that recommends outfits by occasion, season and style using Python and SQLite.", tools: ["Python", "SQLite"], skills: ["python", "ai", "dbms"] },
  { slug: "sap-procurement-analytics", title: "SAP Procurement Analytics", summary: "A Power BI dashboard for vendor performance, spending trends, delivery delays and payment status, aligned with SAP procurement processes.", tools: ["Power BI", "SAP"], skills: ["power-bi"] },
  { slug: "obesity-dashboard", title: "Obesity Dashboard", summary: "An interactive Power BI report for exploring patterns and comparing categories in obesity data.", tools: ["Power BI", "Data"], skills: ["power-bi"] },
  { slug: "netflix-eda", title: "Netflix EDA", summary: "A Python analysis of how the Netflix catalog varies by title type, release year, genre and production country.", tools: ["Python", "EDA"], skills: ["python"] },
];
