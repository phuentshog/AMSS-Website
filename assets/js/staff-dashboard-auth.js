import { auth, changeTeacherPassword, saveTeacherDisplayName, signOut } from "./firebase-auth.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const controls = document.querySelector("#staff-auth-controls");
const message = document.querySelector("#staff-auth-status");
const failure = document.querySelector("#staff-auth-failure");
const headerName = document.querySelector("#staff-profile-header-name");
const profileTrigger = document.querySelector("#staff-profile-trigger");
const profileMenu = document.querySelector("#staff-profile-menu");
const profileDialog = document.querySelector("#staff-profile-dialog");
const profileForm = document.querySelector("#staff-profile-form");
const profileNameInput = document.querySelector("#staff-profile-name");
const displayName = document.querySelector("#staff-profile-display-name");
const profileEmail = document.querySelector("#staff-profile-email");
const menuEmail = document.querySelector("#staff-profile-menu-email");
const mainContent = document.querySelector("#main-content");
const passwordSection = document.querySelector("#staff-password-section");
const passwordForm = document.querySelector("#dashboard-password-form");
const passwordMessage = document.querySelector("#dashboard-password-message");
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
const LAST_ACTIVITY_KEY = "amss-dashboard-last-activity-v1";
const activityEvents = ["pointerdown", "pointermove", "mousemove", "mousedown", "click", "keydown", "keyup", "touchstart", "touchmove", "wheel", "scroll"];
let inactivityTimer = null;
let inactivityExpiring = false;
let lastActivityAt = 0;
let lastActivityPersistedAt = 0;
let activityTrackingStarted = false;
let savedMainVisibility = null;

function clearInactivityTimer() {
  if (inactivityTimer !== null) window.clearTimeout(inactivityTimer);
  inactivityTimer = null;
}

function clearActivityState() {
  try { window.sessionStorage.removeItem(LAST_ACTIVITY_KEY); } catch {}
  lastActivityAt = 0;
  lastActivityPersistedAt = 0;
}

async function expireInactivitySession() {
  if (inactivityExpiring) return;
  inactivityExpiring = true;
  clearInactivityTimer();
  clearActivityState();
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Firebase inactivity sign-out failed.", error);
  } finally {
    window.location.replace("staff-portal.html?reason=session-expired");
  }
}

function checkInactivityDeadline() {
  if (!auth.currentUser || inactivityExpiring || !lastActivityAt) return false;
  const remaining = INACTIVITY_LIMIT_MS - (Date.now() - lastActivityAt);
  if (remaining <= 0) {
    void expireInactivitySession();
    return false;
  }
  clearInactivityTimer();
  inactivityTimer = window.setTimeout(checkInactivityDeadline, remaining);
  return true;
}

function startInactivityTracking() {
  if (activityTrackingStarted || !auth.currentUser) return;
  activityTrackingStarted = true;
  let storedActivity = 0;
  try { storedActivity = Number(window.sessionStorage.getItem(LAST_ACTIVITY_KEY)); } catch {}
  const now = Date.now();
  lastActivityAt = Number.isFinite(storedActivity) && storedActivity > 0 && storedActivity <= now ? storedActivity : now;
  lastActivityPersistedAt = lastActivityAt;
  if (!storedActivity) {
    try { window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(lastActivityAt)); } catch {}
  }
  checkInactivityDeadline();
}

function recordUserActivity(event) {
  if (!auth.currentUser || inactivityExpiring || !lastActivityAt) return;
  const now = Date.now();
  if (now - lastActivityAt >= INACTIVITY_LIMIT_MS) {
    void expireInactivitySession();
    return;
  }
  const isMovement = event.type === "pointermove" || event.type === "mousemove";
  lastActivityAt = now;
  // Track every movement for an accurate in-memory deadline while limiting
  // synchronous sessionStorage writes to at most one per second.
  if (!isMovement || now - lastActivityPersistedAt >= 1000) {
    lastActivityPersistedAt = now;
    try { window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(now)); } catch {}
    checkInactivityDeadline();
  }
}

function persistActivityBeforePageHide() {
  if (!auth.currentUser || !lastActivityAt) return;
  lastActivityPersistedAt = lastActivityAt;
  try { window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(lastActivityAt)); } catch {}
}

for (const eventName of activityEvents) {
  document.addEventListener(eventName, recordUserActivity, { passive: true, capture: true });
}

function checkAfterReturn() {
  checkInactivityDeadline();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkAfterReturn();
});
window.addEventListener("focus", checkAfterReturn);
window.addEventListener("pageshow", checkAfterReturn);
window.addEventListener("pagehide", persistActivityBeforePageHide);

function renderProfile(user) {
  const name = user.displayName?.trim() || "";
  headerName.textContent = name || "Add your name";
  headerName.setAttribute("aria-label", name ? `Signed in as ${name}` : "Add your display name");
  displayName.textContent = name || "My Profile";
  profileEmail.textContent = user.email || "";
  menuEmail.textContent = user.email || "No registered email is available.";
  profileNameInput.value = name;
}

function showProfileMenu(isOpen) {
  profileMenu.hidden = !isOpen;
  profileTrigger.setAttribute("aria-expanded", String(isOpen));
}

