// components/CaseLogSection.jsx
import { useEffect, useState } from "react";
import { useCase } from "../../../../context/CaseContext";
import { useAuth } from "../../../../context/AuthContext";

import "./Tabs.css";
const API_URL = import.meta.env.VITE_API;

// basePath: "/case" for regular cases, "/rnm/case" for RNM cases
const CaseLogSection = ({ basePath }) => {
  const { caseItem } = useCase();
  const [logs, setLogs] = useState([]);
  const { token, user } = useAuth();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API_URL}${basePath}/${caseItem._id}/logs`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Failed to load logs");
        const data = await res.json();
        if (!cancelled) setLogs(data);
      } catch (err) {
        console.error("LOG FETCH ERROR:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    basePath,
    caseItem._id,
    caseItem.category,
    caseItem.equipmentId,
    caseItem.caseIsOpened,
    caseItem.caseNotes?.length,
  ]);

  return (
    <div className="rnm-log-section">
      <span className="rnm-overline">CHANGE LOG</span>

      {logs.length === 0 && <p>No changes recorded.</p>}

      {logs.map((log) => (
        <div key={log._id} className="rnm-log-entry">
          <p>{log.message}</p>
          <span>{new Date(log.createdAt).toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
};

export default CaseLogSection;
