import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck, Users, Zap } from "lucide-react";
import { Brand, BrandMark } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import authBackground from "@/assets/midnight-study.webp.asset.json";

interface AuthLayoutProps {
  children: ReactNode;
  cardTitle: string;
  cardDescription: string;
  actionLabel?: string;
  onAction?: () => void;
  helpText: string;
}

const benefits = [
  { icon: ShieldCheck, title: "בטוח", text: "רק תלמידי בית הספר" },
  { icon: Zap, title: "מהיר", text: "פשוט ומהיר" },
  { icon: Users, title: "קהילה", text: "תלמידים כמוך" },
];

export function AuthLayout({ children, cardTitle, cardDescription, actionLabel, onAction, helpText }: AuthLayoutProps) {
  return (
    <div className="auth-scene min-h-[100dvh] w-full" dir="rtl" style={{ backgroundImage: `url(${authBackground.url})` }}>
      <div className="auth-scene-overlay min-h-[100dvh]">
        <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 py-6 sm:px-8 lg:px-12 lg:py-8" dir="ltr">
          <Brand iconClassName="h-11 w-11 sm:h-12 sm:w-12" wordmarkClassName="text-xl sm:text-2xl" />
          {actionLabel && onAction && (
            <Button type="button" variant="ghost" onClick={onAction} className="gap-2 rounded-full px-3 text-sm text-muted-foreground hover:bg-card/60 hover:text-foreground sm:px-4" dir="rtl">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {actionLabel}
            </Button>
          )}
        </header>

        <main className="mx-auto grid w-full max-w-[1440px] items-center gap-8 px-5 pb-10 pt-3 sm:px-8 lg:min-h-[calc(100dvh-112px)] lg:grid-cols-[minmax(0,1fr)_minmax(400px,580px)] lg:gap-16 lg:px-12 lg:pb-16 lg:pt-0" dir="ltr">
          <section className="hidden max-w-2xl self-center pb-16 pl-4 lg:block" dir="rtl" aria-labelledby="auth-welcome-title">
            <h1 id="auth-welcome-title" className="text-4xl font-medium leading-tight tracking-tight text-foreground xl:text-5xl">ברוכים הבאים ל־</h1>
            <Brand showWordmark iconClassName="hidden" wordmarkClassName="mt-1 block text-6xl font-bold leading-tight xl:text-7xl" />
            <h2 className="mt-5 text-2xl font-medium text-foreground/90 xl:text-3xl">שוק קניות לבית הספר</h2>
            <p className="mt-4 max-w-xl text-lg leading-8 text-muted-foreground">
              מכירה, קנייה והחלפה של ציוד, ספרים
              <br />
              ואביזרים בין תלמידים בבית הספר שלך.
            </p>
            <div className="mt-12 flex max-w-xl items-stretch justify-between gap-3" dir="rtl">
              {benefits.map(({ icon: Icon, title, text }, index) => (
                <div key={title} className="contents">
                  {index > 0 && <span className="w-px bg-border/70" aria-hidden="true" />}
                  <div className="flex flex-1 flex-col items-center text-center">
                    <Icon className="h-7 w-7 text-primary" strokeWidth={1.5} aria-hidden="true" />
                    <strong className="mt-3 text-lg font-semibold">{title}</strong>
                    <span className="mt-1 text-sm text-muted-foreground">{text}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="mx-auto w-full max-w-[580px] lg:mx-0" dir="rtl" aria-labelledby="auth-card-title">
            <div className="mb-5 flex items-center justify-center lg:hidden">
              <BrandMark className="h-14 w-14" />
            </div>
            <div className="auth-card relative overflow-hidden rounded-[28px] border border-border/80 bg-card/70 p-5 shadow-2xl backdrop-blur-2xl sm:p-8 lg:p-10">
              <div className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" aria-hidden="true" />
              <div className="text-center">
                <BrandMark className="mx-auto hidden h-16 w-16 lg:block" />
                <h2 id="auth-card-title" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl lg:mt-5">{cardTitle}</h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{cardDescription}</p>
              </div>
              <div className="mt-7 sm:mt-8">{children}</div>
              <details className="auth-help mt-7 text-center text-sm">
                <summary className="cursor-pointer list-none font-medium text-primary underline decoration-primary/60 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">צריך עזרה?</summary>
                <p className="mt-3 rounded-xl border border-border/60 bg-background/45 p-3 leading-6 text-muted-foreground">{helpText}</p>
              </details>
            </div>
            <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              חיבור לקהילת SchoolTrade בבית הספר שלך
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}

export function AuthSubmitIcon() {
  return <ArrowRight className="h-5 w-5" aria-hidden="true" />;
}