function openPasswordView() {
  if (!auth.currentUser) {
    window.location.replace("staff-portal.html?reason=required");
    return;
  }
  savedMainVisibility = [...mainContent.children]
    .filter((element) => element !== passwordSection)
    .map((element) => [element, element.hidden]);
  for (const [element] of savedMainVisibility) element.hidden = true;
  passwordSection.hidden = false;
  passwordForm.reset();
  passwordMessage.textContent = "";
  showProfileMenu(false);
  passwordForm.elements.currentPassword.focus();
}

function closePasswordView() {
  passwordSection.hidden = true;
  if (savedMainVisibility) {
    for (const [element, wasHidden] of savedMainVisibility) element.hidden = wasHidden;
  }
  savedMainVisibility = null;
  passwordForm.reset();
  passwordForm.querySelector('button[type="submit"]').disabled = false;
  passwordMessage.textContent = "";
}

function passwordErrorMessage(error) {
  switch (error?.code) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "The current password is incorrect. Please try again.";
    case "auth/weak-password":
      return "Choose a stronger password that meets the password policy.";
    case "auth/too-many-requests":
      return "Too many attempts were made. Wait a little while and try again.";
    case "auth/requires-recent-login":
      return "For security, sign out and sign in again before changing your password.";
    default:
      return "Your password could not be changed. Check your connection and try again.";
  }
}

profileTrigger.addEventListener("click", () => {
  showProfileMenu(profileMenu.hidden);
});

document.addEventListener("click", (event) => {
  if (!controls.contains(event.target)) showProfileMenu(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    showProfileMenu(false);
    if (profileDialog.open) profileDialog.close();
  }
});

document.querySelector("#open-staff-profile").addEventListener("click", () => {
  const user = auth.currentUser;
  if (!user) return;
  renderProfile(user);
  document.querySelector("#staff-profile-message").textContent = "";
  showProfileMenu(false);
  profileDialog.showModal();
  profileNameInput.focus();
});

document.querySelector("#staff-profile-close").addEventListener("click", () => profileDialog.close());

document.querySelector("#open-staff-password").addEventListener("click", openPasswordView);
document.querySelector("#cancel-staff-password").addEventListener("click", closePasswordView);

passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const user = auth.currentUser;
  const button = passwordForm.querySelector('button[type="submit"]');
  const currentPassword = passwordForm.elements.currentPassword.value;
  const newPassword = passwordForm.elements.newPassword.value;
  const confirmation = passwordForm.elements.confirmPassword.value;

  if (!user) {
    window.location.replace("staff-portal.html?reason=required");
    return;
  }
  if (newPassword !== confirmation) {
    passwordMessage.textContent = "The new passwords do not match.";
    passwordForm.elements.confirmPassword.focus();
    return;
  }
  if (newPassword === currentPassword) {
    passwordMessage.textContent = "Choose a new password different from your current password.";
    passwordForm.elements.newPassword.focus();
    return;
  }

  button.disabled = true;
  passwordMessage.textContent = "Updating password…";
  try {
    await changeTeacherPassword(user, currentPassword, newPassword);
    passwordMessage.textContent = "Your password has been changed. Returning to the dashboard…";
    window.setTimeout(closePasswordView, 1800);
  } catch (error) {
    console.error("Firebase password change failed.", error);
    passwordMessage.textContent = passwordErrorMessage(error);
    button.disabled = false;
  }
});

document.querySelector("#dashboard-navigation").addEventListener("click", (event) => {
  if (!passwordSection.hidden && event.target.closest("a, button")) closePasswordView();
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const user = auth.currentUser;
  const button = profileForm.querySelector('button[type="submit"]');
  const profileMessage = document.querySelector("#staff-profile-message");
  if (!user) {
    profileDialog.close();
    window.location.replace("staff-portal.html?reason=required");
    return;
  }

  const name = profileNameInput.value.trim();
  if (!name) {
    profileMessage.textContent = "Enter a display name.";
    profileNameInput.focus();
    return;
  }
  if (name.length > 80) {
    profileMessage.textContent = "Display names must be 80 characters or fewer.";
    profileNameInput.focus();
    return;
  }

  button.disabled = true;
  profileMessage.textContent = "Saving your profile…";
  try {
    await saveTeacherDisplayName(user, name);
    renderProfile(user);
    profileMessage.textContent = "Your display name has been saved.";
  } catch (error) {
    console.error("Firebase profile update failed.", error);
    profileMessage.textContent = "Your display name could not be saved. Check your connection and try again.";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#staff-auth-logout").addEventListener("click", async () => {
  message.textContent = "Signing out…";
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Firebase sign-out failed.", error);
    message.textContent = "Sign out could not be completed. Try again.";
  }
});

onAuthStateChanged(auth, (user) => {
  if (!user) {
    clearInactivityTimer();
    clearActivityState();
    activityTrackingStarted = false;
    if (inactivityExpiring) return;
    window.location.replace("staff-portal.html?reason=required");
    return;
  }
  startInactivityTracking();
  renderProfile(user);
  controls.hidden = false;
  failure.hidden = true;
  document.body.dataset.authState = "authenticated";
}, (error) => {
  console.error("Firebase authentication state could not be checked.", error);
  window.location.replace("staff-portal.html?reason=session-check");
});
