import { Outlet } from "@tanstack/react-router";

export function AdminLayout() {
  return (
    <div className="flex h-full flex-col">
      {/* Window drag region (no top navigation on admin screens). */}
      <div data-tauri-drag-region className="h-10 shrink-0" />
      <div className="min-h-0 flex-1 overflow-y-auto" data-scroll-container>
        <Outlet />
      </div>
    </div>
  );
}
