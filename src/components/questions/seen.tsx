"use client";

import { useEffect } from "react";
import { markAnswersSeen } from "@/app/actions/questions";

/** Tells the clinic's records that the patient has opened the answer. */
export function MarkSeen() {
  useEffect(() => {
    void markAnswersSeen().catch(() => {});
  }, []);
  return null;
}
