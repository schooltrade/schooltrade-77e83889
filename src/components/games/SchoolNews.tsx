import { LinkifiedText } from "@/components/LinkifiedText";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount, withSession } from "@/lib/session";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import { Camera, Image, Inbox, Loader2, LockKeyhole, Newspaper, PenLine, Send, Trash2, X } from "lucide-react";

interface NewsItem {
  id: string;
  author_id: string | null;
  author_name: string;
  content: string;
  image_url: string | null;
  created_at: string;
}

const sanitizeFileName = (name: string): string => {
  const ext = name.split('.').pop() || 'jpg';
  return `${Date.now()}-${crypto.randomUUID()}.${ext}`;
};

export const SchoolNews = () => {
  const account = useAccount();
  const userId = account?.id;
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newContent, setNewContent] = useState("");
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newImagePreview, setNewImagePreview] = useState<string>("");
  const [publishing, setPublishing] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  const isPublisher = !!account?.isNewsPublisher;

  useEffect(() => {
    fetchNews();

    // Subscribe to realtime for notifications
    const channel = supabase
      .channel('school-news-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'school_news' },
        (payload) => {
          const newItem = payload.new as NewsItem;
          setNews((prev) => [newItem, ...prev]);
          // Show browser notification if not the author
          if (newItem.author_id !== userId && Notification.permission === 'granted') {
            new Notification('📰 חדשות בית הספר', {
              body: 'יש הודעה חדשה בחדשות בית הספר',
              icon: `${import.meta.env.BASE_URL}favicon.png`,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  // Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((err) => {
        console.error('SW registration failed:', err);
      });
    }
  }, []);

  // Cleanup camera + preview URL on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) cameraStream.getTracks().forEach((t) => t.stop());
      if (newImagePreview) URL.revokeObjectURL(newImagePreview);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchNews = async () => {
    try {
      const { data, error } = await supabase
        .from("school_news")
        .select("id, author_id, author_name, content, image_url, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setNews((data as NewsItem[]) || []);
    } catch (error) {
      console.error("Error fetching news:", error);
      toast({
        title: "שגיאה",
        description: "לא הצלחנו לטעון את החדשות",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "שגיאה", description: "אנא בחר קובץ תמונה", variant: "destructive" });
      return;
    }
    setNewImageFile(file);
    if (newImagePreview) URL.revokeObjectURL(newImagePreview);
    const url = URL.createObjectURL(file);
    setNewImagePreview(url);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      setCameraStream(stream);
      setCameraActive(true);
      // Attach stream after render
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      console.error("Camera error:", err);
      toast({ title: "שגיאה במצלמה", description: "לא ניתן לגשת למצלמה", variant: "destructive" });
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
    }
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
      setNewImageFile(file);
      if (newImagePreview) URL.revokeObjectURL(newImagePreview);
      setNewImagePreview(URL.createObjectURL(blob));
      stopCamera();
    }, "image/jpeg", 0.9);
  };

  const publishNews = async () => {
    if (!isPublisher) {
      toast({ title: "שגיאה", description: "אין לך הרשאה לפרסם חדשות", variant: "destructive" });
      return;
    }
    if (!newContent.trim()) {
      toast({ title: "שגיאה", description: "יש להזין תוכן לחדשות", variant: "destructive" });
      return;
    }
    setPublishing(true);
    try {
      let imageUrl: string | null = null;
      if (newImageFile) {
        const fileName = `news/${sanitizeFileName(newImageFile.name)}`;
        const { error: uploadError } = await supabase.storage
          .from("schooltrade-photos")
          .upload(fileName, newImageFile, { contentType: newImageFile.type, cacheControl: "3600" });
        if (uploadError) {
          console.error("Upload error:", uploadError);
          toast({ title: "שגיאה בהעלאת תמונה", description: uploadError.message, variant: "destructive" });
        } else {
          const { data: urlData } = supabase.storage.from("schooltrade-photos").getPublicUrl(fileName);
          imageUrl = urlData.publicUrl;
        }
      }
      const { error } = await withSession(supabase
        .from("school_news")
        .insert({ content: newContent.trim(), image_url: imageUrl } as TablesInsert<"school_news">));
      if (error) throw error;
      toast({ title: "פורסם בהצלחה!", description: "החדשות פורסמו לכל המשתמשים" });
      setNewContent("");
      setNewImageFile(null);
      setNewImagePreview("");
      // Don't refetch - realtime will add it
    } catch (error: any) {
      console.error("Error publishing news:", error);
      const msg = error?.message?.includes("row-level security")
        ? "אין לך הרשאה לפרסם חדשות"
        : "לא הצלחנו לפרסם את החדשות";
      toast({ title: "שגיאה", description: msg, variant: "destructive" });
    } finally {
      setPublishing(false);
    }
  };

  const deleteNews = async (id: string) => {
    try {
      const { error } = await withSession(supabase.from("school_news").delete().eq("id", id));
      if (error) throw error;
      toast({ title: "נמחק בהצלחה", description: "החדשות נמחקו" });
      setNews((prev) => prev.filter((n) => n.id !== id));
    } catch (error) {
      console.error("Error deleting news:", error);
      toast({ title: "שגיאה", description: "לא הצלחנו למחוק את החדשות", variant: "destructive" });
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true, locale: he });
    } catch {
      return dateString;
    }
  };

  if (loading) {
    return <div className="surface-panel flex min-h-72 flex-col items-center justify-center gap-4" role="status"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="text-sm text-muted-foreground">טוען חדשות…</p></div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6" dir="rtl">
      <section className="surface-panel p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="section-heading"><span className="section-icon"><Newspaper className="h-6 w-6" strokeWidth={1.6} /></span><div><p className="section-eyebrow">עדכונים רשמיים</p><h2 className="section-title">חדשות של רמות ויצמן</h2><p className="section-description">כל העדכונים והחדשות מבית הספר, בזמן אמת.</p></div></div>
          <span className="rounded-full border border-border/60 bg-background/40 px-3 py-1.5 text-xs text-muted-foreground">{news.length} עדכונים</span>
        </div>
      </section>

      {isPublisher ? (
        <Card className="overflow-hidden border-primary/25 bg-primary/5">
          <CardHeader className="border-b border-border/60 pb-4"><p className="flex items-center gap-2 font-semibold"><PenLine className="h-5 w-5 text-primary" />פרסום עדכון חדש</p></CardHeader>
          <CardContent className="space-y-4 pt-5">
            <Textarea aria-label="תוכן העדכון" placeholder="כתוב את תוכן החדשות כאן…" value={newContent} onChange={(e) => setNewContent(e.target.value)} rows={4} className="resize-none bg-background/50" />
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
            {!cameraActive && <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}><Image className="h-4 w-4" />{newImageFile ? "החלף תמונה" : "מהגלריה"}</Button>
              <Button type="button" variant="outline" onClick={startCamera}><Camera className="h-4 w-4" />צלם תמונה</Button>
            </div>}
            {cameraActive && <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl bg-background"><video ref={videoRef} autoPlay playsInline muted className="h-64 w-full object-cover" /><div className="absolute right-3 top-3 flex items-center gap-2 rounded-full bg-destructive px-3 py-1 text-xs text-destructive-foreground"><span className="h-2 w-2 animate-pulse rounded-full bg-current" />מצלמה פעילה</div></div>
              <div className="flex gap-2"><Button type="button" onClick={capturePhoto} className="flex-1"><Camera className="h-4 w-4" />צלם</Button><Button type="button" variant="outline" onClick={stopCamera}>ביטול</Button></div>
            </div>}
            {newImagePreview && !cameraActive && <div className="relative overflow-hidden rounded-2xl"><img src={newImagePreview} alt="תצוגה מקדימה של תמונת העדכון" className="h-48 w-full object-cover" /><button type="button" aria-label="הסרת התמונה" onClick={() => { setNewImageFile(null); if (newImagePreview) URL.revokeObjectURL(newImagePreview); setNewImagePreview(""); }} className="absolute left-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-background/80 text-foreground backdrop-blur-md"><X className="h-4 w-4" /></button></div>}
            <Button onClick={publishNews} disabled={publishing || !newContent.trim()} className="h-12 w-full">{publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{publishing ? "מפרסם…" : "פרסם חדשות"}</Button>
          </CardContent>
        </Card>
      ) : <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/60 bg-card/35 px-4 py-3 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4" />רק מנהלים יכולים לפרסם חדשות</div>}

      <ScrollArea className="h-[min(680px,68dvh)] pl-1">
        <div className="space-y-4">
          {news.length === 0 ? <Card><CardContent className="flex flex-col items-center py-14 text-center text-muted-foreground"><Inbox className="mb-4 h-10 w-10 text-primary" strokeWidth={1.4} /><p>אין חדשות עדיין</p></CardContent></Card> : news.map((item) => (
            <Card key={item.id} className="animate-fade-in overflow-hidden">
              {item.image_url && <div className="h-56 w-full overflow-hidden bg-muted"><img src={item.image_url} alt="תמונה המלווה את עדכון בית הספר" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} /></div>}
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="font-semibold">{item.author_name}</span><span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">מפרסם רשמי</span></div><time className="text-xs text-muted-foreground">{formatDate(item.created_at)}</time></div>
                <p className="whitespace-pre-wrap text-base leading-7 text-foreground/95"><LinkifiedText text={item.content} /></p>
                {isPublisher && <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteNews(item.id)}><Trash2 className="h-4 w-4" />מחק</Button>}
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};
