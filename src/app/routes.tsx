import { createBrowserRouter } from "react-router";
import { Dashboard } from "./pages/Dashboard";
import { Configuration } from "./pages/Configuration";
import { TimeSettings } from "./pages/TimeSettings";
import { GenerateTimetable } from "./pages/GenerateTimetable";
import { ViewTimetable } from "./pages/ViewTimetable";
import { Login } from "./pages/Login";
import { ProtectedRoute } from "./components/ProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      { index: true, Component: Configuration },
      { path: "time-settings", Component: TimeSettings },
      { path: "generate", Component: GenerateTimetable },
      { path: "view", Component: ViewTimetable },
    ],
  },
]);