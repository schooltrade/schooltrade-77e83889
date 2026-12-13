import { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen, Bot, Coins, Crown, Gamepad2, Gift, HelpCircle, LayoutGrid,
  LogOut, Menu, MessagesSquare, Newspaper, PlusCircle, Settings2, ShieldCheck,
  ShoppingBag, Sparkles, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import RegistrationForm from "@/components/RegistrationForm";
import { SchoolCodeGate } from "@/components/SchoolCodeGate";
import LoginForm from "@/components/LoginForm";
import PostsList from "@/components/PostsList";
import CreatePost from "@/components/CreatePost";
import AdminPanel from "@/components/AdminPanel";
import { SecurityPanel } from "@/components/SecurityPanel";
import { useHalloween } from "@/contexts/HalloweenContext";
import { HalloweenDecorations } from "@/components/halloween/HalloweenDecorations";
import { HalloweenTabs } from "@/components/halloween/HalloweenTabs";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PremiumBadge } from "@/components/PremiumBadge";
import { AnimatedUsername } from "@/components/AnimatedUsername";
import { useChristmas } from "@/contexts/ChristmasContext";
import { ChristmasDecorations } from "@/components/christmas/ChristmasDecorations";
import { ChristmasCountdown } from "@/components/christmas/ChristmasCountdown";
import { ChristmasTabs } from "@/components/christmas/ChristmasTabs";
import { PremiumClubTab } from "@/components/PremiumClubTab";
import { PrivateChats } from "@/components/PrivateChats";
import { SchooltradeBot } from "@/components/premium/SchooltradeBot";
import { canUseMessaging } from "@/lib/chatAccess";
import { GamesHub } from "@/components/games/GamesHub";
import { KeifTab } from "@/components/keif/KeifTab";
import { SchoolNews } from "@/components/games/SchoolNews";
import { BooksTab } from "@/components/books/BooksTab";
import { ShopTab } from "@/components/shop/ShopTab";
import { SkinAvatar } from "@/components/shop/SkinAvatar";
import { DailyStreak } from "@/components/DailyStreak";
import { OnboardingTour, TOUR_STORAGE_KEY } from "@/components/OnboardingTour";
import { AuthLayout } from "@/components/AuthLayout";
import { Brand } from "@/components/Brand";
import { playSound } from "@/lib/sounds";
import { cn } from "@/lib/utils";

const PREMIUM_USERS = ["161221063", "752025692", "426671703", "670194978"];

type ViewType = "login" | "register" | "posts" | "create" | "admin" | "security" | "halloween" | "christmas" | "premiumClub" | "limitedChat" | "games" | "keif" | "schoolNews" | "books" | "shop" | "bot";
type NavItem = { v: ViewType; label: string; icon: LucideIcon; hint?: string };

