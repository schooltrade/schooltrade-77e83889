import { useState } from "react";
import { signIn } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";

interface LoginFormProps {
  onSuccess: () => void;
}

const LoginForm = ({ onSuccess }: LoginFormProps) => {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const trimmedCode = code.trim();
    
    if (!trimmedCode) {
      toast({ title: "שגיאה", description: "אנא הזן קוד", variant: "destructive" });
      return;
    }

    // Validate code format (9 digits)
    if (!/^\d{9}$/.test(trimmedCode)) {
      toast({ 
        title: "שגיאה", 
        description: "הקוד חייב להיות בדיוק 9 ספרות", 
        variant: "destructive" 
      });
      return;
    }

    setLoading(true);

    try {
      // The server checks both codes and answers with a private session.
      const data = await signIn(trimmedCode);

      if (!data) {
        toast({
          title: "שגיאת התחברות",
          description: "קוד לא נמצא במערכת. בדוק שהקוד נכון או הירשם.",
          variant: "destructive",
        });
        return;
      }

      onSuccess();
      toast({
        title: "התחברת בהצלחה!",
        description: `ברוך הבא, ${data.name}`,
      });
    } catch (error: any) {
      console.error("Login error:", error);
      toast({
        title: "שגיאת התחברות",
        description: error.message || "אירעה שגיאה בעת ההתחברות",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleLogin} className="space-y-6" dir="rtl">
      <div className="space-y-2.5">
        <Label htmlFor="code" className="block text-sm font-medium text-foreground">קוד אישי (9 ספרות)</Label>
        <div className="group relative">
          <Input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 9))}
            placeholder="הזן קוד בן 9 ספרות"
            maxLength={9}
            disabled={loading}
            className="h-16 rounded-2xl border-border/90 bg-background/55 px-12 text-center text-lg font-medium tracking-[0.2em] shadow-inner placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus-visible:border-primary focus-visible:ring-primary/20"
            dir="ltr"
          />
          <KeyRound className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" strokeWidth={1.6} aria-hidden="true" />
        </div>
      </div>

      <Button type="submit" className="h-14 w-full rounded-2xl text-base font-semibold shadow-glow sm:h-16" disabled={loading}>
        {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ArrowLeft className="h-5 w-5" aria-hidden="true" />}
        <span>{loading ? "מתחבר…" : "התחבר"}</span>
      </Button>
    </form>
  );
};

export default LoginForm;
