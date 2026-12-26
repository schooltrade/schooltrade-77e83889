import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SkinArt } from "./SkinArt";

// Shows the user's equipped skin (from the database) as a small avatar.
export const SkinAvatar = ({ userId, size = 28, refreshKey = 0 }: { userId?: string | null; size?: number; refreshKey?: number }) => {
  const [skin, setSkin] = useState<{ id: number; tier: number } | null>(null);
  useEffect(() => {
    if (!userId) return setSkin(null);
    let alive = true;
    (async () => {
      const { data: id } = await supabase.rpc("shop_equipped_skin_of", { _user_id: userId });
      if (!alive) return;
      if (!id) return setSkin(null);
      const { data } = await supabase.from("skins").select("id,tier").eq("id", id).maybeSingle();
      if (alive) setSkin(data ?? null);
    })();
    const h = () => setTimeout(() => alive && supabase.rpc("shop_equipped_skin_of", { _user_id: userId }).then(async ({ data: id }) => {
      if (!id) return setSkin(null);
      const { data } = await supabase.from("skins").select("id,tier").eq("id", id).maybeSingle();
      if (alive) setSkin(data ?? null);
    }), 0);
    window.addEventListener("skin-equipped", h);
    return () => { alive = false; window.removeEventListener("skin-equipped", h); };
  }, [userId, refreshKey]);
  if (!skin) return null;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full border border-border/60 bg-background/60 ${skin.id > 100 ? "hw-equipped" : ""}`} style={{ width: size + 6, height: size + 6, ["--hw" as any]: "28 95% 55%" }}>
      <SkinArt skinId={skin.id} tier={skin.tier} size={size} />
    </span>
  );
};
