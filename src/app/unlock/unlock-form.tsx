"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Loader2, LockKeyhole } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Button } from "@/components/ui/button";
import { unlock, type UnlockState } from "./actions";

export function UnlockForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlock, {});
  const [pin, setPin] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the code after a failed attempt so it can be retyped immediately.
  useEffect(() => {
    if (state.error) setPin("");
  }, [state]);

  return (
    <form ref={formRef} action={action} className="mt-6 flex flex-col items-center gap-4">
      <input type="hidden" name="next" value={next} />
      <InputOTP
        name="pin"
        maxLength={4}
        pattern={REGEXP_ONLY_DIGITS}
        value={pin}
        onChange={setPin}
        onComplete={() => requestAnimationFrame(() => formRef.current?.requestSubmit())}
        autoFocus
        disabled={pending}
        aria-invalid={!!state.error}
      >
        <InputOTPGroup className="gap-2">
          {[0, 1, 2, 3].map((i) => (
            <InputOTPSlot
              key={i}
              index={i}
              aria-invalid={!!state.error}
              className="size-14 rounded-xl border text-xl font-semibold first:rounded-xl last:rounded-xl"
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <p className="h-5 text-sm text-destructive" aria-live="polite">
        {state.error}
      </p>
      <Button type="submit" className="w-full" disabled={pending || pin.length < 4}>
        {pending ? <Loader2 className="animate-spin" /> : <LockKeyhole />}
        Unlock
      </Button>
    </form>
  );
}
