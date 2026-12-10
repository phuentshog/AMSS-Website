import { auth, changeTeacherPassword, sendPasswordReset, signInTeacher, signOut } from "./firebase-auth.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const dashboardUrl = "AMSS%20Staff%20Dashboard%202027.html";
const LAST_ACTIVITY_KEY = "amss-dashboard-last-activity-v1";
const params = new URLSearchParams(window.location.search);
const requestedMode = params.get("mode");
const loginPanel = document.querySelector("#staff-login-panel");
const resetPanel = document.querySelector("#staff-reset-panel");
const passwordPanel = document.querySelector("#staff-password-panel");
const status = document.querySelector("#staff-auth-message");
const loading = document.querySelector("#staff-auth-loading");

function showPanel(panel) {
  for (const candidate of [loginPanel, resetPanel, passwordPanel]) {
    candidate.hidden = candidate !== panel;
  }
  status.textContent = "";
  status.classList.remove("is-error");
}

function describeAuthError(error) {
  switch (error?.code) {
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "The email address or password is incorrect.";
    case "auth/user-disabled":
      return "This account is disabled. Contact the school administrator.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a while and try again.";
    case "auth/network-request-failed":
      return "Could not connect. Check your internet connection and try again.";
    case "auth/operation-not-allowed":
      return "Email/password sign-in is not enabled for this Firebase project.";
    case "auth/unauthorized-domain":
      return "This website domain is not authorized in Firebase Authentication settings.";
    case "auth/unauthorized-continue-uri":
    case "auth/invalid-continue-uri":
      return "Password reset email settings need to be checked in Firebase Console.";
    case "auth/weak-password":
      return "Choose a stronger password that meets the password policy.";
    case "auth/requires-recent-login":
      return "For security, sign in again before changing your password.";
    default:
      return "The request could not be completed. Try again or contact the school administrator.";
  }
}

document.querySelector("#staff-login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  status.textContent = "Signing in…";
  status.classList.remove("is-error");
  button.disabled = true;
  try {
    await signInTeacher(email, password);
    try { window.sessionStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now())); } catch {}
    window.location.replace(dashboardUrl);
  } catch (error) {
    status.textContent = describeAuthError(error);
    button.disabled = false;
  }
});

document.querySelector("#staff-reset-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const email = form.elements.email.value.trim().toLowerCase();
  status.textContent = "Sending password reset email…";
  button.disabled = true;
  try {
    await sendPasswordReset(email);
    status.textContent = "If an account exists for that email, a password reset link has been sent.";
  } catch (error) {
    if (error?.code === "auth/user-not-found" || error?.code === "auth/invalid-email") {
      status.textContent = "If an account exists for that email, a password reset link has been sent.";
    } else {
      status.textContent = describeAuthError(error);
    }
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#staff-password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const currentPassword = form.elements.currentPassword.value;
  const newPassword = form.elements.newPassword.value;
  const confirmation = form.elements.confirmPassword.value;
  if (newPassword !== confirmation) {
    status.textContent = "The new passwords do not match.";
    return;
  }
  if (newPassword === currentPassword) {
    status.textContent = "Choose a new password different from your current password.";
    return;
  }
  const user = auth.currentUser;
  if (!user) {
    status.textContent = "Your sign-in has expired. Sign in again to change your password.";
    window.setTimeout(() => window.location.replace("staff-portal.html?reason=expired"), 1200);
    return;
  }
  status.textContent = "Updating password…";
  button.disabled = true;
  try {
    await changeTeacherPassword(user, currentPassword, newPassword);
    status.textContent = "Password changed. Returning to the dashboard…";
    window.setTimeout(() => window.location.replace(dashboardUrl), 900);
  } catch (error) {
    status.textContent = describeAuthError(error);
    button.disabled = false;
  }
});

document.querySelector("#show-reset-form").addEventListener("click", () => showPanel(resetPanel));
document.querySelectorAll("[data-show-login]").forEach((button) => {
  button.addEventListener("click", () => showPanel(loginPanel));
});
document.querySelector("#staff-sign-out")?.addEventListener("click", async () => {
  status.textContent = "Signing out…";
  try {
    await signOut(auth);
    showPanel(loginPanel);
  } catch (error) {
    status.textContent = describeAuthError(error);
  }
});

function entryMessage() {
  if (params.get("reason") === "session-expired") return "Your session has expired due to inactivity. Please log in again.";
  if (params.get("reason") === "expired") return "Your sign-in has expired. Please sign in again.";
  if (params.get("reason") === "required") return "Please sign in to access the staff dashboard.";
  if (params.get("reason") === "session-check") {
    return "Could not verify your saved sign-in. Check your connection and sign in again.";
  }
  return "";
}

onAuthStateChanged(auth, (user) => {
  loading.hidden = true;
  if (requestedMode === "password") {
    if (user) {
      document.querySelector("#staff-account-email").textContent = user.email || "";
      document.querySelector("#staff-signed-in-controls").hidden = false;
      showPanel(passwordPanel);
    } else {
      document.querySelector("#staff-signed-in-controls").hidden = true;
      showPanel(loginPanel);
      status.textContent = "Sign in again before changing your password.";
    }
    return;
  }
  if (user) window.location.replace(dashboardUrl);
  else {
    showPanel(loginPanel);
    status.textContent = entryMessage();
    if (params.get("reason") === "session-expired") status.classList.add("is-error");
  }
}, (error) => {
  console.error("Firebase authentication state could not be checked.", error);
  loading.hidden = true;
  showPanel(loginPanel);
  status.textContent = "Could not verify your sign-in. Check your connection and try again.";
});

document.querySelector("#current-year").textContent = String(new Date().getFullYear());
