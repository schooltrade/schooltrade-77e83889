import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, Bird, BookOpen, Calculator, Cookie, Coins, Flag, Footprints, Gamepad2, GitBranch, Languages, Play, Puzzle, Trophy } from "lucide-react";
import { CryptoGame } from "@/components/games/CryptoGame";
import { MathGame } from "@/components/games/MathGame";
import { HebrewGame } from "@/components/games/HebrewGame";
import { EnglishGame } from "@/components/games/EnglishGame";
import { CountryFlagGame } from "@/components/games/CountryFlagGame";
import { SnakeGame } from "@/components/SnakeGame";
import { FlappyGame } from "@/components/games/free/FlappyGame";
import { RunnerGame } from "@/components/games/free/RunnerGame";
import { IdleClickerGame } from "@/components/games/free/IdleClickerGame";
import { SnakeArcadeGame } from "@/components/games/free/SnakeArcadeGame";
import { Puzzle2048Game } from "@/components/games/free/Puzzle2048Game";
import { GameWithLeaderboard } from "@/components/games/free/GameWithLeaderboard";
import { PremiumGameBadge } from "@/components/premium/PremiumGameBadge";
import { isPremiumUser } from "@/lib/premium";
import { playSound } from "@/lib/sounds";

interface GamesHubProps { userCode: string; userName: string }
type GameKey = "menu" | "snake" | "crypto" | "math" | "hebrew" | "english" | "flags" | "flappy" | "runner" | "idle" | "snakeArcade" | "puzzle2048";
type GameItem = { key: GameKey; label: string; desc: string; category: string; icon: LucideIcon };

const GAMES: GameItem[] = [
  { key: "flappy", label: "פלאפי", desc: "טוס בין הצינורות וצבור נקודות", category: "ארקייד", icon: Bird },
  { key: "runner", label: "ריצת מטרו", desc: "רוץ, קפוץ ואסוף מטבעות", category: "ארקייד", icon: Footprints },
  { key: "idle", label: "קליקר", desc: "לחץ, שדרג וצבור הון פסיבי", category: "אסטרטגיה", icon: Cookie },
  { key: "snakeArcade", label: "נחש ארקייד", desc: "גדל ככל שאוכל והימנע מהקיר", category: "ארקייד", icon: GitBranch },
  { key: "puzzle2048", label: "פאזל 2048", desc: "מזג מספרים זהים והגע ל־2048", category: "חשיבה", icon: Puzzle },
  { key: "snake", label: "משחק הנחש", desc: "אסוף אוכל והתחמק מהקירות", category: "קלאסי", icon: GitBranch },
  { key: "crypto", label: "קריפטו־גיים", desc: "סחר במטבעות קריפטו וצבור עושר", category: "שוק ואסטרטגיה", icon: Coins },
  { key: "math", label: "משחק מתמטיקה", desc: "25 שאלות מותאמות לרמת הכיתה שלך", category: "לימודי", icon: Calculator },
  { key: "hebrew", label: "משחק עברית", desc: "קרא סיפורים וענה על שאלות הבנה", category: "לימודי", icon: BookOpen },
  { key: "english", label: "משחק אנגלית", desc: "קרא סיפורים וענה על שאלות הבנה", category: "לימודי", icon: Languages },
  { key: "flags", label: "משחק המדינות", desc: "זהה דגלים ובחר את המדינה הנכונה", category: "ידע כללי", icon: Flag },
];

export const GamesHub = ({ userCode, userName }: GamesHubProps) => {
  const [activeGame, setActiveGame] = useState<GameKey>("menu");
  const isPremium = isPremiumUser(userCode);
  const openGame = (key: GameKey) => { playSound("enter"); setActiveGame(key); };
  const goBack = () => { playSound("tab"); setActiveGame("menu"); };

  const renderArcade = () => {
    switch (activeGame) {
      case "flappy": return <GameWithLeaderboard gameKey="flappy" userCode={userCode} title="פלאפי"><FlappyGame userCode={userCode} userName={userName} /></GameWithLeaderboard>;
      case "runner": return <GameWithLeaderboard gameKey="runner" userCode={userCode} title="ריצת מטרו"><RunnerGame userCode={userCode} userName={userName} /></GameWithLeaderboard>;
      case "idle": return <GameWithLeaderboard gameKey="idle" userCode={userCode} title="קליקר"><IdleClickerGame userCode={userCode} userName={userName} /></GameWithLeaderboard>;
      case "snakeArcade": return <GameWithLeaderboard gameKey="snake" userCode={userCode} title="נחש ארקייד"><SnakeArcadeGame userCode={userCode} userName={userName} /></GameWithLeaderboard>;
      case "puzzle2048": return <GameWithLeaderboard gameKey="puzzle2048" userCode={userCode} title="פאזל 2048"><Puzzle2048Game userCode={userCode} userName={userName} /></GameWithLeaderboard>;
      default: return null;
    }
  };

  if (activeGame !== "menu") {
    const isArcade = ["flappy", "runner", "idle", "snakeArcade", "puzzle2048"].includes(activeGame);
    return (
      <div className="space-y-5">
        <button type="button" onClick={goBack} className="group flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          חזרה לרשימת המשחקים
        </button>
        <PremiumGameBadge userCode={userCode} />
        <div className="page-enter">
          {isArcade ? renderArcade() : <>
            {activeGame === "snake" && <SnakeGame />}
            {activeGame === "crypto" && <CryptoGame userCode={userCode} />}
            {activeGame === "math" && <MathGame />}
            {activeGame === "hebrew" && <HebrewGame />}
            {activeGame === "english" && <EnglishGame />}
            {activeGame === "flags" && <CountryFlagGame />}
          </>}
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-7">
      <section className="surface-panel relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="section-heading">
            <span className="section-icon"><Gamepad2 className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" /></span>
            <div><p className="section-eyebrow">מרכז המשחקים</p><h2 className="section-title">בחר את המשחק הבא שלך</h2><p className="section-description">לימוד, חשיבה וארקייד — עם התקדמות וטבלאות מובילים.</p></div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-border/60 bg-background/40 px-4 py-3 text-sm text-muted-foreground"><Trophy className="h-5 w-5 text-primary" aria-hidden="true" /><span><strong className="text-foreground">{GAMES.length}</strong> משחקים זמינים</span></div>
        </div>
        {isPremium && <p className="relative mt-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary"><Trophy className="h-4 w-4" aria-hidden="true" />חבר מועדון — תגמול כפול בכל המשחקים</p>}
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {GAMES.map((game, index) => {
          const Icon = game.icon;
          return (
            <button type="button" key={game.key} onClick={() => openGame(game.key)} className="game-card animate-fade-slide-in" style={{ animationDelay: `${Math.min(index * 35, 210)}ms` }}>
              <div className="flex w-full items-start justify-between gap-3"><span className="game-card-icon"><Icon className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" /></span><span className="rounded-full border border-border/60 bg-background/35 px-2.5 py-1 text-[11px] text-muted-foreground">{game.category}</span></div>
              <span className="game-card-title">{game.label}</span>
              <span className="game-card-description">{game.desc}</span>
              <span className="game-card-action flex items-center gap-1.5"><Play className="h-3.5 w-3.5" aria-hidden="true" />כניסה למשחק<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /></span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
