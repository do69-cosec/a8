import { Router } from "express";
import { db } from "@workspace/db";
import { projectsTable, subprojectsTable, clientsTable, usersTable, notifications } from "@workspace/db/schema";
import { eq, aliasedTable } from "drizzle-orm";
import { asyncHandler } from "../lib/asyncHandler";
import { createError } from "../middleware/errorHandler";
import { sanitizeAndValidate } from "../lib/validation";
import { requirePermission } from "../middleware/auth";
import { NotificationService } from "../services/notificationService";

const router = Router();

const assignedUserTable = aliasedTable(usersTable, "assignedUser");

function sanitizeProject(body: any, isUpdate = false) {
  const {
    id,
    createdAt,
    updatedAt,
    createdBy,
    updatedBy,
    deletedAt,
    clientName,
    assignedEmployeeName,
    taskCount,
    completedTaskCount,
    ...rest
  } = body || {};

  if (!isUpdate && (!rest.name || typeof rest.name !== "string" || rest.name.trim() === "")) {
    throw createError("Project name is required", 400, undefined, "name");
  }
  if (isUpdate && rest.name !== undefined) {
    if (typeof rest.name !== "string" || rest.name.trim() === "") {
      throw createError("Project name cannot be empty", 400, undefined, "name");
    }
  }

  if (rest.endDate && !rest.dueDate) {
    rest.dueDate = rest.endDate;
  }

  return sanitizeAndValidate(rest, {
    uuids: ["clientId", "assignedTo"],
    dates: ["startDate", "dueDate", "endDate", "assignmentActionAt"],
    enums: {
      status: ["NOT_STARTED", "PLANNING", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETED", "ON_HOLD", "CANCELLED"],
      priority: ["LOW", "MEDIUM", "HIGH", "URGENT"],
      assignmentStatus: ["PENDING", "ACCEPTED", "REJECTED", "pending", "accepted", "rejected"],
    },
  });
}

router.get("/", requirePermission("projects.view"), asyncHandler(async (req, res) => {
  const rows = await db
    .select({
      id: projectsTable.id,
      name: projectsTable.name,
      status: projectsTable.status,
      priority: projectsTable.priority,
      clientId: projectsTable.clientId,
      clientName: clientsTable.companyName,
      startDate: projectsTable.startDate,
      dueDate: projectsTable.dueDate,
      description: projectsTable.description,
      createdBy: projectsTable.createdBy,
      assignedTo: projectsTable.assignedTo,
      assignedEmployeeName: assignedUserTable.name,
      assignmentStatus: projectsTable.assignmentStatus,
      assignmentDescription: projectsTable.assignmentDescription,
      rejectionReason: projectsTable.rejectionReason,
      assignmentActionAt: projectsTable.assignmentActionAt,
    })
    .from(projectsTable)
    .leftJoin(clientsTable, eq(projectsTable.clientId, clientsTable.id))
    .leftJoin(assignedUserTable, eq(projectsTable.assignedTo, assignedUserTable.id));
  return res.json(rows);
}));

router.post("/", requirePermission("projects.create"), asyncHandler(async (req, res) => {
  const { id: _id, createdAt: _ts, ...body } = req.body;
  const sanitized = sanitizeProject(body, false);

  if (sanitized.assignedTo && !sanitized.assignmentStatus) {
    sanitized.assignmentStatus = "PENDING";
  }

  const requesterId = (req as any).userId;
  const [row] = await db.insert(projectsTable).values({ ...sanitized, createdBy: requesterId }).returning();

  if (row) {
    try {
      const [creator] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, requesterId));
      const creatorName = creator?.name || "A user";

      // 1. Notify assigned user if assignedTo is set and different from creator
      if (row.assignedTo && row.assignedTo !== requesterId) {
        await NotificationService.createNotification({
          userId: row.assignedTo,
          title: "📁 New Project Assigned",
          message: `${creatorName} assigned you to the project "${row.name}".`,
          type: "PROJECT",
          priority: (row.priority as any) || "HIGH",
          referenceId: row.id,
          referenceType: "PROJECT",
          createdBy: requesterId,
          action: "PROJECT_ASSIGNED",
          actionUrl: `/projects/${row.id}`,
        });
      }

      // 2. Notify Admins and Managers about project creation
      await NotificationService.notifyAdminsAndManagers({
        title: "📁 New Project Created",
        message: `${creatorName} created project "${row.name}".`,
        type: "PROJECT",
        priority: (row.priority as any) || "MEDIUM",
        referenceId: row.id,
        referenceType: "PROJECT",
        createdBy: requesterId,
        action: "PROJECT_CREATED",
        actionUrl: `/projects/${row.id}`,
      });
    } catch (e) {
      console.warn("Failed to create project creation notification:", e);
    }
  }

  return res.status(201).json(row);
}));

