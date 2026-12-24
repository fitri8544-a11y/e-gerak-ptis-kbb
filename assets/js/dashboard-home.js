import { todayMY, activeLeave, hasLeaveRange, dateLabel } from "./leave-range.js";
/*======================================================
 E-GERAK PTIS KBB V2
 HOME DASHBOARD
======================================================*/

import { db } from "./firebase.js";

console.log("Dashboard Version 28 Jul");

import {
    collection,
    query,
    where,
    orderBy,
    limit,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";


/*======================================================
 GLOBAL
======================================================*/

const usersRef =
collection(db,"users");

const movementsRef =
collection(db,"movements");

const staffRef =
collection(db,"staff");

let dashboardData={

    totalMembers:0,
    officeMembers:0,
    activeMovement:0,
    absentMembers:0,
    totalTasks:0

};

const zoneData={

    "Padang Serai":{
        ahli:0,
        office:0,
        movement:0,
        absent:0
    },

    "Kulim":{
        ahli:0,
        office:0,
        movement:0,
        absent:0
    },

    "Sungai Ular":{
        ahli:0,
        office:0,
        movement:0,
        absent:0
    },

    "Bandar Baharu":{
        ahli:0,
        office:0,
        movement:0,
        absent:0
    },

    "Serdang":{
        ahli:0,
        office:0,
        movement:0,
        absent:0
    }

};

let movementList=[];

let topMovementData=[];

let companionLookup = {};


/*======================================================
 ELEMENTS
======================================================*/

const totalMembersEl =
document.getElementById("totalMembers");

const officeMembersEl =
document.getElementById("officeMembers");

const activeMovementEl =
document.getElementById("activeMovement");

const absentMembersEl =
document.getElementById("absentMembers");

const totalTasksEl =
document.getElementById("totalTasks");

const firebaseStatusEl =
document.getElementById("firebaseStatus");

const topMovementList =
document.getElementById("topMovementList");

/*======================================================
LIVE MOVEMENT
======================================================*/

const movementContainer =
document.getElementById("liveMovementContainer");

const movementTotal =
document.getElementById("liveMovementTotal");

/*======================================================
ZONE ELEMENTS
======================================================*/

const zones={

    "Padang Serai":{

        ahli:
        document.getElementById("padangAhli"),

        office:
        document.getElementById("padangOffice"),

        movement:
        document.getElementById("padangMovement"),

        absent:
        document.getElementById("padangAbsent"),

        progress:
        document.getElementById("padangProgress")

    },

    "Kulim":{

        ahli:
        document.getElementById("kulimAhli"),

        office:
        document.getElementById("kulimOffice"),

        movement:
        document.getElementById("kulimMovement"),

        absent:
        document.getElementById("kulimAbsent"),

        progress:
        document.getElementById("kulimProgress")

    },

    "Sungai Ular":{

        ahli:
        document.getElementById("sungaiAhli"),

        office:
        document.getElementById("sungaiOffice"),

        movement:
        document.getElementById("sungaiMovement"),

        absent:
        document.getElementById("sungaiAbsent"),

        progress:
        document.getElementById("sungaiProgress")

    },

    "Bandar Baharu":{

        ahli:
        document.getElementById("bbAhli"),

        office:
        document.getElementById("bbOffice"),

        movement:
        document.getElementById("bbMovement"),

        absent:
        document.getElementById("bbAbsent"),

        progress:
        document.getElementById("bbProgress")

    },

    "Serdang":{

        ahli:
        document.getElementById("serdangAhli"),

        office:
        document.getElementById("serdangOffice"),

        movement:
        document.getElementById("serdangMovement"),

        absent:
        document.getElementById("serdangAbsent"),

        progress:
        document.getElementById("serdangProgress")

    }

};

/*======================================================
 UPDATE KPI
======================================================*/

function updateKPI(){

    totalMembersEl.textContent =
    dashboardData.totalMembers;

    officeMembersEl.textContent =
    dashboardData.officeMembers;

    activeMovementEl.textContent =
    dashboardData.activeMovement;

    absentMembersEl.textContent =
    dashboardData.absentMembers;

    totalTasksEl.textContent =
    dashboardData.totalTasks;

}

/*======================================================
UPDATE ZONES
======================================================*/

function updateZones(){

    Object.keys(zoneData).forEach(zone=>{

        const card=
        zones[zone];

        if(!card) return;

        const data=
        zoneData[zone];

        card.ahli.textContent=
        data.ahli;

        card.office.textContent=
        data.office;

        card.movement.textContent=
        data.movement;

        card.absent.textContent =
        data.absent;

        const percent=

        data.ahli===0

        ?0

        :(data.office/data.ahli)*100;

        card.progress.style.width=
        percent+"%";

    });

}

/*======================================================
FORMAT TIME
======================================================*/

function formatTime(timestamp) {

    if (!timestamp) return "-";

    try {

        const date = timestamp.toDate();

        if (Number.isNaN(date.getTime())) return "-";

        const tarikh = date.toLocaleDateString("ms-MY", {
            timeZone: "Asia/Kuala_Lumpur",
            day: "2-digit",
            month: "short",
            year: "numeric"
        });

        const hari = date.toLocaleDateString("ms-MY", {
            timeZone: "Asia/Kuala_Lumpur",
            weekday: "long"
        });

        const masa = date.toLocaleTimeString("ms-MY", {
            timeZone: "Asia/Kuala_Lumpur",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        });

        return `
            <div style="font-weight:700;color:#334155;">
                ${tarikh}
            </div>
            <div style="margin-top:4px;font-size:12px;color:#64748b;">
                ${hari} • ${masa}
            </div>
        `;

    } catch (error) {

        return "-";

    }

}

/*======================================================
UPDATE LIVE MOVEMENT
======================================================*/

function renderMovement(list){

    if(!movementContainer) return;

    movementContainer.innerHTML="";

    if(movementTotal){

        movementTotal.textContent=list.length;

    }

    if(list.length===0){

        movementContainer.innerHTML=`

        <div class="py-16 text-center">

            <div class="text-5xl mb-4">

                📭

            </div>

            <h3 class="text-xl font-bold text-slate-300">

                Tiada Pergerakan Direkodkan

            </h3>

            <p class="text-slate-500 mt-2">

                Semua ahli berada dalam keadaan normal.

            </p>

        </div>

        `;

        return;

    }

    function getMovementTime(item) {
    const milliseconds = item.time?.toMillis?.();
    return Number.isFinite(milliseconds) ? milliseconds : -Infinity;
    }

    list.sort((a, b) => {
        const timeA = getMovementTime(a);
        const timeB = getMovementTime(b);

        if (timeA === timeB) return 0;
        return timeA > timeB ? -1 : 1;
    });

    let html=`

    <div class="overflow-x-auto max-h-[650px]">

    <table class="w-full">

        <thead class="sticky top-0 z-20 bg-slate-900">

            <tr class="border-b border-slate-700">

                <th class="px-6 py-4 text-left font-semibold text-slate-300">
                    Nama
                </th>

                <th class="px-6 py-4 text-left font-semibold text-slate-300">
                    Status
                </th>

                <th class="px-6 py-4 text-left font-semibold text-slate-300">
                    Zon / Lokasi
                </th>

                <th class="px-6 py-4 text-left font-semibold text-slate-300">
                    Aktiviti
                </th>

                <th class="px-6 py-4 text-left font-semibold text-slate-300 whitespace-nowrap">
                    Tarikh / Masa
                </th>

            </tr>

        </thead>

        <tbody>

    `;

    list.forEach(item=>{

        let badge="";
        let badgeClass="";

        switch(item.status){

    case "office":

        badge="PEJABAT";

        badgeClass=
        "bg-green-500/10 border border-green-500/20 text-green-300";

        break;

    case "outsideSchool":

        badge="BERTUGAS";

        badgeClass=
        "bg-yellow-500/10 border border-yellow-500/20 text-yellow-300";

        break;

    case "meeting":

        badge="MESYUARAT";

        badgeClass=
        "bg-blue-500/10 border border-blue-500/20 text-blue-300";

        break;

    case "course":

        badge="KURSUS";

        badgeClass=
        "bg-purple-500/10 border border-purple-500/20 text-purple-300";

        break;

    case "hrmis":

        badge="HRMIS";

        badgeClass=
        "bg-cyan-500/10 border border-cyan-500/20 text-cyan-300";

        break;

    case "leave":

        badge="CUTI";

        badgeClass=
        "bg-red-500/10 border border-red-500/20 text-red-300";

        break;

    default:

        badge=item.status.toUpperCase();

        badgeClass=
        "bg-slate-500/10 border border-slate-500/20 text-slate-300";

}

        html+=`

        <tr class="border-b border-slate-800 hover:bg-slate-800/40 transition">

            <td class="px-6 py-5">

    <div class="font-bold text-white">

        ${item.nama}

    </div>

    <div class="text-xs text-slate-500 mt-1">

        ${item.role || "-"}

    </div>

    ${
        companionLookup[item.uid]
        ?`
        <div class="mt-2
        inline-flex
        items-center
        gap-2
        px-3
        py-1
        rounded-full
        bg-cyan-500/10
        border
        border-cyan-500/20
        text-cyan-300
        text-xs
        font-semibold">

            👥 Bersama:
            ${companionLookup[item.uid].leaderName}

        </div>
        `
        :""
    }

</td>

            <td class="px-6 py-5">

                <span
class="
inline-flex
items-center
gap-2
px-3
py-1
rounded-full
text-xs
font-bold
uppercase
tracking-wide
${badgeClass}">

    <span class="text-[10px]">●</span>

    ${badge}

</span>

            </td>

            <td class="px-6 py-5 text-slate-300">

                ${item.lokasi || item.zone || "-"}

            </td>

            <td class="px-6 py-5 text-slate-300">

                ${item.aktiviti || "-"}

            </td>

            <td class="px-6 py-5 text-slate-400 whitespace-nowrap">

                ${formatTime(item.time)}

            </td>

        </tr>

        `;

    });

    html+=`

        </tbody>

    </table>

    </div>

    `;

    movementContainer.innerHTML=html;

}

function renderTopMovement(data) {
    if (!topMovementList) return;

    // Kekalkan senarai yang sedang dibuka apabila Firestore dikemas kini.
    const opened = new Set(
        Array.from(
            topMovementList.querySelectorAll("details[open]"),
            details => details.dataset.memberKey
        )
    );

    topMovementList.replaceChildren();

    if (!data.length) {
        const empty = document.createElement("p");
        empty.className = "text-slate-500";
        empty.textContent = "Tiada rekod.";
        topMovementList.append(empty);
        return;
    }

    const medals = ["🥇", "🥈", "🥉"];

    function makeElement(tag, className, text) {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }

    data.slice(0, 5).forEach((member, index) => {
        const details = document.createElement("details");
        details.dataset.memberKey = member.key;
        details.open = opened.has(member.key);

        const summary = document.createElement("summary");
        summary.className =
            "flex cursor-pointer list-none flex-wrap items-center " +
            "justify-between gap-2 rounded-lg px-2 py-2 hover:bg-slate-50";

        const name = makeElement(
            "span",
            "font-bold text-slate-900",
            `${medals[index] ?? `${index + 1}.`} ${member.nama}`
        );

        const count = makeElement(
            "span",
            "shrink-0 rounded-full border border-cyan-200 bg-cyan-50 " +
            "px-3 py-1 text-sm font-bold text-cyan-800",
            `${member.total} Rekod ▾`
        );

        summary.append(name, count);

        const taskList = document.createElement("ul");
        taskList.className =
            "mx-2 mb-3 mt-1 divide-y divide-slate-200 rounded-xl " +
            "border border-slate-200 bg-slate-50";

        member.tasks.forEach(task => {
            const row = document.createElement("li");
            row.className = "px-4 py-3";

            const date = /^\d{4}-\d{2}-\d{2}$/.test(task.date)
                ? task.date.split("-").reverse().join("/")
                : task.date;

            const dateAndTime = [date, task.time].filter(Boolean).join(" • ");

            row.append(
                makeElement(
                    "p",
                    "break-words font-semibold text-slate-900",
                    task.activity || task.type || "Tugasan"
                ),
                makeElement(
                    "p",
                    "mt-1 break-words text-sm text-slate-700",
                    task.location || "Lokasi tidak dinyatakan"
                ),
                makeElement(
                    "p",
                    "mt-1 text-xs text-slate-600",
                    dateAndTime || "Tarikh dan masa tidak direkodkan"
                )
            );

            taskList.append(row);
        });

        details.append(summary, taskList);
        topMovementList.append(details);
    });
}

/*======================================================
 LOAD TOP MOVEMENT
======================================================*/

const reminderIdentity = value => String(value ?? "").trim();
const reminderText = value => reminderIdentity(value).replace(/\s+/g, " ").toLowerCase();
let reminderStaffReady = false;
let reminderRecordsReady = false;
const reminderMovementTimes = new Map();
const recordedUids = new Set();
const recordedEmails = new Set();
const legacyNames = new Set();

function classifyReminderMovement(last, now) {
    if (!Number.isFinite(last)) return "missing";
    const days = Math.floor((now - last) / 86400000);
    return days >= 3 ? "red" : days === 2 ? "amber" : null;
}

function renderMovementReminder() {
    const grid = document.querySelector(".official-notice-grid");
    if (!grid) return;
    let panel = document.getElementById("movementReminder");
    if (!reminderStaffReady || !reminderRecordsReady) {
        if (panel) panel.hidden = true;
        grid.classList.remove("has-movement-reminder");
        return;
    }
    const groups = {red: [], amber: [], missing: []};
    const now = Date.now();
    for (const staff of staffCache) {
        if (!staff.nama || (!staff.uid && !staff.email)) continue;
        const last = Math.max(
            reminderMovementTimes.get("uid:" + reminderIdentity(staff.uid)) ?? -Infinity,
            reminderMovementTimes.get("email:" + reminderText(staff.email)) ?? -Infinity
        );
        const reference = Number.isFinite(last) ? last : (staff.createdAt?.toMillis?.() ?? -Infinity);
        const group = classifyReminderMovement(reference, now);
        if (group) groups[group].push({staff, days: Math.floor((now-reference)/86400000), never: !Number.isFinite(last)});
    }
    if (!panel) {
        panel = document.createElement("section");
        panel.id = "movementReminder";
        panel.className = "official-panel";
        panel.setAttribute("aria-labelledby", "movementReminderTitle");
        panel.innerHTML = `
          <div class="official-panel-heading">
            <div><p class="official-section-label">TINDAKAN AHLI</p><h2 id="movementReminderTitle">Peringatan Pergerakan</h2></div>
          </div>
          <div class="official-panel-content" data-login-list></div>`;
        const style = document.createElement("style");
        style.textContent = `
          .official-notice-grid.has-movement-reminder { grid-template-columns: minmax(0,1fr); }
          @media(min-width:1024px) { .official-notice-grid.has-movement-reminder { grid-template-columns:repeat(3,minmax(0,1fr)); } }
          .official-notice-grid #movementReminder[data-tone="red"] { --ptis-accent:#a91c46; --ptis-tint:#fff0f3; border-top:3px solid #a91c46; }
          .official-notice-grid #movementReminder[data-tone="amber"] { --ptis-accent:#8a5008; --ptis-tint:#fff7df; border-top:3px solid #ad7119; }
          #movementReminder[data-tone="red"] .official-panel-heading { background:#fff0f3; }
          #movementReminder[data-tone="amber"] .official-panel-heading { background:#fff7df; }
          #movementReminder .login-group { --tint:#f1f5f9; --ink:#334155; --line:#cbd5e1; margin-bottom:10px; padding:10px 12px; border-left:3px solid var(--line); border-radius:10px; background:var(--tint); color:var(--ink); }
          #movementReminder .login-group.red { --tint:#fff1f2; --ink:#9f1239; --line:#e75579; }
          #movementReminder .login-group.amber { --tint:#fffbeb; --ink:#854d0e; --line:#e4ac39; }
          #movementReminder .login-group summary { font-weight:700; cursor:pointer; }
          #movementReminder .login-group ul { max-height:13rem; overflow:auto; margin-top:6px; }
          #movementReminder .login-group li { padding:5px 0; overflow-wrap:anywhere; }
        `;
        document.head.append(style);
        grid.append(panel);
    }
    panel.hidden = false;
    panel.dataset.tone = groups.red.length ? "red" : groups.amber.length ? "amber" : "neutral";
    grid.classList.add("has-movement-reminder");
    const content = panel.querySelector("[data-login-list]");
    const open = new Set(Array.from(content.querySelectorAll("details[open]"), node => node.dataset.group));
    const initial = !content.children.length;
    const labels = {red:"3 hari atau lebih tiada kemas kini", amber:"2 hari tiada kemas kini", missing:"Tiada rekod pergerakan bertarikh"};
    const fragment = document.createDocumentFragment();
    for (const group of ["red", "amber", "missing"]) {
        const entries = groups[group];
        if (!entries.length) continue;
        const details = document.createElement("details");
        details.dataset.group = group;
        details.className = "login-group " + group;
        details.open = open.has(group) || initial;
        const summary = document.createElement("summary");
        summary.textContent = labels[group] + " (" + entries.length + ")";
        const ul = document.createElement("ul");
        entries.sort((a,b) => a.staff.nama.localeCompare(b.staff.nama,"ms-MY"));
        for (const {staff,days,never} of entries) {
            const li = document.createElement("li");
            li.textContent = staff.nama + (staff.zone ? " · " + staff.zone : "") +
                (group === "missing" ? "" : " · " + days + " hari" + (never ? " sejak didaftarkan" : ""));
            ul.append(li);
        }
        details.append(summary,ul);
        fragment.append(details);
    }
    if (!fragment.childNodes.length) {
        const msg = document.createElement("p");
        msg.textContent = "Tiada ahli tersenarai yang memerlukan peringatan log masuk.";
        fragment.append(msg);
    }
    content.replaceChildren(fragment);
}

let scheduledLeave = [];
let leaveDay;
function currentStaffStatus(staff, today = todayMY()) {
    const email = String(staff.email || "").trim().toLowerCase();
    const onLeave = scheduledLeave.some(row => activeLeave(row, today) &&
        ((row.uid && row.uid === staff.uid) ||
        (email && email === String(row.email || "").trim().toLowerCase())));
    return onLeave ? "leave" : String(staff.currentStatus || "").toLowerCase();
}
onSnapshot(movementsRef, { includeMetadataChanges: true }, snapshot => {
    reminderRecordsReady = !snapshot.metadata.fromCache;
    reminderMovementTimes.clear();
    recordedUids.clear();
    recordedEmails.clear();
    legacyNames.clear();
    for (const record of snapshot.docs) {
        const row = record.data();
        const uid = reminderIdentity(row.uid);
        const email = reminderText(row.email);
        const name = reminderText(row.name || row.nama);
        let at = row.createdAt?.toMillis?.();
        if (!Number.isFinite(at) && typeof row.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
            const clock = typeof row.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time) ? row.time : "00:00";
            const legacy = Date.parse(row.date + "T" + clock + ":00+08:00");
            if (legacy <= Date.now()) at = legacy;
        }
        if (Number.isFinite(at)) {
            for (const key of [uid && "uid:" + uid, email && "email:" + email]) {
                if (key) reminderMovementTimes.set(key, Math.max(at, reminderMovementTimes.get(key) ?? -Infinity));
            }
        }
        if (uid) recordedUids.add(uid);
        if (email) recordedEmails.add(email);
        if (!uid && !email && name) legacyNames.add(name);
    }
    scheduledLeave = snapshot.docs.map(doc => doc.data()).filter(hasLeaveRange);
    const ranking = new Map();
    companionLookup = {};

    snapshot.forEach(doc => {
        const data = doc.data();

        if (Array.isArray(data.companions)) {
            data.companions.forEach(companion => {
                companionLookup[companion.uid] = {
                    leaderName: data.name || "PTIS",
                    leaderUid: data.uid || "",
                    activity: data.activity || "",
                    location: data.location || ""
                };
            });
        }

        const key = data.uid
            ? `uid:${data.uid}`
            : data.email
                ? `email:${String(data.email).trim().toLowerCase()}`
                : `record:${doc.id}`;

        if (!ranking.has(key)) {
            ranking.set(key, {
                key,
                nama: data.name || data.email || "Pengguna",
                total: 0,
                tasks: []
            });
        }

        const member = ranking.get(key);
        member.tasks.push({
            activity: String(data.activity || "").trim(),
            type: String(data.type || "").trim(),
            location: String(data.location || "").trim(),
            date: hasLeaveRange(data) ? dateLabel(data) : String(data.date || "").trim(),
            time: String(data.time || "").trim()
        });
        member.total = member.tasks.length;
    });

    topMovementData = Array.from(ranking.values())
        .sort((a, b) => b.total - a.total);

    topMovementData.forEach(member => {
        member.tasks.sort((a, b) =>
            `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
        );
    });

    renderTopMovement(topMovementData);
    refreshRealtimeDashboard();
    renderMovementReminder();
}, () => {
    reminderRecordsReady = false;
    renderMovementReminder();
});

/*======================================================
ZONE MAPPER
======================================================*/

function getZoneKey(zone){

    if(!zone) return null;

    zone =
    zone.toUpperCase().trim();

    if(zone.includes("PPD")){

        return null;

    }

    if(zone.includes("PADANG SERAI")){

        return "Padang Serai";

    }

    if(zone.includes("KULIM")){

        return "Kulim";

    }

    if(zone.includes("SUNGAI ULAR")){

        return "Sungai Ular";

    }

    if(zone.includes("BANDAR BAHARU")){

        return "Bandar Baharu";

    }

    if(zone.includes("SERDANG")){

        return "Serdang";

    }

    return null;

}


/*======================================================
 FIREBASE STATUS
======================================================*/

function updateFirebaseStatus(){

    if(firebaseStatusEl){

        firebaseStatusEl.textContent=
        "ONLINE";

    }

}


/*======================================================
 INIT
======================================================*/

function initDashboard(){

    updateFirebaseStatus();

    updateKPI();

}


initDashboard();

/*======================================================
 TOTAL STAFF
======================================================*/

onSnapshot(staffRef,(snapshot)=>{

    dashboardData.totalMembers =
    snapshot.size;

    updateKPI();

});

/*======================================================
STAFF BY ZONE
======================================================*/

onSnapshot(staffRef,(snapshot)=>{

    Object.keys(zoneData).forEach(zone=>{

        zoneData[zone].ahli=0;

    });

    snapshot.forEach(doc=>{

        const staff=
        doc.data();

        const zone =
        getZoneKey(
        staff.zone
        );

        if(zone && zoneData[zone]){

            zoneData[zone].ahli++;

        }

    });

    updateZones();

});


/*======================================================
 LOAD KPI REALTIME (STAFF + USERS)
======================================================*/

let staffCache = [];
let usersCache = [];

function refreshRealtimeDashboard(){
    const today = leaveDay = todayMY();

    dashboardData.officeMembers = 0;
    dashboardData.activeMovement = 0;
    dashboardData.absentMembers = 0;
    dashboardData.totalTasks = 0;

    movementList = [];

    Object.keys(zoneData).forEach(zone=>{

        zoneData[zone].office = 0;
        zoneData[zone].movement = 0;
        zoneData[zone].absent = 0;

    });

    staffCache.forEach(staff=>{

        const zone = getZoneKey(staff.zone);

        switch(currentStaffStatus(staff, today)){

    case "office":

        dashboardData.officeMembers++;

        if(zone && zoneData[zone]){

            zoneData[zone].office++;

        }

        break;

    case "outsideschool":
    case "meeting":
    case "course":
    case "hrmis":

        dashboardData.activeMovement++;
        dashboardData.totalTasks++;

        movementList.push({

            uid: staff.uid || "",
            nama: staff.nama || "PTIS",
            role: staff.role || "",
            status: staff.currentStatus || "",
            zone: zone,
            lokasi: staff.currentLocation || "",
            aktiviti: staff.currentActivity || "",
            time: staff.updatedAt || null

        });

        if(zone && zoneData[zone]){

            zoneData[zone].movement++;

        }

        break;

    case "leave":

        dashboardData.absentMembers++;

        if(zone && zoneData[zone]){

            zoneData[zone].absent++;

        }

        break;

}

    });

    updateKPI();

    updateZones();

    renderMovement(movementList);

    renderStatusDetails();

    updateCoordinatorCard();

    renderBirthdayAnnouncements();

}

/*======================================================
  PENYELARAS PTIS DAERAH
======================================================*/

function updateCoordinatorCard(){

    const coordinator =

    staffCache.find(staff=>

        (staff.role || "")
        .toUpperCase()
        .includes("PENYELARAS")

    );

    if(!coordinator) return;

    /* ===============================
       PHOTO
    ============================== */

    const coordinatorPhoto =
    document.getElementById("coordinatorPhoto");

    if(coordinatorPhoto){

        coordinatorPhoto.src =
        coordinator.photoURL ||
        "assets/images/default-avatar.png";

    }

    /* ===============================
       NAME
    ============================== */

    document.getElementById("coordinatorName").textContent =
    coordinator.nama || "-";

    document.getElementById("coordinatorRole").textContent =
    coordinator.role || "-";

    document.getElementById("coordinatorLocation").textContent =
    coordinator.currentLocation || "-";

    document.getElementById("coordinatorActivity").textContent =
    coordinator.currentActivity || "-";

    /* ===============================
       UPDATED TIME
    ============================== */

    const updatedTime =
    coordinator.updatedAt
    ? coordinator.updatedAt.toDate()
    : null;

    document.getElementById("coordinatorTime").textContent =

    updatedTime

    ?

    updatedTime.toLocaleDateString(
        "ms-MY",
        {
            day:"numeric",
            month:"long",
            year:"numeric"
        }
    )

    +

    " • "

    +

    updatedTime.toLocaleTimeString(
        "ms-MY",
        {
            hour:"2-digit",
            minute:"2-digit"
        }
    )

    :

    "-";

    /* ===============================
       STATUS BADGE
    ============================== */

    const badge =
    document.getElementById("coordinatorBadge");

    const status =
    currentStaffStatus(coordinator)
    .toLowerCase();

    switch(status){

        case "office":

            badge.className =
            "px-5 py-3 rounded-full bg-green-500/20 text-green-300 font-bold";

            badge.innerHTML =
            "🟢 Dalam Pejabat";

        break;

        case "outsideschool":

            badge.className =
            "px-5 py-3 rounded-full bg-yellow-500/20 text-yellow-300 font-bold";

            badge.innerHTML =
            "🚗 Luar Bertugas";

        break;

        case "meeting":

            badge.className =
            "px-5 py-3 rounded-full bg-blue-500/20 text-blue-300 font-bold";

            badge.innerHTML =
            "👥 Mesyuarat";

        break;

        case "course":

            badge.className =
            "px-5 py-3 rounded-full bg-purple-500/20 text-purple-300 font-bold";

            badge.innerHTML =
            "🎓 Berkursus";

        break;

        case "hrmis":

            badge.className =
            "px-5 py-3 rounded-full bg-cyan-500/20 text-cyan-300 font-bold";

            badge.innerHTML =
            "📄 HRMIS";

        break;

        case "leave":

            badge.className =
            "px-5 py-3 rounded-full bg-red-500/20 text-red-300 font-bold";

            badge.innerHTML =
            "🌴 Cuti";

        break;

        default:

            badge.className =
            "px-5 py-3 rounded-full bg-slate-500/20 text-slate-300 font-bold";

            badge.innerHTML =
            "⚪ Tidak Diketahui";

    }

}

onSnapshot(staffRef, { includeMetadataChanges: true }, (snapshot)=>{
    reminderStaffReady = !snapshot.metadata.fromCache;

    staffCache=[];

    snapshot.forEach(doc=>{

        staffCache.push({

            uid:doc.id,

            ...doc.data()

        });

    });

    refreshRealtimeDashboard();
    renderMovementReminder();
}, () => {
    reminderStaffReady = false;
    renderMovementReminder();
});

onSnapshot(usersRef,(snapshot)=>{

    usersCache=[];

    snapshot.forEach(doc=>{

        usersCache.push({

            uid:doc.id,

            ...doc.data()

        });

    });

    refreshRealtimeDashboard();

});

setInterval(renderMovementReminder, 15 * 60 * 1000);

/*======================================================
  DIRECTORY SHORTCUT
======================================================*/

const directoryCard =
document.getElementById("directoryCard");

if(directoryCard){

    console.log("✅ Directory Card Loaded");

    directoryCard.addEventListener(

        "click",

        ()=>{

            console.log("📂 Open Directory");

            window.location.href =
            "directory.html";

        }

    );

}

/* ======================================================
   MAKLUMAN HARI LAHIR
====================================================== */

function renderBirthdayAnnouncements() {
  const container = document.getElementById(
    "birthdayAnnouncements"
  );

  if (!container) return;

  // Sentiasa gunakan tarikh Malaysia.
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "numeric"
  }).formatToParts(new Date());

  const todayDay = Number(
    parts.find(part => part.type === "day").value
  );

  const todayMonth = Number(
    parts.find(part => part.type === "month").value
  );

  const birthdays = staffCache
    .filter(staff =>
      Number(staff.birthDay) === todayDay &&
      Number(staff.birthMonth) === todayMonth
    )
    .sort((a, b) =>
      String(a.nama || "").localeCompare(
        String(b.nama || ""),
        "ms"
      )
    );

  const birthdayCount = document.getElementById("birthdayCount");

  if (birthdayCount) {
    birthdayCount.textContent = birthdays.length;
  }

  container.replaceChildren();

  if (!birthdays.length) {
    const message = document.createElement("p");
    message.className = "text-sm text-slate-500";
    message.textContent =
      "Tiada sambutan hari lahir pada hari ini.";
    container.append(message);
    return;
  }

  birthdays.forEach(staff => {
    const nama = String(staff.nama || "Warga PTIS");

    const card = document.createElement("article");
    card.className =
      "rounded-2xl border border-amber-200 " +
      "bg-amber-50 p-5 flex flex-col sm:flex-row " +
      "sm:items-center sm:justify-between gap-4";

    const profile = document.createElement("div");
    profile.className = "flex items-start gap-4 min-w-0 flex-1";

    const avatar = document.createElement("div");
    avatar.className =
    "w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-full " +
    "bg-amber-100 border-2 border-amber-200 overflow-hidden " +
    "flex items-center justify-center font-bold text-amber-800";

    const initials = nama.trim().split(/\s+/)
    .slice(0, 2)
    .map(word => Array.from(word)[0] || "")
    .join("")
    .toUpperCase();

    avatar.textContent = initials || "PT";

    const email = String(staff.email || "").trim().toLowerCase();

    const matchingUsers = email
    ? usersCache.filter(user =>
        String(user.email || "").trim().toLowerCase() === email
        )
    : [];

    const photoCandidates = [
    staff.photoURL,
    matchingUsers.length === 1 ? matchingUsers[0].photoURL : ""
    ].filter(value => typeof value === "string" && value.trim());

    const photoURL = photoCandidates.find(value => {
    try {
        return new URL(value).protocol === "https:";
    } catch {
        return false;
    }
    });

    if (photoURL) {
    const photo = document.createElement("img");
    photo.className = "w-full h-full object-cover";
    photo.alt = "Gambar profil " + nama;
    photo.referrerPolicy = "no-referrer";

    photo.onerror = () => {
        avatar.replaceChildren();
        avatar.textContent = initials || "PT";
    };

    photo.src = photoURL.trim();
    avatar.replaceChildren(photo);
    }

    const info = document.createElement("div");
    info.className = "min-w-0 flex-1";

    const label = document.createElement("p");
    label.className =
      "text-xs font-bold uppercase tracking-wider " +
      "text-amber-700";
    label.textContent = "🎂 Selamat Hari Lahir";

    const name = document.createElement("h3");
    name.className =
      "mt-2 text-lg font-bold text-slate-900 break-words";
    name.textContent = nama;

    const role = document.createElement("p");
    role.className = "mt-1 text-sm text-slate-600";
    const jawatan = String(staff.role || "Ahli PTIS").trim();
    const rawZone = String(staff.zone || "").trim();
    const zon = getZoneKey(rawZone);

    role.textContent = zon
    ? `${jawatan} • Zon ${zon}`
    : rawZone
        ? `${jawatan} • ${rawZone}`
        : jawatan;

    const wish = document.createElement("p");
    wish.className =
      "mt-3 text-sm leading-relaxed text-slate-600";
    wish.textContent =
      "Semoga dikurniakan kesihatan yang baik, " +
      "dimurahkan rezeki dan dipermudahkan segala urusan.";

    info.append(label, name, role, wish);
    profile.append(avatar, info);
    card.append(profile);

    // Terima nombor tempatan atau format antarabangsa.
    let phone = String(staff.phone || staff.telefon || "")
      .trim()
      .replace(/[\s()+-]/g, "");

    if (phone.startsWith("00")) {
      phone = phone.slice(2);
    }

    if (phone.startsWith("0")) {
      phone = "60" + phone.slice(1);
    }

    if (/^[1-9]\d{7,14}$/.test(phone)) {
      const message =
        `Selamat Hari Lahir, ${nama}!\n\n` +
        "Semoga dikurniakan kesihatan yang baik, " +
        "dimurahkan rezeki, diberkati usia dan " +
        "dipermudahkan segala urusan.\n\n" +
        "Semoga terus cemerlang dalam perkhidmatan " +
        "dan berbahagia bersama keluarga.";

      const link = document.createElement("a");
      link.href =
        `https://wa.me/${phone}?text=` +
        encodeURIComponent(message);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className =
        "inline-flex items-center justify-center " +
        "rounded-xl bg-green-600 hover:bg-green-700 " +
        "px-5 py-3 text-sm font-semibold text-white " +
        "transition shrink-0";
      link.textContent = "💬 Ucapan";
      link.setAttribute(
        "aria-label",
        `Ucap selamat hari lahir kepada ${nama} melalui WhatsApp`
      );

      card.append(link);
    }

    container.append(card);
  });
}

// Semak pertukaran hari ketika halaman masih terbuka.
setInterval(renderBirthdayAnnouncements, 60000);

// Semak semula apabila pengguna kembali ke halaman.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderBirthdayAnnouncements();
  }
});

