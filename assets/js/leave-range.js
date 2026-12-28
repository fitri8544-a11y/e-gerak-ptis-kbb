const malaysiaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kuala_Lumpur" });
export const todayMY = () => malaysiaDate.format(new Date());
export function isDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}
export const hasLeaveRange = row => row.type === "leave" && isDateKey(row.date) &&
    isDateKey(row.endDate) && row.date <= row.endDate;
export const activeLeave = (row, today) => hasLeaveRange(row) && row.date <= today && today <= row.endDate;
export const dateLabel = row => hasLeaveRange(row) && row.date !== row.endDate
    ? row.date + " – " + row.endDate : row.date || "-";
export const overlaps = (row, start, end) => isDateKey(row.date) &&
    row.date <= end && (hasLeaveRange(row) ? row.endDate : row.date) >= start;

export function memberOnLeave(member, rows, date) {
    if (!isDateKey(date)) return false;
    const uid = String(member.uid || member.id || "").trim();
    const email = String(member.email || "").trim().toLowerCase();
    return rows.some(row => row.type === "leave" && overlaps(row, date, date) &&
        ((uid && uid === String(row.uid || "").trim()) ||
        (email && email === String(row.email || "").trim().toLowerCase())));
}
