"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export function Authenticator({ enroll = false }: { enroll?: boolean }) {
  const [factor, setFactor] = useState("");
  const [qr, setQR] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const mfa = supabase.auth.mfa;
      let id = factor;
      if (!id) {
        const factors = await mfa.listFactors();
        if (factors.error) throw factors.error;
        const existing = factors.data.totp[0];
        if (enroll) {
          if (existing) {
            setMessage("Two-factor login is already enabled.");
            return;
          }
          const result = await mfa.enroll({ factorType: "totp" });
          if (result.error) throw result.error;
          setFactor(result.data.id);
          setQR(result.data.totp.qr_code);
          return;
        }
        if (!existing) throw new Error("Missing authenticator");
        id = existing.id;
      }
      const challenge = await mfa.challenge({ factorId: id });
      if (challenge.error) throw challenge.error;
      const verified = await mfa.verify({ factorId: id, challengeId: challenge.data.id, code });
      if (verified.error) throw verified.error;
      window.location.reload();
    } catch {
      setCode("");
      setMessage("Verification failed. Check your authenticator or contact the school administrator.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 border-t border-slate-100 pt-5">
      <h2 className="font-bold">Two-factor login</h2>
      {qr && <>
        <p>Scan this private code in your authenticator app. Keep access to the app for future logins.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} width={192} height={192} alt="Private authenticator setup code" />
      </>}
      {(!enroll || factor) && <label>Six-digit authenticator code
        <input className="block border p-2 rounded" value={code} inputMode="numeric"
          autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}
          onChange={e => setCode(e.target.value)} />
      </label>}
      {message && <p role="status">{message}</p>}
      <button className="rounded bg-blue-700 text-white p-2" disabled={busy}>
        {enroll && !factor ? "Set up authenticator" : "Verify code"}
      </button>
    </form>
  );
}
