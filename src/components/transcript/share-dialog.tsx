"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Loader2, Share2 } from "lucide-react";
import type { ClassResult, TranscriptSummary } from "@/lib/transcript";
import { renderShareSvg, svgToPng } from "@/lib/share-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Status = { kind: "idle" | "working" | "done" | "error"; msg?: string };

export function ShareDialog({
  open,
  onOpenChange,
  summary,
  results,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  summary: TranscriptSummary;
  results: ClassResult[];
}) {
  const [showGpa, setShowGpa] = useState(true);
  const [name, setName] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [canShareFiles, setCanShareFiles] = useState(false);

  const svg = useMemo(
    () => renderShareSvg(summary, results, { showGpa, name: name.trim() || undefined }),
    [summary, results, showGpa, name],
  );
  const preview = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, [svg]);

  useEffect(() => {
    try {
      const probe = new File([new Blob()], "x.png", { type: "image/png" });
      setCanShareFiles(typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [probe] }));
    } catch {
      setCanShareFiles(false);
    }
  }, []);
  useEffect(() => setStatus({ kind: "idle" }), [svg, open]);

  const run = async (action: "download" | "copy" | "share") => {
    setStatus({ kind: "working" });
    try {
      const blob = await svgToPng(svg);
      const file = new File([blob], "ucsd-report-card.png", { type: "image/png" });
      if (action === "share") {
        await navigator.share({ files: [file], title: "My UCSD report card", text: "How my UCSD classes stack up" });
        setStatus({ kind: "done", msg: "Shared" });
      } else if (action === "copy") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setStatus({ kind: "done", msg: "Image copied. Paste it anywhere." });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setStatus({ kind: "done", msg: "Downloaded" });
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return setStatus({ kind: "idle" });
      setStatus({ kind: "error", msg: action === "copy" ? "Your browser blocked copying images. Try Download." : "Something went wrong." });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Share your report card</DialogTitle>
          <DialogDescription>A 1200×630 image, the size social apps and group chats expect. Generated on your device.</DialogDescription>
        </DialogHeader>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview} alt="Report card preview" className="w-full rounded-xl border shadow-lg" />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2">
            <Switch id="show-gpa" checked={showGpa} onCheckedChange={setShowGpa} />
            <Label htmlFor="show-gpa" className="font-normal">
              Show my GPA &amp; grades
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="share-name" className="font-normal text-muted-foreground">
              Name
            </Label>
            <Input
              id="share-name"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 24))}
              placeholder="optional"
              className="h-8 w-40"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canShareFiles && (
            <Button onClick={() => run("share")} disabled={status.kind === "working"}>
              <Share2 /> Share…
            </Button>
          )}
          <Button variant={canShareFiles ? "outline" : "default"} onClick={() => run("download")} disabled={status.kind === "working"}>
            <Download /> Download PNG
          </Button>
          <Button variant="outline" onClick={() => run("copy")} disabled={status.kind === "working"}>
            <Copy /> Copy image
          </Button>
          <span className="ml-1 flex items-center gap-1.5 text-sm text-muted-foreground" aria-live="polite">
            {status.kind === "working" && <Loader2 className="size-4 animate-spin" />}
            {status.kind === "done" && <Check className="size-4 text-emerald-600" />}
            <span className={status.kind === "error" ? "text-destructive" : undefined}>{status.msg}</span>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
