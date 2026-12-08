"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { OrbState } from "../lib/demo";
import { dashboardTopics, sanitizeDashboard, type DashboardSnapshot } from "../lib/dashboard-context";
import { record } from "../lib/live";
import { realtimeState, realtimeTranscript } from "../lib/realtime";
import { LiveError, livePost } from "./live-client";

type Transcript = (thread: string, role: "user" | "assistant", text: string) => void;

type Connection = {
  abort: AbortController;
  peer?: RTCPeerConnection;
  audio: HTMLAudioElement;
  media?: MediaStream;
  channel?: RTCDataChannel;
  timer?: ReturnType<typeof setTimeout>;
  disconnectTimer?: ReturnType<typeof setTimeout>;
  completedCalls?: Set<string>;
  toolRounds?: number;
};

function release(connection: Connection | null) {
  if (!connection) return;
  connection.abort.abort();
  clearTimeout(connection.timer);
  clearTimeout(connection.disconnectTimer);
  connection.media?.getTracks().forEach((track) => track.stop());
  connection.channel?.close();
  connection.peer?.close();
  connection.audio.pause();
  connection.audio.srcObject = null;
}

export function useRealtime(onTranscript: Transcript, onError: (error: unknown) => void, dashboardSnapshot: DashboardSnapshot) {
  const current = useRef<Connection | null>(null);
  const handlers = useRef({ onTranscript, onError, dashboardSnapshot });
  useEffect(() => { handlers.current = { onTranscript, onError, dashboardSnapshot }; }, [onTranscript, onError, dashboardSnapshot]);
  const [state, setState] = useState<OrbState>("standby");
  const [active, setActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blockedPlayback, setBlockedPlayback] = useState(false);

  const stop = useCallback((next: OrbState = "standby") => {
    const connection = current.current;
    current.current = null;
    release(connection);
    setActive(false);
    setConnecting(false);
    setMuted(false);
    setBlockedPlayback(false);
    setState(next);
  }, []);

  useEffect(() => {
    const onHidden = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", onHidden);
    const onPageHide = () => stop();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
      const connection = current.current;
      current.current = null;
      release(connection);
    };
  }, [stop]);

  function fail(connection: Connection, error: unknown) {
    if (current.current !== connection) return;
    stop("error");
    handlers.current.onError(error);
  }

  async function enablePlayback() {
    const audio = current.current?.audio;
    if (!audio) return;
    try { await audio.play(); setBlockedPlayback(false); }
    catch { setBlockedPlayback(true); }
  }

  async function start(getThread: () => Promise<string>) {
    if (current.current) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      handlers.current.onError(new LiveError(400, "Live voice needs WebRTC, microphone access and a secure Safari page."));
      return;
    }
    const audio = document.createElement("audio");
    audio.autoplay = true;
    audio.setAttribute("playsinline", "");
    const connection: Connection = { abort: new AbortController(), audio, completedCalls: new Set(), toolRounds: 0 };
    current.current = connection;
    setConnecting(true);
    setState("processing");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (current.current !== connection) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      connection.media = media;
      const thread = await getThread();
      if (current.current !== connection) return;
      const peer = new RTCPeerConnection();
      connection.peer = peer;
      peer.addTrack(media.getAudioTracks()[0], media);
      peer.ontrack = ({ streams }) => {
        if (current.current !== connection) return;
        audio.srcObject = streams[0];
        void enablePlayback();
      };
      const channel = peer.createDataChannel("oai-events");
      connection.channel = channel;
      channel.onopen = () => {
        if (current.current !== connection) return;
        setConnecting(false);
        setActive(true);
        setState("standby");
      };
      channel.onclose = () => fail(connection, new LiveError(502, "The voice connection closed."));
      channel.onerror = () => fail(connection, new LiveError(502, "The voice connection was interrupted."));
      peer.onconnectionstatechange = () => {
        clearTimeout(connection.disconnectTimer);
        if (peer.connectionState === "failed") fail(connection, new LiveError(502, "The voice connection was interrupted."));
        if (peer.connectionState === "disconnected") connection.disconnectTimer = setTimeout(() => fail(connection, new LiveError(502, "The voice connection was interrupted.")), 4000);
      };
      channel.onmessage = ({ data }) => {
        if (current.current !== connection || typeof data !== "string") return;
        let event: Record<string, unknown>;
        try { event = record(JSON.parse(data)); } catch { return; }
        if (event.type === "error") {
          const code = record(event.error).code;
          if (code !== "response_cancel_not_active") fail(connection, new LiveError(502, "OpenAI returned a voice session error."));
          return;
        }
        if (event.type === "input_audio_buffer.speech_started") connection.toolRounds = 0;
        const response = record(event.response);
        if (event.type === "response.done" && response.status === "completed" && Array.isArray(response.output)) {
          const calls = response.output.map(record).filter(item=>item.type==="function_call" && typeof item.call_id==="string" && !connection.completedCalls?.has(item.call_id));
          if(calls.length && channel.readyState==="open") {
            for(const call of calls){
              const id=String(call.call_id);
              connection.completedCalls?.add(id);
              let result:unknown={error:"Unsupported dashboard request"};
              if(call.name==="read_dashboard"){
                try{
                  const topic=record(JSON.parse(String(call.arguments))).topic;
                  const snapshot=sanitizeDashboard(handlers.current.dashboardSnapshot);
                  if(topic==="all")result=snapshot;
                  else if(dashboardTopics.some(t=>t===topic))result={topic,lines:snapshot[topic as keyof DashboardSnapshot]??[]};
                }catch{result={error:"Dashboard data unavailable"};}
              }
              channel.send(JSON.stringify({type:"conversation.item.create",item:{type:"function_call_output",call_id:id,output:JSON.stringify(result)}}));
            }
            connection.toolRounds=(connection.toolRounds??0)+1;
            channel.send(JSON.stringify({type:"response.create",...(connection.toolRounds>=2?{response:{tool_choice:"none"}}:{})}));
          }
        }
        const next = realtimeState(event);
        if (next) setState((previous) => previous === "listening" && event.type === "output_audio_buffer.cleared" ? previous : next);
        for (const message of realtimeTranscript(event)) handlers.current.onTranscript(thread, message.role, message.text.slice(0, 4000));
      };
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const answer = await livePost<{ sdp: string; durationMs: number }>("realtime", { thread, sdp: offer.sdp }, connection.abort.signal);
      if (current.current !== connection) return;
      await peer.setRemoteDescription({ type: "answer", sdp: answer.sdp });
      connection.timer = setTimeout(() => {
        if (current.current !== connection) return;
        stop();
        handlers.current.onError(new LiveError(200, "Voice session ended. Tap the microphone to start another."));
      }, answer.durationMs);
    } catch (error) {
      fail(connection, error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "NotFoundError")
        ? new LiveError(400, "Microphone access is unavailable. Check Safari permissions or use text.") : error);
    }
  }

  function interrupt() {
    const channel = current.current?.channel;
    if (channel?.readyState !== "open") return;
    channel.send(JSON.stringify({ type: "response.cancel" }));
    channel.send(JSON.stringify({ type: "output_audio_buffer.clear" }));
    setState("standby");
  }

  function toggleMute() {
    const connection = current.current;
    if (!connection?.media) return;
    for (const track of connection.media.getAudioTracks()) track.enabled = muted;
    setMuted(!muted);
  }

  return { state, active, connecting, muted, blockedPlayback, start, stop, interrupt, toggleMute, enablePlayback };
}
