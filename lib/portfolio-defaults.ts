import { contactChannels, profileUrl, projects, skills } from "./portfolio";

export const portfolioDefaults = {
  profile: {
    display_name: "Mariya Merchant",
    headline: "Blending technology, data and creativity to build intelligent, impactful and human-centered solutions.",
    tagline: "AI · Data · Technology · Research",
    bio: "I’m Mariya Merchant. I’m interested in AI, data analysis and software development, especially how software can turn data into decisions people can use.\n\nMy projects range from a Python and SQLite outfit recommender to Power BI dashboards for procurement and obesity data. I also write about AI, decision-making and digital identity.",
    linkedin_url: profileUrl,
    medium_url: contactChannels.find(({ name }) => name === "Medium")?.href,
  },
  projects: projects.map(({ slug, title, summary, tools }, sort_order) =>
    ({ id: slug, slug, title, summary, technology_stack: tools, sort_order })),
  skills: skills.map(({ id, label, description }, sort_order) =>
    ({ id, slug: id, name: label, description, icon: id, sort_order })),
  education: [
    { id: "msc", qualification: "MSc IT", institution: "Usha Pravin Gandhi College of Arts, Commerce and Science",
      date_label: "2026 – Present", related_link: profileUrl, sort_order: 0 },
    { id: "bsc", qualification: "B.Sc. IT", institution: "MKES Nagindas Khandwala College",
      date_label: "2022 – 2026", description: "Final-year project: OutfitDiaries, a Python and SQLite fashion styling application.",
      related_link: "/projects/outfitdiaries", sort_order: 1 },
  ],
  certifications: [
    { id: "aws", title: "AWS Cloud Practitioner Essentials", issuer: "AWS", announcement_url: profileUrl, sort_order: 0 },
    { id: "microsoft", title: "Microsoft Power BI Data Analysis specialization", issuer: "Microsoft", announcement_url: profileUrl, sort_order: 1 },
  ],
  research_entries: [
    { id: "digital-twins", title: "Digital Twins and the Future of Human Identity", kind: "article", sort_order: 0 },
    { id: "decision-making", title: "The Comfort of Not Thinking: How AI Is Quietly Reshaping Human Decision-Making", kind: "article", sort_order: 1 },
    { id: "research", title: "Ongoing research", kind: "ongoing", description: "Research interests include AI, human decision-making and digital identity.", sort_order: 2 },
  ],
  portfolio_links: [],
  project_skills: projects.flatMap((project) => project.skills.map((skill_id) => ({ project_id: project.slug, skill_id }))),
};
