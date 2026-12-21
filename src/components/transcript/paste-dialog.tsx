"use client";

import { useMemo, useState } from "react";
import { ClipboardPaste } from "lucide-react";
import { displayCode } from "@/lib/evals";
import { parseTranscriptDetailed, SAMPLE_TRANSCRIPT, type ParsedLine } from "@/lib/transcript";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export function PasteDialog({
  open,
  onOpenChange,
  onImport,
  hasEntries,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onImport: (lines: ParsedLine[], replace: boolean) => void;
  hasEntries: boolean;
}) {
  const [text, setText] = useState("");
  const [replace, setReplace] = useState(false);
  const result = useMemo(() => parseTranscriptDetailed(text), [text]);
  const parsed = result.lines;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardPaste className="size-5 text-brand" /> Paste your classes
          </DialogTitle>
          <DialogDescription>
            In TritonLink, open <b className="font-medium text-foreground">Academic History</b>, select everything (⌘A), copy, and paste it
            here. Or type one class per line like <code className="rounded bg-muted px-1 py-0.5 text-xs">CSE 12 A-</code>, with optional term
            headers such as “Fall 2023” or “FA23”. Nothing leaves your browser.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Paste your TritonLink Academic History here…\n\nor type:\nFall 2023\nCSE 8A A\nMATH 20A B+"}
          className="h-56 font-mono text-xs"
          autoFocus
        />
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">
            {parsed.length ? (
              <>
                Found <b className="text-foreground">{parsed.length}</b> class{parsed.length === 1 ? "" : "es"}:{" "}
                {parsed
                  .slice(0, 6)
                  .map((p) => `${displayCode(p.code)} ${p.grade}${p.term ? ` (${p.term})` : ""}`)
                  .join(", ")}
                {parsed.length > 6 ? "…" : ""}
                {result.pending.length > 0 && (
                  <span className="block text-xs">
                    {result.pending.length} in progress without a grade yet, skipped: {result.pending.join(", ")}
                  </span>
                )}
              </>
            ) : (
              "No classes detected yet."
            )}
          </span>
          <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={() => setText(SAMPLE_TRANSCRIPT)}>
            Use sample transcript
          </button>
        </div>
        <DialogFooter className="items-center gap-3 sm:justify-between">
          {hasEntries ? (
            <div className="flex items-center gap-2">
              <Switch id="replace" checked={replace} onCheckedChange={setReplace} />
              <Label htmlFor="replace" className="text-sm font-normal text-muted-foreground">
                Replace my current classes
              </Label>
            </div>
          ) : (
            <span />
          )}
          <Button
            disabled={!parsed.length}
            onClick={() => {
              onImport(parsed, replace);
              setText("");
              onOpenChange(false);
            }}
          >
            Import {parsed.length || ""} class{parsed.length === 1 ? "" : "es"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
