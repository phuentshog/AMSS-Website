import { getApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { auth } from "./firebase-auth.js";

const db = getFirestore(getApp());

const signedIn = new Promise((resolve, reject) => {
  let unsubscribe = () => {};
  unsubscribe = onAuthStateChanged(auth, (user) => {
    unsubscribe();
    if (user) resolve(user);
    else reject(new Error("A signed-in staff account is required to load dashboard data."));
  }, reject);
});

export async function loadDashboardDocument(collectionName, documentId) {
  await signedIn;
  const snapshot = await getDoc(doc(db, collectionName, documentId));
  if (!snapshot.exists()) throw new Error(`Dashboard data is missing: ${collectionName}/${documentId}`);
  return snapshot.data();
}

export async function loadDashboardCollection(collectionName, orderField) {
  await signedIn;
  const source = collection(db, collectionName);
  const result = orderField ? await getDocs(query(source, orderBy(orderField))) : await getDocs(source);
  return result.docs.map((snapshot) => snapshot.data());
}
