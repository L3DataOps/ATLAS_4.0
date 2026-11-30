import { Link } from "react-router-dom";
import { useXlvAuth } from "../../auth/XlvAuthContext";
import "./XlvDashboard.css";

export default function XlvDashboard() {
  const { user } = useXlvAuth();

  const actions = [
    {
      title: "Add",
      description: "Add a new record.",
      /*Dev path for development purposes*/
      path: "/xlv//dev/add",
      icon: "＋",
    },
    {
      title: "Remove",
      description: "Remove an existing record.",
      /*Dev path for development purposes*/
      path: "/xlv//dev/remove",
      icon: "−",
    },
    {
      title: "Move",
      description: "Move an existing record.",
      /*Dev path for development purposes*/
      path: "/xlv//dev/move",
      icon: "↔",
    },
  ];

  return (
    <div className="xlv-dashboard">
      <header className="xlv-dash-header">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back, {user?.name || user?.username || "User"}</p>
        </div>
      </header>

      <section className="xlv-actions-section">
        <h2>Select an operation</h2>

        <div className="xlv-actions-grid">
          {actions.map((action) => (
            <Link
              key={action.title}
              to={action.path}
              className="xlv-action-card"
            >
              <span className="xlv-action-icon">{action.icon}</span>

              <h3>{action.title}</h3>

              <p>{action.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
