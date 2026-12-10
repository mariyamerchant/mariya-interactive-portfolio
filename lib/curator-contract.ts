import type { RoomId } from "@/components/museum/layout";

export type CuratorEvidence = { id: string; title: string };
export type CuratorTurn = { question: string; answer: string; evidence?: CuratorEvidence[]; speechTicket?: string };
export type CuratorLocation = { room: RoomId; exhibitId?: string };
export type CuratorTarget = { section: RoomId } | { exhibitId: string; inspect?: boolean };
export type CuratorPlan = { destination?: CuratorTarget; highlights: string[]; filter?: { technology: string; ids: string[] } };
export type CuratorStage = "understanding" | "retrieving" | "finding" | "presenting";
export type CuratorReply = {
  categories: RoomId[];
  answer: string;
  speechTicket?: string;
  evidence: CuratorEvidence[];
  plan: CuratorPlan;
  usage: { input: number; output: number; requests: number };
};

export type CuratorEvent = { stage: CuratorStage; categories?: RoomId[] } | { result: CuratorReply } | { error: string };
