import { formatKeifExact, toBig } from "@/lib/skins";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { withSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { playSound } from "@/lib/sounds";
import { ArrowDownUp, Coins } from "lucide-react";

type Source = "math" | "hebrew" | "english" | "crypto" | "arcade";
type SourceStatus = { total: string; converted: string; available: string };
interface KeifStatus { balance: string; sources: Record<Source, SourceStatus> }

const SOURCE_GAMES: { key: Source; label: string }[] = [
  { key: "math", label: "משחק מתמטיקה" },
  { key: "hebrew", label: "משחק עברית" },
  { key: "english", label: "משחק אנגלית" },
  { key: "crypto", label: "קריפטו־גיים" },
  { key: "arcade", label: "משחקי ארקייד" },
];

const localPoints = (storageKey: string): number => {
  try { return Math.max(0, Math.floor(JSON.parse(localStorage.getItem(storageKey) || "{}").totalPoints || 0)); } catch { return 0; }
};
// Only learning-game points live on the device. Crypto and arcade totals come from the server,
// and the server alone decides how much can be converted.
const claimedPoints = () => ({
  math: localPoints("mathGameState"),
  hebrew: localPoints("hebrewGameState"),
  english: localPoints("englishGameState"),
});

export const KeifConverter = () => {
  const [selected, setSelected] = useState<Set<Source>>(new Set());
  const [status, setStatus] = useState<KeifStatus | null>(null);
  const [converting, setConverting] = useState(false);
  const [displayKeif, setDisplayKeif] = useState(0);
  const [animating, setAnimating] = useState(false);
  const { toast } = useToast();

  useEffect(() => { void loadStatus(); }, []);

  const loadStatus = async () => {
    const { data } = await withSession(supabase.rpc("keif_status", { _claimed: claimedPoints() }));
    if (!data) return;
    const next = data as unknown as KeifStatus;
    setStatus(next);
    setDisplayKeif(Number(next.balance) || 0);
  };

  const exactKeif = status?.balance ?? "0";
  const available = (key: Source) => toBig(status?.sources[key].available ?? "0");
  const totalConvertible = Array.from(selected).reduce((sum, key) => sum + available(key), 0n);

  const toggleGame = (key: Source) => {
    playSound("click");
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAll = () => {
    playSound("click");
    setSelected(new Set(SOURCE_GAMES.map(g => g.key)));
  };

  const handleConvert = async () => {
    if (selected.size === 0 || totalConvertible === 0n) {
      toast({ title: "אין מה להמיר", description: "בחר משחק עם יתרה חדשה", variant: "destructive" });
      return;
    }

    setConverting(true);
    playSound("convert");

    try {
      const { data, error } = await withSession(supabase.rpc("keif_convert_points", { _sources: Array.from(selected), _claimed: claimedPoints() }));
      if (error) throw error;
      const { added, balance } = data as { added: string; balance: string };
      const newTotal = Number(balance) || 0;

      // Animate counter
      setAnimating(true);
      const start = displayKeif;
      const end = newTotal;
      const duration = 1500;
      const startTime = Date.now();
      const tick = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayKeif(Math.floor(start + (end - start) * eased));
        if (progress < 1) requestAnimationFrame(tick);
        else {
          setAnimating(false);
          playSound("success");
        }
      };
      requestAnimationFrame(tick);

      await loadStatus();
      toast({ title: `הומר בהצלחה! +${toBig(added).toLocaleString()} קיף` });
    } catch (e: any) {
      toast({ title: "שגיאה", description: e.message, variant: "destructive" });
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-lg mx-auto" dir="rtl">
      {/* Balance Card */}
      <Card className="bg-gradient-to-br from-primary/10 via-accent/5 to-primary/5 border-primary/30 overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
        <CardContent className="pt-6 pb-6 text-center">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-glow"><Coins className="h-8 w-8" strokeWidth={1.5} /></div>
          <div className={`text-5xl font-bold text-primary transition-all duration-300 ${animating ? "scale-110" : "scale-100"}`}
            style={{ textShadow: animating ? "0 0 30px hsl(var(--primary) / 0.6)" : "none" }}>
            {animating ? displayKeif.toLocaleString() : formatKeifExact(exactKeif)}
          </div>
          <div className="text-muted-foreground text-lg mt-1">קיף</div>
        </CardContent>
      </Card>

      {/* Game Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-lg">בחר מקורות להמרה</h3>
          <Button variant="ghost" size="sm" onClick={selectAll}>בחר הכל</Button>
        </div>
        {SOURCE_GAMES.map(game => {
          const source = status?.sources[game.key];
          const convertible = available(game.key);
          const limited = toBig(source?.total ?? "0") - toBig(source?.converted ?? "0") > convertible;
          const isSelected = selected.has(game.key);

          return (
            <button
              key={game.key}
              onClick={() => toggleGame(game.key)}
              className={`w-full text-right p-4 rounded-xl border-2 transition-all duration-300 ${
                isSelected
                  ? "border-primary bg-primary/10 shadow-[0_0_15px_hsl(var(--primary)/0.2)]"
                  : "border-border bg-card hover:border-primary/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{game.label}</div>
                  <div className="text-sm text-muted-foreground">
                    סה"כ: {toBig(source?.total ?? "0").toLocaleString()} | כבר הומר: {toBig(source?.converted ?? "0").toLocaleString()}
                    {limited && " | הגעת למגבלה היומית, השאר ייפתח מחר"}
                  </div>
                </div>
                <div className="text-left">
                  <div className={`text-lg font-bold ${convertible > 0n ? "text-primary" : "text-muted-foreground"}`}>
                    +{convertible.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">קיף חדש</div>
                </div>
              </div>
              {isSelected && (
                <div className="mt-2 h-0.5 bg-gradient-to-l from-primary to-accent rounded-full animate-[scaleX_0.3s_ease-out]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Convert Button */}
      <div className="space-y-2">
        <div className="text-center text-muted-foreground text-sm">
          {selected.size > 0 ? `סה"כ להמרה: ${totalConvertible.toLocaleString()} קיף` : "בחר משחקים למעלה"}
        </div>
        <Button
          className="w-full h-14 text-lg font-bold relative overflow-hidden"
          onClick={handleConvert}
          disabled={converting || selected.size === 0 || totalConvertible === 0n}
        >
          <span className="relative z-10 flex items-center gap-2">{converting ? "ממיר…" : <><ArrowDownUp className="h-5 w-5" />המר לקיפים</>}</span>
          {!converting && (
            <span className="absolute inset-0 bg-gradient-to-r from-primary to-accent opacity-0 hover:opacity-20 transition-opacity duration-300" />
          )}
        </Button>
      </div>
    </div>
  );
};