const Index = () => {
  const [user, setUser] = useState<{ code: string; name: string; role: string } | null>(null);
  const [view, setView] = useState<ViewType>("login");
  const [mounted, setMounted] = useState(false);
  const [dbPremium, setDbPremium] = useState(false);
  const [schoolVerified, setSchoolVerified] = useState(() => sessionStorage.getItem("schoolVerified") === "true");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { isHalloweenActive } = useHalloween();
  const { isChristmasActive, isChristmasBackgroundOnly } = useChristmas();
  const { toast } = useToast();
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(TOUR_STORAGE_KEY) !== "1") {
      const timer = setTimeout(() => setTourOpen(true), 900);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted(true);
      playSound("pageLoad");
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const AUTO_PREMIUM_CODES: Record<string, number | "permanent"> = {
    "259406986": 14,
    "779973275": 7,
    "257313100": 7,
    "541285226": "permanent",
  };

  const checkDbPremium = async (userCode: string) => {
    try {
      await supabase.rpc("expire_old_subscriptions");
      const autoDuration = AUTO_PREMIUM_CODES[userCode];
      if (autoDuration) {
        const { data: userData } = await supabase.from("users").select("is_premium").eq("code", userCode).single();
        if (!userData?.is_premium) {
          if (autoDuration === "permanent") {
            await supabase.from("users").update({ is_premium: true }).eq("code", userCode);
          } else {
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + autoDuration);
            await supabase.from("users").update({ is_premium: true }).eq("code", userCode);
            await supabase.from("subscriptions").insert({
              user_code: userCode,
              expires_at: expiresAt.toISOString(),
              payment_provider: "auto_code",
              transaction_id: userCode,
              status: "active",
            });
          }
        }
      }
      const { data } = await supabase.from("users").select("is_premium").eq("code", userCode).single();
      setDbPremium(data?.is_premium || false);
    } catch (error) {
      console.error("Error checking premium:", error);
    }
  };

  useEffect(() => {
    const savedCode = sessionStorage.getItem("userCode");
    const savedName = sessionStorage.getItem("userName");
    const savedRole = sessionStorage.getItem("userRole");
    if (savedCode && savedName) {
      setUser({ code: savedCode, name: savedName, role: savedRole || "user" });
      setView("posts");
      checkDbPremium(savedCode);
    }
  }, []);

  const handleRegisterSuccess = (code: string, name: string) => {
    setUser({ code, name, role: "user" });
    sessionStorage.setItem("userCode", code);
    sessionStorage.setItem("userName", name);
    sessionStorage.setItem("userRole", "user");
    setView("posts");
    playSound("success");
    toast({ title: "רישום הצליח!", description: `הקוד שלך: ${code}` });
  };

  const handleLoginSuccess = (code: string, name: string, role: string) => {
    setUser({ code, name, role });
    sessionStorage.setItem("userCode", code);
    sessionStorage.setItem("userName", name);
    sessionStorage.setItem("userRole", role);
    setView("posts");
    playSound("enter");
    checkDbPremium(code);
  };

  const handleLogout = () => {
    setUser(null);
    sessionStorage.removeItem("userCode");
    sessionStorage.removeItem("userName");
    sessionStorage.removeItem("userRole");
    setMobileNavOpen(false);
    setView("login");
    toast({ title: "התנתקת בהצלחה" });
  };

  const switchView = (nextView: ViewType) => {
    playSound("tab");
    setMobileNavOpen(false);
    setView(nextView);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  const isAdmin = user?.code === "admin" || user?.code === "michaelrodov" || user?.role === "admin";
  const isPremiumUser = PREMIUM_USERS.includes(user?.code || "") || dbPremium;

  const navigation: NavItem[] = [
    { v: "posts", label: "המודעות שלי", icon: LayoutGrid, hint: "לוח בית הספר" },
    { v: "create", label: "פרסם מודעה חדשה", icon: PlusCircle, hint: "מכירה והחלפה" },
    { v: "games", label: "משחקים", icon: Gamepad2, hint: "לימוד וארקייד" },
    { v: "keif", label: "החלף לקיפים", icon: Coins, hint: "נקודות ומובילים" },
    { v: "schoolNews", label: "חדשות בית הספר", icon: Newspaper, hint: "עדכונים רשמיים" },
    { v: "books", label: "ספרים", icon: BookOpen, hint: "קריאה וכתיבה" },
    { v: "shop", label: "חנות", icon: ShoppingBag, hint: "סקינים ואווטארים" },
    ...(isAdmin ? [
      { v: "admin" as const, label: "ניהול מערכת", icon: Settings2, hint: "משתמשים ומודעות" },
      { v: "security" as const, label: "אבטחה", icon: ShieldCheck, hint: "בקרת מערכת" },
    ] : []),
    ...(isHalloweenActive ? [{ v: "halloween" as const, label: "אירוע Halloween", icon: Sparkles, hint: "אירוע עונתי" }] : []),
    ...(isChristmasActive ? [{ v: "christmas" as const, label: "כריסטמס", icon: Gift, hint: "אירוע עונתי" }] : []),
    ...(isPremiumUser ? [{ v: "premiumClub" as const, label: "חבר מועדון", icon: Crown, hint: "הטבות ומשחקי פרימיום" }] : []),
    ...(canUseMessaging(user) ? [
      { v: "limitedChat" as const, label: "צ׳אטים", icon: MessagesSquare, hint: "שיחות וקבוצות" },
      { v: "bot" as const, label: "בוט סקולטרייד", icon: Bot, hint: "עוזר לימודי חכם" },
    ] : []),
  ];

  const NavBtn = ({ item, tour = false, compact = false }: { item: NavItem; tour?: boolean; compact?: boolean }) => {
    const Icon = item.icon;
    const active = view === item.v;
    return (
      <button
        type="button"
        onClick={() => switchView(item.v)}
        data-tour={tour ? `nav-${item.v}` : undefined}
        onMouseEnter={() => playSound("hover")}
        aria-current={active ? "page" : undefined}
        className={cn("nav-item group", active && "nav-item-active", compact && "nav-item-compact")}
      >
        <span className="nav-item-icon"><Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.7} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1 text-right">
          <span className="block truncate text-sm font-semibold">{item.label}</span>
          {!compact && item.hint && <span className="mt-0.5 block truncate text-[11px] font-normal text-muted-foreground">{item.hint}</span>}
        </span>
      </button>
    );
  };

  const seasonClass = isHalloweenActive ? "app-season-halloween" : (isChristmasActive || isChristmasBackgroundOnly) ? "app-season-christmas" : "";

  return (
    <div dir="rtl" className={cn("min-h-[100dvh] w-full max-w-full overflow-x-clip bg-background text-foreground transition-opacity duration-500", seasonClass, mounted ? "opacity-100" : "opacity-0")}>
      <OnboardingTour open={tourOpen} onClose={() => setTourOpen(false)} />
      {user && isHalloweenActive && <HalloweenDecorations />}
      {user && (isChristmasActive || isChristmasBackgroundOnly) && <ChristmasDecorations />}
      {user && isChristmasActive && <ChristmasCountdown />}

      {!user ? (
        !schoolVerified ? (
          <div data-tour="school-gate"><SchoolCodeGate onVerified={() => setSchoolVerified(true)} /></div>
        ) : (
          <AuthLayout
            cardTitle={view === "login" ? "טוב לראות אותך שוב" : "מתחילים מכאן"}
            cardDescription={view === "login" ? "הזן את הקוד האישי בן 9 הספרות שקיבלת בעת ההרשמה." : "הזן את שמך כדי ליצור חשבון SchoolTrade ולקבל קוד אישי."}
            actionLabel={view === "login" ? "יצירת חשבון" : "חזרה להתחברות"}
            onAction={() => setView(view === "login" ? "register" : "login")}
            helpText={view === "login" ? "אם שכחת את הקוד האישי, פנה להנהלת בית הספר עם שם החשבון שלך. אין ליצור חשבון כפול." : "לאחר הרישום יוצג קוד אישי בן 9 ספרות. שמור אותו — הוא משמש לכניסה הבאה."}
          >
            <div data-tour="auth-form">
              <div className="mb-7 grid grid-cols-2 rounded-2xl border border-border/60 bg-background/45 p-1.5" role="tablist" aria-label="בחירת מצב כניסה">
                {(["login", "register"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={view === mode}
                    onClick={() => setView(mode)}
                    className={cn("min-h-11 rounded-xl px-4 text-sm font-semibold text-muted-foreground transition-all", view === mode && "bg-secondary text-foreground shadow-soft")}
                  >
                    {mode === "login" ? "התחברות" : "הרשמה"}
                  </button>
                ))}
              </div>
              <div key={view} className="animate-fade-in-scale">
                {view === "login" ? <LoginForm onSuccess={handleLoginSuccess} /> : <RegistrationForm onSuccess={handleRegisterSuccess} />}
              </div>
            </div>
          </AuthLayout>
        )
      ) : (
        <>
          <header className="app-header sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-2xl">
            <div className="mx-auto flex h-[76px] w-full max-w-[1680px] items-center gap-3 px-4 sm:px-6 lg:px-8">
              <Brand iconClassName="h-10 w-10" wordmarkClassName="hidden text-xl sm:block" />
              <div className="mr-auto flex items-center gap-1.5 sm:gap-3">
                <div className="hidden items-center gap-2 rounded-full border border-border/60 bg-card/45 px-3 py-1.5 md:flex">
                  <SkinAvatar userCode={user.code} size={26} />
                  <AnimatedUsername userCode={user.code}><strong className="text-sm">{user.name}</strong></AnimatedUsername>
                  <PremiumBadge userCode={user.code} />
                  <VerifiedBadge userCode={user.code} />
                </div>
                <Button variant="ghost" size="sm" data-tour="help-button" onClick={() => setTourOpen(true)} className="h-10 gap-2 rounded-full px-3 text-muted-foreground">
                  <HelpCircle className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">הדרכה</span>
                </Button>
                <Button variant="ghost" size="icon" onClick={handleLogout} className="h-10 w-10 rounded-full text-muted-foreground" aria-label="התנתק" title="התנתק">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button variant="outline" size="icon" onClick={() => setMobileNavOpen(true)} className="h-10 w-10 rounded-full lg:hidden" aria-label="פתח תפריט">
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </header>

          <div className="mx-auto grid w-full max-w-[1680px] lg:grid-cols-[264px_minmax(0,1fr)]">
            <aside className="app-sidebar sticky top-[76px] hidden h-[calc(100dvh-76px)] flex-col border-l border-border/60 bg-card/25 px-3 py-5 lg:flex">
              <nav className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pl-1" aria-label="ניווט ראשי">
                {navigation.map((item) => <NavBtn key={item.v} item={item} tour />)}
              </nav>
              <div className="mt-4 border-t border-border/60 px-2 pt-4">
                <DailyStreak userCode={user.code} />
                <p className="mt-3 text-center text-[11px] text-muted-foreground">קוד חשבון: <bdi dir="ltr">{user.code}</bdi></p>
              </div>
            </aside>

            <main className="min-w-0 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-12 xl:px-10">
              <div key={view} className="page-enter mx-auto min-w-0 max-w-[1380px]">
                {view === "posts" && <PostsList userCode={user.code} userName={user.name} isAdmin={isAdmin} />}
                {view === "create" && <CreatePost userCode={user.code} userName={user.name} onSuccess={() => switchView("posts")} />}
                {view === "admin" && isAdmin && <AdminPanel currentUserCode={user.code} />}
                {view === "security" && isAdmin && <SecurityPanel />}
                {view === "halloween" && isHalloweenActive && <HalloweenTabs />}
                {view === "christmas" && isChristmasActive && <ChristmasTabs />}
                {view === "games" && <GamesHub userCode={user.code} userName={user.name} />}
                {view === "keif" && <KeifTab userCode={user.code} userName={user.name} />}
                {view === "premiumClub" && isPremiumUser && <PremiumClubTab userCode={user.code} userName={user.name} />}
                {view === "limitedChat" && canUseMessaging(user) && <PrivateChats userCode={user.code} userName={user.name} />}
                {view === "bot" && canUseMessaging(user) && <SchooltradeBot />}
                {view === "schoolNews" && <SchoolNews userCode={user.code} userName={user.name} />}
                {view === "shop" && <ShopTab userCode={user.code} userName={user.name} />}
                {view === "books" && <BooksTab userCode={user.code} userName={user.name} />}
              </div>
            </main>
          </div>

          <nav className="mobile-bottom-nav fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-2xl border border-border/80 bg-popover/90 p-1.5 shadow-2xl backdrop-blur-2xl lg:hidden" aria-label="ניווט מהיר">
            {navigation.filter((item) => ["posts", "create", "games", "limitedChat"].includes(item.v)).slice(0, 4).map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.v} type="button" data-tour={`nav-${item.v}`} onClick={() => switchView(item.v)} className={cn("mobile-nav-button", view === item.v && "mobile-nav-button-active")}>
                  <Icon className="h-5 w-5" aria-hidden="true" /><span>{item.v === "create" ? "פרסום" : item.v === "limitedChat" ? "צ׳אט" : item.label}</span>
                </button>
              );
            })}
            <button type="button" onClick={() => setMobileNavOpen(true)} className="mobile-nav-button" aria-label="כל האזורים">
              <Menu className="h-5 w-5" aria-hidden="true" /><span>עוד</span>
            </button>
          </nav>

          {mobileNavOpen && (
            <div className="fixed inset-0 z-[70] bg-background/80 backdrop-blur-md lg:hidden" role="dialog" aria-modal="true" aria-label="תפריט ניווט" onClick={() => setMobileNavOpen(false)}>
              <div className="absolute inset-y-0 right-0 flex w-[min(90vw,390px)] flex-col border-l border-border/70 bg-popover p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <Brand iconClassName="h-10 w-10" wordmarkClassName="text-xl" />
                  <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setMobileNavOpen(false)} aria-label="סגור תפריט"><X className="h-5 w-5" /></Button>
                </div>
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-border/60 bg-card/55 p-3">
                  <SkinAvatar userCode={user.code} size={38} />
                  <div className="min-w-0 flex-1"><AnimatedUsername userCode={user.code}><strong>{user.name}</strong></AnimatedUsername><p className="text-xs text-muted-foreground"><bdi dir="ltr">{user.code}</bdi></p></div>
                  <PremiumBadge userCode={user.code} /><VerifiedBadge userCode={user.code} />
                </div>
                <nav className="mt-5 min-h-0 flex-1 space-y-1 overflow-y-auto" aria-label="כל האזורים">
                  {navigation.map((item) => <NavBtn key={item.v} item={item} compact />)}
                </nav>
                <div className="mt-4 border-t border-border/60 pt-4"><DailyStreak userCode={user.code} /></div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Index;
