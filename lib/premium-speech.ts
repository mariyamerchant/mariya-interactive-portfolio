import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const defaultSpeechModel = "gpt-4o-mini-tts";
const restSpeechModels = new Set([defaultSpeechModel, "gpt-4o-mini-tts-2025-03-20", "gpt-4o-mini-tts-2025-12-15"]);
const retirement = Date.parse("2027-01-06T00:00:00Z");
const validity = 30 * 60_000;
export const speechPreview = "Welcome to the Mariya Merchant Museum. Explore a project, ask a question, or join me for a guided tour.";

export function configuredSpeechModel() {
  const model = process.env.OPENAI_TTS_MODEL?.trim() || defaultSpeechModel;
  if (process.env.MUSEUM_PREMIUM_TTS === "1" && Date.now() < retirement &&
    restSpeechModels.has(model) && process.env.OPENAI_API_KEY?.trim()) return model;
}

export function premiumSpeechEnabled() {
  return Boolean(configuredSpeechModel());
}

function signature(text: string, expiry: number) {
  const key = process.env.OPENAI_API_KEY!.trim();
  return createHmac("sha256", key).update(JSON.stringify(["museum-speech-v1", expiry, text])).digest("hex");
}

export function issueSpeechTicket(text: string) {
  if (!premiumSpeechEnabled()) return;
  const expiry = Date.now() + validity;
  return expiry + "." + signature(text, expiry);
}

export function validSpeechTicket(text: string, ticket: unknown) {
  if (typeof ticket !== "string" || !/^\d{13}\.[a-f\d]{64}$/.test(ticket)) return false;
  const [expires, digest] = ticket.split(".");
  const expiry = Number(expires);
  const now = Date.now();
  return expiry > now && expiry <= now + validity &&
    timingSafeEqual(Buffer.from(digest, "hex"), Buffer.from(signature(text, expiry), "hex"));
}
