import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, LockKeyhole } from "lucide-react";
import { AuthLayout } from "@/components/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { setSchoolCode } from "@/lib/session";

interface SchoolCodeGateProps {
  onVerified: () => void;
}

export const SchoolCodeGate = ({ onVerified }: SchoolCodeGateProps) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();

    if (!/^\d{9}$/.test(trimmed)) {
      setError("הקוד חייב להכיל בדיוק 9 ספרות");
      triggerShake();
      return;
    }

    if (checking) return;
    setChecking(true);
    // Verification happens on the server; the real code never reaches the browser.
    const { data: found, error: rpcError } = await supabase.rpc("verify_school_code", { _code: trimmed });
    setChecking(false);
    if (rpcError) {
      setError("שגיאת חיבור. נסה שוב.");
      triggerShake();
      return;
    }
    if (!found) {
      setError("קוד בית הספר שגוי. נסה שוב.");
      triggerShake();
      return;
    }

    setError("");
    setSchoolCode(trimmed);
    onVerified();
  };

  const triggerShake = () => {
    setShaking(true);
    setTimeout(() => setShaking(false), 500);
  };

  return (
    <AuthLayout
      cardTitle="הצטרפו לבית הספר"
      cardDescription="הזן את הקוד בן 9 הספרות של בית הספר שלכם כדי להתחבר ולהשיך להרשמה."
      helpText="את קוד בית הספר מקבלים מההנהלה. לאחר אימות הקוד יפתחו בפניך ההתחברות וההרשמה."
    >
      <form onSubmit={handleSubmit} className={shaking ? "animate-[shake_0.5s_ease-in-out]" : ""} dir="rtl">
        <div className="space-y-2.5 text-right">
          <Label htmlFor="schoolCode" className="text-sm font-medium text-foreground">קוד בית ספר (9 ספרות)</Label>
          <div className="group relative">
            <Input
              id="schoolCode"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={code}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, "").slice(0, 9);
                setCode(value);
                if (error) setError("");
              }}
              placeholder="הזן קוד בן 9 ספרות"
              maxLength={9}
              disabled={checking}
              aria-describedby={error ? "school-code-error" : undefined}
              className="h-16 rounded-2xl border-border/90 bg-background/55 px-12 text-center text-lg font-medium tracking-[0.2em] shadow-inner placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus-visible:border-primary focus-visible:ring-primary/20"
              dir="ltr"
            />
            <LockKeyhole className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" strokeWidth={1.6} aria-hidden="true" />
          </div>
        </div>

        <div className="mt-3 min-h-6" aria-live="polite">
          {error && <p id="school-code-error" role="alert" className="text-center text-sm text-destructive">{error}</p>}
        </div>

        <Button type="submit" className="mt-3 h-14 w-full rounded-2xl text-base font-semibold shadow-glow sm:h-16" disabled={code.length !== 9 || checking}>
          {checking ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ArrowLeft className="h-5 w-5" aria-hidden="true" />}
          <span>{checking ? "מאמת…" : "המשך"}</span>
        </Button>
      </form>
    </AuthLayout>
  );
};
