import { todayMY, activeLeave, hasLeaveRange, isDateKey } from "./leave-range.js";

const uidOf = value => String(value ?? "").trim();
const emailOf = value => uidOf(value).toLowerCase();
const reminderNonWorkingDates = new Set(["2026-12-27"]); // Cuti ganti Krismas

function reminderWorkingDays(last, now) {
    if (!Number.isFinite(last)) return null;
    if (last >= now) return 0;
    const day = 86400000;
    const malaysiaOffset = 8 * 3600000;
    const start = last + malaysiaOffset;
    const end = now + malaysiaOffset;
    let elapsed = 0;
    for (let midnight = Math.floor(start / day) * day; midnight < end; midnight += day) {
        const localDate = new Date(midnight);
        const weekday = localDate.getUTCDay();
        const dateKey = localDate.toISOString().slice(0, 10);
        if (weekday === 5 || weekday === 6 || reminderNonWorkingDates.has(dateKey)) continue;
        elapsed += Math.min(end, midnight + day) - Math.max(start, midnight);
    }
    return Math.floor(elapsed / day);
}


export function indexMovementReminder(rows, now = Date.now()) {
    const times = new Map(), leave = [];
    for (const row of rows) {
        if (row.type === "leave") leave.push(row);
        let at = row.createdAt?.toMillis?.();
        if (!Number.isFinite(at) && isDateKey(row.date)) {
            const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time ?? "") ? row.time : "00:00";
            const legacy = Date.parse(row.date + "T" + clock + ":00+08:00");
            if (legacy <= now) at = legacy;
        }
        if (!Number.isFinite(at)) continue;
        const uid = uidOf(row.uid), email = emailOf(row.email);
        for (const key of [uid && "uid:" + uid, email && "email:" + email]) {
            if (key) times.set(key, Math.max(at, times.get(key) ?? -Infinity));
        }
    }
    return { times, leave };
}

export function movementReminderFor(staff, index, now = Date.now(), today = todayMY()) {
    if (!index || !staff.nama) return null;
    const uid = uidOf(staff.uid || staff.id), email = emailOf(staff.email);
    if (!uid && !email) return null;
    if (index.leave.some(row =>
        (hasLeaveRange(row) ? activeLeave(row, today) : row.date === today) &&
        ((uid && uid === uidOf(row.uid)) || (email && email === emailOf(row.email)))
    )) return null;
    const last = Math.max(index.times.get("uid:" + uid) ?? -Infinity,
                          index.times.get("email:" + email) ?? -Infinity);
    const never = !Number.isFinite(last);
    const days = reminderWorkingDays(never ? staff.createdAt?.toMillis?.() : last, now);
    const group = days === null ? "missing" : days >= 3 ? "red" : days === 2 ? "amber" : null;
    return group ? {group, days, never} : null;
}
