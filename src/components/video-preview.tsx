"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video, VideoOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Self-view for an online review. In the integrated product the call runs on
 * RF Health's existing Online Consults service; this panel checks the camera
 * and microphone and gives the controls.
 */
export function VideoPreview({ label, otherParty }: { label: string; otherParty: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"off" | "on" | "blocked">("off");
  const [mic, setMic] = useState(true);

  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  async function start() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.current = s;
      if (ref.current) {
        ref.current.srcObject = s;
        await ref.current.play();
      }
      setState("on");
    } catch {
      setState("blocked");
    }
  }
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setState("off");
  }
  function toggleMic() {
    stream.current?.getAudioTracks().forEach((t) => (t.enabled = !mic));
    setMic(!mic);
  }

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-[12px] bg-[#0f1d2b]">
        <video ref={ref} muted playsInline className={cn("h-full w-full -scale-x-100 object-cover", state !== "on" && "hidden")} />
        {state !== "on" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[6px] px-[16px] text-center text-white/85">
            <p className="text-[14px] font-medium">{otherParty}</p>
            <p className="text-[12.5px] text-white/60">{state === "blocked" ? "Camera or microphone blocked. Allow access in the browser to join." : "Turn on your camera to join the review."}</p>
          </div>
        )}
        <span className="absolute left-[10px] top-[10px] rounded-[5px] bg-black/50 px-[6px] py-[2px] text-[11px] text-white">{label}</span>
      </div>
      <div className="mt-[10px] flex justify-center gap-[8px]">
        <button type="button" onClick={state === "on" ? stop : start} className={cn("flex h-[38px] items-center gap-[6px] rounded-full px-[14px] text-[13px] font-medium", state === "on" ? "bg-critical text-white" : "bg-accent text-white")}>
          {state === "on" ? <VideoOff size={16} /> : <Video size={16} />} {state === "on" ? "Leave" : "Join with video"}
        </button>
        {state === "on" && (
          <button type="button" onClick={toggleMic} aria-label={mic ? "Mute" : "Unmute"} className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-line-2 bg-white text-ink-2">
            {mic ? <Mic size={16} /> : <MicOff size={16} />}
          </button>
        )}
      </div>
    </div>
  );
}
