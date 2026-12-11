import type { Exhibit, RoomId } from "@/components/museum/layout";

export const knowledgeNodes = [
  { room: "innovation", title: "Projects" },
  { room: "technology", title: "Skills" },
  { room: "achievement", title: "Certifications" },
  { room: "biography", title: "Education" },
  { room: "literature", title: "Research & Writing" },
  { room: "exit", title: "Professional Profile" },
] as const;

export function knowledgeRoom(room: RoomId, exhibitId?: string): RoomId {
  return room === "entrance" || exhibitId === "biography" ? "exit" : room;
}

export const curatedTours = {
  recruiter: { title: "Recruiter tour", rooms: ["innovation", "achievement", "exit"] },
  developer: { title: "Developer tour", rooms: ["innovation", "technology"] },
  researcher: { title: "Researcher tour", rooms: ["literature", "biography"] },
} as const satisfies Record<string, { title: string; rooms: readonly RoomId[] }>;

export type CuratedTourId = keyof typeof curatedTours;

const prompts: Record<RoomId, [string, string]> = {
  entrance: ["Show me Mariya's Python projects", "What has Mariya built?"],
  innovation: ["Show me projects that use Python", "Which projects use Power BI?"],
  technology: ["What tools does Mariya use?", "Which projects use these skills?"],
  biography: ["What did Mariya study?", "Which projects relate to her education?"],
  achievement: ["What credentials has Mariya earned?", "Which projects illustrate those skills?"],
  literature: ["What has Mariya published?", "What research is ongoing?"],
  exit: ["Where can I find Mariya's resume?", "How can I contact Mariya?"],
};

export function locationQuestions(room: RoomId, exhibit?: Exhibit) {
  if (exhibit?.experience) return ["What did Mariya do at " + exhibit.summary + "?", "What professional experience is documented?"];
  if (!exhibit || exhibit.id === "welcome" || exhibit.id === "contact" || exhibit.id === "biography") return prompts[room];
  const title = exhibit.title;
  const question = room === "innovation" ? "What was " + title + " built with?"
    : room === "technology" ? "Where does Mariya use " + title + "?"
    : room === "achievement" ? "Who issued " + title + "?"
    : room === "literature" ? "What is " + title + " about?"
    : "Tell me about " + title + ".";
  return [question, prompts[room][0]];
}
