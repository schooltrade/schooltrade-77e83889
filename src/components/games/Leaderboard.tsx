import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount, withSession } from "@/lib/session";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Card } from "@/components/ui/card";
import { Trophy } from "lucide-react";

interface LeaderboardProps {
  gameKey: string;
  limit?: number;
}

interface ScoreRow {
  id: string;
  user_id: string | null;
  user_name: string;
  score: number;
  created_at: string;
}

export const Leaderboard = ({ gameKey, limit = 20 }: LeaderboardProps) => {
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const me = useAccount();

  const load = async () => {
    const { data } = await supabase
      .from("game_scores")
      .select("id, user_id, user_name, score, created_at")
      .eq("game_key", gameKey)
      .order("score", { ascending: false })
      .limit(limit);
    setScores((data as ScoreRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`gs-${gameKey}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_scores", filter: `game_key=eq.${gameKey}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameKey]);

  // Best per user
  const bestByUser = new Map<string, ScoreRow>();
  for (const s of scores) {
    const cur = bestByUser.get(s.user_id || s.id);
    if (!cur || s.score > cur.score) bestByUser.set(s.user_id || s.id, s);
  }
  const ranked = Array.from(bestByUser.values()).sort((a, b) => b.score - a.score).slice(0, limit);

  return (
    <Card className="p-5" dir="rtl">
      <h3 className="mb-4 flex items-center justify-center gap-2 text-lg font-bold"><Trophy className="h-5 w-5 text-primary" />טבלת מובילים</h3>
      {loading ? (
        <div className="text-center text-muted-foreground py-4">טוען...</div>
      ) : ranked.length === 0 ? (
        <div className="text-center text-muted-foreground py-4">אין עדיין שיאים — היה הראשון!</div>
      ) : (
        <ol className="space-y-1">
          {ranked.map((s, i) => {
            const isMe = !!me && s.user_id === me.id;
            const medal = `${i + 1}.`;
            return (
              <li key={s.id}
                className={`flex items-center justify-between rounded-lg px-3 py-2 transition-colors ${
                  isMe ? "bg-primary/15 border border-primary/40" : "bg-muted/30"
                }`}>
                <div className="flex items-center gap-2">
                  <span className="font-bold w-8">{medal}</span>
                  <span className="font-medium">{s.user_name}</span>
                  {isMe && <span className="text-xs text-primary">(אתה)</span>}
                </div>
                <span className="font-bold tabular-nums">{s.score.toLocaleString()}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
};

export const submitScore = async (gameKey: string, score: number) => {
  if (score <= 0) return;
  try {
    await withSession(supabase.from("game_scores").insert({ game_key: gameKey, score: Math.floor(score) } as TablesInsert<"game_scores">));
  } catch (e) {
    console.error("submitScore error", e);
  }
};
