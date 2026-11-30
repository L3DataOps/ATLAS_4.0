import { useState } from "react";
import { Outlet } from "react-router-dom";
import { useXlvAuth } from "./auth/XlvAuthContext";
import "./XlvLayout.css";
import notificationIcon from "./images/notificationIcon.png";

export default function XlvLayout() {
  const { user, logout } = useXlvAuth();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const username = user?.name || user?.username || "User";

  // Temporary notification data.
  // Later, we can replace this with data from the XLV API.
  const notifications = [];

  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;

  return (
    <div className="xlv-layout">
      <header className="xlv-topbar">
        <div className="xlv-brand">XLV</div>

        <div className="xlv-topbar-actions">
          {/* Notification button */}
          <div className="xlv-notification-menu">
            <button
              className="xlv-notification-button"
              onClick={() => {
                setNotificationsOpen(!notificationsOpen);
                setDropdownOpen(false);
              }}
              aria-label="Notifications"
            >
              <img
                src={notificationIcon}
                alt="Notifications"
                className="xlv-bell-icon"
              />

              {unreadCount > 0 && (
                <span className="xlv-notification-badge">{unreadCount}</span>
              )}
            </button>

            {notificationsOpen && (
              <div className="xlv-notification-dropdown">
                <div className="xlv-dropdown-header">Notifications</div>

                {notifications.length === 0 ? (
                  <p className="xlv-no-notifications">You're all caught up!</p>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className="xlv-notification-item"
                    >
                      <p>{notification.message}</p>
                      <span>{notification.time}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* User dropdown */}
          <div className="xlv-user-menu">
            <button
              className="xlv-user-button"
              onClick={() => {
                setDropdownOpen(!dropdownOpen);
                setNotificationsOpen(false);
              }}
            >
              <span>{username}</span>
              <span className="xlv-dropdown-arrow">▾</span>
            </button>

            {dropdownOpen && (
              <div className="xlv-dropdown">
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    // Change password functionality will go here
                  }}
                >
                  Change Password
                </button>

                <button onClick={logout} className="xlv-logout-button">
                  Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="xlv-content">
        <Outlet />
      </main>
    </div>
  );
}
