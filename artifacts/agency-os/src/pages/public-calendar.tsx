import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Calendar as CalendarIcon, Instagram, Youtube, Facebook, Linkedin,
  CheckCircle2, XCircle, MessageSquare, AlertTriangle, Plus, Send,
  Clock, Sparkles, ExternalLink, Paperclip, Tag, ChevronLeft, ChevronRight,
  FileText, Check, X, ShieldAlert, Image as ImageIcon, Video, Layers
} from "lucide-react";
import { format, addMonths, subMonths, getDaysInMonth, startOfMonth, getDay } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  IDEA: { label: "Idea", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200" },
  SCRIPTING: { label: "Scripting", className: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200" },
  DESIGNING: { label: "Designing", className: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300 border-violet-200" },
  IN_REVIEW: { label: "In Review", className: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200" },
  ADMIN_APPROVED: { label: "Approved", className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200" },
  SCHEDULED: { label: "Scheduled", className: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300 border-cyan-200" },
  PUBLISHED: { label: "Published", className: "bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300 border-green-200" },
};

const APPROVAL_CONFIG: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
  APPROVED: { label: "Approved", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  REJECTED: { label: "Rejected", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border-red-300", icon: <XCircle className="h-3.5 w-3.5" /> },
  NEEDS_CHANGES: { label: "Changes Requested", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300", icon: <AlertTriangle className="h-3.5 w-3.5" /> },
  PENDING: { label: "Pending Approval", className: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300", icon: <Clock className="h-3.5 w-3.5" /> },
};

const PLATFORM_ICON: Record<string, React.ReactNode> = {
  INSTAGRAM: <Instagram className="h-4 w-4 text-pink-500" />,
  YOUTUBE: <Youtube className="h-4 w-4 text-red-500" />,
  FACEBOOK: <Facebook className="h-4 w-4 text-blue-600" />,
  LINKEDIN: <Linkedin className="h-4 w-4 text-blue-700" />,
  TIKTOK: <span className="h-4 w-4 text-[10px] font-black leading-none flex items-center justify-center bg-black text-white rounded">TK</span>,
  TWITTER: <span className="h-4 w-4 text-[11px] font-black leading-none flex items-center justify-center bg-slate-900 text-white rounded">𝕏</span>,
  PINTEREST: <span className="h-4 w-4 text-[11px] font-bold leading-none text-red-600 flex items-center justify-center">P</span>,
};

const CATEGORY_OPTIONS = [
  "Caption",
  "Creative / Image",
  "Video / Reel",
  "Schedule Date / Time",
  "Platform",
  "Hashtags / Tags",
  "Call to Action (CTA)",
  "Campaign Goal",
  "Other",
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface SharedCalendarData {
  label: string;
  clientId: string;
  clientName: string;
  clientLogo?: string | null;
  expiresAt?: string | null;
  posts: any[];
}

export default function PublicCalendarPage({ params }: { params: { shareToken: string } }) {
  const { shareToken } = params;
  const [data, setData] = useState<SharedCalendarData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Client Detail View Modal
  const [viewPost, setViewPost] = useState<any | null>(null);
  const [hoveredPost, setHoveredPost] = useState<any | null>(null);

  // Request Changes Modal
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [changeForm, setChangeForm] = useState({
    subject: "",
    category: "Caption",
    description: "",
    priority: "NORMAL",
    attachmentUrl: "",
  });
  const [isSubmittingChange, setIsSubmittingChange] = useState(false);

  // Reject Modal
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Suggest Ideas Modal
  const [showIdeaModal, setShowIdeaModal] = useState(false);
  const [ideaForm, setIdeaForm] = useState({
    title: "",
    description: "",
    platform: "INSTAGRAM",
    contentType: "POST",
    category: "General",
  });
  const [isSubmittingIdea, setIsSubmittingIdea] = useState(false);

  // Status mutation state
  const [isSubmittingApprove, setIsSubmittingApprove] = useState(false);

  const fetchCalendar = () => {
    setIsLoading(true);
    fetch(`/public/calendar/${shareToken}`)
      .then((res) => {
        if (!res.ok) {
          if (res.status === 410) throw new Error("This share link has expired or been revoked.");
          throw new Error("Could not load shared content calendar. The link may be invalid.");
        }
        return res.json();
      })
      .then((d) => {
        setData(d);
        setIsLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchCalendar();
  }, [shareToken]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="text-center space-y-3">
          <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading Content Calendar...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-border p-8 text-center space-y-4">
          <div className="p-4 bg-red-50 dark:bg-red-950/50 text-red-600 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold font-heading">Link Unavailable</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" className="w-full mt-2" onClick={() => window.location.reload()}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const daysInMonth = getDaysInMonth(currentMonth);
  const firstDayOfWeek = getDay(startOfMonth(currentMonth));

  // Organize posts by day
  const postsByDay: Record<number, any[]> = {};
  (data.posts ?? []).forEach((p) => {
    if (p.scheduledAt) {
      const cleanDate = p.scheduledAt.split("T")[0];
      const postDate = new Date(p.scheduledAt);
      if (
        postDate.getFullYear() === currentMonth.getFullYear() &&
        postDate.getMonth() === currentMonth.getMonth()
      ) {
        const dayPart = Number(cleanDate.split("-")[2]);
        const day = !isNaN(dayPart) ? dayPart : postDate.getUTCDate();
        if (!postsByDay[day]) postsByDay[day] = [];
        postsByDay[day]!.push(p);
      }
    }
  });

  // Extract Hashtags from caption if available
  const extractHashtags = (caption?: string | null) => {
    if (!caption) return [];
    const tags = caption.match(/#[a-zA-Z0-9_]+/g);
    return tags ? Array.from(new Set(tags)) : [];
  };

  // Approval Handlers
  const handleApprove = async (postId: string) => {
    setIsSubmittingApprove(true);
    try {
      const res = await fetch(`/public/calendar/${shareToken}/approve/${postId}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to approve content");
      const updated = await res.json();
      toast.success("Content approved successfully!");
      
      // Update local data
      setData((prev) => prev ? {
        ...prev,
        posts: prev.posts.map((p) => p.id === postId ? updated : p),
      } : null);
      if (viewPost?.id === postId) setViewPost(updated);
    } catch (err: any) {
      toast.error(err.message || "Failed to approve content");
    } finally {
      setIsSubmittingApprove(false);
    }
  };

  const handleRequestChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewPost) return;
    setIsSubmittingChange(true);
    try {
      const res = await fetch(`/public/calendar/${shareToken}/request-changes/${viewPost.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changeForm),
      });
      if (!res.ok) throw new Error("Failed to submit change request");
      const updated = await res.json();
      toast.success("Change request submitted to the agency team!");
      
      setData((prev) => prev ? {
        ...prev,
        posts: prev.posts.map((p) => p.id === viewPost.id ? updated : p),
      } : null);
      if (viewPost?.id === viewPost.id) setViewPost(updated);
      setShowChangeModal(false);
      setChangeForm({ subject: "", category: "Caption", description: "", priority: "NORMAL", attachmentUrl: "" });
    } catch (err: any) {
      toast.error(err.message || "Failed to submit change request");
    } finally {
      setIsSubmittingChange(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewPost) return;
    setIsSubmittingReject(true);
    try {
      const res = await fetch(`/public/calendar/${shareToken}/reject/${viewPost.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason }),
      });
      if (!res.ok) throw new Error("Failed to submit rejection");
      const updated = await res.json();
      toast.success("Rejection recorded and agency notified.");
      
      setData((prev) => prev ? {
        ...prev,
        posts: prev.posts.map((p) => p.id === viewPost.id ? updated : p),
      } : null);
      if (viewPost?.id === viewPost.id) setViewPost(updated);
      setShowRejectModal(false);
      setRejectReason("");
    } catch (err: any) {
      toast.error(err.message || "Failed to record rejection");
    } finally {
      setIsSubmittingReject(false);
    }
  };

  const handleSubmitIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingIdea(true);
    try {
      const res = await fetch(`/public/calendar/${shareToken}/ideas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ideaForm),
      });
      if (!res.ok) throw new Error("Failed to submit content idea");
      const newPost = await res.json();
      toast.success("Idea submitted! Agency team has been notified.");

      setData((prev) => prev ? {
        ...prev,
        posts: [...prev.posts, newPost],
      } : null);
      setShowIdeaModal(false);
      setIdeaForm({ title: "", description: "", platform: "INSTAGRAM", contentType: "POST", category: "General" });
    } catch (err: any) {
      toast.error(err.message || "Failed to submit content idea");
    } finally {
      setIsSubmittingIdea(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* ─── Top Header ────────────────────────────────────────── */}
      <header className="bg-white dark:bg-slate-900 border-b border-border sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {data.clientLogo ? (
              <img src={data.clientLogo} alt={data.clientName} className="h-10 w-10 rounded-xl object-cover border border-border" />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary font-bold flex items-center justify-center text-lg border border-primary/20">
                {data.clientName.charAt(0)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold font-heading">{data.clientName}</h1>
                <Badge variant="outline" className="text-[10px] bg-slate-100 text-slate-600 font-medium border-slate-300">Client Portal</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {data.label} • {data.posts?.length ?? 0} total posts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            {/* Month Selector */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-border">
              <button
                onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors"
                title="Previous Month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold px-2 min-w-[110px] text-center">
                {format(currentMonth, "MMMM yyyy")}
              </span>
              <button
                onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors"
                title="Next Month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Suggest Idea Button */}
            <Button
              onClick={() => setShowIdeaModal(true)}
              className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm btn-micro-anim text-xs sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              Suggest Idea
            </Button>
          </div>
        </div>
      </header>

      {/* ─── Main Calendar View ───────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        
        {/* Helper Banner */}
        <div className="bg-white dark:bg-slate-900 border border-border rounded-xl p-4 shadow-2xs flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg shrink-0">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Interactive Client Content Calendar</p>
              <p className="text-xs text-muted-foreground">
                Hover over dates for a quick preview, or click any scheduled item to view creative details and provide feedback.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Approved
            </span>
            <span className="flex items-center gap-1 text-amber-600 font-medium">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending Review
            </span>
            <span className="flex items-center gap-1 text-red-600 font-medium">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Changes Requested
            </span>
          </div>
        </div>

        {/* ─── Calendar Grid ─────────────────────────────────── */}
        <div className="bg-white dark:bg-slate-900 border border-border rounded-2xl shadow-sm overflow-hidden">
          {/* Header Days of Week */}
          <div className="grid grid-cols-7 border-b border-border bg-slate-50 dark:bg-slate-800/50">
            {DAYS.map((d) => (
              <div key={d} className="py-2.5 text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {d}
              </div>
            ))}
          </div>

          {/* Grid Cells */}
          <div className="grid grid-cols-7">
            {/* Empty Offset Days */}
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[120px] sm:min-h-[140px] border-b border-r border-border/60 bg-slate-50/50 dark:bg-slate-900/30" />
            ))}

            {/* Days of Month */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayPosts = postsByDay[day] ?? [];
              const hasPosts = dayPosts.length > 0;

              return (
                <div
                  key={day}
                  className={cn(
                    "min-h-[120px] sm:min-h-[140px] border-b border-r border-border/60 p-2 relative flex flex-col justify-start transition-colors",
                    hasPosts ? "bg-white dark:bg-slate-900" : "bg-slate-50/20 dark:bg-slate-900/20"
                  )}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={cn(
                        "text-xs font-semibold px-2 py-0.5 rounded-full inline-block",
                        hasPosts
                          ? "bg-primary/10 text-primary font-bold"
                          : "text-muted-foreground"
                      )}
                    >
                      {day}
                    </span>
                    {hasPosts && (
                      <span className="text-[10px] text-muted-foreground font-medium">
                        {dayPosts.length} {dayPosts.length === 1 ? "post" : "posts"}
                      </span>
                    )}
                  </div>

                  {/* Scheduled Posts */}
                  <div className="space-y-1.5 flex-1 overflow-y-auto max-h-[100px] scrollbar-none">
                    {dayPosts.map((post) => {
                      const appConfig = APPROVAL_CONFIG[post.approvalStatus ?? "PENDING"] ?? APPROVAL_CONFIG.PENDING;
                      const platformIcon = PLATFORM_ICON[post.platform ?? "INSTAGRAM"] || <CalendarIcon className="h-3.5 w-3.5 text-slate-500" />;

                      return (
                        <div
                          key={post.id}
                          onClick={() => setViewPost(post)}
                          onMouseEnter={() => setHoveredPost(post)}
                          onMouseLeave={() => setHoveredPost(null)}
                          className={cn(
                            "group/item relative p-1.5 rounded-lg border text-xs cursor-pointer transition-all duration-200 hover:shadow-md",
                            post.approvalStatus === "APPROVED"
                              ? "bg-emerald-50/80 hover:bg-emerald-100/90 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800"
                              : post.approvalStatus === "NEEDS_CHANGES" || post.approvalStatus === "REJECTED"
                              ? "bg-amber-50/80 hover:bg-amber-100/90 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800"
                              : "bg-blue-50/80 hover:bg-blue-100/90 border-blue-200 dark:bg-blue-950/40 dark:border-blue-800"
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 truncate">
                              {platformIcon}
                              <span className="font-semibold text-[11px] truncate text-slate-800 dark:text-slate-100">
                                {post.title || post.caption?.slice(0, 22) || post.contentType}
                              </span>
                            </div>
                            <span className="shrink-0">{appConfig.icon}</span>
                          </div>

                          <div className="flex items-center justify-between gap-1 mt-1 text-[10px] text-muted-foreground">
                            <span className="truncate uppercase tracking-wider font-semibold">{post.contentType || "POST"}</span>
                            {post.scheduledAt && (
                              <span>{format(new Date(post.scheduledAt), "hh:mm a")}</span>
                            )}
                          </div>

                          {/* Hover Preview Tooltip Card */}
                          {hoveredPost?.id === post.id && (
                            <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 p-3 bg-slate-900 text-white rounded-xl shadow-2xl border border-slate-700 z-50 pointer-events-none animated-fade-in space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-1.5 font-bold">
                                  {platformIcon}
                                  <span>{post.platform}</span>
                                </div>
                                <Badge variant="outline" className="text-[9px] bg-slate-800 border-slate-700 text-slate-300">
                                  {post.contentType}
                                </Badge>
                              </div>
                              <p className="font-semibold text-xs text-slate-100 line-clamp-1">{post.title || "Scheduled Post"}</p>
                              {post.caption && <p className="text-[11px] text-slate-300 line-clamp-2 italic">"{post.caption}"</p>}
                              <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                                <span>Status: {appConfig.label}</span>
                                <span>Click to inspect</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* ─── Client Content Detail View Modal ────────────────────── */}
      <Dialog open={!!viewPost} onOpenChange={(open) => !open && setViewPost(null)}>
        <DialogContent className="max-w-3xl w-[92vw] sm:w-full max-h-[88vh] overflow-y-auto p-4 sm:p-6 space-y-5 overflow-x-hidden min-w-0">
          {viewPost && (
            <div className="min-w-0 w-full">
              {/* Top Meta Bar */}
              <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-border min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {PLATFORM_ICON[viewPost.platform ?? "INSTAGRAM"]}
                  <span className="font-bold text-xs sm:text-sm uppercase tracking-wider">{viewPost.platform}</span>
                  <span className="text-muted-foreground">•</span>
                  <Badge variant="secondary" className="text-[10px] sm:text-xs">{viewPost.contentType || "POST"}</Badge>
                </div>
                {APPROVAL_CONFIG[viewPost.approvalStatus ?? "PENDING"] && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "gap-1.5 px-2.5 py-1 font-semibold text-xs border shrink-0",
                      APPROVAL_CONFIG[viewPost.approvalStatus ?? "PENDING"]?.className
                    )}
                  >
                    {APPROVAL_CONFIG[viewPost.approvalStatus ?? "PENDING"]?.icon}
                    {APPROVAL_CONFIG[viewPost.approvalStatus ?? "PENDING"]?.label}
                  </Badge>
                )}
              </div>

              {/* Title & Date */}
              <div className="mt-4 space-y-1 min-w-0">
                <h2 className="text-lg sm:text-2xl font-bold font-heading break-words max-w-full leading-tight">{viewPost.title || "Untitled Post"}</h2>
                {viewPost.scheduledAt && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    Scheduled for {format(new Date(viewPost.scheduledAt), "EEEE, MMMM d, yyyy 'at' hh:mm a")}
                  </p>
                )}
              </div>

              {/* Creative Media Preview */}
              <div className="mt-5 min-w-0">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5" /> Creative Assets Preview
                </p>
                {viewPost.mediaUrls && viewPost.mediaUrls.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                    {viewPost.mediaUrls.map((url: string, idx: number) => (
                      <div key={idx} className="rounded-xl overflow-hidden border border-border bg-slate-100 dark:bg-slate-800 relative group">
                        <img src={url} alt={`Preview ${idx + 1}`} className="w-full h-48 object-cover" />
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium gap-1"
                        >
                          <ExternalLink className="h-4 w-4" /> View Fullscreen
                        </a>
                      </div>
                    ))}
                  </div>
                ) : viewPost.assetsLink ? (
                  <div className="bg-slate-50 dark:bg-slate-900 border border-border rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 min-w-0 w-full overflow-hidden">
                    <div className="flex items-center gap-3 min-w-0 flex-1 w-full overflow-hidden">
                      <div className="p-2 bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 rounded-lg shrink-0">
                        <Layers className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <p className="text-xs font-semibold">Shared Drive Assets</p>
                        <p className="text-[11px] text-muted-foreground truncate select-all">{viewPost.assetsLink}</p>
                      </div>
                    </div>
                    <a
                      href={viewPost.assetsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1 text-xs shrink-0 w-full sm:w-auto justify-center")}
                    >
                      Open Link <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="bg-slate-50 dark:bg-slate-900/60 border border-dashed border-border rounded-xl p-5 text-center text-muted-foreground space-y-1 min-w-0">
                    <ImageIcon className="h-8 w-8 mx-auto text-slate-400" />
                    <p className="text-xs font-medium">Creative media / graphic in production</p>
                  </div>
                )}
              </div>

              {/* Caption Card */}
              {viewPost.caption && (
                <div className="mt-5 space-y-2 min-w-0">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> Caption
                  </p>
                  <div className="bg-slate-50 dark:bg-slate-900 border border-border rounded-xl p-3.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200 min-w-0 max-w-full">
                    {viewPost.caption}
                  </div>
                </div>
              )}

              {/* Hashtags */}
              {extractHashtags(viewPost.caption).length > 0 && (
                <div className="mt-4 space-y-2 min-w-0">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" /> Hashtags
                  </p>
                  <div className="flex flex-wrap gap-1.5 min-w-0">
                    {extractHashtags(viewPost.caption).map((tag) => (
                      <span key={tag} className="text-xs bg-primary/10 text-primary font-medium px-2.5 py-1 rounded-md break-all">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Script / Ideation Details */}
              {(viewPost.script || viewPost.ideation) && (
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                  {viewPost.script && (
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">📝 Script / Hook</p>
                      <div className="bg-slate-50 dark:bg-slate-900 border border-border p-3 rounded-xl text-xs whitespace-pre-wrap break-words text-slate-700 dark:text-slate-300">
                        {viewPost.script}
                      </div>
                    </div>
                  )}
                  {viewPost.ideation && (
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">💡 Content Goal / Concept</p>
                      <div className="bg-slate-50 dark:bg-slate-900 border border-border p-3 rounded-xl text-xs whitespace-pre-wrap break-words text-slate-700 dark:text-slate-300">
                        {viewPost.ideation}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Agency Notes or Rejection Note */}
              {viewPost.rejectionNote && (
                <div className="mt-5 space-y-1.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5 min-w-0">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" /> Revision / Feedback Notes:
                  </p>
                  <p className="text-xs text-amber-900 dark:text-amber-200 whitespace-pre-wrap break-words">{viewPost.rejectionNote}</p>
                </div>
              )}

              {/* ─── Bottom Client Action Bar ───────────────────── */}
              <div className="mt-6 pt-4 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 min-w-0 w-full">
                <p className="text-xs text-muted-foreground font-medium shrink-0">
                  Client Action
                </p>
                <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">
                  {/* Approve Button */}
                  <Button
                    size="sm"
                    onClick={() => handleApprove(viewPost.id)}
                    disabled={isSubmittingApprove || viewPost.approvalStatus === "APPROVED"}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 btn-micro-anim flex-1 sm:flex-initial text-xs"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {viewPost.approvalStatus === "APPROVED" ? "Approved" : "Approve Content"}
                  </Button>

                  {/* Request Changes Button */}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowChangeModal(true)}
                    className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40 gap-1.5 flex-1 sm:flex-initial text-xs"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Request Changes
                  </Button>

                  {/* Reject Button */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowRejectModal(true)}
                    className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 gap-1.5 text-xs flex-1 sm:flex-initial"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Request Changes Modal ───────────────────────────────── */}
      <Dialog open={showChangeModal} onOpenChange={setShowChangeModal}>
        <DialogContent className="max-w-lg w-[92vw] sm:w-full max-h-[85vh] overflow-y-auto p-4 sm:p-6 overflow-x-hidden min-w-0">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-amber-600 shrink-0" />
              Request Changes / Revisions
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleRequestChanges} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Subject *</Label>
              <Input
                placeholder="e.g. Update image, change caption wording..."
                value={changeForm.subject}
                onChange={(e) => setChangeForm((f) => ({ ...f, subject: e.target.value }))}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Category</Label>
                <Select
                  value={changeForm.category}
                  onValueChange={(val) => setChangeForm((f) => ({ ...f, category: val }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Priority</Label>
                <Select
                  value={changeForm.priority}
                  onValueChange={(val) => setChangeForm((f) => ({ ...f, priority: val }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NORMAL">Normal</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="URGENT">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Detailed Description *</Label>
              <Textarea
                placeholder="Please describe exactly what you would like changed (e.g. Use our updated logo, replace first image, move post to Friday)..."
                rows={4}
                value={changeForm.description}
                onChange={(e) => setChangeForm((f) => ({ ...f, description: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Reference Image / Document Link (Optional)</Label>
              <Input
                placeholder="https://drive.google.com/..."
                value={changeForm.attachmentUrl}
                onChange={(e) => setChangeForm((f) => ({ ...f, attachmentUrl: e.target.value }))}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setShowChangeModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingChange} className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5">
                <Send className="h-4 w-4" />
                {isSubmittingChange ? "Submitting..." : "Submit Request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Reject Modal ───────────────────────────────────────── */}
      <Dialog open={showRejectModal} onOpenChange={setShowRejectModal}>
        <DialogContent className="max-w-md w-[92vw] sm:w-full max-h-[85vh] overflow-y-auto p-4 sm:p-6 overflow-x-hidden min-w-0">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-red-600">
              <XCircle className="h-5 w-5 shrink-0" />
              Reject Content Item
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleReject} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Reason for Rejection *</Label>
              <Textarea
                placeholder="Please explain why this content item is being rejected..."
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setShowRejectModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingReject} variant="destructive" className="gap-1.5">
                {isSubmittingReject ? "Recording..." : "Confirm Rejection"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Suggest Idea Modal ──────────────────────────────────── */}
      <Dialog open={showIdeaModal} onOpenChange={setShowIdeaModal}>
        <DialogContent className="max-w-lg w-[92vw] sm:w-full max-h-[85vh] overflow-y-auto p-4 sm:p-6 overflow-x-hidden min-w-0">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary shrink-0" />
              Suggest New Content Idea
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitIdea} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Idea Title *</Label>
              <Input
                placeholder="e.g., Independence Day offer, Customer spotlight, Behind the scenes Reel..."
                value={ideaForm.title}
                onChange={(e) => setIdeaForm((f) => ({ ...f, title: e.target.value }))}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Target Platform</Label>
                <Select
                  value={ideaForm.platform}
                  onValueChange={(val) => setIdeaForm((f) => ({ ...f, platform: val }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INSTAGRAM">Instagram</SelectItem>
                    <SelectItem value="FACEBOOK">Facebook</SelectItem>
                    <SelectItem value="LINKEDIN">LinkedIn</SelectItem>
                    <SelectItem value="TIKTOK">TikTok</SelectItem>
                    <SelectItem value="YOUTUBE">YouTube</SelectItem>
                    <SelectItem value="TWITTER">X (Twitter)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Content Type</Label>
                <Select
                  value={ideaForm.contentType}
                  onValueChange={(val) => setIdeaForm((f) => ({ ...f, contentType: val }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="POST">Post / Photo</SelectItem>
                    <SelectItem value="REEL">Reel / Short Video</SelectItem>
                    <SelectItem value="CAROUSEL">Carousel</SelectItem>
                    <SelectItem value="STORY">Story</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Description / Concept Details</Label>
              <Textarea
                placeholder="Describe your vision, campaign goal, key messages, or product features to highlight..."
                rows={4}
                value={ideaForm.description}
                onChange={(e) => setIdeaForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="ghost" onClick={() => setShowIdeaModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingIdea} className="gap-1.5">
                <Send className="h-4 w-4" />
                {isSubmittingIdea ? "Submitting..." : "Submit Idea"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
