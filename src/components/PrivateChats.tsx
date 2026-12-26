import { isChatMediaPlaying } from "@/lib/mediaFocus";
import { sessionToken, withSession } from "@/lib/session";
import { filterContent } from "@/lib/security";
import { MessengerPanels, type Conversation, type MessengerMessage, type VoiceState } from "@/components/MessengerPanels";
import { CreateGroupDialog, GroupInfoDialog, type GroupMember, type PickUser } from "@/components/GroupDialogs";
import { applyMessageDeletion, mergeTimeline, withoutHiddenMessages, type DeleteScope } from "@/lib/messengerState";
import { audioContent, audioProblem, baseType, imageContent, parseChatContent, photoProblem, previewText, stickerContent, videoContent, videoProblem } from "@/lib/chatContent";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AnimatedUsername } from "./AnimatedUsername";
import { PremiumBadge } from "./PremiumBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Chat { id: string; other_id: string | null; other_name: string; last_message_at: string; created_at: string }
interface Group { group_id: string; name: string; avatar_emoji: string; last_message_at: string; created_at: string; is_admin: boolean; member_count: number }
interface User { id: string; name: string }
interface PrivateChatsProps { userCode: string }

// One reused context: creating a new AudioContext per message interrupts a playing voice message on iOS/Android.
let notificationCtx: AudioContext | null = null;
const playNotificationSound = () => {
  if (isChatMediaPlaying()) return;
  try {
    notificationCtx = notificationCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
    const ctx = notificationCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.3);
  } catch { /* sound is optional */ }
};
const showBrowserNotification = (sender: string, content: string) => {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(`יש הודעה חדשה ב-SchoolTrade מאת ${sender}`, { body: previewText(content).substring(0, 100), icon: "/favicon.png", tag: "schooltrade-message" });
  }
};
const dmKey = (id: string) => `dm:${id}`;
const groupKey = (id: string) => `group:${id}`;
const photoCache = new Map<string, { url: string; expires: number }>();

