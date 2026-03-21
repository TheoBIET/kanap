import { Outlet } from "@tanstack/react-router";

export function AdminLayout() {
  return (
    <div className="h-full overflow-y-auto">
      <Outlet />
    </div>
  );
}
