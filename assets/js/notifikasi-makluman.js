import { app, auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { getMessaging, getToken, deleteToken, isSupported, onMessage } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging.js";
import { doc, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const publicKey = "BD9Rj5BfYpQsnVvb3X57bodzXod6vBNZBLOOlj25l_eVhDx66CCoAB_GomZMe6xipCe20dkJl4tnDLMYtp2_W2M";
const parent = document.querySelector(".portal-main") || document.querySelector("main");
if (parent) setup();

function setup() {
  const panel = document.createElement("section");
  panel.className = "portal-status";
  panel.style.marginBottom = "16px";
  panel.hidden = true;
  panel.innerHTML = `<h2>Notifikasi Makluman PTIS</h2>
    <p>Terima makluman baharu pada peranti ini.</p>
    <button class="portal-logout" type="button" data-on>Aktifkan Notifikasi</button>
    <button class="portal-logout" type="button" data-off>Nyahaktifkan</button>
    <p role="status"></p>`;
  parent.prepend(panel);
  const enable = panel.querySelector("[data-on]"), disable = panel.querySelector("[data-off]");
  const status = panel.querySelector('[role="status"]');
  const key = "egerak-announce-device";
  const getSaved = () => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  function sync() {
    const user = auth.currentUser;
    panel.hidden = !user;
    const enabled = user && getSaved()?.uid === user.uid;
    enable.hidden = !!enabled;
    disable.hidden = !enabled;
  }
  let listen;
  onAuthStateChanged(auth, user => {
    if (!user) { listen?.(); listen = undefined; status.textContent = ""; }
    sync();
  });
  enable.onclick = async () => {
    const user = auth.currentUser;
    if (!user?.emailVerified) { status.textContent = "Log masuk dengan akaun Google yang disahkan."; return; }
    if (!window.isSecureContext || !("Notification" in window)) {
      status.textContent = "Buka eGerak melalui pelayar serasi atau ikon eGerak di Skrin Utama iPhone.";
      return;
    }
    if (getSaved()?.uid && getSaved().uid !== user.uid) {
      status.textContent = "Peranti ini didaftarkan dengan akaun lain. Log masuk semula ke akaun itu untuk nyahaktifkan.";
      return;
    }
    enable.disabled = true;
    try {
      if (await Notification.requestPermission() !== "granted" || !await isSupported()) {
        status.textContent = "Notifikasi tidak dibenarkan atau pelayar tidak serasi.";
        return;
      }
      const messaging = getMessaging(app);
      const token = await getToken(messaging, {vapidKey: publicKey});
      if (!token || auth.currentUser?.uid !== user.uid) return;
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const id = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
      await setDoc(doc(db, "announcementPushDevices", id), {
        token, uid: user.uid, email: user.email, updatedAt: serverTimestamp()
      });
      localStorage.setItem(key, JSON.stringify({uid: user.uid, id}));
      status.textContent = "Notifikasi aktif pada peranti ini.";
      listen?.();
      listen = onMessage(messaging, data => { status.textContent = data.notification?.title || "Makluman baharu diterima."; });
    } catch (error) {
      status.textContent = "Pendaftaran tidak berjaya. Semak kebenaran notifikasi dan Firestore Rules.";
      console.warn("eGerak push:", error.code || error.name);
    } finally { enable.disabled = false; sync(); }
  };
  disable.onclick = async () => {
    const saved = getSaved();
    if (!saved || auth.currentUser?.uid !== saved.uid) return;
    disable.disabled = true;
    try {
      await deleteDoc(doc(db, "announcementPushDevices", saved.id));
      localStorage.removeItem(key);
      listen?.(); listen = undefined;
      status.textContent = "Notifikasi dimatikan pada peranti ini.";
      if (await isSupported()) await deleteToken(getMessaging(app));
    } catch {
      status.textContent = "Penyahaktifan tidak dapat diselesaikan sepenuhnya. Semak tetapan notifikasi peranti.";
    } finally { disable.disabled = false; sync(); }
  };
}
