import { createHash } from "node:crypto";
import { assistantLimits } from "@/lib/assistant-limits";
import { canUseAssistant } from "@/lib/assistant-access";
import { configuredSpeechModel, speechPreview, validSpeechTicket } from "@/lib/premium-speech";

const speakingStyle = "Speak with a natural American English accent. Sound intelligent, confident, sophisticated and articulate. Maintain a warm conversational tone with natural pauses, clear pronunciation and a composed pace. Avoid robotic delivery or exaggerated excitement.";

const minute = 60_000;
const day = 24 * 60 * minute;
const headers = { "Cache-Control": "private, no-store" };
const cache = new Map<string, { bytes: ArrayBuffer; expires: number }>();
let minuteStart = 0, dailyStart = 0, perMinute = 0, perDay = 0, active = 0;

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers });
}

async function parse(request: Request, signal: AbortSignal): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return;
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", abort, { once: true });
  try {
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
      length += value.byteLength;
      if (length > 8192) { abort(); return; }
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener("abort", abort);
    reader.releaseLock();
  }
}

function audio(bytes: ArrayBuffer) {
  return new Response(bytes, { headers: { ...headers, "Content-Type": "audio/mpeg", "X-Content-Type-Options": "nosniff" } });
}

export async function POST(request: Request) {
  const model = configuredSpeechModel();
  if (!model) return error("Premium voice is unavailable. Browser playback is available where supported.", 503);
  const origin = request.headers.get("origin");
  try {
    const host = new URL(origin ?? "");
    if (!/^https?:$/.test(host.protocol) || request.headers.get("sec-fetch-site") === "cross-site" ||
      (host.origin !== new URL(request.url).origin && host.host !== request.headers.get("host"))) return error("Open speech from the museum.", 403);
  } catch { return error("Open speech from the museum.", 403); }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return error("Send a JSON speech request.", 415);
  }
  if (!(await canUseAssistant())) return error("Sign in with an authorized Portfolio Studio account to use hosted AI.", 403);
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]);
  let body: unknown;
  try { body = await parse(request, signal); } catch { return error("Invalid speech request.", 400); }
  if (!body || typeof body !== "object" || !("voice" in body) || (body.voice !== "nova" && body.voice !== "onyx")) {
    return error("Select Nova or Onyx.", 400);
  }
  const input = "preview" in body && body.preview === true && Object.keys(body).length === 2 ? speechPreview :
    "text" in body && "ticket" in body && Object.keys(body).length === 3 && typeof body.text === "string" &&
    body.text.trim() && body.text.length <= assistantLimits.answer && validSpeechTicket(body.text, body.ticket) ? body.text : undefined;
  if (!input) return error("Only a museum preview or a recent curator answer can be read.", 400);
  if (signal.aborted) return error("Speech was cancelled.", 499);
  const now = Date.now();
  const digest = createHash("sha256").update(JSON.stringify([model, body.voice, speakingStyle, input])).digest("hex");
  const existing = cache.get(digest);
  if (existing && existing.expires > now) return audio(existing.bytes);
  if (now - minuteStart >= minute) { minuteStart = now; perMinute = 0; }
  if (now - dailyStart >= day) { dailyStart = now; perDay = 0; }
  if (perMinute >= 4 || perDay >= 40 || active) return error("Premium voice is busy. Try again later or use browser playback.", 429);
  perMinute++; perDay++; active++;
  try {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST", signal, cache: "no-store",
      headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY!.trim(), "Content-Type": "application/json" },
      body: JSON.stringify({ model, voice: body.voice, input, response_format: "mp3",
        instructions: speakingStyle }),
    });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) {
      await response.body?.cancel().catch(() => {});
      return error("Premium voice is unavailable. Try browser playback.", response.status === 429 ? 429 : 502);
    }
    const bytes = await response.arrayBuffer();
    signal.throwIfAborted();
    if (!bytes.byteLength || bytes.byteLength > 2_000_000) return error("The audio response could not be played.", 502);
    cache.delete(digest);
    cache.set(digest, { bytes, expires: now + 30 * minute });
    if (cache.size > 8) cache.delete(cache.keys().next().value!);
    return audio(bytes);
  } catch {
    return error(signal.aborted ? "Speech was cancelled or timed out." : "Premium voice could not connect.", signal.aborted ? 504 : 502);
  } finally { active--; }
}
