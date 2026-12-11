"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./museum.module.css";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

function recognitionConstructor() {
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

const recognitionErrors: Record<string, string> = {
  "not-allowed": "Microphone permission was denied. Allow access in your browser or type your question.",
  "service-not-allowed": "This browser blocked its speech recognition service. You can still type.",
  "audio-capture": "No microphone is available. You can still type.",
  "network": "The browser’s speech service could not connect. You can still type.",
  "no-speech": "No speech was detected. Try again or type your question.",
  "language-not-supported": "English speech input is unavailable on this device. You can still type.",
};

export function CuratorVoice({ answer, pending, onDictate }: {
  answer?: string;
  pending: boolean;
  onDictate: (text: string) => void;
}) {
  // Mounted only when the interactive drawer opens.
  const Recognition = recognitionConstructor();
  const canListen = Boolean(Recognition && window.isSecureContext);
  const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const listening = useRef<Recognition | null>(null);
  const playing = useRef<SpeechSynthesisUtterance | null>(null);
  const voices = useRef<SpeechSynthesisVoice[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const [capture, setCapture] = useState<"idle" | "starting" | "listening" | "stopping">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const synthesis = canSpeak ? window.speechSynthesis : undefined;
    const refreshVoices = () => { voices.current = synthesis?.getVoices() ?? []; };
    synthesis?.addEventListener("voiceschanged", refreshVoices);
    refreshVoices();
    return () => {
      synthesis?.removeEventListener("voiceschanged", refreshVoices);
      window.clearTimeout(timer.current);
      const input = listening.current;
      listening.current = null;
      if (input) input.abort();
      if (playing.current) {
        playing.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [canSpeak]);

  function stopPlayback() {
    if (!playing.current) return;
    playing.current = null;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function cancelDictation(notice = "Dictation cancelled.") {
    const active = listening.current;
    listening.current = null;
    window.clearTimeout(timer.current);
    active?.abort();
    setCapture("idle");
    setMessage(notice);
  }

  function startDictation() {
    if (!Recognition || !canListen || listening.current || pending) return;
    stopPlayback();
    try {
      const active = new Recognition();
      listening.current = active;
      active.lang = "en-IN";
      active.continuous = false;
      active.interimResults = false;
      let text = "";
      const finish = () => {
        window.clearTimeout(timer.current);
        listening.current = null;
        setCapture("idle");
      };
      active.onstart = () => {
        if (listening.current !== active) return;
        setCapture("listening");
        setMessage("Listening for your question…");
      };
      active.onresult = event => {
        if (listening.current !== active) return;
        text = Array.from(event.results).filter(result => result.isFinal)
          .map(result => result[0].transcript.trim()).filter(Boolean).join(" ");
      };
      active.onerror = event => {
        if (listening.current !== active) return;
        finish();
        setMessage(recognitionErrors[event.error] ?? "Speech input ended. You can still type your question.");
      };
      active.onend = () => {
        if (listening.current !== active) return;
        finish();
        if (text) onDictate(text);
        setMessage(text ? "Dictation added to the question. Review it before sending." : recognitionErrors["no-speech"]);
      };
      active.start();
      setCapture("starting");
      setMessage("Opening the microphone…");
      timer.current = window.setTimeout(() => cancelDictation("Dictation timed out. Try again or type your question."), 45_000);
    } catch {
      cancelDictation("The microphone could not start. You can still type.");
    }
  }

  function finishDictation() {
    if (!listening.current) return;
    try {
      listening.current.stop();
      setCapture("stopping");
      setMessage("Finishing dictation…");
    } catch {
      cancelDictation("Dictation ended. You can still type.");
    }
  }

  function readAnswer() {
    if (!canSpeak || !answer || muted || listening.current || playing.current) return;
    const speech = new SpeechSynthesisUtterance(answer);
    const latest = window.speechSynthesis.getVoices();
    const available = latest.length ? latest : voices.current;
    const british = available.filter(voice => /^en[-_]GB$/i.test(voice.lang));
    const preferred = british.find(voice => /female|serena|susan|kate|libby|sonia|hazel|martha|stephanie/i.test(voice.name))
      ?? british[0] ?? available.find(voice => /^en/i.test(voice.lang) && voice.default)
      ?? available.find(voice => /^en/i.test(voice.lang));
    if (preferred) speech.voice = preferred;
    speech.lang = preferred?.lang ?? "en-GB";
    speech.rate = 0.90;
    speech.pitch = 0.95;
    playing.current = speech;
    setSpeaking(true);
    setMessage("");
    function finish(notice: string) {
      if (playing.current !== speech) return;
      playing.current = null;
      setSpeaking(false);
      setMessage(notice);
    }
    speech.onend = () => finish("");
    speech.onerror = () => finish("Playback is unavailable. The answer is still available in the conversation.");
    try { window.speechSynthesis.speak(speech); }
    catch { finish("Playback is unavailable. The answer is still available in the conversation."); }
  }

  return <div className={styles.voice}>
    <div className={styles.suggestions} aria-label="Optional voice controls">
      <button type="button" disabled={!canListen || pending || capture !== "idle"} onClick={startDictation}>
        <span aria-hidden="true">🎙 </span>Use microphone
      </button>
      {capture !== "idle" && <>
        <button type="button" disabled={capture !== "listening"} onClick={finishDictation}>Stop recording</button>
        <button type="button" onClick={() => cancelDictation()}>Cancel dictation</button>
      </>}
      {canSpeak && <>
        <button type="button" disabled={!answer || muted || speaking || capture !== "idle"} onClick={readAnswer}>
          <span aria-hidden="true">🔊 </span>Read latest answer
        </button>
        {speaking && <button type="button" onClick={stopPlayback}>Stop playback</button>}
      </>}
      {canSpeak && <button type="button" aria-pressed={muted} onClick={() => {
        stopPlayback();
        setMuted(value => !value);
      }}>Mute voice</button>}
    </div>
    {message && <p className={styles.voiceStatus} role="status">{message}</p>}
    {canListen && <p className={styles.voiceStatus}>Your browser may use its online speech service for dictation.</p>}
  </div>;
}
