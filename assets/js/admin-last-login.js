import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { collection, getDocsFromServer } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const allowed = new Set(["S0xw11oAY5bKuVkeDGwi9mQYKHG3", "UpK036XrvDcAWCrK5jHaSIKLEaB2"]);
// Wait until navigation.js has bound its existing buttons by position.
if (document.readyState === "complete") installLastLogin();
else window.addEventListener("load", installLastLogin, { once: true });

function installLastLogin() {
const anchor = document.getElementById("analyticsMenu");
const page = document.querySelector(".main .page");
if (anchor && page && !document.getElementById("lastLoginMenu")) {
    const menu = document.createElement("button");
    menu.type = "button";
    menu.hidden = true;
    menu.style.display = "none";
    menu.id = "lastLoginMenu";
    menu.innerHTML = '<i class="fa-solid fa-clock" aria-hidden="true"></i> Last Login';
    menu.setAttribute("aria-controls", "lastLoginSection");
    anchor.after(menu);

    const panel = document.createElement("section");
    panel.id = "lastLoginSection";
    panel.hidden = true;
    panel.setAttribute("aria-labelledby", "lastLoginTitle");
    panel.innerHTML = `
      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg sm:p-7">
      <h2 id="lastLoginTitle" class="text-2xl font-bold">Log Masuk Terakhir Ahli</h2>
      <p class="mt-2 text-sm text-slate-600">Masa log masuk direkodkan oleh eGerak · Waktu Malaysia</p>
      <div class="my-4 flex flex-wrap items-end gap-2">
        <label class="grid flex-1 gap-1 text-sm font-semibold">Carian ahli
          <input type="search" placeholder="Cari nama atau zon" class="rounded-lg border border-slate-300 px-3 py-2">
        </label>
        <button data-reload type="button" class="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Muat Semula</button>
      </div>
      <p role="status" class="mb-2 text-sm text-slate-600"></p>
      <div data-zones class="grid gap-3"></div>
      </div>`;
    page.append(panel);
    const search = panel.querySelector("input");
    const reload = panel.querySelector("[data-reload]");
    const status = panel.querySelector('[role="status"]');
    const list = panel.querySelector("[data-zones]");
    const date = new Intl.DateTimeFormat("ms-MY", {
        timeZone: "Asia/Kuala_Lumpur", dateStyle: "medium", timeStyle: "short"
    });
    const norm = value => String(value ?? "").trim().toLowerCase();
    const millis = value => {
        const t = value?.toMillis?.();
        return Number.isFinite(t) ? t : -Infinity;
    };
    let rows = null, generation = 0, busy = false;
    function render() {
        if (!rows) return;
        const q = norm(search.value);
        const filtered = rows.filter(row => norm(row.name + " " + row.zone).includes(q));
        status.textContent = filtered.length ? `${filtered.length} daripada ${rows.length} ahli` : "Tiada ahli sepadan.";
        const zones = new Map();
        for (const row of filtered) {
            const label = String(row.zone || "").trim().replace(/\s+/g, " ") || "Zon tidak dinyatakan";
            const key = norm(label);
            if (!zones.has(key)) zones.set(key, {label, members: []});
            zones.get(key).members.push(row);
        }
        function el(tag, classes, value) {
            const node = document.createElement(tag);
            node.className = classes;
            if (value !== undefined) node.textContent = value;
            return node;
        }
        list.replaceChildren(...Array.from(zones.values(), ({label, members}) => {
            const card = el("section", "min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm");
            const head = el("div", "border-b border-blue-100 bg-blue-50 px-3 py-2 sm:px-4");
            const top = el("div", "flex flex-wrap items-center justify-between gap-2");
            top.append(el("h3", "text-sm font-bold tracking-wide text-slate-900", label),
                el("span", "rounded-full bg-white px-3 py-1 text-xs font-bold text-blue-800", members.length + " ahli"));
            head.append(top, el("p", "mt-1 text-xs text-slate-600", Number.isFinite(members[0].at)
                ? "Log masuk terbaru: " + date.format(members[0].at) : "Tiada rekod log masuk"));
            const entries = el("ol", "divide-y divide-slate-100 px-3 sm:px-4");
            for (const [i, row] of members.entries()) {
                const li = el("li", "flex items-start gap-2 py-1.5 sm:items-center");
                const rank = el("span", "w-6 shrink-0 rounded-md bg-slate-100 py-0.5 text-center text-xs font-bold text-slate-600", String(i + 1));
                rank.setAttribute("aria-hidden", "true");
                const detail = el("div", "min-w-0 flex-1 break-words sm:flex sm:items-baseline sm:justify-between sm:gap-3");
                detail.append(el("strong", "block text-sm text-slate-900", row.name),
                    el("span", "block text-xs text-slate-600 sm:shrink-0 sm:text-right", Number.isFinite(row.at) ? date.format(row.at) : "Tiada rekod log masuk"));
                li.append(rank, detail);
                entries.append(li);
            }
            card.append(head, entries);
            return card;
        }));
    }

    async function load() {
        const uid = auth.currentUser?.uid;
        if (!allowed.has(uid) || busy) return;
        const ticket = ++generation;
        busy = reload.disabled = true;
        rows = null;
        list.replaceChildren();
        status.textContent = "Memuatkan rekod log masuk…";
        try {
            const [staff, users] = await Promise.all([
                getDocsFromServer(collection(db, "staff")),
                getDocsFromServer(collection(db, "users"))
            ]);
            if (ticket !== generation || auth.currentUser?.uid !== uid) return;
            const uids = new Map(), emails = new Map();
            for (const doc of users.docs) {
                const user = doc.data();
                const at = millis(user.lastLogin);
                uids.set(doc.id, at);
                const email = norm(user.email);
                if (email) emails.set(email, Math.max(at, emails.get(email) ?? -Infinity));
            }
            rows = staff.docs.map(doc => {
                const member = doc.data();
                const name = String(member.nama || member.name || "").trim();
                const at = Math.max(millis(member.lastLogin), uids.get(member.uid || doc.id) ?? -Infinity,
                    emails.get(norm(member.email)) ?? -Infinity);
                return { name, zone: member.zone || "", at };
            }).filter(row => row.name && norm(row.name).replace(/\s+/g, " ") !== "muhammad khalid bin baba zain").sort((a, b) =>
                a.at === b.at ? a.name.localeCompare(b.name, "ms-MY") : b.at - a.at);
            render();
        } catch {
            if (ticket === generation) status.textContent = "Rekod tidak dapat dimuatkan. Semak sambungan dan cuba Muat Semula.";
        } finally {
            if (ticket === generation) busy = reload.disabled = false;
        }
    }

    onAuthStateChanged(auth, user => {
        generation++;
        busy = reload.disabled = false;
        const visible = allowed.has(user?.uid);
        menu.hidden = !visible;
        menu.style.removeProperty("display");
        if (!visible) menu.style.display = "none";
        rows = null;
        list.replaceChildren();
        if (visible) return;
        if (!panel.hidden) menu.closest(".menu")?.querySelector("button:not(#lastLoginMenu)")?.click();
        panel.hidden = true;
    });
    const menuGroup = menu.closest(".menu");
    menuGroup?.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button || button === menu) return;
        panel.hidden = true;
        menu.removeAttribute("aria-current");
    }, true);
    menu.onclick = () => {
        if (!allowed.has(auth.currentUser?.uid)) return;
        page.querySelectorAll(".content-section").forEach(section => section.classList.add("hidden"));
        menuGroup?.querySelectorAll("button.active").forEach(button => button.classList.remove("active"));
        menu.classList.add("active");
        menu.setAttribute("aria-current", "page");
        panel.hidden = false;
        const title = document.querySelector(".header-title h1");
        const subtitle = document.querySelector(".header-title p");
        if (title) title.textContent = "Last Login";
        if (subtitle) subtitle.textContent = "Log Masuk Terakhir Ahli PTIS";
        if (window.innerWidth <= 1024 && typeof window.closeSidebar === "function") window.closeSidebar();
        if (rows) render(); else load();
    };
    reload.onclick = load;
    search.oninput = render;
}
}