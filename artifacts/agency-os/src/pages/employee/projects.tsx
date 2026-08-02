import { useState } from "react";
import { useListProjects, useUpdateProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/common/SearchBar";
import { ProjectSubprojects } from "@/components/projects/subprojects-manager";
import { FolderKanban, Calendar, Clock, CheckCircle2, ArrowRight } from "lucide-react";
import { cn, formatDateOnly } from "@/lib/utils";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  NOT_STARTED: { label: "Not Started", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
  PLANNING: { label: "Planning", className: "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300" },
  IN_PROGRESS: { label: "In Progress", className: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" },
  UNDER_REVIEW: { label: "Under Review", className: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  COMPLETED: { label: "Completed", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  ON_HOLD: { label: "On Hold", className: "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300" },
};

export default function EmployeeProjectsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedProject, setSelectedProject] = useState<any | null>(null);

  const { data: projects, isLoading } = useListProjects();

  // Filter projects assigned to logged-in employee
  const myProjects = (projects ?? []).filter((p: any) =>
    p.assignedTo === user?.id ||
    p.assignedTo === user?.name ||
    (Array.isArray(p.teamMembers) && p.teamMembers.includes(user?.id))
  );

  const isFullAdmin = ["SUPER_ADMIN", "ADMIN", "MANAGER", "ACCOUNT_MANAGER"].includes(user?.systemRole || user?.role);
  const isDelegatedAdmin = Boolean(user?.isDelegatedAdmin);
  const userAllowedModules = Array.isArray(user?.allowedModules) ? user.allowedModules : [];

  const canManageProjects = isFullAdmin || (isDelegatedAdmin && (userAllowedModules.length === 0 || userAllowedModules.includes("projects")));

  const displayProjects = canManageProjects
    ? (projects ?? [])
    : (myProjects.length > 0 ? myProjects : (projects ?? []).filter((p: any) => p.assignedTo === user?.id || p.assignedTo === user?.name));

  const updateProjectMutation = useUpdateProject({
    mutation: {
      onSuccess: () => {
        toast.success("Project updated successfully");
        qc.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      },
      onError: () => toast.error("Failed to update project"),
    },
  });

  const handleUpdateStatus = (newStatus: string) => {
    if (!selectedProject) return;
    updateProjectMutation.mutate({
      id: selectedProject.id,
      data: {
        status: newStatus,
      } as any,
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animated-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold font-heading tracking-tight flex items-center gap-2">
            <FolderKanban className="h-6 w-6 text-primary" /> My Assigned Projects
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track active project scope, milestones, subprojects, and operational progress
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchBar
            placeholder="Search projects…"
            value={search}
            onChange={setSearch}
          />
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}><CardContent className="p-5"><Skeleton className="h-32" /></CardContent></Card>
          ))}
        </div>
      ) : displayProjects.length === 0 ? (
        <div className="text-center py-16 bg-card border border-border rounded-2xl p-8">
          <div className="inline-flex p-4 rounded-2xl bg-muted/60 mb-4">
            <FolderKanban className="h-10 w-10 text-muted-foreground/40" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">No active assigned projects</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            You do not currently have any projects assigned to you.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayProjects.map((p: any) => {
            const statusConfig = STATUS_CONFIG[p.status] || STATUS_CONFIG.IN_PROGRESS;
            return (
              <Card
                key={p.id}
                className="scale-hover border border-border/80 hover:border-primary/50 transition-all cursor-pointer group"
                onClick={() => setSelectedProject(p)}
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-foreground text-sm group-hover:text-primary transition-colors line-clamp-1">
                        {p.name}
                      </h3>
                      {p.clientName && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">Client: {p.clientName}</p>
                      )}
                    </div>
                    <Badge variant="outline" className={cn("text-[10px] uppercase font-semibold shrink-0", statusConfig.className)}>
                      {statusConfig.label}
                    </Badge>
                  </div>

                  {p.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{p.description}</p>
                  )}

                  {/* Progress Bar */}
                  <div className="space-y-1.5 pt-2 border-t border-border/40">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-muted-foreground uppercase">Completion</span>
                      <span className="text-primary">{p.completion || 0}%</span>
                    </div>
                    <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${p.completion || 0}%` }}
                        className="bg-primary h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1 text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" /> Due: {p.dueDate ? formatDateOnly(p.dueDate) : "N/A"}
                    </span>
                    <span className="flex items-center gap-1 text-primary font-medium group-hover:underline">
                      View Work <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Project Detail & Milestones Drawer / Modal */}
      <Dialog open={!!selectedProject} onOpenChange={(open) => !open && setSelectedProject(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedProject && (
            <div className="space-y-5">
              <DialogHeader>
                <div className="flex items-center justify-between">
                  <DialogTitle className="flex items-center gap-2 text-xl font-heading">
                    <FolderKanban className="h-5 w-5 text-primary" /> {selectedProject.name}
                  </DialogTitle>
                  <Badge variant="outline" className={cn("text-xs uppercase font-semibold", (STATUS_CONFIG[selectedProject.status] || STATUS_CONFIG.IN_PROGRESS).className)}>
                    {(STATUS_CONFIG[selectedProject.status] || STATUS_CONFIG.IN_PROGRESS).label}
                  </Badge>
                </div>
              </DialogHeader>

              {selectedProject.description && (
                <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 text-xs text-muted-foreground">
                  {selectedProject.description}
                </div>
              )}

              {/* Subprojects / Milestones Manager component */}
              <div className="pt-2 border-t border-border">
                <h4 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> Subprojects & Milestones
                </h4>
                <ProjectSubprojects projectId={selectedProject.id} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
