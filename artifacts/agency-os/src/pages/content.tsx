import { useState, useRef, useEffect } from "react";
import { SearchBar } from "@/components/common/SearchBar";
import {
  useListContentPosts, useCreateContentPost, useUpdateContentPost, useDeleteContentPost,
  useListClients, getListContentPostsQueryKey,
  useCreateCalendarShare, useListCalendarShares,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WriteWithAI } from "@/components/common/WriteWithAI";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Plus, ChevronLeft, ChevronRight, Calendar, Trash2,
  Instagram, Youtube, Facebook, Linkedin, Link2, Image,
  MessageSquare, Settings2, Send, X, RotateCcw, Share2, Copy, Check,
  FileText, CheckCircle2, XCircle, Clock, AlertTriangle, ExternalLink, RefreshCw, Power, Paperclip, Building2,
} from "lucide-react";

interface ClientRevisionInfo {
  subject?: string;
  category?: string;
  priority?: string;
  description?: string;
  attachmentUrl?: string;
  createdAt?: string;
}

function parseClientRevision(comments: any[], rejectionNote?: string | null): ClientRevisionInfo | null {
  if (Array.isArray(comments)) {
    for (let i = comments.length - 1; i >= 0; i--) {
      const text = comments[i]?.text || comments[i]?.comment || "";
      if (text.includes("[CLIENT REVISION REQUEST")) {
        const lines = text.split("\n");
        const headerMatch = lines[0]?.match(/\[CLIENT REVISION REQUEST\s*-\s*([^-]+)\s*-\s*([^\]]+)\]/);
        const category = headerMatch ? headerMatch[1].trim() : "General";
        const priority = headerMatch ? headerMatch[2].trim() : "NORMAL";

        let subject = "";
        let description = "";
        let attachmentUrl = "";

        lines.forEach((l: string) => {
          if (l.startsWith("Subject:")) subject = l.replace("Subject:", "").trim();
          else if (l.startsWith("Description:")) description = l.replace("Description:", "").trim();
          else if (l.startsWith("Attachment:")) attachmentUrl = l.replace("Attachment:", "").trim();
        });

        return {
          category,
          priority,
          subject: subject || "Revision Requested",
          description: description || rejectionNote || "",
          attachmentUrl,
          createdAt: comments[i].createdAt,
        };
      }
    }
  }

  if (rejectionNote) {
    return {
      category: "General",
      priority: "HIGH",
      subject: "Client Feedback",
      description: rejectionNote,
    };
  }

  return null;
}
import { format, addMonths, subMonths, getDaysInMonth, startOfMonth, getDay } from "date-fns";
import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  IDEA: { label: "Idea", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  SCRIPTING: { label: "Scripting", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  DESIGNING: { label: "Designing", className: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" },
  IN_REVIEW: { label: "In Review", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  ADMIN_APPROVED: { label: "Approved", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
  SCHEDULED: { label: "Scheduled", className: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300" },
  PUBLISHED: { label: "Published", className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
};

const FORMAT_OPTIONS = ["VIDEO", "PHOTO", "GRAPHIC", "CAROUSEL", "REEL", "STORY", "ANIMATION", "INFOGRAPHIC"];
const PLATFORM_OPTIONS = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "LINKEDIN", "TIKTOK", "TWITTER", "PINTEREST"];

const PLATFORM_ICON: Record<string, React.ReactNode> = {
  INSTAGRAM: <Instagram className="h-3.5 w-3.5 text-pink-500" />,
  YOUTUBE: <Youtube className="h-3.5 w-3.5 text-red-500" />,
  FACEBOOK: <Facebook className="h-3.5 w-3.5 text-blue-500" />,
  LINKEDIN: <Linkedin className="h-3.5 w-3.5 text-blue-600" />,
  TIKTOK: <span className="h-3.5 w-3.5 text-[10px] font-bold leading-none">TK</span>,
  TWITTER: <span className="h-3.5 w-3.5 text-[10px] font-bold leading-none">𝕏</span>,
  PINTEREST: <span className="h-3.5 w-3.5 text-[10px] font-bold leading-none">P</span>,
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type PostRecord = {
  id: string;
  platform?: string | null;
  contentType?: string | null;
  status?: string | null;
  caption?: string | null;
  scheduledAt?: string | null;
  shootDate?: string | null;
  clientId?: string | null;
  clientName?: string | null;
  referenceUrl?: string | null;
  assetsLink?: string | null;
  format?: string | null;
  needsRevision?: string | null;
  title?: string | null;
  customProperties?: { key: string; value: string }[] | null;
  comments?: { id: string; text: string; createdAt: string }[] | null;
  createdAt?: string | null;
};

type PanelState =
  | { mode: "closed" }
  | { mode: "create"; defaultDate?: string }
  | { mode: "edit"; post: PostRecord };

function emptyDraft(defaultDate?: string) {
  return {
    title: "",
    platform: "INSTAGRAM",
    contentType: "POST",
    status: "IDEA",
    caption: "",
    scheduledAt: defaultDate ?? "",
    shootDate: "",
    clientId: "",
    assetsLink: "",
    format: "",
    needsRevision: false,
    customProperties: [] as { key: string; value: string }[],
    comments: [] as { id: string; text: string; createdAt: string }[],
  };
}

function buildShareUrl(shareToken: string) {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  return `${window.location.origin}${base}/content-calendar/share/${shareToken}`;
}

export default function ContentPage() {
  const qc = useQueryClient();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [activeClientId, setActiveClientId] = useState<string>("");
  const [view, setView] = useState<"calendar" | "list">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [panel, setPanel] = useState<PanelState>({ mode: "closed" });
  const [draft, setDraft] = useState(emptyDraft());
  const [newComment, setNewComment] = useState("");
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareFormLabel, setShareFormLabel] = useState("");
  const [shareFormExpiry, setShareFormExpiry] = useState("");
  const [isRegeneratingShareId, setIsRegeneratingShareId] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);

  const month = format(currentMonth, "yyyy-MM");
  const { data: clients } = useListClients();
  const { data: posts, isLoading } = useListContentPosts({
    clientId: activeClientId || undefined,
    month,
  });
  const { data: existingShares } = useListCalendarShares(
    activeClientId ? { clientId: activeClientId } : undefined,
  );

  const activeClientObj = (clients ?? []).find((c: any) => c.id === activeClientId);
  const activeClientName = activeClientObj?.companyName || "Client";

  const handleGenerateShare = () => {
    if (!activeClientId) return;
    shareMutation.mutate({
      data: {
        clientId: activeClientId,
        label: shareFormLabel.trim() || `${activeClientName} Content Calendar`,
        expiresAt: shareFormExpiry ? shareFormExpiry : undefined,
      },
    });
    setShareFormLabel("");
    setShareFormExpiry("");
  };

  const handleRegenerateShare = async (shareId: string) => {
    setIsRegeneratingShareId(shareId);
    try {
      const res = await fetch(`/api/content/shares/${shareId}/regenerate`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to regenerate share link");
      toast.success("New secure link generated! Previous link has been revoked.");
      qc.invalidateQueries({ queryKey: ["listCalendarShares"] });
    } catch (e: any) {
      toast.error(e.message || "Failed to regenerate share link");
    } finally {
      setIsRegeneratingShareId(null);
    }
  };

  const handleToggleRevokeShare = async (shareId: string, currentRevoked: boolean) => {
    try {
      const res = await fetch(`/api/content/shares/${shareId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRevoked: !currentRevoked }),
      });
      if (!res.ok) throw new Error("Failed to update link status");
      toast.success(currentRevoked ? "Share link reactivated" : "Share link disabled");
      qc.invalidateQueries({ queryKey: ["listCalendarShares"] });
    } catch (e: any) {
      toast.error(e.message || "Failed to update link");
    }
  };

  const handleDeleteShare = async (shareId: string) => {
    try {
      const res = await fetch(`/api/content/shares/${shareId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete share link");
      toast.success("Share link deleted");
      qc.invalidateQueries({ queryKey: ["listCalendarShares"] });
    } catch (e: any) {
      toast.error(e.message || "Failed to delete share link");
    }
  };

  const activePost = panel.mode === "edit" && panel.post ? (posts ?? []).find(p => p.id === panel.post.id) || panel.post : null;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetPostId = params.get("postId") || params.get("id");
    if (targetPostId && posts && posts.length > 0) {
      const match = posts.find((p) => p.id === targetPostId);
      if (match && panel.mode === "closed") {
        openEdit(match);
      }
    }
  }, [posts]);

  const createMutation = useCreateContentPost({
    mutation: {
      onSuccess: () => {
        toast.success("Post created");
        qc.invalidateQueries({ queryKey: getListContentPostsQueryKey() });
        setPanel({ mode: "closed" });
      },
      onError: () => toast.error("Failed to create post"),
    },
  });

  const updateMutation = useUpdateContentPost({
    mutation: {
      onSuccess: () => {
        toast.success("Post saved");
        qc.invalidateQueries({ queryKey: getListContentPostsQueryKey() });
      },
      onError: () => toast.error("Failed to save"),
    },
  });

  const deleteMutation = useDeleteContentPost({
    mutation: {
      onSuccess: () => {
        toast.success("Post deleted");
        qc.invalidateQueries({ queryKey: getListContentPostsQueryKey() });
        setPanel({ mode: "closed" });
      },
    },
  });

  const shareMutation = useCreateCalendarShare({
    mutation: {
      onSuccess: (share) => {
        const url = buildShareUrl(share.shareToken);
        navigator.clipboard.writeText(url).then(() => {
          setCopiedShareId(share.id);
          toast.success("Share link copied to clipboard!");
          setTimeout(() => setCopiedShareId(null), 3000);
        });
        qc.invalidateQueries({ queryKey: ["listCalendarShares"] });
      },
      onError: () => toast.error("Failed to generate share link"),
    },
  });

  function openCreate(defaultDate?: string) {
    setDraft(emptyDraft(defaultDate ?? ""));
    setNewComment("");
    setPanel({ mode: "create", defaultDate });
  }

  function openEdit(post: PostRecord) {
    const freshPost = (posts ?? []).find(p => p.id === post.id) || post;
    setDraft({
      title: freshPost.title ?? "",
      platform: freshPost.platform ?? "INSTAGRAM",
      contentType: freshPost.contentType ?? "POST",
      status: freshPost.status ?? "IDEA",
      caption: freshPost.caption ?? "",
      scheduledAt: freshPost.scheduledAt ?? "",
      shootDate: freshPost.shootDate ?? "",
      clientId: freshPost.clientId ?? "",
      assetsLink: freshPost.assetsLink ?? "",
      format: freshPost.format ?? "",
      needsRevision: freshPost.needsRevision === "true",
      customProperties: freshPost.customProperties ?? [],
      comments: freshPost.comments ?? [],
    });
    setNewComment("");
    setPanel({ mode: "edit", post: freshPost });
  }

  function setField<K extends keyof typeof draft>(key: K, value: typeof draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function savePost() {
    const payload = {
      title: draft.title || undefined,
      platform: draft.platform,
      contentType: draft.contentType,
      status: draft.status,
      caption: draft.caption || undefined,
      scheduledAt: draft.scheduledAt || undefined,
      shootDate: draft.shootDate || undefined,
      clientId: draft.clientId || undefined,
      assetsLink: draft.assetsLink || undefined,
      format: draft.format || undefined,
      needsRevision: String(draft.needsRevision),
      customProperties: draft.customProperties.length ? draft.customProperties : undefined,
      comments: draft.comments.length ? draft.comments : undefined,
    };
    if (panel.mode === "create") {
      createMutation.mutate({ data: payload as any });
    } else if (panel.mode === "edit" && activePost) {
      updateMutation.mutate({ id: activePost.id, data: payload as any });
    }
  }

  function addCustomProp() {
    setField("customProperties", [...draft.customProperties, { key: "", value: "" }]);
  }

  function updateCustomProp(i: number, field: "key" | "value", val: string) {
    const next = draft.customProperties.map((p, idx) => idx === i ? { ...p, [field]: val } : p);
    setField("customProperties", next);
  }

  function removeCustomProp(i: number) {
    setField("customProperties", draft.customProperties.filter((_, idx) => idx !== i));
  }

  function addComment() {
    if (!newComment.trim()) return;
    const comment = { id: crypto.randomUUID(), text: newComment.trim(), createdAt: new Date().toISOString() };
    setField("comments", [...draft.comments, comment]);
    setNewComment("");
  }

  function removeComment(id: string) {
    setField("comments", draft.comments.filter((c) => c.id !== id));
  }

  function handleShare() {
    if (!activeClientId) return;
    const clientName = clients?.find((c) => c.id === activeClientId)?.companyName ?? "Client";
    shareMutation.mutate({
      data: { clientId: activeClientId, label: `${clientName} Content Calendar` },
    });
  }

  function copyExistingShare(shareToken: string, shareId: string) {
    const url = buildShareUrl(shareToken);
    navigator.clipboard.writeText(url).then(() => {
      setCopiedShareId(shareId);
      toast.success("Link copied!");
      setTimeout(() => setCopiedShareId(null), 3000);
    });
  }

  const daysInMonth = getDaysInMonth(currentMonth);
  const firstDayOfWeek = getDay(startOfMonth(currentMonth));

  const filteredPosts = (posts ?? []).filter((p) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.caption?.toLowerCase().includes(q) ||
      p.platform?.toLowerCase().includes(q) ||
      p.status?.toLowerCase().includes(q) ||
      p.clientName?.toLowerCase().includes(q) ||
      p.title?.toLowerCase().includes(q)
    );
  });

  const postsByDay: Record<number, PostRecord[]> = {};
  filteredPosts.forEach((p) => {
    if (p.scheduledAt) {
      const cleanDate = p.scheduledAt.split("T")[0];
      const dayPart = Number(cleanDate.split("-")[2]);
      const day = !isNaN(dayPart) ? dayPart : new Date(p.scheduledAt).getUTCDate();
      if (!postsByDay[day]) postsByDay[day] = [];
      postsByDay[day]!.push(p as PostRecord);
    }
  });

  const isPending = createMutation.isPending || updateMutation.isPending;
  const activeClient = clients?.find((c) => c.id === activeClientId);

  const totalPublished   = (posts ?? []).filter((p) => p.status === "PUBLISHED").length;
  const totalScheduled   = (posts ?? []).filter((p) => p.status === "SCHEDULED").length;
  const totalNeedsRevision = (posts ?? []).filter((p) => (p as any).needsRevision === "true").length;

  const contentStatChips = [
    { label: "Posts This Month", value: posts?.length ?? 0,  accent: "border-l-primary",     icon: <FileText className="h-4 w-4" /> },
    { label: "Published",        value: totalPublished,       accent: "border-l-emerald-500", icon: <CheckCircle2 className="h-4 w-4" /> },
    { label: "Scheduled",        value: totalScheduled,       accent: "border-l-blue-500",    icon: <Clock className="h-4 w-4" /> },
    { label: "Needs Revision",   value: totalNeedsRevision,   accent: totalNeedsRevision > 0 ? "border-l-amber-400" : "border-l-slate-300", icon: <AlertTriangle className="h-4 w-4" /> },
  ];

  return (
    <div className="p-6 animated-fade-in space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold font-heading">Content Calendar</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {activeClientId ? `${activeClient?.companyName} — ` : ""}{posts?.length ?? 0} posts this month
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SearchBar placeholder="Search posts…" value={searchQuery} onChange={setSearchQuery} />
          {/* View toggle */}
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <button
              onClick={() => setView("list")}
              className={cn("px-3 py-1 rounded-md text-sm font-medium transition-colors", view === "list" ? "bg-card shadow text-foreground" : "text-muted-foreground")}
            >List</button>
            <button
              onClick={() => setView("calendar")}
              className={cn("px-3 py-1 rounded-md text-sm font-medium transition-colors", view === "calendar" ? "bg-card shadow text-foreground" : "text-muted-foreground")}
            >Calendar</button>
          </div>
          {/* Share button — only when a client is selected */}
          {activeClientId && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
              onClick={() => setShowShareModal(true)}
            >
              <Share2 className="h-3.5 w-3.5" />
              Share Calendar
            </Button>
          )}
          <Button onClick={() => openCreate()} className="gap-2 btn-micro-anim">
            <Plus className="h-4 w-4" /> Add Post
          </Button>
        </div>
      </div>

      {/* Stat chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {contentStatChips.map(({ label, value, accent, icon }) => (
          <div key={label} className={cn("bg-card border border-l-[3px] rounded-xl p-4 scale-hover shadow-xs", accent)}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{label}</p>
                <p className="text-2xl font-bold font-heading mt-1">{value}</p>
              </div>
              <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">{icon}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Existing share links for this client */}
      {activeClientId && existingShares && existingShares.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {existingShares.map((share) => (
            <div key={share.id} className="flex items-center gap-2 bg-primary/5 border border-primary/20 rounded-lg px-3 py-1.5">
              <Link2 className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="text-xs text-muted-foreground truncate max-w-[200px]">{share.label}</span>
              <button
                className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
                onClick={() => copyExistingShare(share.shareToken, share.id)}
              >
                {copiedShareId === share.id
                  ? <Check className="h-3.5 w-3.5 text-emerald-500" />
                  : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ── Client Tabs ── */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
        {/* Month nav on the left */}
        <div className="flex items-center gap-1 bg-muted/50 rounded-lg px-2 py-1.5 shrink-0 mr-2">
          <button onClick={() => setCurrentMonth((m) => subMonths(m, 1))} className="p-0.5 hover:text-primary">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold min-w-28 text-center">{format(currentMonth, "MMMM yyyy")}</span>
          <button onClick={() => setCurrentMonth((m) => addMonths(m, 1))} className="p-0.5 hover:text-primary">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-1 overflow-x-auto scrollbar-none">
          {/* "All" tab */}
          <button
            onClick={() => setActiveClientId("")}
            className={cn(
              "shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border",
              activeClientId === ""
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted/50 border-transparent text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            All Clients
          </button>
          {(clients ?? []).map((client, idx) => (
            <button
              key={client.id}
              onClick={() => setActiveClientId(client.id)}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border whitespace-nowrap",
                activeClientId === client.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/50 border-transparent text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              {client.companyName}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content ── */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)}
        </div>
      ) : view === "list" ? (
        <div className="space-y-2">
          {filteredPosts.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">{searchQuery ? "No matching posts" : "No posts this month"}</p>
              <p className="text-sm mt-1">
                {searchQuery
                  ? `No posts match "${searchQuery}"`
                  : activeClientId
                  ? `No content for ${activeClient?.companyName} yet — click "Add Post" to get started`
                  : `Click "Add Post" or a calendar date to get started`}
              </p>
            </div>
          ) : (
            filteredPosts.map((post) => {
              const sc = STATUS_CONFIG[post.status ?? "IDEA"] ?? STATUS_CONFIG.IDEA;
              return (
                <div
                  key={post.id}
                  className="flex items-start justify-between gap-3 bg-card border border-border rounded-xl p-4 cursor-pointer hover:border-primary/40 transition-colors"
                  onClick={() => openEdit(post as PostRecord)}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="mt-0.5 shrink-0">{PLATFORM_ICON[post.platform ?? "INSTAGRAM"]}</div>
                    <div className="flex-1 min-w-0">
                      {post.title && <p className="text-sm font-semibold truncate">{post.title}</p>}
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        <Badge variant="outline" className="text-[11px]">{post.contentType}</Badge>
                        <Badge variant="secondary" className={cn("text-[11px]", sc.className)}>{sc.label}</Badge>
                        {post.scheduledAt && (
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(post.scheduledAt), "dd MMM, EEE")}
                          </span>
                        )}
                        {!activeClientId && (post as any).clientName && (
                          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{(post as any).clientName}</span>
                        )}
                        {((post as any).needsRevision === "true" || (post as any).approvalStatus === "NEEDS_CHANGES") && (
                          <Badge className="text-[11px] bg-amber-500 text-white font-semibold border-amber-600 shadow-2xs">
                            <RotateCcw className="h-3 w-3 mr-1" />Client Revision Requested
                          </Badge>
                        )}
                        {((post as any).format === "CLIENT_IDEA" || (post as any).status === "IDEA") && (
                          <Badge variant="outline" className="text-[11px] text-purple-700 bg-purple-50 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 font-medium">
                            <Building2 className="h-3 w-3 mr-1" />Client Idea
                          </Badge>
                        )}
                      </div>
                      {post.caption && <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{post.caption}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => deleteMutation.mutate({ id: post.id })}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Calendar Grid */
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border bg-muted/50">
            {DAYS.map((d) => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-muted-foreground">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-28 border-b border-r border-border bg-muted/10" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayPosts = postsByDay[day] ?? [];
              const dateStr = format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day), "yyyy-MM-dd");
              return (
                <div
                  key={day}
                  className="min-h-28 border-b border-r border-border p-1.5 cursor-pointer hover:bg-primary/5 transition-colors group"
                  onClick={() => openCreate(dateStr)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-medium text-muted-foreground">{day}</p>
                    <Plus className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="space-y-0.5">
                    {dayPosts.slice(0, 3).map((p) => {
                      const isRevision = (p as any).needsRevision === "true" || (p as any).approvalStatus === "NEEDS_CHANGES";
                      return (
                        <div
                          key={p.id}
                          className={cn(
                            "flex items-center gap-1 text-[10px] rounded px-1.5 py-0.5 truncate cursor-pointer transition-colors border",
                            isRevision
                              ? "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 font-semibold"
                              : "bg-primary/10 border-primary/20 hover:bg-primary/20"
                          )}
                          onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                        >
                          {isRevision ? <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" /> : PLATFORM_ICON[p.platform ?? "INSTAGRAM"]}
                          <span className="truncate">{p.title ?? p.caption?.slice(0, 20) ?? p.contentType}</span>
                        </div>
                      );
                    })}
                    {dayPosts.length > 3 && (
                      <p className="text-[10px] text-muted-foreground px-1">+{dayPosts.length - 3} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Slide-over Panel ── */}
      <Sheet open={panel.mode !== "closed"} onOpenChange={(open) => { if (!open) setPanel({ mode: "closed" }); }}>
        <SheetContent className="w-full sm:max-w-2xl lg:max-w-3xl sm:w-[85vw] lg:w-[70vw] overflow-y-auto p-0" side="right">
          <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-xs border-b border-border px-6 py-4 flex items-center justify-between">
            <SheetHeader className="text-left">
              <SheetTitle className="text-base font-bold flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                {panel.mode === "create" ? "New Content Post" : "Edit Content Post"}
              </SheetTitle>
            </SheetHeader>
            <div className="flex items-center gap-2">
              {panel.mode === "edit" && (
                <Button
                  size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => { if (panel.mode === "edit" && activePost) deleteMutation.mutate({ id: activePost.id }); }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              <Button size="sm" onClick={savePost} disabled={isPending} className="gap-1.5 font-semibold btn-micro-anim">
                <Send className="h-3.5 w-3.5" />
                {isPending ? "Saving…" : panel.mode === "create" ? "Create Post" : "Save Changes"}
              </Button>
            </div>
          </div>

          <div className="px-6 py-5 space-y-6">
            {/* ── Client Action & Feedback Panel ── */}
            {panel.mode === "edit" && activePost && (() => {
              const approvalStatus = (activePost as any)?.approvalStatus || (draft.status === "ADMIN_APPROVED" ? "APPROVED" : draft.status === "REJECTED" ? "REJECTED" : "PENDING");
              const revision = parseClientRevision(draft.comments, activePost?.rejectionNote);
              const isApproved = approvalStatus === "APPROVED";
              const isRejected = !isApproved && approvalStatus === "REJECTED";
              const isNeedsChanges = !isApproved && !isRejected && (draft.needsRevision === true || (approvalStatus === "NEEDS_CHANGES" && draft.needsRevision !== false) || (!!revision && draft.needsRevision !== false));

              if (isApproved) {
                return (
                  <div className="rounded-xl border-2 border-emerald-500/50 bg-emerald-50/80 dark:bg-emerald-950/40 p-4 space-y-3 shadow-xs animated-fade-in">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-emerald-600 text-white font-bold shrink-0">
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100 uppercase tracking-wider">
                              ✓ Approved by Client
                            </h3>
                            <Badge className="bg-emerald-600 text-white text-[9px] uppercase font-bold px-2 py-0.5">
                              APPROVED
                            </Badge>
                          </div>
                          <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                            Submitted by <span className="font-semibold">{activeClient?.companyName || "Client"}</span>
                            {(activePost as any)?.approvedAt && ` • ${format(new Date((activePost as any).approvedAt), "dd MMM yyyy, hh:mm a")}`}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white/90 dark:bg-slate-900/90 border border-emerald-200 dark:border-emerald-900/60 rounded-lg p-3 text-xs text-foreground space-y-1">
                      <p className="font-bold text-[10px] text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">Client Action Summary:</p>
                      <p className="text-slate-800 dark:text-slate-200">
                        This content item was reviewed and approved by <span className="font-semibold">{activeClient?.companyName || "Client"}</span>. It is ready for scheduling or publishing according to plan.
                      </p>
                    </div>
                  </div>
                );
              }

              if (isRejected) {
                return (
                  <div className="rounded-xl border-2 border-red-500/50 bg-red-50/80 dark:bg-red-950/40 p-4 space-y-3 shadow-xs animated-fade-in">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-red-600 text-white font-bold shrink-0">
                          <XCircle className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-extrabold text-red-950 dark:text-red-100 uppercase tracking-wider">
                              ✕ Rejected by Client
                            </h3>
                            <Badge variant="destructive" className="text-[9px] uppercase font-bold px-2 py-0.5">
                              REJECTED
                            </Badge>
                          </div>
                          <p className="text-[11px] text-red-800/80 dark:text-red-300/80 mt-0.5">
                            Submitted by <span className="font-semibold">{activeClient?.companyName || "Client"}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white/90 dark:bg-slate-900/90 border border-red-200 dark:border-red-900/60 rounded-lg p-3.5 text-xs text-foreground space-y-1.5">
                      <p className="font-bold text-[10px] text-red-700 dark:text-red-400 uppercase tracking-wider flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5" /> Exact Rejection Reason:
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed text-red-950 dark:text-red-100 font-medium bg-red-50/50 dark:bg-red-950/30 p-2.5 rounded-md border border-red-200/60 dark:border-red-900/40">
                        "{activePost?.rejectionNote || draft.rejectionNote || "No rejection reason specified."}"
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-red-800 dark:text-red-300 font-medium">
                        Update content to resolve client concerns or reset status.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-300 text-red-700 hover:bg-red-100 dark:border-red-800 dark:text-red-300 font-semibold text-xs gap-1.5 shrink-0"
                        onClick={() => {
                          setField("needsRevision", true);
                          setField("status", "SCRIPTING");
                          toast.info("Status moved back to Scripting for rework.");
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Rework Post
                      </Button>
                    </div>
                  </div>
                );
              }

              if (isNeedsChanges) {
                return (
                  <div className="rounded-xl border-2 border-amber-500/50 bg-amber-50/80 dark:bg-amber-950/40 p-4 space-y-3 shadow-xs animated-fade-in">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-amber-500 text-white font-bold shrink-0">
                          <RotateCcw className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-extrabold text-amber-950 dark:text-amber-100 uppercase tracking-wider">
                              ⚠ Client Requested Changes
                            </h3>
                            {revision?.priority && (
                              <Badge className={cn(
                                "text-[9px] uppercase font-bold px-1.5 py-0",
                                revision.priority === "URGENT"
                                  ? "bg-red-600 text-white"
                                  : "bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                              )}>
                                {revision.priority} Priority
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                            Submitted by <span className="font-semibold">{activeClient?.companyName || "Client"}</span>
                            {revision?.createdAt && ` • ${format(new Date(revision.createdAt), "dd MMM yyyy, hh:mm a")}`}
                          </p>
                        </div>
                      </div>

                      <Badge variant="outline" className="text-xs border-amber-400 text-amber-900 dark:text-amber-200 bg-amber-100/50 shrink-0 font-medium">
                        {revision?.category || "Revision"}
                      </Badge>
                    </div>

                    {revision?.subject && (
                      <div className="text-xs font-bold text-amber-950 dark:text-amber-100 px-1">
                        Subject: {revision.subject}
                      </div>
                    )}

                    <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-lg p-3.5 text-xs text-foreground space-y-2">
                      <p className="font-bold text-[10px] text-amber-800 dark:text-amber-400 uppercase tracking-wider">Requested Changes Details:</p>
                      <p className="whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                        {revision?.description || activePost?.rejectionNote || "The client requested changes to this content post."}
                      </p>
                      {revision?.attachmentUrl && (
                        <div className="mt-2 pt-2 border-t border-amber-100 dark:border-amber-900/30 flex items-center gap-1.5 text-primary font-medium">
                          <Paperclip className="h-3.5 w-3.5 shrink-0" />
                          <a href={revision.attachmentUrl} target="_blank" rel="noopener noreferrer" className="hover:underline truncate max-w-full">
                            View Client Attachment
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                        Review changes and mark resolved when completed.
                      </p>
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs gap-1.5 shadow-xs shrink-0 btn-micro-anim"
                        onClick={() => {
                          setField("needsRevision", false);
                          const resolvedComment = {
                            id: crypto.randomUUID(),
                            text: `[REVISION RESOLVED] Client revision marked as resolved by agency team.`,
                            createdAt: new Date().toISOString(),
                          };
                          setField("comments", [...draft.comments, resolvedComment]);
                          toast.success("Client revision marked as resolved!");
                          savePost();
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Revision Resolved
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div>
                      <p className="font-bold text-blue-950 dark:text-blue-200">Client Approval Status: Pending Review</p>
                      <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80">
                        Visible on client shared portal for {activeClient?.companyName || "Client"}.
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-blue-300 text-blue-700 dark:text-blue-300 bg-blue-100/50 shrink-0 text-[10px]">
                    IN REVIEW
                  </Badge>
                </div>
              );
            })()}

            <WriteWithAI
              context="content-post"
              onFill={(fields) => {
                if (fields.title) setField("title", fields.title);
                if (fields.caption) setField("caption", fields.caption);
                if (fields.platform) setField("platform", fields.platform);
                if (fields.contentType) setField("contentType", fields.contentType);
                if (fields.status) setField("status", fields.status);
              }}
            />

            {/* ── Basic Information Group ── */}
            <div className="bg-card border border-border rounded-xl p-4 space-y-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-primary" /> Basic Information
              </h3>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Content Title / Name</Label>
                <Input placeholder="Post title or content name…" value={draft.title} onChange={(e) => setField("title", e.target.value)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Status</Label>
                  <Select value={draft.status} onValueChange={(v) => setField("status", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Platform</Label>
                  <Select value={draft.platform} onValueChange={(v) => setField("platform", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PLATFORM_OPTIONS.map((p) => (
                        <SelectItem key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Format</Label>
                  <Select value={draft.format || "__none__"} onValueChange={(v) => setField("format", v === "__none__" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Select format" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {FORMAT_OPTIONS.map((f) => (
                        <SelectItem key={f} value={f}>{f.charAt(0) + f.slice(1).toLowerCase()}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Client</Label>
                  <Select value={draft.clientId || "__none__"} onValueChange={(v) => setField("clientId", v === "__none__" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No client</SelectItem>
                      {(clients ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.companyName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* ── Scheduling Group ── */}
            <div className="bg-card border border-border rounded-xl p-4 space-y-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-primary" /> Scheduling & Timelines
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Post Date</Label>
                  <Input type="date" value={draft.scheduledAt?.slice(0, 10) ?? ""} onChange={(e) => setField("scheduledAt", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Shoot Date</Label>
                  <Input type="date" value={draft.shootDate?.slice(0, 10) ?? ""} onChange={(e) => setField("shootDate", e.target.value)} />
                </div>
              </div>
            </div>

            {/* ── Content & Media Assets Group ── */}
            <div className="bg-card border border-border rounded-xl p-4 space-y-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Image className="h-3.5 w-3.5 text-primary" /> Content & Assets
              </h3>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" /> Assets Link
                </Label>
                <Input placeholder="https://drive.google.com/…" value={draft.assetsLink} onChange={(e) => setField("assetsLink", e.target.value)} />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Caption / Copy Notes</Label>
                <Textarea placeholder="Write your caption or content copy here…" rows={4} value={draft.caption} onChange={(e) => setField("caption", e.target.value)} />
              </div>
            </div>

            {/* ── Flag & Status Control ── */}
            <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <RotateCcw className="h-4 w-4 text-amber-500 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Needs Revision Flag</p>
                  <p className="text-xs text-muted-foreground">Flag this post for pending revisions or team attention</p>
                </div>
              </div>
              <Switch checked={draft.needsRevision as boolean} onCheckedChange={(v) => setField("needsRevision", v)} />
            </div>

            {/* Custom Properties */}
            <div className="bg-card border border-border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Settings2 className="h-3.5 w-3.5 text-primary" /> Custom Properties
                </Label>
                <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={addCustomProp}>
                  <Plus className="h-3 w-3" /> Add Property
                </Button>
              </div>
              {draft.customProperties.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">No custom properties configured.</p>
              ) : (
                <div className="space-y-2">
                  {draft.customProperties.map((prop, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input className="h-8 text-xs" placeholder="Property name" value={prop.key} onChange={(e) => updateCustomProp(i, "key", e.target.value)} />
                      <Input className="h-8 text-xs" placeholder="Value" value={prop.value} onChange={(e) => updateCustomProp(i, "value", e.target.value)} />
                      <button className="shrink-0 text-muted-foreground hover:text-destructive transition-colors p-1" onClick={() => removeCustomProp(i)}>
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Workflow Activity Timeline */}
            {panel.mode === "edit" && activePost && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-3">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary" /> Content Activity & Approval History
                </Label>
                <div className="relative pl-4 space-y-3 border-l-2 border-muted ml-1 py-1">
                  {/* Step 1: Created */}
                  <div className="relative">
                    <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-blue-500 ring-4 ring-background" />
                    <p className="text-xs font-semibold text-foreground">Post Created</p>
                    <p className="text-[11px] text-muted-foreground">
                      {activePost.createdAt ? format(new Date(activePost.createdAt), "dd MMM yyyy, hh:mm a") : "Initial Draft"}
                    </p>
                  </div>

                  {/* Step 2: Shared with client */}
                  {draft.clientId && (
                    <div className="relative">
                      <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-background" />
                      <p className="text-xs font-semibold text-foreground">Shared with Client Portal</p>
                      <p className="text-[11px] text-muted-foreground">
                        Assigned to {activeClient?.companyName || "Client"}
                      </p>
                    </div>
                  )}

                  {/* Step 3: Chronological Comments & Revision History */}
                  {Array.isArray(draft.comments) && draft.comments.map((cmt: any, idx: number) => {
                    const text = cmt?.text || cmt?.comment || "";
                    const isRevision = text.includes("[CLIENT REVISION REQUEST");
                    const isResolved = text.includes("[REVISION RESOLVED]");
                    if (!isRevision && !isResolved) return null;

                    return (
                      <div key={cmt.id || idx} className="relative">
                        <div className={cn(
                          "absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full ring-4 ring-background",
                          isRevision ? "bg-amber-500" : "bg-emerald-500"
                        )} />
                        <p className={cn("text-xs font-semibold", isRevision ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400")}>
                          {isRevision ? "Client Requested Revision" : "Agency Resolved Revision"}
                        </p>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                          {text.replace(/^\[CLIENT REVISION REQUEST[^\]]*\]/, "").replace(/^\[REVISION RESOLVED\]/, "").trim()}
                        </p>
                        {cmt.createdAt && (
                          <p className="text-[10px] text-muted-foreground/70 mt-0.5">
                            {format(new Date(cmt.createdAt), "dd MMM yyyy, hh:mm a")}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {/* Step 4: Current Approval Status */}
                  {(activePost as any)?.approvalStatus === "APPROVED" ? (
                    <div className="relative">
                      <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-4 ring-background" />
                      <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">✓ Approved by Client</p>
                      <p className="text-[11px] text-muted-foreground">
                        {(activePost as any)?.approvedAt ? format(new Date((activePost as any).approvedAt), "dd MMM yyyy, hh:mm a") : "Final Approval Recorded"}
                      </p>
                    </div>
                  ) : (activePost as any)?.approvalStatus === "REJECTED" ? (
                    <div className="relative">
                      <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-4 ring-background" />
                      <p className="text-xs font-bold text-red-600 dark:text-red-400">✕ Rejected by Client</p>
                      <p className="text-[11px] text-muted-foreground">
                        Reason: "{activePost?.rejectionNote || "No reason given"}"
                      </p>
                    </div>
                  ) : (
                    <div className="relative">
                      <div className={cn("absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full ring-4 ring-background", draft.needsRevision ? "bg-amber-500" : "bg-blue-500")} />
                      <p className="text-xs font-semibold text-foreground">
                        Current Status: {STATUS_CONFIG[draft.status ?? "IDEA"]?.label || draft.status}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {draft.needsRevision ? "Needs Changes (Revision Flag Active)" : "Pending Review / Active"}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Comments */}
            <div className="bg-card border border-border rounded-xl p-4 space-y-3">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5 text-primary" /> Team & Client Comments
              </Label>
              {draft.comments.length > 0 && (
                <div className="space-y-2">
                  {draft.comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2 group/comment">
                      <div className="flex-1 bg-muted/60 rounded-lg px-3 py-2">
                        <p className="text-xs whitespace-pre-wrap">{c.text}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">{format(new Date(c.createdAt), "dd MMM, hh:mm a")}</p>
                      </div>
                      <button
                        className="opacity-0 group-hover/comment:opacity-100 transition-opacity mt-2 text-muted-foreground hover:text-destructive p-1"
                        onClick={() => removeComment(c.id)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <Input
                  ref={commentInputRef}
                  placeholder="Add a comment or internal note…"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addComment(); } }}
                  className="text-xs"
                />
                <Button size="sm" variant="outline" onClick={addComment} disabled={!newComment.trim()} className="text-xs shrink-0">Add</Button>
              </div>
            </div>

            <div className="h-4" />
          </div>
        </SheetContent>
      </Sheet>

      {/* ─── Share Calendar Management Modal ───────────────────────── */}
      <Dialog open={showShareModal} onOpenChange={setShowShareModal}>
        <DialogContent className="max-w-2xl w-[95vw] sm:w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-5">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl font-bold flex items-center gap-2">
              <Share2 className="h-5 w-5 text-primary shrink-0" />
              <span className="truncate">Calendar Sharing — {activeClientName}</span>
            </DialogTitle>
          </DialogHeader>

          {/* New Share Form */}
          <div className="bg-slate-50 dark:bg-slate-900 border border-border rounded-xl p-4 space-y-3.5">
            <h3 className="text-xs sm:text-sm font-semibold flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-primary shrink-0" /> Generate Secure Link
            </h3>
            <p className="text-xs text-muted-foreground">
              Note: Generating a link updates the existing secure token for this client so only 1 active link exists at any time.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 min-w-0">
                <Label className="text-xs font-semibold">Link Label</Label>
                <Input
                  className="text-xs"
                  placeholder={`${activeClientName} Content Calendar`}
                  value={shareFormLabel}
                  onChange={(e) => setShareFormLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <Label className="text-xs font-semibold">Expiration Date (Optional)</Label>
                <Input
                  className="text-xs"
                  type="date"
                  value={shareFormExpiry}
                  onChange={(e) => setShareFormExpiry(e.target.value)}
                />
              </div>
            </div>
            <Button
              onClick={handleGenerateShare}
              disabled={shareMutation.isPending || !activeClientId}
              className="w-full sm:w-auto gap-1.5 btn-micro-anim text-xs font-semibold"
            >
              <Link2 className="h-4 w-4" />
              {shareMutation.isPending ? "Generating..." : "Generate Secure Link"}
            </Button>
          </div>

          {/* Existing Links List */}
          <div className="space-y-3 min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>Active Share Link ({existingShares?.length ?? 0})</span>
              <span className="text-[10px] text-muted-foreground font-normal hidden sm:inline">No login required for clients</span>
            </h3>

            {existingShares && existingShares.length > 0 ? (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {existingShares.map((share: any) => {
                  const shareUrl = buildShareUrl(share.shareToken);
                  const isRevoked = share.isRevoked === "true";

                  return (
                    <div
                      key={share.id}
                      className={cn(
                        "border rounded-xl p-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 transition-colors min-w-0 w-full overflow-hidden",
                        isRevoked ? "bg-red-50/50 border-red-200 dark:bg-red-950/20" : "bg-card border-border"
                      )}
                    >
                      <div className="space-y-1 min-w-0 flex-1 w-full overflow-hidden">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold truncate">{share.label || "Shared Calendar"}</p>
                          {isRevoked && (
                            <Badge variant="destructive" className="text-[9px] px-1.5 py-0">Revoked</Badge>
                          )}
                          {share.expiresAt && (
                            <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                              Expires: {format(new Date(share.expiresAt), "MMM d, yyyy")}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground font-mono truncate select-all">{shareUrl}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap md:flex-nowrap w-full md:w-auto justify-end">
                        {/* Copy Link */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(shareUrl);
                            setCopiedShareId(share.id);
                            toast.success("Share link copied!");
                            setTimeout(() => setCopiedShareId(null), 2500);
                          }}
                          className="h-8 px-2.5 text-xs gap-1"
                        >
                          {copiedShareId === share.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          Copy
                        </Button>

                        {/* Regenerate Token */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRegenerateShare(share.id)}
                          disabled={isRegeneratingShareId === share.id}
                          title="Generate a new secure token and revoke old one"
                          className="h-8 px-2 text-xs gap-1 text-slate-600 dark:text-slate-300"
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", isRegeneratingShareId === share.id && "animate-spin")} />
                          Regen
                        </Button>

                        {/* Revoke/Reactivate Toggle */}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleRevokeShare(share.id, isRevoked)}
                          className={cn("h-8 px-2 text-xs gap-1", isRevoked ? "text-emerald-600" : "text-amber-600")}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {isRevoked ? "Enable" : "Revoke"}
                        </Button>

                        {/* Preview Client Calendar */}
                        <a
                          href={shareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8 px-2 text-xs text-primary")}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        {/* Delete Link */}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteShare(share.id)}
                          className="h-8 px-2 text-xs text-muted-foreground hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground italic py-2">No active share link generated yet for this client.</p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowShareModal(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