router.get("/:id", requirePermission("projects.view"), asyncHandler(async (req, res) => {
  const [row] = await db
    .select({
      id: projectsTable.id,
      name: projectsTable.name,
      status: projectsTable.status,
      priority: projectsTable.priority,
      clientId: projectsTable.clientId,
      clientName: clientsTable.companyName,
      startDate: projectsTable.startDate,
      dueDate: projectsTable.dueDate,
      description: projectsTable.description,
      createdBy: projectsTable.createdBy,
      assignedTo: projectsTable.assignedTo,
      assignedEmployeeName: assignedUserTable.name,
      assignmentStatus: projectsTable.assignmentStatus,
      assignmentDescription: projectsTable.assignmentDescription,
      rejectionReason: projectsTable.rejectionReason,
      assignmentActionAt: projectsTable.assignmentActionAt,
    })
    .from(projectsTable)
    .leftJoin(clientsTable, eq(projectsTable.clientId, clientsTable.id))
    .leftJoin(assignedUserTable, eq(projectsTable.assignedTo, assignedUserTable.id))
    .where(eq(projectsTable.id, (req.params.id as string)));
  if (!row) throw createError("Not found", 404);
  return res.json(row);
}));

router.patch("/:id", requirePermission("projects.edit"), asyncHandler(async (req, res) => {
  const { id: _id, createdAt: _ts, ...body } = req.body;
  const sanitized = sanitizeProject(body, true);

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, req.params.id as string));
  if (!project) throw createError("Not found", 404);

  const requesterId = (req as any).userId;
  const requesterRole = (req as any).userRole;

  if (requesterRole === "EMPLOYEE" && project.createdBy !== requesterId && project.assignedTo !== requesterId) {
    // Check if assigned any tasks in this project
    const { tasksTable } = await import("@workspace/db/schema");
    const { and } = await import("drizzle-orm");
    const tasks = await db
      .select()
      .from(tasksTable)
      .where(and(eq(tasksTable.projectId, req.params.id as string), eq(tasksTable.assigneeId, requesterId)));
    if (tasks.length === 0) {
      throw createError("Forbidden: You can only edit projects you created or are assigned to", 403);
    }
  }

  // Handle assignment status normalization & mandatory rejection reason validation
  if (sanitized.assignmentStatus) {
    const upperStatus = String(sanitized.assignmentStatus).toUpperCase();
    sanitized.assignmentStatus = upperStatus;
    
    if (upperStatus === "REJECTED") {
      const reason = sanitized.rejectionReason || body.rejectionReason;
      if (!reason || typeof reason !== "string" || reason.trim() === "") {
        throw createError("Rejection reason is mandatory", 400, undefined, "rejectionReason");
      }
      sanitized.rejectionReason = reason.trim();
    }
    sanitized.assignmentActionAt = new Date();
  }

  // If assignedTo is newly set or changed by Admin, set status to PENDING
  if (sanitized.assignedTo !== undefined && sanitized.assignedTo !== project.assignedTo) {
    if (sanitized.assignedTo) {
      sanitized.assignmentStatus = "PENDING";
      sanitized.rejectionReason = null;
      sanitized.assignmentActionAt = new Date();
    }
  }

  const [row] = await db
    .update(projectsTable)
    .set({ ...sanitized, updatedBy: requesterId, updatedAt: new Date() })
    .where(eq(projectsTable.id, (req.params.id as string)))
    .returning();

  if (!row) throw createError("Not found", 404);

  // Handle notifications
  try {
    const [updater] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, requesterId));
    const updaterName = updater?.name || "A user";

    // 1. If assignedTo changed or newly set
    if (sanitized.assignedTo !== undefined && sanitized.assignedTo !== project.assignedTo) {
      if (sanitized.assignedTo && sanitized.assignedTo !== requesterId) {
        await NotificationService.createNotification({
          userId: sanitized.assignedTo,
          title: "📁 Project Assigned",
          message: `${updaterName} assigned you to the project "${row.name}".`,
          type: "PROJECT",
          priority: "HIGH",
          referenceId: row.id,
          referenceType: "PROJECT",
          createdBy: requesterId,
          action: "PROJECT_ASSIGNED",
          actionUrl: `/projects/${row.id}`,
        });
      }

      const [assignedEmp] = sanitized.assignedTo
        ? await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, sanitized.assignedTo))
        : [null];
      const assignedEmpName = assignedEmp?.name || "an employee";

      await NotificationService.notifyAdminsAndManagers({
        title: "📁 Project Assigned",
        message: sanitized.assignedTo
          ? `${updaterName} assigned ${assignedEmpName} to the project "${row.name}".`
          : `${updaterName} unassigned the project "${row.name}".`,
        type: "PROJECT",
        priority: "MEDIUM",
        referenceId: row.id,
        referenceType: "PROJECT",
        createdBy: requesterId,
        action: "PROJECT_ASSIGNED",
        actionUrl: `/projects/${row.id}`,
      });
    }

    // 2. If employee accepted or rejected
    if (sanitized.assignmentStatus && (sanitized.assignmentStatus === "ACCEPTED" || sanitized.assignmentStatus === "REJECTED")) {
      const isAccepted = sanitized.assignmentStatus === "ACCEPTED";
      const title = isAccepted ? "✅ Project Assignment Accepted" : "❌ Project Assignment Rejected";
      const message = isAccepted
        ? `${updaterName} accepted the project assignment for '${row.name}'.`
        : `${updaterName} rejected project '${row.name}'. Reason: ${sanitized.rejectionReason || "No reason specified"}`;

      await NotificationService.notifyAdminsAndManagers({
        title,
        message,
        type: "PROJECT",
        priority: isAccepted ? "MEDIUM" : "HIGH",
        referenceId: row.id,
        referenceType: "PROJECT",
        createdBy: requesterId,
        action: isAccepted ? "PROJECT_APPROVED" : "PROJECT_REJECTED",
        actionUrl: `/projects/${row.id}`,
      });

      if (project.createdBy && project.createdBy !== requesterId) {
        await NotificationService.createNotification({
          userId: project.createdBy,
          title,
          message,
          type: "PROJECT",
          priority: isAccepted ? "MEDIUM" : "HIGH",
          referenceId: row.id,
          referenceType: "PROJECT",
          createdBy: requesterId,
          action: isAccepted ? "PROJECT_APPROVED" : "PROJECT_REJECTED",
          actionUrl: `/projects/${row.id}`,
        });
      }
    }

    // 3. Status Changed
    if (sanitized.status && sanitized.status !== project.status) {
      let statusTitle = "📝 Project Status Changed";
      let statusMsg = `${updaterName} changed status of project "${row.name}" to ${sanitized.status.replace("_", " ")}.`;
      let statusAction = "PROJECT_STATUS_CHANGED";
      let statusPriority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" = "MEDIUM";

      if (sanitized.status === "UNDER_REVIEW") {
        statusTitle = "⏳ Project Submitted for Review";
        statusMsg = `${updaterName} submitted project "${row.name}" for review.`;
        statusAction = "PROJECT_SUBMITTED";
        statusPriority = "HIGH";
      } else if (sanitized.status === "COMPLETED") {
        statusTitle = "🎉 Project Completed";
        statusMsg = `${updaterName} marked project "${row.name}" as COMPLETED.`;
        statusAction = "PROJECT_COMPLETED";
        statusPriority = "HIGH";
      } else if (
        (project.status === "COMPLETED" || project.status === "CANCELLED" || project.status === "ON_HOLD") &&
        (sanitized.status === "IN_PROGRESS" || sanitized.status === "PLANNING" || sanitized.status === "NOT_STARTED")
      ) {
        statusTitle = "🔄 Project Reopened";
        statusMsg = `${updaterName} reopened project "${row.name}".`;
        statusAction = "PROJECT_REOPENED";
        statusPriority = "HIGH";
      } else if (project.status === "UNDER_REVIEW" && (sanitized.status === "IN_PROGRESS" || sanitized.status === "COMPLETED")) {
        statusTitle = "✅ Project Approved";
        statusMsg = `${updaterName} approved project "${row.name}".`;
        statusAction = "PROJECT_APPROVED";
        statusPriority = "HIGH";
      } else if (project.status === "UNDER_REVIEW" && (sanitized.status === "CANCELLED" || sanitized.status === "ON_HOLD")) {
        statusTitle = "❌ Project Rejected";
        statusMsg = `${updaterName} rejected project "${row.name}".`;
        statusAction = "PROJECT_REJECTED";
        statusPriority = "HIGH";
      }

      await NotificationService.notifyAdminsAndManagers({
        title: statusTitle,
        message: statusMsg,
        type: "PROJECT",
        priority: statusPriority,
        referenceId: row.id,
        referenceType: "PROJECT",
        createdBy: requesterId,
        action: statusAction,
        actionUrl: `/projects/${row.id}`,
      });

      const extraNotify = new Set<string>();
      if (row.assignedTo) extraNotify.add(row.assignedTo);
      if (project.createdBy) extraNotify.add(project.createdBy);
      extraNotify.delete(requesterId);

      for (const targetId of extraNotify) {
        await NotificationService.createNotification({
          userId: targetId,
          title: statusTitle,
          message: statusMsg,
          type: "PROJECT",
          priority: statusPriority,
          referenceId: row.id,
          referenceType: "PROJECT",
          createdBy: requesterId,
          action: statusAction,
          actionUrl: `/projects/${row.id}`,
        });
      }
    } else if (
      (requesterRole === "EMPLOYEE" || (sanitized.dueDate && sanitized.dueDate !== project.dueDate)) &&
      !sanitized.assignmentStatus
    ) {
      // 4. Employee updated project or deadline changed without status change
      const isDeadlineChange = sanitized.dueDate && sanitized.dueDate !== project.dueDate;
      const title = isDeadlineChange ? "⏰ Project Deadline Changed" : "📁 Project Updated";
      const message = isDeadlineChange
        ? `${updaterName} updated deadline for project "${row.name}".`
        : `${updaterName} updated project "${row.name}".`;

      await NotificationService.notifyAdminsAndManagers({
        title,
        message,
        type: "PROJECT",
        priority: "MEDIUM",
        referenceId: row.id,
        referenceType: "PROJECT",
        createdBy: requesterId,
        action: "PROJECT_UPDATED",
        actionUrl: `/projects/${row.id}`,
      });

      if (row.assignedTo && row.assignedTo !== requesterId) {
        await NotificationService.createNotification({
          userId: row.assignedTo,
          title,
          message,
          type: "PROJECT",
          priority: "MEDIUM",
          referenceId: row.id,
          referenceType: "PROJECT",
          createdBy: requesterId,
          action: "PROJECT_UPDATED",
          actionUrl: `/projects/${row.id}`,
        });
      }
    }
  } catch (e) {
    console.warn("Error sending project notification:", e);
  }

  return res.json(row);
}));

