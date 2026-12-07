import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../Sidebar/Sidebar";

import "./Layout.css";

export default function Layout() {
  const location = useLocation();

  const isClosedCases =
    location.pathname === "/closed-cases" ||
    location.pathname === "/rnm-closed-cases";

  return (
    <div className={`app-layout ${isClosedCases ? "closed-cases-layout" : ""}`}>
      <Sidebar />

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
