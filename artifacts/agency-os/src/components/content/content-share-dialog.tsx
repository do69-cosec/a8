import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Share2, Plus, Link2, Copy, Check, RefreshCw, Power, ExternalLink, Trash2 } from "lucide-react";
import { buildShareUrl } from "./content-constants";

interface ContentShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeClientId: string;
  activeClientName: string;
  existingShares: any[] | undefined;
  shareMutation: any;
  refetchShares: () => void;
}

export function ContentShareDialog({
  open,
  onOpenChange,
  activeClientId,
  activeClientName,
  existingShares,
  shareMutation,
  refetchShares,
}: ContentShareDialogProps) {
  const [shareFormLabel, setShareFormLabel] = useState("");
  const [shareFormExpiry, setShareFormExpiry] = useState("");
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [isRegeneratingShareId, setIsRegeneratingShareId] = useState<string | null>(null);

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
      refetchShares();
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
      refetchShares();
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
      refetchShares();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete share link");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleToggleRevokeShare(share.id, isRevoked)}
                        className={cn("h-8 px-2 text-xs gap-1", isRevoked ? "text-emerald-600" : "text-amber-600")}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {isRevoked ? "Enable" : "Revoke"}
                      </Button>

                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8 px-2 text-xs text-primary")}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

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
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
