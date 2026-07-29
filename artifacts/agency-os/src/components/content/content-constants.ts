import React from "react";
import { Instagram, Youtube, Facebook, Linkedin } from "lucide-react";

export interface ClientRevisionInfo {
  subject?: string;
  category?: string;
  priority?: string;
  description?: string;
  attachmentUrl?: string;
  createdAt?: string;
}

export function parseClientRevision(comments: any[], rejectionNote?: string | null): ClientRevisionInfo | null {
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

export const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  IDEA: { label: "Idea", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  SCRIPTING: { label: "Scripting", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  DESIGNING: { label: "Designing", className: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" },
  IN_REVIEW: { label: "In Review", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  ADMIN_APPROVED: { label: "Approved", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
  SCHEDULED: { label: "Scheduled", className: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300" },
  PUBLISHED: { label: "Published", className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
};

export const FORMAT_OPTIONS = ["VIDEO", "PHOTO", "GRAPHIC", "CAROUSEL", "REEL", "STORY", "ANIMATION", "INFOGRAPHIC"];
export const PLATFORM_OPTIONS = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "LINKEDIN", "TIKTOK", "TWITTER", "PINTEREST"];

export const PLATFORM_ICON: Record<string, React.ReactNode> = {
  INSTAGRAM: React.createElement(Instagram, { className: "h-3.5 w-3.5 text-pink-500" }),
  YOUTUBE: React.createElement(Youtube, { className: "h-3.5 w-3.5 text-red-500" }),
  FACEBOOK: React.createElement(Facebook, { className: "h-3.5 w-3.5 text-blue-500" }),
  LINKEDIN: React.createElement(Linkedin, { className: "h-3.5 w-3.5 text-blue-600" }),
  TIKTOK: React.createElement("span", { className: "h-3.5 w-3.5 text-[10px] font-bold leading-none" }, "TK"),
  TWITTER: React.createElement("span", { className: "h-3.5 w-3.5 text-[10px] font-bold leading-none" }, "𝕏"),
  PINTEREST: React.createElement("span", { className: "h-3.5 w-3.5 text-[10px] font-bold leading-none" }, "P"),
};

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type PostRecord = {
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
  rejectionNote?: string | null;
  customProperties?: { key: string; value: string }[] | null;
  comments?: { id: string; text: string; createdAt: string }[] | null;
  createdAt?: string | null;
};

export type PanelState =
  | { mode: "closed" }
  | { mode: "create"; defaultDate?: string }
  | { mode: "edit"; post: PostRecord };

export function emptyDraft(defaultDate?: string) {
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
    needsRevision: false as boolean | string,
    rejectionNote: "",
    customProperties: [] as { key: string; value: string }[],
    comments: [] as { id: string; text: string; createdAt: string }[],
  };
}

export function buildShareUrl(shareToken: string) {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  return `${window.location.origin}${base}/content-calendar/share/${shareToken}`;
}
