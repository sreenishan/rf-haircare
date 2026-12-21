"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => history.back()}>
        <ArrowLeft size={15} /> Back
      </Button>
      <Button type="button" size="sm" onClick={() => window.print()}>
        <Printer size={15} /> Print
      </Button>
    </>
  );
}
