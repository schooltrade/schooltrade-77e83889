import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bot, BrainCircuit, Coins, Crosshair, Crown, Gamepad2, LockKeyhole, MessagesSquare, Puzzle, Shield, Swords, UserRound, Waypoints } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TetrisGame } from "@/components/TetrisGame";
import { SecretSection } from "@/components/SecretSection";
import { PrivateChats } from "@/components/PrivateChats";
import { CryptoEmpire } from "@/components/premium/games/CryptoEmpire";
import { MindArena } from "@/components/premium/games/MindArena";
import { ShadowMissions } from "@/components/premium/games/ShadowMissions";
import { VIPSurvival } from "@/components/premium/games/VIPSurvival";
import { TopDownShooter } from "@/components/premium/games/TopDownShooter";
import { TowerDefense } from "@/components/premium/games/TowerDefense";
import { PlatformerGame } from "@/components/premium/games/PlatformerGame";
import { Match3Campaign } from "@/components/premium/games/Match3Campaign";
import { SchooltradeBot } from "@/components/premium/SchooltradeBot";
import { Avatar3DTab } from "@/components/premium/Avatar3DTab";
import { playSound } from "@/lib/sounds";

interface PremiumClubTabProps { userCode: string; userName: string }
type PremiumGame = { key: string; label: string; desc: string; icon: LucideIcon };

const PREMIUM_GAMES: PremiumGame[] = [
  { key: "vipSurvival", label: "זירת הישרדות", desc: "זירה אינסופית, נשקים ושדרוגים", icon: Swords },
  { key: "topDownShooter", label: "יורה מלמעלה", desc: "גלי אויבים ואקשן מהיר", icon: Crosshair },
  { key: "towerDefense", label: "הגנת מגדלים", desc: "בנה מגדלים, הגן ושדרג", icon: Shield },
  { key: "platformer", label: "פלטפורמה", desc: "קפוץ, אסוף והגע למטרה", icon: Waypoints },
  { key: "match3", label: "מסע התאמות", desc: "מזג שלושה, השג יעדים ועבור שלבים", icon: Puzzle },
  { key: "cryptoEmpire", label: "אימפריית הקריפטו", desc: "שוק סודי, פריטים נדירים ומכירות", icon: Coins },
  { key: "mindArena", label: "אליפות המוחות", desc: "חידות עילית, קודים ולוגיקה", icon: BrainCircuit },
  { key: "shadowMissions", label: "משימות צללים", desc: "תפקידים, פריצות ובגידות", icon: LockKeyhole },
];

export const PremiumClubTab = ({ userCode, userName }: PremiumClubTabProps) => {
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const renderGame = () => {
    switch (activeGame) {
      case "vipSurvival": return <VIPSurvival />;
      case "topDownShooter": return <TopDownShooter />;
      case "towerDefense": return <TowerDefense />;
      case "platformer": return <PlatformerGame />;
      case "match3": return <Match3Campaign />;
      case "cryptoEmpire": return <CryptoEmpire />;
      case "mindArena": return <MindArena />;
      case "shadowMissions": return <ShadowMissions />;
      default: return null;
    }
  };

  return (
    <div className="premium-aura animate-unlock-reveal space-y-6" dir="rtl">
      <section className="surface-panel relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="section-heading relative">
          <span className="section-icon"><Crown className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" /></span>
          <div><p className="section-eyebrow">האזור הבלעדי שלך</p><h2 className="section-title premium-text-glow">חבר מועדון</h2><p className="section-description">משחקי פרימיום, אווטאר אישי, בוט ושיחות — הכול במקום אחד.</p></div>
        </div>
      </section>

      <Tabs defaultValue="games" className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-2xl p-1.5 sm:grid-cols-5">
          <TabsTrigger value="games" className="min-h-11 gap-1.5 text-xs sm:text-sm"><Gamepad2 className="h-4 w-4" />משחקים</TabsTrigger>
          <TabsTrigger value="avatar" className="min-h-11 gap-1.5 text-xs sm:text-sm"><UserRound className="h-4 w-4" />אווטאר</TabsTrigger>
          <TabsTrigger value="bot" className="min-h-11 gap-1.5 text-xs sm:text-sm"><Bot className="h-4 w-4" />בוט</TabsTrigger>
          <TabsTrigger value="chats" className="min-h-11 gap-1.5 text-xs sm:text-sm"><MessagesSquare className="h-4 w-4" />צ׳אטים</TabsTrigger>
          <TabsTrigger value="secret" className="min-h-11 gap-1.5 text-xs sm:text-sm"><LockKeyhole className="h-4 w-4" />סודי</TabsTrigger>
        </TabsList>

        <TabsContent value="games" className="mt-6">
          {activeGame ? (
            <div className="space-y-5">
              <button type="button" onClick={() => { playSound("tab"); setActiveGame(null); }} className="group flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted-foreground hover:text-foreground">
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />חזרה לרשימת המשחקים
              </button>
              <div className="page-enter">{renderGame()}</div>
            </div>
          ) : (
            <div className="space-y-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {PREMIUM_GAMES.map((game, index) => {
                  const Icon = game.icon;
                  return <button type="button" key={game.key} onClick={() => { playSound("enter"); setActiveGame(game.key); }} className="game-card animate-fade-slide-in" style={{ animationDelay: `${Math.min(index * 35, 210)}ms` }}>
                    <span className="game-card-icon"><Icon className="h-6 w-6" strokeWidth={1.6} /></span>
                    <span className="game-card-title">{game.label}</span><span className="game-card-description">{game.desc}</span><span className="game-card-action">כניסה למשחק ←</span>
                  </button>;
                })}
              </div>
              <TetrisGame />
            </div>
          )}
        </TabsContent>
        <TabsContent value="avatar" className="mt-6"><Avatar3DTab userCode={userCode} /></TabsContent>
        <TabsContent value="bot" className="mt-6"><SchooltradeBot /></TabsContent>
        <TabsContent value="chats" className="mt-6"><PrivateChats userCode={userCode} userName={userName} /></TabsContent>
        <TabsContent value="secret" className="mt-6"><SecretSection /></TabsContent>
      </Tabs>
    </div>
  );
};
