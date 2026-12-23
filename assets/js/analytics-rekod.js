import { db } from "./firebase.js";
import { todayMY, isDateKey, overlaps } from "./leave-range.js";
import { collection, getDocsFromServer } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const section = document.getElementById("analyticsSection");
if (section) setup(section);

function setup(section) {
    const panel = document.createElement("section");
    panel.className = "rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-lg";
    panel.setAttribute("aria-labelledby", "coverageTitle");
    panel.innerHTML = `
        <p class="text-xs font-bold tracking-widest text-blue-700 uppercase">Analitik Ahli</p>
        <h2 id="coverageTitle" class="mt-1 text-xl font-bold text-slate-900">Liputan Rekod Pergerakan</h2>
        <p class="mt-1 text-sm text-slate-600">Pilihan tarikh atau bulan di bawah digunakan untuk ketiga-tiga graf Analytics.</p>
        <div class="my-4 flex flex-wrap items-end gap-3 rounded-xl bg-slate-50 p-3">
            <label class="grid gap-1 text-sm font-semibold">Paparan
                <select data-mode class="rounded-lg border border-slate-300 bg-white px-3 py-2">
                    <option value="day">Tarikh</option><option value="month">Bulan</option>
                </select>
            </label>
            <label data-day-label class="text-sm font-semibold">Tarikh
                <input data-day type="date" class="block rounded-lg border border-slate-300 bg-white px-3 py-2">
            </label>
            <label data-month-label hidden class="text-sm font-semibold">Bulan
                <select data-month class="block rounded-lg border border-slate-300 bg-white px-3 py-2"></select>
            </label>
            <label data-year-label hidden class="text-sm font-semibold">Tahun
                <input data-year type="number" min="1000" max="9999" step="1" class="block w-28 rounded-lg border border-slate-300 bg-white px-3 py-2">
            </label>
            <button data-today type="button" class="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Hari Ini</button>
            <button data-reload type="button" class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50">Muat Semula</button>
        </div>
        <p data-status role="status" class="text-sm text-slate-600"></p>
        <div data-results class="mt-4"></div>
    `;
    section.firstElementChild?.after(panel);
    if (!panel.parentElement) section.append(panel);
    const get = key => panel.querySelector(`[data-${key}]`);
    const mode = get("mode");
    const monthFormat = new Intl.DateTimeFormat("ms-MY", { month: "long", year: "numeric", timeZone: "UTC" });
    const dayFormat = new Intl.DateTimeFormat("ms-MY", { dateStyle: "long", timeZone: "UTC" });
    for (let m = 1; m <= 12; m++) {
        const label = new Intl.DateTimeFormat("ms-MY", { month: "long", timeZone: "UTC" }).format(Date.UTC(2026, m - 1, 1));
        get("month").add(new Option(label, String(m)));
    }
    const chartSpecs = [
        { id: "activityChart", type: "bar", keys: ["meeting", "course", "leave", "hrmis"],
          labels: ["Mesyuarat", "Kursus", "Cuti", "HRMIS"], colors: ["#3b82f6", "#059669", "#d97706", "#e11d48"] },
        { id: "statusChart", type: "doughnut", keys: ["office", "outsideSchool"],
          labels: ["Dalam Pejabat", "Luar Pejabat"], colors: ["#3b82f6", "#e11d48"] }
    ];
    for (const spec of chartSpecs) {
        const original = section.querySelector("#" + spec.id);
        if (!original || typeof globalThis.Chart !== "function") continue;
        const wrapper = original.parentElement;
        const container = document.createElement("div");
        container.className = "p-4 sm:p-5";
        const caption = document.createElement("p");
        caption.className = "mb-2 text-sm text-slate-600";
        caption.setAttribute("role", "status");
        caption.textContent = "Memuatkan rekod…";
        const plot = document.createElement("div");
        plot.style.cssText = "position:relative;height:255px";
        const canvas = document.createElement("canvas");
        canvas.setAttribute("role", "img");
        plot.append(canvas);
        container.append(caption, plot);
        wrapper.after(container);
        wrapper.style.display = "none";
        Object.assign(spec, { caption, plot, canvas });
    }

    function updateCharts(records, selected, message = "") {
        const counts = new Map();
        if (records && selected) {
            for (const row of records) {
                if (overlaps(row, selected[0], selected[1])) counts.set(row.type, (counts.get(row.type) || 0) + 1);
            }
        }
        for (const spec of chartSpecs) {
            if (!spec.canvas) continue;
            const values = spec.keys.map(key => counts.get(key) || 0);
            const total = values.reduce((sum, n) => sum + n, 0);
            const summary = message || (total
                ? `${selected[2]} · ${total} rekod bagi kategori dalam graf ini`
                : `${selected[2]} · Tiada rekod bagi kategori dalam graf ini`);
            spec.caption.textContent = summary;
            spec.plot.hidden = !total;
            if (!total) continue;
            spec.canvas.setAttribute("aria-label", spec.labels.map((label, i) => `${label}: ${values[i]} rekod`).join(", "));
            if (spec.chart) {
                spec.chart.data.datasets[0].data = values;
                spec.chart.resize();
                spec.chart.update("none");
                continue;
            }
            spec.chart = new globalThis.Chart(spec.canvas, {
                type: spec.type,
                data: { labels: spec.labels, datasets: [{ data: values, backgroundColor: spec.colors, borderRadius: spec.type === "bar" ? 8 : 0 }] },
                options: { responsive: true, maintainAspectRatio: false, animation: false,
                    plugins: { legend: { display: spec.type === "doughnut", position: "bottom" } },
                    ...(spec.type === "bar" ? { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } : {})
                }
            });
        }
    }

    let data, loading = false, started = false;
    const normalize = value => String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
    const uidKey = value => String(value ?? "").trim();
    function setToday() {
        const today = todayMY();
        get("day").value = today;
        get("month").value = String(Number(today.slice(5, 7)));
        get("year").value = today.slice(0, 4);
        mode.value = "day";
    }
    function range() {
        if (mode.value === "day") {
            const date = get("day").value;
            return isDateKey(date) ? [date, date, dayFormat.format(new Date(date + "T00:00:00Z"))] : null;
        }
        const year = get("year").valueAsNumber;
        const month = Number(get("month").value);
        if (!Number.isInteger(year) || year < 1000 || year > 9999) return null;
        const start = new Date(Date.UTC(year, month - 1, 1));
        const end = new Date(Date.UTC(year, month, 0));
        return [start.toISOString().slice(0, 10), end.toISOString().slice(0, 10), monthFormat.format(start)];
    }
    function classify(start, end) {
        const [members, records] = data;
        const indices = [new Map(), new Map(), new Map()];
        members.forEach((member, i) => {
            [member.uid, member.email, member.key].forEach((value, j) => {
                if (!value) return;
                const matches = indices[j].get(value) ?? [];
                matches.push(i);
                indices[j].set(value, matches);
            });
        });
        const ever = new Set(), period = new Set();
        let ambiguous = 0;
        for (const row of records) {
            const uid = uidKey(row.uid), email = normalize(row.email);
            const matches = (uid && indices[0].get(uid)) ||
                (email && indices[1].get(email)) ||
                (!uid && !email && indices[2].get(normalize(row.name || row.nama)));
            if (!matches) continue;
            if (matches.length !== 1) { ambiguous++; continue; }
            ever.add(matches[0]);
            if (overlaps(row, start, end)) period.add(matches[0]);
        }
        const groups = [[], [], []];
        members.forEach((member, i) => groups[period.has(i) ? 0 : ever.has(i) ? 1 : 2].push(member.name));
        return { groups, ambiguous };
    }
    function element(tag, cls, text) {
        const node = document.createElement(tag);
        node.className = cls;
        if (text) node.textContent = text;
        return node;
    }
    function render() {
        get("day-label").hidden = mode.value !== "day";
        get("month-label").hidden = get("year-label").hidden = mode.value !== "month";
        const results = get("results");
        results.replaceChildren();
        if (!data) return;
        const selected = range();
        if (!selected) {
            get("status").textContent = "Sila pilih tarikh atau tahun yang sah.";
            updateCharts(null, null, get("status").textContent);
            return;
        }
        updateCharts(data[1], selected);
        const [start, end, label] = selected;
        const total = data[0].length;
        get("status").textContent = total ? `${label} · ${total} ahli dalam direktori` : "Tiada ahli dalam direktori.";
        if (!total) return;
        const {groups, ambiguous} = classify(start, end);
        const labels = ["Ada rekod dalam tempoh pilihan", "Pernah merekod, tetapi tiada dalam tempoh pilihan", "Tiada rekod pernah ditemui"];
        const colors = ["#047857", "#b45309", "#be123c"];
        groups.forEach((names, i) => {
            const item = element("div", "mb-4");
            item.append(element("div", "mb-1 text-sm font-semibold text-slate-800", `${labels[i]}: ${names.length} daripada ${total} ahli`));
            const meter = element("div", "h-3 overflow-hidden rounded-full bg-slate-100");
            meter.setAttribute("aria-hidden", "true");
            const fill = element("div", "h-full rounded-full");
            fill.style.width = `${100 * names.length / total}%`;
            fill.style.backgroundColor = colors[i];
            meter.append(fill);
            item.append(meter);
            if (i && names.length) {
                const details = element("details", "mt-2 text-sm text-slate-700");
                details.append(element("summary", "cursor-pointer font-semibold text-blue-700", `Lihat nama ahli (${names.length})`));
                const list = element("ul", "mt-2 list-disc space-y-1 pl-5");
                names.forEach(name => list.append(element("li", "break-words", name)));
                details.append(list);
                item.append(details);
            }
            results.append(item);
        });
        if (ambiguous) results.append(element("p", "text-sm text-amber-800",
            `${ambiguous} rekod dengan padanan ahli berganda tidak dikira. Semak identiti dalam direktori.`));
        results.append(element("p", "text-xs text-slate-500",
            "Kiraan berdasarkan pemilik rekod. Cuti bertempoh dikira jika bertindih dengan tempoh pilihan. Rekod tanpa tarikh sah hanya dikira dalam sejarah rekod."));
    }
    async function load() {
        if (loading) return;
        loading = true;
        get("reload").disabled = true;
        data = undefined;
        get("results").replaceChildren();
        get("status").textContent = "Memuatkan direktori dan sejarah pergerakan…";
        updateCharts(null, null, "Memuatkan rekod…");
        try {
            const [staff, movements] = await Promise.all([
                getDocsFromServer(collection(db, "staff")), getDocsFromServer(collection(db, "movements"))
            ]);
            data = [staff.docs.map(doc => {
                const row = doc.data();
                const name = String(row.nama || row.name || "").trim();
                return { name, key: normalize(name), uid: uidKey(row.uid || doc.id), email: normalize(row.email) };
            }).filter(row => row.name).sort((a, b) => a.name.localeCompare(b.name, "ms-MY")),
            movements.docs.map(doc => doc.data())];
            render();
        } catch {
            get("status").textContent = "Data tidak dapat dimuatkan. Semak sambungan dan akses admin, kemudian klik Muat Semula.";
            updateCharts(null, null, get("status").textContent);
        } finally {
            loading = false;
            get("reload").disabled = false;
        }
    }
    setToday();
    render();
    [mode, get("day"), get("month"), get("year")].forEach(input => input.addEventListener("change", render));
    get("today").onclick = () => { setToday(); render(); };
    get("reload").onclick = load;
    function open() {
        if (!started && !section.classList.contains("hidden")) {
            started = true;
            observer.disconnect();
            load();
        }
    }
    const observer = new MutationObserver(open);
    observer.observe(section, {attributes: true, attributeFilter: ["class"]});
    open();
}