router.delete("/:id", requirePermission("projects.delete"), asyncHandler(async (req, res) => {
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, req.params.id as string));
  const requesterId = (req as any).userId;

  await db.delete(projectsTable).where(eq(projectsTable.id, (req.params.id as string)));

  if (project) {
    try {
      const [deleter] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, requesterId));
      const deleterName = deleter?.name || "A user";

      await NotificationService.notifyAdminsAndManagers({
        title: "🗑️ Project Deleted",
        message: `${deleterName} deleted project "${project.name}".`,
        type: "PROJECT",
        priority: "HIGH",
        referenceId: project.id,
        referenceType: "PROJECT",
        createdBy: requesterId,
        action: "PROJECT_UPDATED",
        actionUrl: "/projects",
      });

      if (project.assignedTo && project.assignedTo !== requesterId) {
        await NotificationService.createNotification({
          userId: project.assignedTo,
          title: "🗑️ Project Deleted",
          message: `${deleterName} deleted project "${project.name}".`,
          type: "PROJECT",
          priority: "HIGH",
          referenceId: project.id,
          referenceType: "PROJECT",
          createdBy: requesterId,
          action: "PROJECT_UPDATED",
          actionUrl: "/projects",
        });
      }
    } catch (e) {
      console.warn("Failed to send project deletion notification:", e);
    }
  }

  return res.status(204).send();
}));

