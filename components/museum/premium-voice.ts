"use client";

import { useEffect, useRef, useState } from "react";

export function usePremiumVoice(report: (message: string) => void) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, Blob>());
  const [state, setState] = useState<"idle" | "loading" | "playing" | "paused">("idle");
  const [voice, setVoice] = useState<"nova" | "onyx">(() => {
    try { return localStorage.getItem("museum-speech-voice") === "nova" ? "nova" : "onyx"; }
    catch { return "onyx"; }
  });

  useEffect(() => () => {
    request.current?.abort();
    audio.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);

  function stop() {
    request.current?.abort();
    request.current = null;
    audio.current?.pause();
    audio.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setState("idle");
  }

  async function play(body: { preview: true } | { text: string; ticket: string }) {
    stop();
    const controller = new AbortController();
    request.current = controller;
    const key = JSON.stringify([voice, "preview" in body ? null : body.text]);
    setState("loading");
    report("");
    try {
      let clip = cache.current.get(key);
      if (!clip) {
        const response = await fetch("/api/assistant/speech", { method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voice, ...body }) });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(typeof data.error === "string" ? data.error : "Premium voice is unavailable.");
        }
        clip = await response.blob();
        controller.signal.throwIfAborted();
        cache.current.set(key, clip);
        if (cache.current.size > 8) cache.current.delete(cache.current.keys().next().value!);
      }
      controller.signal.throwIfAborted();
      url.current = URL.createObjectURL(clip);
      const player = new Audio(url.current);
      audio.current = player;
      player.onended = () => { if (audio.current === player) stop(); };
      player.onerror = () => { if (audio.current === player) { stop(); report("Audio playback failed. You can use browser playback."); } };
      player.onplay = () => { if (audio.current === player) setState("playing"); };
      player.onpause = () => { if (audio.current === player) setState("paused"); };
      try { await player.play(); }
      catch {
        if (!controller.signal.aborted && audio.current === player) {
          setState("paused");
          report("Tap Resume playback to start the prepared audio.");
        }
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        stop();
        report(failure instanceof TypeError ? "Premium voice could not connect." :
          failure instanceof Error ? failure.message : "Premium voice is unavailable.");
      }
    }
  }

  function pauseOrResume() {
    if (state === "playing") audio.current?.pause();
    else void audio.current?.play().catch(() => report("Playback was blocked by this browser."));
  }

  return { state, voice, play, stop, pauseOrResume, select(value: "nova" | "onyx") {
    stop();
    setVoice(value);
    try { localStorage.setItem("museum-speech-voice", value); } catch { /* Private browsing may block storage. */ }
  } };
}
