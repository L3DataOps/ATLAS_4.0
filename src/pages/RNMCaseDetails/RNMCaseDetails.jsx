import { useEffect, useState, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { useParams } from "react-router-dom";
import { CaseProvider, useCase } from "../../context/CaseContext";

import "./RNMCaseDetails.css";

import flagIcon from "../../images/flag.png";
import redFlagIcon from "../../images/red-flag.png";

import TimeTile from "./components/TimeTile";
import InitialDesc from "./components/InitialDesc";
import ActivityNoteSection from "./components/ActivityNoteSection";
import TabCard from "./TabCardSection/TabCard";
import Timecard from "./components/Timecard";
import TechCard from "./components/TechCard";

const API_URL = import.meta.env.VITE_API;
const POLL_INTERVAL_MS = 1000;

// =========================
// OUTER COMPONENT
// =========================

const CaseDetails = () => {
  const { id } = useParams();

  const [initialCase, setInitialCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const fetchCase = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/rnm/case/${id}`);

        if (!response.ok) {
          throw new Error("Failed to fetch case.");
        }

        const data = await response.json();

        if (!cancelled) {
          setInitialCase(data);
        }
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setError(err.message || "Unable to load case.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchCase();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="rnm-loading">
        <div className="rnm-loading-spinner"></div>
        <p>Loading case details...</p>
      </div>
    );
  }

  if (!initialCase) {
    return (
      <div className="rnm-error">
        <h2>Case not found</h2>
        <p>{error || "This case could not be located."}</p>
      </div>
    );
  }

  return (
    <CaseProvider initialCase={initialCase}>
      <CaseDetailsContent />
    </CaseProvider>
  );
};

const handleExportPDF = () => {
  window.print();
};

// =========================
// INNER COMPONENT
// =========================

const CaseDetailsContent = () => {
  const { token, user } = useAuth();
  const { caseItem, setCaseItem } = useCase();
  console.log(caseItem);

  const [category, setCategory] = useState(caseItem.category || "");
  const [togglingFlag, setTogglingFlag] = useState(false);
  const [reopening, setReopening] = useState(false);

  const caseItemRef = useRef(caseItem);

  // Keep current case available to polling
  useEffect(() => {
    caseItemRef.current = caseItem;
  }, [caseItem]);

  useEffect(() => {
    setCategory(caseItem.category || "");
  }, [caseItem.category]);

  // =========================
  // CASE POLLING
  // =========================

  useEffect(() => {
    const id = caseItem._id;

    if (!id) return;

    const intervalId = setInterval(async () => {
      try {
        const response = await fetch(`${API_URL}/rnm/case/${id}`);

        if (!response.ok) {
          throw new Error("Failed to refresh case.");
        }

        const freshCase = await response.json();

        setCaseItem((prev) => {
          const changed = JSON.stringify(prev) !== JSON.stringify(freshCase);

          return changed ? freshCase : prev;
        });
      } catch (err) {
        console.error("CASE POLL ERROR:", err);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [caseItem._id, setCaseItem]);

  // =========================
  // CATEGORY
  // =========================

  const categories = [
    "Critical",
    "Major",
    "Minor",
    "Network",
    "Maintenance",
    "Site Access",
  ];

  const handleCategoryChange = async (e) => {
    const newCategory = e.target.value;
    const previousCategory = category;

    setCategory(newCategory);

    try {
      const response = await fetch(`${API_URL}/rnm/case/${caseItem._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ category: newCategory }),
      });

      if (!response.ok) {
        throw new Error("Failed to update category");
      }

      const updatedCase = await response.json();
      setCaseItem(updatedCase);
    } catch (err) {
      console.error(err);
      setCategory(previousCategory);
    }
  };

  // =========================
  // FLAG
  // =========================

  const isFlaggedByMe = (caseItem.flaggedUsers || []).some(
    (uid) => String(uid) === String(user?.id),
  );

  const handleToggleFlag = async () => {
    if (!user?.id || togglingFlag) return;

    const currentFlags = caseItem.flaggedUsers || [];

    const updatedFlags = isFlaggedByMe
      ? currentFlags.filter((uid) => String(uid) !== String(user.id))
      : [...currentFlags, user.id];

    setCaseItem((prev) => ({
      ...prev,
      flaggedUsers: updatedFlags,
    }));

    setTogglingFlag(true);

    try {
      const response = await fetch(`${API_URL}/rnm/case/${caseItem._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ flaggedUsers: updatedFlags }),
      });

      if (!response.ok) {
        throw new Error("Failed to update flag");
      }

      const updatedCase = await response.json();
      setCaseItem(updatedCase);
    } catch (err) {
      console.error("FLAG TOGGLE ERROR:", err);

      setCaseItem((prev) => ({
        ...prev,
        flaggedUsers: currentFlags,
      }));
    } finally {
      setTogglingFlag(false);
    }
  };

  // =========================
  // REOPEN
  // =========================

  const handleReopenCase = async () => {
    if (!caseItem?._id || reopening) return;

    const confirmed = window.confirm(
      "Are you sure you want to reopen this case?",
    );
    if (!confirmed) return;

    try {
      setReopening(true);

      const response = await fetch(
        `${API_URL}/rnm/case/${caseItem._id}/reopen`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to reopen case.");
      }

      setCaseItem(await response.json());
    } catch (err) {
      console.error("REOPEN ERROR:", err);
      alert(err.message || "Failed to reopen case.");
    } finally {
      setReopening(false);
    }
  };

  // =========================
  // DATE FORMAT
  // =========================

  const formatDateTime = (iso) => {
    if (!iso) return "N/A";

    const d = new Date(iso);

    if (Number.isNaN(d.getTime())) return "N/A";

    const date = `${d.getMonth() + 1}/${d.getDate()}/${String(
      d.getFullYear(),
    ).slice(2)}`;

    const time = `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes(),
    ).padStart(2, "0")}`;

    return `${date} ${time}`;
  };

  // =========================
  // RENDER
  // =========================
  const isClosed =
    caseItem.caseIsOpened === false || caseItem.status === "Closed";

  return (
    <div
      className={`rnm-case-details-page ${isClosed ? "rnm-case-closed" : ""}`}
    >
      {/* =========================
          CLOSED BANNER + REOPEN
      ========================= */}

      {isClosed && (
        <div className="rnm-closed-banner">
          <span>
            This case is closed
            {caseItem.completedAt &&
              ` on ${formatDateTime(caseItem.completedAt)}`}
          </span>

          <button
            type="button"
            className="rnm-reopen-button"
            onClick={handleReopenCase}
            disabled={reopening}
          >
            {reopening ? "Reopening..." : "Reopen Case"}
          </button>
        </div>
      )}

      {/* =========================
          TOP SECTION
      ========================= */}

      <div className="rnm-container">
        {/* LEFT: CASE INFORMATION */}

        <aside className="rnm-title-card">
          <div className="rnm-title-head">
            <div className="rnm-case-heading">
              <span className="rnm-overline">CASE DETAILS</span>

              <h3>
                {caseItem.equipment?.caseType || "Remote"}:{" "}
                {caseItem.caseNumber}
              </h3>
            </div>

            <button
              type="button"
              className="rnm-flag-button"
              onClick={handleToggleFlag}
              disabled={togglingFlag}
              title={isFlaggedByMe ? "Remove flag" : "Flag case"}
              aria-label={isFlaggedByMe ? "Unflag case" : "Flag case"}
            >
              <img src={isFlaggedByMe ? redFlagIcon : flagIcon} alt="" />
            </button>
          </div>

          <div className="rnm-title-subhead">
            <div className="rnm-site-info">
              <h4>{caseItem.site?.siteName || "Unknown Site"}</h4>

              <p>{caseItem.customer?.customerName || "Unknown Customer"}</p>
            </div>

            <select
              value={category}
              onChange={handleCategoryChange}
              aria-label="Case category"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="rnm-border" />

          {/* TIME INFORMATION */}

          <div className="rnm-time-section">
            <TimeTile
              label="Created"
              time={formatDateTime(caseItem.createdAt)}
            />

            <TimeTile
              label="Enroute"
              time={formatDateTime(caseItem.techEnroute)}
            />

            <TimeTile
              label="Onsite"
              time={formatDateTime(caseItem.techOnsite)}
            />

            <TimeTile
              label="Completed"
              time={formatDateTime(caseItem.completedAt)}
            />
          </div>

          <div className="rnm-border" />

          {/* ASSIGNED TECHNICIANS */}

          <div className="tech-names">
            <TechCard />
          </div>

          <div className="rnm-border" />

          {/* CURRENT STATUS */}

          <div className="rnm-status-section">
            <span className="rnm-overline">CURRENT STATUS</span>

            <div
              className={`rnm-case-status-detail ${caseItem.status
                ?.toLowerCase()
                .replace(/\s+/g, "-")}`}
            >
              <p>{caseItem.status || "Unknown"}</p>
            </div>
          </div>
        </aside>

        {/* RIGHT: DESCRIPTION AND INFORMATION */}

        <main className="rnm-sub-container">
          <InitialDesc
            caseItem={caseItem}
            description={caseItem.description}
            tags={caseItem.tags}
            time={formatDateTime(caseItem.createdAt)}
            casecategory={caseItem.category}
          />

          {/* DISPATCH AND EQUIPMENT */}

          <div className="rnm-across">
            <div className="rnm-eq-info-card">
              <TabCard caseItem={caseItem} setCaseItem={setCaseItem} />
            </div>
          </div>
        </main>
      </div>

      {/* =========================
          ACTIVITY AND TABS
      ========================= */}

      <section className="rnm-across-mod">
        <div className="rnm-activity-section">
          <ActivityNoteSection caseItem={caseItem} setCaseItem={setCaseItem} />
        </div>
      </section>

      {/* =========================
          TIME AND DQC
      ========================= */}

      <section className="rnm-across rnm-metrics-row">
        <div className="rnm-timecard-section">
          <Timecard />
        </div>
      </section>
    </div>
  );
};

export default CaseDetails;