// ─── Subprojects API Endpoints ─────────────────────────────────

function sanitizeSubproject(body: any, isUpdate = false) {
  const { id, createdAt, updatedAt, createdBy, updatedBy, ...rest } = body || {};

  if (!isUpdate && (!rest.name || typeof rest.name !== "string" || rest.name.trim() === "")) {
    throw createError("Subproject name is required", 400, undefined, "name");
  }
  if (isUpdate && rest.name !== undefined) {
    if (typeof rest.name !== "string" || rest.name.trim() === "") {
      throw createError("Subproject name cannot be empty", 400, undefined, "name");
    }
  }

  return sanitizeAndValidate(rest, {
    uuids: ["assignedTo"],
    dates: ["startDate", "dueDate"],
    enums: {
      status: ["NOT_STARTED", "PLANNING", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETED", "ON_HOLD", "CANCELLED"],
      priority: ["LOW", "MEDIUM", "HIGH", "URGENT"],
    },
  });
}

// Get subprojects for a project
router.get("/:id/subprojects", requirePermission("projects.view"), asyncHandler(async (req, res) => {
  const projectId = req.params.id as string;
  const subprojects = await db
    .select({
      id: subprojectsTable.id,
      projectId: subprojectsTable.projectId,
      name: subprojectsTable.name,
      status: subprojectsTable.status,
      priority: subprojectsTable.priority,
      description: subprojectsTable.description,
      objective: subprojectsTable.objective,
      requirements: subprojectsTable.requirements,
      deliverables: subprojectsTable.deliverables,
      notes: subprojectsTable.notes,
      startDate: subprojectsTable.startDate,
      dueDate: subprojectsTable.dueDate,
      assignedTo: subprojectsTable.assignedTo,
      assignedEmployeeName: assignedUserTable.name,
      createdAt: subprojectsTable.createdAt,
      updatedAt: subprojectsTable.updatedAt,
      createdBy: subprojectsTable.createdBy,
    })
    .from(subprojectsTable)
    .leftJoin(assignedUserTable, eq(subprojectsTable.assignedTo, assignedUserTable.id))
    .where(eq(subprojectsTable.projectId, projectId));

  return res.json(subprojects);
}));

// Create subproject inside a project
router.post("/:id/subprojects", requirePermission("projects.create"), asyncHandler(async (req, res) => {
  const projectId = req.params.id as string;
  
  // Verify project exists
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  if (!project) throw createError("Parent project not found", 404);

  const { id: _id, createdAt: _ts, ...body } = req.body;
  const sanitized = sanitizeSubproject(body, false);
  const requesterId = (req as any).userId;

  const [row] = await db
    .insert(subprojectsTable)
    .values({ ...sanitized, projectId, createdBy: requesterId })
    .returning();

  return res.status(201).json(row);
}));

// Update subproject
router.patch("/:projectId/subprojects/:subprojectId", requirePermission("projects.edit"), asyncHandler(async (req, res) => {
  const { subprojectId } = req.params;
  const { id: _id, createdAt: _ts, ...body } = req.body;
  const sanitized = sanitizeSubproject(body, true);
  const requesterId = (req as any).userId;

  const [existing] = await db.select().from(subprojectsTable).where(eq(subprojectsTable.id, subprojectId as string));
  if (!existing) throw createError("Subproject not found", 404);

  const [row] = await db
    .update(subprojectsTable)
    .set({ ...sanitized, updatedBy: requesterId, updatedAt: new Date() })
    .where(eq(subprojectsTable.id, subprojectId as string))
    .returning();

  return res.json(row);
}));

// Delete subproject
router.delete("/:projectId/subprojects/:subprojectId", requirePermission("projects.delete"), asyncHandler(async (req, res) => {
  const { subprojectId } = req.params;

  const [existing] = await db.select().from(subprojectsTable).where(eq(subprojectsTable.id, subprojectId as string));
  if (!existing) throw createError("Subproject not found", 404);

  await db.delete(subprojectsTable).where(eq(subprojectsTable.id, subprojectId as string));

  return res.status(204).send();
}));

export default router;
