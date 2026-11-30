import { Routes, Route } from "react-router-dom";
import { XlvAuthProvider } from "./auth/XlvAuthContext";
import XlvProtectedRoute from "./auth/XlvProtectedRoute";
import XlvLayout from "./XlvLayout";

import XlvLogin from "./pages/Login/Xlvlogin";
import XlvDashboard from "./pages/Dashboard/XlvDashboard";
import XlvAdd from "./pages/Add/XlvAdd";
import XlvRemove from "./pages/Remove/XlvRemove";
import XlvMove from "./pages/Move/XlvMove";

export default function XlvRoutes() {
  return (
    <XlvAuthProvider>
      <Routes>
        <Route path="login" element={<XlvLogin />} />

        {/* TEMPORARY DEVELOPMENT ROUTES */}
        <Route path="dev" element={<XlvLayout />}>
          <Route index element={<XlvDashboard />} />
          <Route path="add" element={<XlvAdd />} />
          <Route path="remove" element={<XlvRemove />} />
          <Route path="move" element={<XlvMove />} />
        </Route>
        {/* END TEMPORARY DEVELOPMENT ROUTES */}

        <Route element={<XlvProtectedRoute />}>
          <Route element={<XlvLayout />}>
            <Route index element={<XlvDashboard />} />
            <Route path="add" element={<XlvAdd />} />
            <Route path="remove" element={<XlvRemove />} />
            <Route path="move" element={<XlvMove />} />
          </Route>
        </Route>
      </Routes>
    </XlvAuthProvider>
  );
}
