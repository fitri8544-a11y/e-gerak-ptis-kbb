import { db } from "./firebase.js";
import { todayMY, hasLeaveRange, isDateKey, overlaps } from "./leave-range.js";
import { collection, onSnapshot } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const byId = id => document.getElementById(id);
const calendar = byId("calendar");
const list = byId("records");
const formatMonth = new Intl.DateTimeFormat("ms-MY", { month:"long", year:"numeric", timeZone:"UTC" });
const formatDay = new Intl.DateTimeFormat("ms-MY", { dateStyle:"full", timeZone:"UTC" });
const dateFromKey = key => new Date(key + "T00:00:00Z");
const keyFromDate = date => date.toISOString().slice(0,10);
const firstOfMonth = date => new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1));
let selected = todayMY();
let month = firstOfMonth(dateFromKey(selected));
const dateInput = byId("jump-date");
const monthInput = byId("jump-month");
const yearInput = byId("jump-year");
const monthNames = new Intl.DateTimeFormat("ms-MY", {month:"long", timeZone:"UTC"});
for (let i = 0; i < 12; i++) {
    monthInput.add(new Option(monthNames.format(new Date(Date.UTC(2026,i,1))), String(i)));
}
let records = [];
let state = "loading";
const labels = {
    office:"Di Pejabat", outsideSchool:"Luar Pejabat", meeting:"Mesyuarat",
    course:"Kursus / Bengkel", leave:"Cuti", hrmis:"HRMIS 4 Jam"
};
const leaveLabels = { annualLeave:"Cuti Rehat", sickLeave:"Cuti Sakit", groupLeave:"Cuti Kelompok" };

function element(tag, text, style) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (style) el.className = style;
    return el;
}
function render() {
    byId("month").textContent = formatMonth.format(month);
    const endMonth = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth()+1,0));
    const monthStart = keyFromDate(month);
    const monthEnd = keyFromDate(endMonth);
    const grouped = new Map();
    for (const row of records) {
        if (!overlaps(row, monthStart, monthEnd)) continue;
        const cursor = dateFromKey(row.date < monthStart ? monthStart : row.date);
        const end = hasLeaveRange(row) ? row.endDate : row.date;
        for (let key = keyFromDate(cursor); key <= end && key <= monthEnd; ) {
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(row);
            if (key === monthEnd) break;
            cursor.setUTCDate(cursor.getUTCDate()+1);
            key = keyFromDate(cursor);
        }
    }
    const frag = document.createDocumentFragment();
    for (const label of ["AHD","ISN","SEL","RAB","KHA","JUM","SAB"]) frag.append(element("span",label,"weekday"));
    for (let i=0;i<month.getUTCDay();i++) frag.append(element("span"));
    const today = todayMY();
    for (let day=1;day<=endMonth.getUTCDate();day++) {
        const key = monthStart.slice(0,8) + String(day).padStart(2,"0");
        const rows = grouped.get(key) || [];
        const leave = rows.filter(row => row.type === "leave").length;
        const movement = rows.length - leave;
        const button = element("button", "", "day");
        button.type = "button";
        button.dataset.date = key;
        button.setAttribute("aria-pressed",String(key===selected));
        button.setAttribute("aria-label",formatDay.format(dateFromKey(key))+
            (state==="ready" ? `, ${movement} rekod pergerakan, ${leave} rekod cuti` : ""));
        if (key===today) button.setAttribute("aria-current","date");
        button.append(element("span",String(day),"number"));
        if (movement) button.append(element("span",`P: ${movement}`,"badge move"));
        if (leave) button.append(element("span",`C: ${leave}`,"badge leave"));
        button.onclick = () => {
            selectDate(key);
        };
        frag.append(button);
    }
    const focused = calendar.contains(document.activeElement) ? document.activeElement.dataset.date : null;
    calendar.replaceChildren(frag);
    if (focused) calendar.querySelector(`[data-date="${focused}"]`)?.focus({preventScroll:true});
    byId("day-title").textContent = formatDay.format(dateFromKey(selected));
    const rows = grouped.get(selected) || [];
    byId("status").textContent = state==="error" ? "Rekod tidak dapat dimuatkan. Muat semula halaman untuk cuba lagi." :
        state==="loading" ? "Memuatkan rekod…" : rows.length ? `${rows.length} rekod untuk tarikh ini.` : "Tiada rekod pada tarikh ini.";
    const groups = new Map();
    for (const row of rows) {
        const type = Object.hasOwn(labels, row.type) ? row.type : "other";
        if (!groups.has(type)) groups.set(type, []);
        groups.get(type).push(row);
    }
    const cards = document.createDocumentFragment();
    for (const type of ["leave","office","meeting","outsideSchool","course","hrmis","other"]) {
        const items = groups.get(type);
        if (!items) continue;
        const card = element("section", "", "record-group group-" + type);
        const heading = element("h3", labels[type] || "Lain-lain");
        heading.append(element("span", `${items.length} rekod`, "badge"));
        const names = element("ul");
        for (const row of items.sort((a,b) => String(b.time || "").localeCompare(String(a.time || "")))) {
            const li = element("li");
            li.append(element("strong", String(row.name || row.nama || "Ahli PTIS")));
            if (type === "leave") {
                const subtype = Object.hasOwn(leaveLabels, row.statusOption)
                    ? leaveLabels[row.statusOption] : String(row.leaveType || "Cuti");
                li.append(element("span", subtype, "badge leave"));
            }
            names.append(li);
        }
        card.append(heading, names);
        cards.append(card);
    }
    list.replaceChildren(cards);
}
function selectDate(key) {
    selected = key;
    month = firstOfMonth(dateFromKey(key));
    dateInput.value = selected;
    monthInput.value = String(month.getUTCMonth());
    yearInput.value = String(month.getUTCFullYear());
    byId("prev").disabled = selected.slice(0,7) === "0100-01";
    byId("next").disabled = selected.slice(0,7) === "9999-12";
    render();
}
function changeMonth(step) {
    const target = new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+step,1));
    selectDate(keyFromDate(target));
}
byId("date-form").onsubmit = event => {
    event.preventDefault();
    if (isDateKey(dateInput.value)) selectDate(dateInput.value);
};
byId("month-form").onsubmit = event => {
    event.preventDefault();
    const target = new Date(Date.UTC(yearInput.valueAsNumber, Number(monthInput.value), 1));
    const today = todayMY();
    const key = keyFromDate(target);
    selectDate(today.slice(0,7) === key.slice(0,7) ? today : key);
};
byId("prev").onclick = () => changeMonth(-1);
byId("next").onclick = () => changeMonth(1);
byId("today").onclick = () => selectDate(todayMY());
selectDate(selected);
onSnapshot(collection(db,"movements"), {includeMetadataChanges:true}, snapshot => {
    if (snapshot.metadata.fromCache && state !== "ready") return;
    records = snapshot.docs.map(doc => doc.data()).filter(row => isDateKey(row.date));
    state = "ready";
    render();
}, () => { records = []; state = "error"; render(); });
