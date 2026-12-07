import { useEffect, useState } from "react";
import CasePdfExport from "./CasePdfExport";
import { buildCasePdfBlob } from "./casePdfutils"; // filename must match this casing exactly
import { useAuth } from "../../../../context/AuthContext";
import emailResetIcon from "../../../../images/circular.png";
import "./Tabs.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Parses raw input (supports pasting "a@x.com, b@y.com; c@z.com")
const addToList = (list, raw) => {
  const parts = raw
    .split(/[,;\s]+/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  const next = [...list];
  for (const email of parts) {
    if (!EMAIL_REGEX.test(email)) {
      return { list, error: `"${email}" is not a valid email address.` };
    }
    if (!next.includes(email)) next.push(email);
  }
  return { list: next, error: "" };
};

const Email = ({ caseItem, onSave, onSendEmail }) => {
  const { user } = useAuth();

  // Distribution list (changes are saved automatically via onSave)
  const [emails, setEmails] = useState(caseItem?.distributionList || []);
  const [newEmail, setNewEmail] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Email modal
  const [modalView, setModalView] = useState(null); // null | "choose" | "compose"
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendStatus, setSendStatus] = useState({ type: "", text: "" });

  // Ephemeral recipients for the "Write a Message" email only (never saved)
  const [composeRecipients, setComposeRecipients] = useState([]);
  const [composeInput, setComposeInput] = useState("");
  const [composeError, setComposeError] = useState("");

  // Sync from the server copy only when the CONTENTS change
  const serverListKey = JSON.stringify(caseItem?.distributionList || []);
  useEffect(() => {
    setEmails(caseItem?.distributionList || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverListKey]);

  const closeModalForce = () => {
    setModalView(null);
    setMessage("");
    setSendStatus({ type: "", text: "" });
    setComposeRecipients([]);
    setComposeInput("");
    setComposeError("");
  };

  const closeModal = () => {
    if (!sending) closeModalForce();
  };

  // Close modal with Escape
  useEffect(() => {
    if (!modalView) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !sending) closeModalForce();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalView, sending]);

  // ---------- Distribution list (auto-saved) ----------

  // Optimistically updates the UI, saves, and rolls back if the save fails
  const persistList = async (nextList) => {
    if (!onSave) return;
    const previousList = emails;

    setEmails(nextList);
    setError("");

    try {
      setSaving(true);
      await onSave(nextList);
    } catch (err) {
      console.error("Distribution list save error:", err);
      setEmails(previousList);
      setError("Failed to update distribution list. Your change was undone.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddEmail = () => {
    if (saving) return;

    const email = newEmail.trim().toLowerCase();
    if (!email) return;

    if (!EMAIL_REGEX.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (emails.some((item) => item.toLowerCase() === email)) {
      setError("This email is already in the distribution list.");
      return;
    }

    setNewEmail("");
    persistList([...emails, email]);
  };

  const handleRemoveEmail = (emailToRemove) => {
    if (saving) return;
    persistList(emails.filter((email) => email !== emailToRemove));
  };

  // Reset to the equipment's default emails (also auto-saved)
  const handleResetEmails = () => {
    if (saving) return;

    const equipmentEmails = caseItem?.equipment?.email || [];
    const resetList = [
      ...new Set(
        equipmentEmails
          .map((email) => String(email).trim().toLowerCase())
          .filter((email) => EMAIL_REGEX.test(email)),
      ),
    ];

    setNewEmail("");
    persistList(resetList);
  };

  // ---------- Ephemeral compose recipients ----------

  // Copy the saved list into a per-email list
  const openCompose = () => {
    setComposeRecipients([...emails]);
    setComposeInput("");
    setComposeError("");
    setModalView("compose");
  };

  const handleAddComposeRecipient = () => {
    if (!composeInput.trim()) return;
    const result = addToList(composeRecipients, composeInput);
    setComposeError(result.error);
    if (!result.error) {
      setComposeRecipients(result.list);
      setComposeInput("");
    }
  };

  const handleRemoveComposeRecipient = (email) => {
    setComposeRecipients((prev) => prev.filter((e) => e !== email));
    setComposeError("");
  };

  // ---------- Sending ----------

  // mode: "system" (saved list, no-reply) | "user" (ephemeral recipients)
  const handleSend = async (mode) => {
    if (!onSendEmail || sending) return;

    let recipients;
    if (mode === "user") {
      // Include anything typed but not yet added
      let list = composeRecipients;
      if (composeInput.trim()) {
        const result = addToList(list, composeInput);
        if (result.error) {
          setComposeError(result.error);
          return;
        }
        list = result.list;
      }
      if (list.length === 0) {
        setComposeError("Add at least one recipient.");
        return;
      }
      recipients = list;
    }

    try {
      setSending(true);
      setSendStatus({ type: "", text: "" });

      const pdfBlob = await buildCasePdfBlob(caseItem);
      await onSendEmail({ mode, message, pdfBlob, recipients });

      setSendStatus({ type: "success", text: "Email sent." });
      setTimeout(closeModalForce, 1200);
    } catch (err) {
      console.error("Send email error:", err);
      setSendStatus({
        type: "error",
        text: err.message || "Failed to send email.",
      });
    } finally {
      setSending(false);
    }
  };

  const recipientCount =
    modalView === "compose" ? composeRecipients.length : emails.length;

  return (
    <div className="distribution-list-container">
      <div className="distribution-list-header">
        <div>
          <h3>Distribution List</h3>
          <span>
            {emails.length} email addresses{saving ? " · Saving..." : ""}
          </span>
        </div>

        <CasePdfExport caseItem={caseItem} />
      </div>

      {/* ADD EMAIL */}
      <div className="distribution-list-input">
        <input
          type="email"
          placeholder="Enter email address..."
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddEmail();
            }
          }}
          disabled={saving}
        />
        <button type="button" onClick={handleAddEmail} disabled={saving}>
          <span>+</span> Add
        </button>
      </div>

      {error && <p className="distribution-list-error">{error}</p>}

      {/* EMAIL LIST */}
      <div className="distribution-list-emails">
        {emails.length > 0 ? (
          emails.map((email) => (
            <div className="distribution-email" key={email}>
              <div className="distribution-email-info">
                <span className="distribution-email-icon">✉</span>
                <span>{email}</span>
              </div>
              <button
                type="button"
                className="distribution-email-remove"
                onClick={() => handleRemoveEmail(email)}
                disabled={saving}
                title="Remove email"
              >
                ×
              </button>
            </div>
          ))
        ) : (
          <p className="distribution-list-empty">No email addresses added.</p>
        )}
      </div>

      {/* FOOTER */}
      <div className="distribution-list-footer">
        <button
          type="button"
          onClick={handleResetEmails}
          disabled={saving}
          className="distribution-reset-button"
          title="Reset to equipment default emails"
        >
          <img
            src={emailResetIcon}
            alt="Reset"
            className="distribution-reset-icon"
          />
        </button>

        <button
          type="button"
          className="distribution-save-button"
          onClick={() => setModalView("choose")}
          disabled={emails.length === 0 || saving}
        >
          Email
        </button>
      </div>

      {/* EMAIL MODAL */}
      {modalView && (
        <div className="email-modal-overlay" onClick={closeModal}>
          <div
            className="email-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="email-modal-header">
              <h3>
                {modalView === "choose"
                  ? "Email Distribution List"
                  : "Compose Email"}
              </h3>
              <button
                type="button"
                className="email-modal-close"
                onClick={closeModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <p className="email-modal-subtitle">
              {recipientCount} recipient{recipientCount === 1 ? "" : "s"} · PDF
              attached
            </p>

            {modalView === "choose" && (
              <div className="email-modal-actions">
                <button
                  type="button"
                  onClick={() => handleSend("system")}
                  disabled={sending}
                >
                  {sending
                    ? "Sending..."
                    : "Email to Distribution List (no-reply@atlas-tickets.com)"}
                </button>
                <button type="button" onClick={openCompose} disabled={sending}>
                  Write a Message {`(${user?.email || "your email"})`}
                </button>
              </div>
            )}

            {modalView === "compose" && (
              <>
                <label className="email-modal-label">
                  To (this email only)
                </label>
                <div className="email-chips">
                  {composeRecipients.map((email) => (
                    <span className="email-chip" key={email}>
                      {email}
                      <button
                        type="button"
                        onClick={() => handleRemoveComposeRecipient(email)}
                        disabled={sending}
                        aria-label={`Remove ${email}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {composeRecipients.length === 0 && (
                    <span className="email-chips-empty">No recipients</span>
                  )}
                </div>

                <div className="email-modal-recipient-input">
                  <input
                    type="text"
                    placeholder="Add another email address..."
                    value={composeInput}
                    onChange={(e) => setComposeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "," || e.key === ";") {
                        e.preventDefault();
                        handleAddComposeRecipient();
                      }
                    }}
                    disabled={sending}
                  />
                  <button
                    type="button"
                    onClick={handleAddComposeRecipient}
                    disabled={sending}
                  >
                    Add
                  </button>
                </div>

                {composeError && (
                  <p className="email-modal-status error">{composeError}</p>
                )}

                <label className="email-modal-label">Message</label>
                <textarea
                  className="email-modal-textarea"
                  placeholder="Type your message..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={6}
                  maxLength={5000}
                  disabled={sending}
                />
                <div className="email-modal-actions">
                  <button
                    type="button"
                    onClick={() => handleSend("user")}
                    disabled={sending}
                  >
                    {sending ? "Sending..." : "Send"}
                  </button>
                  <button
                    type="button"
                    className="email-modal-secondary"
                    onClick={() => setModalView("choose")}
                    disabled={sending}
                  >
                    Back
                  </button>
                </div>
              </>
            )}

            {sendStatus.text && (
              <p className={`email-modal-status ${sendStatus.type}`}>
                {sendStatus.text}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Email;