export const PrivateChats = ({ userCode }: PrivateChatsProps) => {
  const { toast } = useToast();
  const [chats, setChats] = useState<Chat[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessengerMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [connected, setConnected] = useState(true);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [lastRead, setLastRead] = useState<Record<string, string>>({});
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [voiceStates, setVoiceStates] = useState<Record<string, VoiceState>>({});
  const [deleteAny, setDeleteAny] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const sendingRef = useRef(false);
  const activeRef = useRef<string | null>(null);
  const requestRef = useRef(0);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const hiddenRef = useRef(new Set<string>());
  const groupChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const dmChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const listRef = useRef({ chats, groups });
  listRef.current = { chats, groups };
  const prefsRef = useRef({ soundEnabled, lastRead });
  prefsRef.current = { soundEnabled, lastRead };

  const rpc = (fn: string, args: Record<string, unknown> = {}) => withSession((supabase.rpc as any).call(supabase, fn, args)) as Promise<{ data: any; error: { message: string } | null }>;
  const fail = (title: string, error?: { message?: string } | null) => toast({ title, description: error?.message, variant: "destructive" });

  // All chat media goes through the participant-checked chat-media function; storage is closed to browsers.
  const media = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("chat-media", { body: { session: sessionToken(), ...body } });
    if (error) throw error;
    return data as any;
  }, []);

  useEffect(() => { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); }, []);
  useEffect(() => {
    try { setLastRead(JSON.parse(localStorage.getItem(`chat-read-times-${userCode}`) || "{}")); } catch { setLastRead({}); }
    const pref = localStorage.getItem(`chat-sound-${userCode}`);
    if (pref !== null) setSoundEnabled(pref === "true");
  }, [userCode]);

  const markRead = useCallback((key: string) => {
    setLastRead(prev => {
      // Legacy DM read times were stored by bare chat id; keep that format for DMs.
      const storeKey = key.startsWith("dm:") ? key.slice(3) : key;
      const next = { ...prev, [storeKey]: new Date().toISOString() };
      localStorage.setItem(`chat-read-times-${userCode}`, JSON.stringify(next));
      return next;
    });
    setUnread(prev => ({ ...prev, [key]: 0 }));
  }, [userCode]);

  const loadChats = useCallback(async () => {
    const { data, error } = await rpc("dm_list");
    if (error) { fail("שגיאה בטעינת צ׳אטים"); return; }
    setChats((data || []) as Chat[]);
  }, []);

  const loadGroups = useCallback(async () => {
    const { data, error } = await rpc("group_list", { _code: userCode });
    if (!error) setGroups((data || []) as Group[]);
  }, [userCode]);

  useEffect(() => { loadChats(); loadGroups(); }, [loadChats, loadGroups]);


  // Unread counts for private chats (exact) and groups (new activity since last read).
  useEffect(() => {
    let live = true;
    (async () => {
      const counts: Record<string, number> = {};
      for (const chat of chats) {
        const since = lastRead[chat.id] || chat.created_at;
        const { data: count } = await rpc("dm_unread", { _chat: chat.id, _since: since });
        counts[dmKey(chat.id)] = count || 0;
      }
      for (const g of groups) {
        const since = lastRead[groupKey(g.group_id)] || g.created_at;
        counts[groupKey(g.group_id)] = new Date(g.last_message_at) > new Date(since) ? 1 : 0;
      }
      if (live) setUnread(prev => {
        const next = { ...counts };
        if (activeRef.current) next[activeRef.current] = 0;
        return next;
      });
    })();
    return () => { live = false; };
  }, [chats, groups, lastRead, userCode]);

  const loadMessages = useCallback(async (key: string) => {
    const req = ++requestRef.current;
    setLoadingMessages(true);
    try {
      const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
      const hiddenRequest = media({ action: "hidden", convo: id })
        .then(result => ({ ...result, unavailable: false }))
        .catch(() => ({ messageIds: [] as string[], unavailable: true }));
      const { data, error } = await (kind === "dm" ? rpc("dm_messages", { _chat: id }) : rpc("group_messages", { _code: userCode, _group: id }));
      if (error) { fail("שגיאה בטעינת הודעות", error); return; }
      let rows: MessengerMessage[] = ((data || []) as { id: string; sender_name: string; is_mine: boolean; content: string; created_at: string }[])
        .map(m => ({ id: m.id, sender_name: m.sender_name, mine: m.is_mine, content: m.content, created_at: m.created_at }));
      const hidden = await hiddenRequest;
      if (hidden.unavailable) { fail("לא ניתן לטעון את ההודעות כרגע. נסו שוב."); return; }
      hiddenRef.current = new Set(hidden.messageIds || []);
      rows = withoutHiddenMessages(rows, hidden.messageIds || []);
      if (activeRef.current === key && req === requestRef.current) setMessages(prev => withoutHiddenMessages(mergeTimeline(prev, rows), hidden.messageIds || []));
    } finally {
      if (req === requestRef.current) setLoadingMessages(false);
    }
  }, [userCode, media]);

  const loadVoiceStates = useCallback(async (rows: MessengerMessage[], key: string) => {
    const messageIds = rows.filter(m => { const c = parseChatContent(m.content); return c.kind === "audio" && c.once; }).map(m => m.id);
    if (!messageIds.length) { setVoiceStates({}); return; }
    try {
      const data = await media({ action: "voiceStatus", convo: key.slice(key.indexOf(":") + 1), messageIds });
      if (activeRef.current === key) setVoiceStates((data?.states || {}) as Record<string, VoiceState>);
    } catch { /* Playback remains available; the gateway still enforces consumption on every URL request. */ }
  }, [media]);

  const voiceIdsKey = messages.filter(m => { const c = parseChatContent(m.content); return c.kind === "audio" && c.once; }).map(m => m.id).join(",");
  useEffect(() => {
    if (selectedKey) loadVoiceStates(messagesRef.current, selectedKey);
    else setVoiceStates({});
  }, [voiceIdsKey, selectedKey, loadVoiceStates]);

  const groupMembersLoad = useCallback(async (groupId: string) => {
    const { data, error } = await rpc("group_members", { _code: userCode, _group: groupId });
    if (!error) setMembers((data || []) as GroupMember[]);
  }, [userCode]);

  // One channel per open conversation. Doorbells contain no message content or credentials.
  useEffect(() => {
    activeRef.current = selectedKey;
    hiddenRef.current = new Set();
    setMessages([]); setVoiceStates({}); setMembers([]); setDeleteAny(false);
    if (!selectedKey) return;
    const id = selectedKey.slice(selectedKey.indexOf(":") + 1);
    const group = selectedKey.startsWith("group:");
    let live = true;
    let subscribed = false;
    let initial: Promise<void>;
    const sync = async (messageId?: string, reconcile = false) => {
      await initial;
      if (!live) return;
      try {
        const since = reconcile ? undefined : messagesRef.current.at(-1)?.created_at;
        const result = await media({ action: "messages", convo: id, ...(messageId ? { messageId } : since ? { since } : {}) });
        if (!live || activeRef.current !== selectedKey) return;
        hiddenRef.current = new Set(result.hiddenIds || []);
        setMessages(prev => withoutHiddenMessages(mergeTimeline(prev, result.messages || []), [...hiddenRef.current]));
        const last = (result.messages as MessengerMessage[])?.at(-1);
        if (last) {
          if (group) setGroups(prev => prev.map(g => g.group_id === id && last.created_at > g.last_message_at ? { ...g, last_message_at: last.created_at } : g));
          else setChats(prev => prev.map(c => c.id === id && last.created_at > c.last_message_at ? { ...c, last_message_at: last.created_at } : c));
        }
        markRead(selectedKey);
      } catch { setConnected(false); }
    };
    const channel = supabase.channel(`${group ? "group" : "dm"}-chat-${id}`)
      .on("broadcast", { event: "new" }, ({ payload }) => { void sync(payload?.id); })
      .on("broadcast", { event: "deleted" }, ({ payload }) => { void sync(payload?.id); })
      .on("broadcast", { event: "hidden" }, ({ payload }) => { void sync(payload?.id); })
      .on("broadcast", { event: "listened" }, () => { if (live) void loadVoiceStates(messagesRef.current, selectedKey); })
      .subscribe(status => {
        if (!live) return;
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") { if (subscribed) void sync(undefined, true); subscribed = true; }
      });
    if (group) groupChannelRef.current = channel; else dmChannelRef.current = channel;
    initial = loadMessages(selectedKey);
    markRead(selectedKey);
    media({ action: "permissions", convo: id }).then(result => { if (live) setDeleteAny(!!result?.deleteAny); }).catch(() => {});
    if (group) void groupMembersLoad(id);
    const reconnect = () => { if (document.visibilityState === "visible") { void sync(undefined, true); void loadChats(); void loadGroups(); void loadVoiceStates(messagesRef.current, selectedKey); } };
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", reconnect);
    return () => {
      live = false;
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", reconnect);
      supabase.removeChannel(channel);
      if (group) groupChannelRef.current = null; else dmChannelRef.current = null;
    };
  }, [selectedKey, media, loadMessages, markRead, groupMembersLoad, loadVoiceStates, loadChats, loadGroups]);

  // Inactive conversations retain unread notifications without refreshing the open timeline.
  const inactiveKeys = [...chats.map(c => dmKey(c.id)), ...groups.map(g => groupKey(g.group_id))]
    .filter(key => key !== selectedKey).sort().join(",");
  useEffect(() => {
    if (!inactiveKeys) return;
    let live = true;
    const channels = inactiveKeys.split(",").map(key => {
      const group = key.startsWith("group:"); const id = key.slice(key.indexOf(":") + 1);
      let latest = group ? listRef.current.groups.find(g => g.group_id === id)?.last_message_at
        : listRef.current.chats.find(c => c.id === id)?.last_message_at;
      return supabase.channel(`${group ? "group" : "dm"}-chat-${id}`)
        .on("broadcast", { event: "new" }, async () => {
          try {
            const result = await media({ action: "messages", convo: id, since: latest });
            if (!live) return;
            const rows: MessengerMessage[] = (result.messages || []).filter((m: MessengerMessage) => !latest || m.created_at > latest);
            const last = rows.at(-1);
            if (!last) return;
            latest = last.created_at;
            if (group) setGroups(prev => prev.map(g => g.group_id === id ? { ...g, last_message_at: latest! } : g));
            else setChats(prev => prev.map(c => c.id === id ? { ...c, last_message_at: latest! } : c));
            const received = rows.filter(m => !m.mine);
            if (!received.length) return;
            setUnread(prev => ({ ...prev, [key]: (prev[key] || 0) + received.length }));
            if (prefsRef.current.soundEnabled) playNotificationSound();
            showBrowserNotification(last.sender_name, last.content);
          } catch { /* The next doorbell or conversation open reconciles history. */ }
        }).subscribe();
    });
    return () => { live = false; channels.forEach(channel => { void supabase.removeChannel(channel); }); };
  }, [inactiveKeys, media]);

  const loadUsers = async () => {
    const { data } = await rpc("user_directory");
    setUsers((data || []) as User[]);
  };

  // Sending
  const deliver = async (content: string) => {
    const key = activeRef.current;
    if (!key) return false;
    const id = key.slice(key.indexOf(":") + 1);
    if (key.startsWith("dm:")) {
      const { error } = await rpc("dm_send", { _chat: id, _content: content });
      if (error) { fail("שגיאה בשליחת הודעה"); return false; }
      dmChannelRef.current?.send({ type: "broadcast", event: "new", payload: {} });
      loadChats();
    } else {
      const { error } = await rpc("group_send", { _code: userCode, _group: id, _content: content });
      if (error) { fail("שגיאה בשליחת הודעה", error); return false; }
      groupChannelRef.current?.send({ type: "broadcast", event: "new", payload: {} });
      loadGroups();
    }
    markRead(key);
    if (activeRef.current === key) {
      const result = await media({ action: "messages", convo: id, since: messagesRef.current.at(-1)?.created_at });
      hiddenRef.current = new Set(result.hiddenIds || []);
      setMessages(prev => withoutHiddenMessages(mergeTimeline(prev, result.messages || []), [...hiddenRef.current]));
    }
    return true;
  };

  const sendText = async () => {
    const text = draft.trim();
    if (!text || sendingRef.current || !activeRef.current) return;
    sendingRef.current = true; setSending(true);
    try {
      const moderation = await filterContent(text, "chat", userCode);
      if (!moderation.allowed || !moderation.processedContent) { toast({ title: moderation.message || "לא ניתן לשלוח את ההודעה כרגע", variant: "destructive" }); return; }
      if (await deliver(moderation.processedContent)) setDraft(current => current === draft ? "" : current);
    } finally { sendingRef.current = false; setSending(false); }
  };

  const sendSticker = async (id: string) => {
    if (sendingRef.current) return;
    sendingRef.current = true; setSending(true);
    try { await deliver(stickerContent(id)); } finally { sendingRef.current = false; setSending(false); }
  };

  const uploadMedia = async (file: Blob) => {
    const key = activeRef.current!;
    const { path, token } = await media({ action: "upload", convo: key.slice(key.indexOf(":") + 1), type: baseType(file.type) });
    const { error } = await supabase.storage.from("chat-photos").uploadToSignedUrl(path, token, file, { contentType: baseType(file.type) });
    if (error) throw error;
    return path as string;
  };

  const moderateCaption = async (caption: string) => {
    if (!caption.trim()) return "";
    const moderation = await filterContent(caption.trim(), "chat", userCode);
    if (!moderation.allowed || !moderation.processedContent) { toast({ title: moderation.message || "לא ניתן לשלוח את הכיתוב", variant: "destructive" }); return null; }
    return moderation.processedContent;
  };

  const sendFile = async (file: File, caption: string, seconds: number) => {
    const key = activeRef.current;
    const video = file.type.startsWith("video/");
    const problem = video ? videoProblem(file) : photoProblem(file);
    if (!key || problem) { if (problem) fail(problem); return false; }
    setUploading(true);
    try {
      const clean = await moderateCaption(caption);
      if (clean === null) return false;
      const path = await uploadMedia(file);
      return await deliver(video ? videoContent(path, seconds, clean) : imageContent(path, clean));
    } catch (e) { fail(video ? "העלאת הסרטון נכשלה. נסו שוב." : "העלאת התמונה נכשלה. נסו שוב.", e as Error); return false; }
    finally { setUploading(false); }
  };

  const sendVoice = async (blob: Blob, seconds: number, once: boolean) => {
    const problem = audioProblem(blob, seconds);
    if (!activeRef.current || problem) { if (problem) fail(problem); return false; }
    setUploading(true);
    try { return await deliver(audioContent(await uploadMedia(blob), seconds, once)); }
    catch (e) { fail("שליחת ההודעה הקולית נכשלה. נסו שוב.", e as Error); return false; }
    finally { setUploading(false); }
  };

  const deleteMessage = async (messageId: string, scope: DeleteScope) => {
    const key = activeRef.current;
    if (!key) return;
    try {
      await media({ action: "delete", convo: key.slice(key.indexOf(":") + 1), messageId, scope });
      setMessages(prev => applyMessageDeletion(prev, messageId, scope));
      const channel = key.startsWith("group:") ? groupChannelRef.current : dmChannelRef.current;
      channel?.send({
        type: "broadcast",
        event: scope === "me" ? "hidden" : "deleted",
        payload: { id: messageId },
      });
      toast({ title: scope === "me" ? "ההודעה נמחקה אצלך בלבד" : "ההודעה נמחקה אצל כולם" });
    } catch (e) { fail("לא ניתן למחוק את ההודעה", e as Error); }
  };

  const mediaUrl = useCallback(async (path: string, force = false) => {
    const cacheKey = `${userCode}:${path}`;
    const hit = photoCache.get(cacheKey);
    if (!force && hit && hit.expires > Date.now()) return hit.url;
    if (force) photoCache.delete(cacheKey);
    try {
      const { urls } = await media({ action: "view", paths: [path] });
      const url = urls?.[path];
      if (!url) return null;
      photoCache.set(cacheKey, { url, expires: Date.now() + 50 * 60 * 1000 });
      return url as string;
    } catch { return null; }
  }, [media, userCode]);

  const consumeVoice = async (messageId: string, token: string) => {
    const key = activeRef.current;
    if (!key) return false;
    try {
      await media({ action: "consumeVoice", convo: key.slice(key.indexOf(":") + 1), messageId, token });
      setVoiceStates(prev => ({ ...prev, [messageId]: { ...prev[messageId], consumed: true, listenedCount: (prev[messageId]?.listenedCount || 0) + 1, recipientCount: prev[messageId]?.recipientCount || 1 } }));
      const channel = key.startsWith("group:") ? groupChannelRef.current : dmChannelRef.current;
      channel?.send({ type: "broadcast", event: "listened", payload: { id: messageId } });
      return true;
    } catch { return false; }
  };

  const beginVoice = async (messageId: string) => {
    const key = activeRef.current;
    if (!key) throw new Error("אין שיחה פעילה");
    return media({ action: "beginVoice", convo: key.slice(key.indexOf(":") + 1), messageId });
  };

  // Private chat creation
  const createChatWithUser = async (target: User) => {
    const existing = chats.find(c => c.other_id === target.id);
    if (existing) { setShowNewChat(false); setSelectedKey(dmKey(existing.id)); return; }
    const { data, error } = await rpc("dm_open", { _user: target.id });
    if (error || !data) { fail("שגיאה ביצירת צ׳אט"); return; }
    setShowNewChat(false); setSearchQuery("");
    await loadChats();
    setSelectedKey(dmKey(data as string));
  };

  // Groups
  const createGroup = async (name: string, emoji: string, memberIds: string[]) => {
    const moderation = await filterContent(name.trim(), "chat", userCode);
    if (!moderation.allowed || !moderation.processedContent) { toast({ title: moderation.message || "שם הקבוצה לא אושר", variant: "destructive" }); return false; }
    const { data, error } = await rpc("group_create", { _code: userCode, _name: moderation.processedContent, _emoji: emoji, _members: memberIds });
    if (error) { fail("לא ניתן ליצור את הקבוצה", error); return false; }
    await loadGroups();
    setSelectedKey(groupKey(data as string));
    toast({ title: "הקבוצה נוצרה 🎉" });
    return true;
  };
  const currentGroup = selectedKey?.startsWith("group:") ? groups.find(g => g.group_id === selectedKey.slice(6)) : undefined;
  const groupAction = async (fn: string, args: Record<string, unknown>, errorTitle: string) => {
    if (!currentGroup) return false;
    const { error } = await rpc(fn, { _code: userCode, _group: currentGroup.group_id, ...args });
    if (error) { fail(errorTitle, error); return false; }
    await Promise.all([loadGroups(), groupMembersLoad(currentGroup.group_id)]);
    return true;
  };

  const conversations: Conversation[] = useMemo(() => {
    const list: Conversation[] = [
      ...chats.map(c => ({ id: dmKey(c.id), kind: "dm" as const, title: c.other_name, avatar: c.other_name.slice(0, 1), lastAt: c.last_message_at || c.created_at, unread: unread[dmKey(c.id)] || 0 })),
      ...groups.map(g => ({ id: groupKey(g.group_id), kind: "group" as const, title: g.name, avatar: g.avatar_emoji, lastAt: g.last_message_at, unread: unread[groupKey(g.group_id)] || 0, subtitle: `${g.member_count} משתתפים` })),
    ];
    return list.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }, [chats, groups, unread]);
  const selected = conversations.find(c => c.id === selectedKey) || null;
  const selectedView = selected && selected.kind === "group" && members.length
    ? { ...selected, subtitle: members.map(m => (m.is_me ? "את/ה" : m.user_name)).join(", ") }
    : selected;

  const pickUsers: PickUser[] = users;
  const filteredUsers = users.filter(u => u.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return <>
    <MessengerPanels
      conversations={conversations} selected={selectedView} messages={messages}
      draft={draft} sending={sending} loading={loadingMessages} connected={connected} soundEnabled={soundEnabled} uploading={uploading}
      onSelect={key => { activeRef.current = key; setSelectedKey(key); }}
      onNewChat={() => { setShowNewChat(true); loadUsers(); }}
      onNewGroup={() => { setShowNewGroup(true); loadUsers(); }}
      onDraft={setDraft} onSend={sendText} onSticker={sendSticker} onPhoto={sendFile} onVoice={sendVoice} onDeleteMessage={deleteMessage}
      canDeleteAny={deleteAny}
      onSound={() => { const v = !soundEnabled; setSoundEnabled(v); localStorage.setItem(`chat-sound-${userCode}`, String(v)); }}
      onInfo={() => { if (currentGroup) { groupMembersLoad(currentGroup.group_id); loadUsers(); setShowInfo(true); } }}
      photoUrl={mediaUrl} voiceStates={voiceStates} onConsumeVoice={consumeVoice} onBeginVoice={beginVoice}
    />
    <Dialog open={showNewChat} onOpenChange={setShowNewChat}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md" dir="rtl">
        <DialogHeader><DialogTitle className="text-right">שיחה חדשה</DialogTitle></DialogHeader>
        <Input aria-label="חיפוש משתמשים" placeholder="חיפוש לפי שם" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        <ScrollArea className="h-[300px]">
          <div className="space-y-1">
            {filteredUsers.length === 0 ? <p className="py-8 text-center text-muted-foreground">לא נמצאו משתמשים</p> : filteredUsers.map(user =>
              <Button key={user.id} variant="ghost" className="h-14 w-full justify-start gap-3" onClick={() => createChatWithUser(user)}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 font-semibold text-primary">{user.name.slice(0, 1)}</span>
                <AnimatedUsername userId={user.id}>{user.name}</AnimatedUsername><PremiumBadge userId={user.id} />
              </Button>)}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
    <CreateGroupDialog open={showNewGroup} onOpenChange={setShowNewGroup} users={pickUsers} onCreate={createGroup} />
    {currentGroup && <GroupInfoDialog
      open={showInfo} onOpenChange={setShowInfo} title={currentGroup.name} emoji={currentGroup.avatar_emoji}
      amAdmin={currentGroup.is_admin} members={members} users={pickUsers}
      onRename={(name, emoji) => groupAction("group_update", { _name: name, _emoji: emoji }, "לא ניתן לעדכן את הקבוצה")}
      onAdd={ids => groupAction("group_add_members", { _members: ids }, "לא ניתן להוסיף משתתפים")}
      onRemove={async id => { await groupAction("group_remove_member", { _member: id }, "לא ניתן להסיר את המשתתף"); }}
      onSetAdmin={async (id, admin) => { await groupAction("group_set_admin", { _member: id, _admin: admin }, "לא ניתן לשנות הרשאות"); }}
      onLeave={async () => {
        const { error } = await rpc("group_leave", { _code: userCode, _group: currentGroup.group_id });
        if (error) { fail("לא ניתן לצאת מהקבוצה", error); return; }
        setShowInfo(false); setSelectedKey(null); await loadGroups();
        toast({ title: "יצאת מהקבוצה" });
      }}
    />}
  </>;
};
