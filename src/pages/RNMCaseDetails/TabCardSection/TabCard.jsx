import { useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import "./TabCard.css";

import Overview from "./tabs/Overview";
import VPN from "./tabs/VPN";
import Email from "./tabs/Email";
import CaseLogSection from "./tabs/CaseLogSection";

import mainIcon from "../../../images/home.png";
import infoIcon from "../../../images/vpn.png";
import emailIcon from "../../../images/mail.png";
import historyIcon from "../../../images/history.png";

const TabCard = ({ caseItem, setCaseItem }) => {
  const [activeTab, setActiveTab] = useState(0);
  const { token } = useAuth();

  const handleSaveDistributionList = async (distributionList) => {
    const res = await fetch(
      `${import.meta.env.VITE_API}/rnm/case/${caseItem._id}/distribution-list`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ distributionList }),
      },
    );

    if (!res.ok) throw new Error("Failed to save distribution list");

    const updated = await res.json();
    setCaseItem(updated);
  };

  const handleSendEmail = async ({ mode, message, pdfBlob, recipients }) => {
    const formData = new FormData();

    formData.append("mode", mode);
    formData.append("message", message || "");
    formData.append("pdf", pdfBlob, `case-${caseItem.caseNumber}.pdf`);

    // Include ephemeral recipients for compose emails
    if (mode === "user" && recipients) {
      formData.append("recipients", JSON.stringify(recipients));
    }

    const res = await fetch(
      `${import.meta.env.VITE_API}/mail/case/${caseItem._id}/email`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      },
    );

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Failed to send email");
    }

    return await res.json().catch(() => ({}));
  };

  const tabs = [
    {
      name: "Main",
      icon: mainIcon,
      component: <Overview caseItem={caseItem} />,
    },
    {
      name: "VPN Instruction",
      icon: infoIcon,
      component: <VPN caseItem={caseItem} />,
    },
    {
      name: "Email List",
      icon: emailIcon,
      component: (
        <Email
          caseItem={caseItem}
          onSave={handleSaveDistributionList}
          onSendEmail={handleSendEmail}
        />
      ),
    },
    {
      name: "Change Log",
      icon: historyIcon,
      component: <CaseLogSection basePath="/rnm/case" />,
    },
  ];

  return (
    <div className="tab-card">
      <div className="tab-header">
        {tabs.map((tab, index) => (
          <button
            key={tab.name}
            className={`tab-button ${activeTab === index ? "active" : ""}`}
            onClick={() => setActiveTab(index)}
          >
            <img src={tab.icon} alt={tab.name} className="tab-icon" />
          </button>
        ))}
      </div>

      <div className="tab-content">{tabs[activeTab].component}</div>
    </div>
  );
};

export default TabCard;
