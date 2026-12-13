import { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Leaderboard } from "@/components/games/Leaderboard";
import { Gamepad2, Trophy } from "lucide-react";

interface Props {
  gameKey: string;
  userCode: string;
  title: string;
  children: ReactNode;
}

export const GameWithLeaderboard = ({ gameKey, userCode, title, children }: Props) => {
  return (
    <div dir="rtl" className="space-y-4">
      <h2 className="surface-panel p-5 text-center text-2xl font-bold text-primary">{title}</h2>
      <Tabs defaultValue="play" className="w-full">
        <TabsList className="mx-auto grid h-auto w-full max-w-md grid-cols-2 p-1.5">
          <TabsTrigger value="play" className="min-h-11 gap-2"><Gamepad2 className="h-4 w-4" />משחק</TabsTrigger>
          <TabsTrigger value="board" className="min-h-11 gap-2"><Trophy className="h-4 w-4" />טבלת מובילים</TabsTrigger>
        </TabsList>
        <TabsContent value="play" className="mt-4 animate-fade-in">
          {children}
        </TabsContent>
        <TabsContent value="board" className="mt-4 animate-fade-in">
          <Leaderboard gameKey={gameKey} currentUserCode={userCode} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
