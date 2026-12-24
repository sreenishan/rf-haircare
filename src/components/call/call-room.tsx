"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Mic, MicOff, PhoneOff, SwitchCamera, Video, VideoOff } from "lucide-react";
import { cn } from "@/lib/utils";

type State = "idle" | "opening" | "ready" | "waiting" | "connecting" | "live" | "ended";
type Signal = { id: number; kind: string; peer: string; payload: { n?: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } | null };

/**
 * A video call between the doctor and one patient. Picture and sound go from
 * browser to browser, encrypted, and are never stored. The server only passes
 * on the short messages the two browsers need to find each other.
 *
 * Each browser says "hello" when it joins. The doctor's browser then makes the
 * offer, so only one side ever starts a connection.
 */
export function CallRoom({ room, side, other, canJoin, closedText }: { room: string; side: "doctor" | "patient"; other: string; canJoin: boolean; closedText?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const mine = useRef<HTMLVideoElement>(null);
  const theirs = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  /** The connection now in use: with which browser, and its own number. */
  const link = useRef<{ peer: string; n: string } | null>(null);
  const early = useRef<{ n: string; c: RTCIceCandidateInit }[]>([]);
  const me = useRef("");
  const after = useRef(0);
  const ice = useRef<RTCIceServer[]>([]);
  const inRoom = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const startedAt = useRef(0);

  const [state, setState] = useState<State>("idle");
  const [problem, setProblem] = useState("");
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [hasVideo, setHasVideo] = useState(true);
  const [cameras, setCameras] = useState(1);
  const [back, setBack] = useState(false);
  const [silent, setSilent] = useState(false);
  const [clock, setClock] = useState(0);
  const url = `/api/call/${room}`;

  const say = useCallback(
    async (kind: string, payload: unknown = null, to?: string) => {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ peer: me.current, kind, payload, to }) });
      if (!r.ok) throw new Error(r.status === 403 ? "closed" : "network");
      return r.json() as Promise<{ id: number; ice?: RTCIceServer[] }>;
    },
    [url]
  );

  const drop = useCallback(() => {
    clearTimeout(retry.current);
    pc.current?.close();
    pc.current = null;
    link.current = null;
    if (theirs.current) theirs.current.srcObject = null;
  }, []);

  const connect = useCallback(
    (peer: string, n: string) => {
      drop();
      const c = new RTCPeerConnection({ iceServers: ice.current });
      pc.current = c;
      link.current = { peer, n };
      setState("connecting");
      stream.current?.getTracks().forEach((t) => c.addTrack(t, stream.current!));
      // Without a camera or microphone here, the other side is still seen and heard.
      if (side === "doctor") for (const kind of ["audio", "video"]) if (!stream.current?.getTracks().some((t) => t.kind === kind)) c.addTransceiver(kind, { direction: "recvonly" });
      c.onicecandidate = (e) => e.candidate && void say("ice", { n, candidate: e.candidate.toJSON() }, peer).catch(() => {});
      c.ontrack = (e) => {
        const v = theirs.current;
        if (!v || v.srcObject === e.streams[0]) return;
        v.srcObject = e.streams[0] ?? new MediaStream([e.track]);
        v.play().then(() => setSilent(false), () => setSilent(true));
      };
      c.onconnectionstatechange = () => {
        if (pc.current !== c) return;
        clearTimeout(retry.current);
        if (c.connectionState === "connected") {
          startedAt.current ||= Date.now();
          setState("live");
        } else if (c.connectionState === "failed" || c.connectionState === "disconnected") {
          setState("connecting");
          // A short gap heals itself. After that, both sides start again.
          retry.current = setTimeout(() => {
            if (pc.current !== c || !inRoom.current) return;
            drop();
            setState("waiting");
            void say("hello").catch(() => {});
          }, c.connectionState === "failed" ? 300 : 5000);
        }
      };
      return c;
    },
    [drop, say, side]
  );

  const hear = useCallback(
    async (m: Signal) => {
      const { peer, payload } = m;
      if (m.kind === "hello" && side === "patient") return void (await say("here", null, peer));
      if (m.kind === "hello" || m.kind === "here") {
        if (side !== "doctor") return;
        const n = crypto.randomUUID();
        const c = connect(peer, n);
        await c.setLocalDescription(await c.createOffer());
        return void (await say("offer", { n, sdp: c.localDescription }, peer));
      }
      if (m.kind === "bye") {
        if (link.current?.peer !== peer) return;
        drop();
        return setState("waiting");
      }
      const n = payload?.n;
      if (!n) return;
      const settle = async () => {
        const list = early.current.filter((e) => e.n === n);
        early.current = early.current.filter((e) => e.n !== n);
        for (const e of list) await pc.current?.addIceCandidate(e.c).catch(() => {});
      };
      if (m.kind === "offer" && payload.sdp && side === "patient") {
        const c = connect(peer, n);
        await c.setRemoteDescription(payload.sdp);
        await c.setLocalDescription(await c.createAnswer());
        await say("answer", { n, sdp: c.localDescription }, peer);
        await settle();
      } else if (m.kind === "answer" && payload.sdp && link.current?.n === n && pc.current?.signalingState === "have-local-offer") {
        await pc.current.setRemoteDescription(payload.sdp);
        await settle();
      } else if (m.kind === "ice" && payload.candidate) {
        if (link.current?.n === n && pc.current?.remoteDescription) await pc.current.addIceCandidate(payload.candidate).catch(() => {});
        else early.current = [...early.current, { n, c: payload.candidate }].slice(-80);
      }
    },
    [connect, drop, say, side]
  );

  const listen = useCallback(async () => {
    if (!inRoom.current) return;
    let next = 1000;
    try {
      const r = await fetch(`${url}?peer=${me.current}&after=${after.current}`, { cache: "no-store" });
      if (r.status === 403) {
        inRoom.current = false;
        drop();
        stream.current?.getTracks().forEach((t) => t.stop());
        return setState("ended");
      }
      if (r.ok) {
        setProblem("");
        const { signals } = (await r.json()) as { signals: Signal[] };
        for (const m of signals) {
          after.current = Math.max(after.current, m.id);
          await hear(m).catch((e) => console.warn("[call]", m.kind, e));
        }
      }
      if (pc.current?.connectionState === "connected") next = 3000;
    } catch {
      if (pc.current?.connectionState !== "connected") setProblem("No internet. Trying again.");
      next = 2500;
    }
    if (inRoom.current) timer.current = setTimeout(listen, next);
  }, [url, hear, drop]);

  async function media(facing?: "user" | "environment") {
    const video = { facingMode: { ideal: facing ?? "user" }, width: { ideal: 1280 }, height: { ideal: 720 } };
    try {
      return await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      // No camera, or another app is using it: sound alone is still useful.
      if (e instanceof DOMException && e.name !== "NotAllowedError") return navigator.mediaDevices.getUserMedia({ audio: true });
      throw e;
    }
  }

  async function open() {
    setProblem("");
    if (!navigator.mediaDevices?.getUserMedia) return setProblem("This page can't use the camera. Open it with https, in Chrome or Safari.");
    setState("opening");
    try {
      const s = await media();
      stream.current = s;
      setHasVideo(s.getVideoTracks().length > 0);
      setMic(true);
      setCam(true);
      setState("ready");
      if (mine.current) {
        mine.current.srcObject = s;
        await mine.current.play().catch(() => {});
      }
      setCameras((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput").length);
    } catch {
      setState("idle");
      setProblem("The camera and microphone are blocked. Allow them in your browser, then try again.");
    }
  }

  async function join() {
    setProblem("");
    try {
      me.current = crypto.randomUUID();
      early.current = [];
      startedAt.current = 0;
      const { id, ice: servers } = await say("hello");
      after.current = id;
      ice.current = servers ?? [];
      inRoom.current = true;
      setState("waiting");
      void listen();
    } catch (e) {
      setProblem(e instanceof Error && e.message === "closed" ? "This call is not open now. Refresh the page." : "No connection. Check your internet and try again.");
    }
  }

  const leave = useCallback(() => {
    if (inRoom.current) navigator.sendBeacon(url, JSON.stringify({ peer: me.current, kind: "bye" }));
    inRoom.current = false;
    clearTimeout(timer.current);
    drop();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, [drop, url]);

  useEffect(() => {
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [leave]);

  useEffect(() => {
    if (state !== "live") return;
    const t = setInterval(() => setClock(Math.floor((Date.now() - startedAt.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [state]);

  const toggle = (kind: "audio" | "video") => {
    const on = kind === "audio" ? !mic : !cam;
    stream.current?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = on));
    (kind === "audio" ? setMic : setCam)(on);
  };

  /** Front or back camera: the back one shows the scalp much better. */
  async function flip() {
    const s = stream.current;
    const old = s?.getVideoTracks()[0];
    if (!s || !old) return;
    // Most phones open only one camera at a time.
    old.stop();
    const take = async (b: boolean) => (await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: b ? "environment" : "user" }, width: { ideal: 1280 }, height: { ideal: 720 } } })).getVideoTracks()[0];
    try {
      let fresh: MediaStreamTrack;
      let now = !back;
      try {
        fresh = await take(now);
      } catch {
        now = back;
        fresh = await take(now);
      }
      fresh.enabled = cam;
      s.removeTrack(old);
      s.addTrack(fresh);
      await pc.current?.getSenders().find((x) => x.track === old || x.track?.kind === "video")?.replaceTrack(fresh);
      if (mine.current) mine.current.srcObject = s;
      setBack(now);
    } catch {
      setHasVideo(false);
      setProblem("The camera could not be opened again. Leave and join once more.");
    }
  }

  const joined = state === "waiting" || state === "connecting" || state === "live";
  const on = joined || state === "ready";
  const small = joined;
  const round = "grid size-[52px] place-items-center rounded-full border border-white/20 bg-white/12 text-white hover:bg-white/22 focus-visible:outline-[#5df2a3]";
  const words = {
    idle: canJoin ? "Turn on your camera first. Nobody sees you yet." : "You can test your camera now.",
    opening: "Opening your camera…",
    ready: "",
    waiting: `Waiting for ${other.replace(/\.$/, "")}. Please keep this page open.`,
    connecting: `Connecting to ${other.replace(/\.$/, "")}…`,
    live: "",
    ended: "This call has ended.",
  }[state];

  return (
    <div ref={box} className="overflow-hidden rounded-[18px] bg-[linear-gradient(175deg,#164734,#0b281c)] text-white">
      <div className="relative h-[min(68vh,620px)] min-h-[380px]">
        <video ref={theirs} data-call="theirs" playsInline autoPlay className={cn("absolute inset-0 h-full w-full object-contain", state !== "live" && "invisible")} />
        <video
          ref={mine}
          data-call="mine"
          muted
          playsInline
          autoPlay
          className={cn(
            "object-cover transition-[width,height] duration-300",
            !back && "-scale-x-100",
            !on || !cam || !hasVideo ? "hidden" : small ? "absolute bottom-[14px] right-[14px] z-10 h-[150px] w-[112px] rounded-[14px] border-2 border-white/70 shadow-[0_8px_30px_rgba(0,0,0,.35)] sm:h-[132px] sm:w-[190px]" : "absolute inset-0 h-full w-full"
          )}
        />
        {(words || (state === "ready" && !hasVideo)) && (
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-[16px] px-[24px] text-center">
            <span className={cn("grid size-[76px] place-items-center rounded-full bg-[#5df2a3] text-[#0b281c]", (state === "waiting" || state === "connecting") && "call-pulse")}>{state === "ended" ? <PhoneOff size={33} aria-hidden /> : <Video size={35} aria-hidden />}</span>
            <p role="status" className="max-w-[420px] text-[17px] font-semibold leading-[1.45]">{words || "No camera was found. The other person can hear you."}</p>
          </div>
        )}
        {state === "live" && (
          <p className="absolute left-[14px] top-[14px] flex items-center gap-[8px] rounded-full bg-[#0b281c]/75 px-[13px] py-[6px] text-[14px] font-semibold">
            <i className="size-[9px] rounded-full bg-[#5df2a3]" aria-hidden /> {other} <span className="tnum font-normal text-white/85">{Math.floor(clock / 60)}:{String(clock % 60).padStart(2, "0")}</span>
          </p>
        )}
        {silent && state === "live" && (
          <button type="button" onClick={() => void theirs.current?.play().then(() => setSilent(false))} className="absolute left-1/2 top-1/2 h-[52px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5df2a3] px-[24px] text-[16px] font-bold text-[#0b281c]">Tap to see and hear</button>
        )}
      </div>
      {problem && <p role="alert" className="bg-[#fde8e7] px-[18px] py-[11px] text-center text-[15px] font-semibold text-[#8f1d1d]">{problem}</p>}
      <div className="flex min-h-[84px] flex-wrap items-center justify-center gap-[10px] px-[14px] py-[15px]">
        {(state === "idle" || state === "opening") && <button type="button" onClick={open} disabled={state === "opening"} className="h-[52px] rounded-full bg-[#5df2a3] px-[26px] text-[16px] font-bold text-[#0b281c] hover:bg-[#7ff5b7] focus-visible:outline-white">{canJoin ? "Turn on camera" : "Test my camera"}</button>}
        {state === "ended" && canJoin && <p className="text-[15px] text-white/85">You can close this page.</p>}
        {on && (
          <>
            <button type="button" onClick={() => toggle("audio")} aria-pressed={!mic} aria-label={mic ? "Turn microphone off" : "Turn microphone on"} title={mic ? "Microphone off" : "Microphone on"} className={cn(round, !mic && "bg-white text-[#a11d1d] hover:bg-white")}>{mic ? <Mic size={22} /> : <MicOff size={22} />}</button>
            {hasVideo && <button type="button" onClick={() => toggle("video")} aria-pressed={!cam} aria-label={cam ? "Turn camera off" : "Turn camera on"} title={cam ? "Camera off" : "Camera on"} className={cn(round, !cam && "bg-white text-[#a11d1d] hover:bg-white")}>{cam ? <Video size={22} /> : <VideoOff size={22} />}</button>}
            {hasVideo && cameras > 1 && <button type="button" onClick={flip} aria-label="Use the other camera" title="Other camera" className={round}><SwitchCamera size={22} /></button>}
            {state === "live" && <button type="button" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.())} aria-label="Full screen" title="Full screen" className={cn(round, "max-sm:hidden")}><Maximize2 size={21} /></button>}
            {state === "ready" && canJoin && <button type="button" onClick={join} className="h-[52px] rounded-full bg-[#5df2a3] px-[28px] text-[16px] font-bold text-[#0b281c] hover:bg-[#7ff5b7] focus-visible:outline-white">Join the call</button>}
            {state === "ready" && !canJoin && <button type="button" onClick={() => { leave(); setState("idle"); }} className="h-[52px] rounded-full bg-white px-[24px] text-[16px] font-bold text-[#0b281c]">Stop the test</button>}
            {joined && <button type="button" onClick={() => { leave(); setState("idle"); }} className="inline-flex h-[52px] items-center gap-[9px] rounded-full bg-[#c23b36] px-[24px] text-[16px] font-bold text-white hover:bg-[#a92e29] focus-visible:outline-white"><PhoneOff size={21} aria-hidden /> Leave</button>}
          </>
        )}
      </div>
      {!canJoin && closedText && <p className="border-t border-white/15 px-[18px] py-[12px] text-center text-[14.5px] text-white/90">{closedText}</p>}
    </div>
  );
}
