"use client";

import { useEffect, useRef, useState } from "react";
import { usePremiumVoice } from "./premium-voice";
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

export function CuratorVoice({ answer, ticket, premium, pending, onDictate }: {
  answer?: string;
  ticket?: string;
  premium: boolean;
  pending: boolean;
  onDictate: (text: string) => void;
}) {
  // Mounted only when the interactive drawer opens.
  const Recognition = recognitionConstructor();
  const canListen = Boolean(Recognition && window.isSecureContext);
  const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const listening = useRef<Recognition | null>(null);
  const playing = useRef<SpeechSynthesisUtterance | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [capture, setCapture] = useState<"idle" | "starting" | "listening" | "stopping">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState("");
  const player = usePremiumVoice(setMessage);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    const input = listening.current;
    listening.current = null;
    if (input) input.abort();
    if (playing.current) {
      playing.current = null;
      window.speechSynthesis.cancel();
    }
  }, []);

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
    player.stop();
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
    player.stop();
    const speech = new SpeechSynthesisUtterance(answer);
    speech.lang = "en-US";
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
      {(canSpeak || premium) && <button type="button" aria-pressed={muted} onClick={() => {
        stopPlayback();
        player.stop();
        setMuted(value => !value);
      }}>Mute voice</button>}
    </div>
    <details className={styles.voiceOptions}>
      <summary>Premium AI voice</summary>
      <p className={styles.voiceStatus}>Premium speech is AI-generated. {!premium && "Premium playback is currently disabled."}</p>
      <div className={styles.suggestions}>
        <label>Voice <select value={player.voice} onChange={event => player.select(event.target.value === "onyx" ? "onyx" : "nova")}>
          <option value="onyx">Onyx</option><option value="nova">Nova</option>
        </select></label>
        <button type="button" disabled={!premium || muted || capture !== "idle" || player.state === "loading"}
          onClick={() => { stopPlayback(); void player.play({ preview: true }); }}>Preview voice</button>
        <button type="button" disabled={!premium || !answer || !ticket || muted || capture !== "idle" || player.state === "loading"}
          onClick={() => { if (answer && ticket) { stopPlayback(); void player.play({ text: answer, ticket }); } }}>Play premium answer</button>
        {(player.state === "playing" || player.state === "paused") && <button type="button"
          onClick={player.pauseOrResume}>{player.state === "playing" ? "Pause playback" : "Resume playback"}</button>}
        {player.state !== "idle" && <button type="button" onClick={player.stop}>
          {player.state === "loading" ? "Cancel audio" : "Stop premium playback"}
        </button>}
      </div>
    </details>
    <p className={styles.voiceStatus} role="status">{message || (!canListen
      ? "Microphone input is unavailable here. You can still type."
      : !canSpeak ? "Spoken playback is unavailable in this browser." : "")}</p>
    {canListen && <p className={styles.voiceStatus}>Your browser may use its online speech service for dictation.</p>}
  </div>;
}
