import { useAuth } from "@/App";
import { AdminTasksView } from "@/components/tasks/admin-tasks-view";
import { EmployeeTasksView } from "@/components/tasks/employee-tasks-view";

export const TaskApprovalStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  MODIFIED: "MODIFIED",
} as const;

export default function TasksPage() {
  const { user } = useAuth();
  const isAdmin = user?.systemRole === "SUPER_ADMIN";

  if (isAdmin) {
    return <AdminTasksView />;
  }

  return <EmployeeTasksView />;
}