/* ======================================================
   MAKLUMAT KAD STATUS
   Menggunakan staffCache yang sama dengan kiraan KPI.
====================================================== */
let selectedStatusCard = null;
let statusCardTrigger = null;
let previousBodyOverflow = "";
const statusDialog = document.getElementById("statusDetailsDialog");
const statusSearch = document.getElementById("statusDetailsSearch");

function statusUpdatedAtMillis(staff) {
    const timestamp = staff.updatedAt?.toDate?.()?.getTime();
    return Number.isFinite(timestamp) ? timestamp : -Infinity;
}

function renderStatusDetails() {
    if (!statusDialog?.open || !selectedStatusCard) return;

    const activeStatuses = ["outsideschool", "meeting", "course", "hrmis"];
    const labels = {
        office: "Dalam Pejabat", outsideschool: "Keluar Bertugas",
        meeting: "Mesyuarat", course: "Kursus", hrmis: "HRMIS", leave: "Cuti"
    };
    const titles = {
        office: "Ahli Dalam Pejabat",
        movement: "Ahli Keluar Bertugas",
        leave: "Ahli Tidak Hadir / Cuti",
        tasks: "Tugasan Semasa"
    };
    const search = (statusSearch.value || "").trim().toLocaleLowerCase("ms-MY");
    const members = staffCache.filter(staff => {
        const status = currentStaffStatus(staff);
        if (selectedStatusCard === "office") return status === "office";
        if (selectedStatusCard === "leave") return status === "leave";
        return activeStatuses.includes(status);
    });
    const filtered = members.filter(staff =>
        [staff.nama, staff.zone, staff.currentLocation, staff.currentActivity]
            .join(" ").toLocaleLowerCase("ms-MY").includes(search)
    ).sort((a, b) => {
        const aTime = statusUpdatedAtMillis(a);
        const bTime = statusUpdatedAtMillis(b);
        if (aTime !== bTime) return bTime - aTime;
        return String(a.nama || "").localeCompare(String(b.nama || ""), "ms-MY");
    });

    document.getElementById("statusDetailsTitle").textContent = titles[selectedStatusCard];
    document.getElementById("statusDetailsCount").textContent =
        "Memaparkan " + filtered.length + " daripada " + members.length +
        (selectedStatusCard === "tasks" ? " tugasan semasa." : " ahli.");
    const list = document.getElementById("statusDetailsList");
    list.replaceChildren();

    function addText(parent, tag, value, className = "") {
        const el = document.createElement(tag);
        el.className = className;
        el.textContent = value;
        parent.append(el);
    }

    if (!filtered.length) {
        addText(list, "p", search ? "Tiada hasil carian." : "Tiada rekod untuk kategori ini.");
        return;
    }
    filtered.forEach(staff => {
        const item = document.createElement("article");
        item.className = "status-detail-item";
        addText(item, "h3", staff.nama || "Ahli PTIS");
        addText(item, "p", [staff.role, staff.zone].filter(Boolean).join(" • ") || "—");
        const status = currentStaffStatus(staff);
        addText(item, "span", labels[status] || "Tidak diketahui", "status-detail-badge");
        addText(item, "p", "Lokasi: " + (staff.currentLocation || "Tidak dinyatakan"));
        addText(item, "p", "Aktiviti: " + (staff.currentActivity || "Tidak dinyatakan"));
        // Paparkan jenis cuti hanya jika tersedia pada rekod staff.
        if (status === "leave" && staff.leaveType) {
            addText(item, "p", "Jenis cuti: " + staff.leaveType);
        }
        let updated = "Tidak direkodkan";
        try {
            const date = staff.updatedAt?.toDate?.();
            if (date && Number.isFinite(date.getTime())) {
                updated = new Intl.DateTimeFormat("ms-MY", {
                    timeZone: "Asia/Kuala_Lumpur", day: "2-digit",
                    month: "short", year: "numeric", hour: "2-digit",
                    minute: "2-digit", hour12: false
                }).format(date);
            }
        } catch {}
        addText(item, "p", "Kemas kini terakhir: " + updated);
        list.append(item);
    });
}

