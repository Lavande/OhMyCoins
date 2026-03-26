import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-cream-100">
      <Sidebar />
      <main className="flex-1 ml-[220px] p-8 animate-fade-in">
        <Outlet />
      </main>
    </div>
  );
}
