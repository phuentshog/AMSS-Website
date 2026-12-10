import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  browserSessionPersistence,
  EmailAuthProvider,
  initializeAuth,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  updatePassword
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDHup7sQHqChiiVEXCAlV7wONh_vo6qyBs",
  authDomain: "amss-staff-portal-58c54.firebaseapp.com",
  projectId: "amss-staff-portal-58c54",
  storageBucket: "amss-staff-portal-58c54.firebasestorage.app",
  messagingSenderId: "861505595427",
  appId: "1:861505595427:web:be114bacee3350bcbe6996"
};

const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, { persistence: browserSessionPersistence });

export async function signInTeacher(email, password) {
  await setPersistence(auth, browserSessionPersistence);
  return signInWithEmailAndPassword(auth, email, password);
}

export function sendPasswordReset(email) {
  return sendPasswordResetEmail(auth, email);
}

export function saveTeacherDisplayName(user, displayName) {
  const name = displayName.trim();
  if (!name) throw new Error("Enter a display name.");
  if (name.length > 80) throw new Error("Display names must be 80 characters or fewer.");
  return updateProfile(user, { displayName: name });
}

export async function changeTeacherPassword(user, currentPassword, newPassword) {
  if (!user.email) throw new Error("The signed-in account does not have an email address.");
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  return updatePassword(user, newPassword);
}

export { signOut };