if (statusDialog && statusSearch) {
    document.querySelectorAll("[data-status-card]").forEach(card => {
        const open = () => {
            selectedStatusCard = card.dataset.statusCard;
            statusCardTrigger = card;
            statusSearch.value = "";
            previousBodyOverflow = document.body.style.overflow;
            statusDialog.showModal();
            document.body.style.overflow = "hidden";
            renderStatusDetails();
            statusSearch.focus();
        };
        card.addEventListener("click", open);
        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open();
            }
        });
    });
    statusSearch.addEventListener("input", renderStatusDetails);
    document.getElementById("statusDetailsClose").addEventListener("click", () => statusDialog.close());
    statusDialog.addEventListener("close", () => {
        document.body.style.overflow = previousBodyOverflow;
        selectedStatusCard = null;
        statusCardTrigger?.focus();
    });
}

setInterval(() => { if (leaveDay !== todayMY()) refreshRealtimeDashboard(); }, 30000);

const calendarActions = document.getElementById("liveMovementTotal")?.parentElement;
if (calendarActions && !document.getElementById("movementCalendarLink")) {
    const link = document.createElement("a");
    link.id = "movementCalendarLink";
    link.href = "kalendar-pergerakan.html";
    link.className = "mt-3 inline-block rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500";
    link.textContent = "Lihat Kalendar →";
    calendarActions.append(link);
}