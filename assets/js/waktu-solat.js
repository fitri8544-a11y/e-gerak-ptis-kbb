(() => {
  const grid = document.getElementById("directoryCard")?.parentElement;
  const noticeGrid = document.querySelector(".official-notice-grid");
  if ((!noticeGrid && !grid) || document.getElementById("egerak-solat")) return;
  const zones = { KDH05: "Bandar Baharu, Kulim", KDH04: "Baling", KDH02: "Kuala Muda, Yan, Pendang" };
  const prayers = [["fajr","Subuh"],["dhuhr","Zohor"],["asr","Asar"],["maghrib","Maghrib"],["isha","Isyak"]];
  const tz = "Asia/Kuala_Lumpur";
  const section = document.createElement("section");
  section.id = "egerak-solat";
  section.setAttribute("aria-labelledby", "egerak-solat-title");
  section.innerHTML = `
    <div class="solat-head">
      <div>
        <span class="solat-eyebrow">TAKWIM HARIAN</span>
        <h2 id="egerak-solat-title">Waktu Solat Hari Ini</h2>
      </div>
      <p class="solat-date"></p>
      <label>Zon waktu solat <select>${Object.entries(zones).map(([key,name]) => `<option value="${key}">${name}</option>`).join("")}</select></label>
    </div>
    <dl class="solat-times">${prayers.map(([,name]) => `<div><dt>${name}</dt><dd>—</dd></div>`).join("")}</dl>
    <div class="solat-footer"><a href="https://www.e-solat.gov.my/" target="_blank" rel="noopener noreferrer">Data e-Solat JAKIM melalui Waktu Solat Malaysia API</a>
      <span role="status"></span><button type="button" hidden>Cuba semula</button></div>`;
  const style = document.createElement("style");
  style.textContent = `
    #egerak-solat{box-sizing:border-box;width:100%;min-width:0;margin:1.5rem 0 0;padding:1rem 1.25rem;border:1px solid #dde5ec;border-top:3px solid #ad8a42;border-radius:1rem;background:#fff;color:#142b45;box-shadow:0 8px 24px #142b4509;display:grid;grid-template-columns:minmax(14rem,1fr) minmax(0,2.5fr);gap:.65rem 1.5rem;align-items:center}
    #egerak-solat .solat-head{display:grid;gap:.4rem;min-width:0}
    #egerak-solat .solat-eyebrow{font-size:.65rem;letter-spacing:.14em;font-weight:800;color:#795b20}
    #egerak-solat h2{margin:0;font-size:1.12rem;line-height:1.25;font-weight:800}
    #egerak-solat .solat-date{margin:0;color:#475569;font-size:.78rem}
    #egerak-solat label{display:grid;gap:.16rem;color:#475569;font-size:.72rem;font-weight:600}
    #egerak-solat select{width:min(100%,17rem);min-height:2.25rem;padding:.3rem .5rem;border:1px solid #cbd5e1;border-radius:.5rem;background:#f8fafc;color:#142b45;font:inherit;font-size:.82rem}
    #egerak-solat select:focus-visible,#egerak-solat a:focus-visible,#egerak-solat button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
    #egerak-solat .solat-times{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.5rem;margin:0}
    #egerak-solat .solat-times div{background:#f6f8fb;border:1px solid #e2e8f0;border-radius:.65rem;padding:.65rem .25rem;text-align:center}
    #egerak-solat dt{font-size:.72rem;font-weight:700;color:#475569}
    #egerak-solat dd{margin:.15rem 0 0;font-size:clamp(.84rem,1.3vw,1.15rem);font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
    #egerak-solat .solat-footer{grid-column:1/-1;border-top:1px solid #e8edf3;padding-top:.45rem;display:flex;flex-wrap:wrap;gap:.2rem .75rem;font-size:.7rem;color:#475569}
    #egerak-solat a,#egerak-solat button{text-decoration:underline;text-underline-offset:2px}
    @media(max-width:760px){#egerak-solat{grid-template-columns:minmax(0,1fr);gap:.7rem;padding:.85rem}#egerak-solat .solat-head{grid-template-columns:1fr}#egerak-solat dd{font-size:.83rem}}
    @media(max-width:460px){#egerak-solat .solat-times{grid-template-columns:repeat(3,minmax(0,1fr))}}
  `;
  document.head.append(style);
  const statsSection = grid?.parentElement;
  if (noticeGrid) {
    noticeGrid.before(section);
  } else if (statsSection?.tagName === "SECTION") {
    statsSection.before(section);
  } else {
    // If the page wraps the cards differently, keep the widget on its own row.
    grid.prepend(section);
    section.style.gridColumn = "1 / -1";
    section.style.marginTop = "0";
  }
  const select = section.querySelector("select");
  const dateLabel = section.querySelector(".solat-date");
  const status = section.querySelector('[role="status"]');
  const retry = section.querySelector("button");
  const values = section.querySelectorAll("dd");
  const cache = new Map();
  const dateKey = new Intl.DateTimeFormat("en-GB",{timeZone:tz,day:"2-digit",month:"short",year:"numeric"});
  const displayDate = new Intl.DateTimeFormat("ms-MY",{timeZone:tz,dateStyle:"long"});
  const normalize = value => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g,"");
  const formatTime = value => {
    if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) throw new Error("Waktu tidak sah");
    const [hour,minute] = value.split(":");
    return `${Number(hour)%12 || 12}:${minute} ${Number(hour)<12 ? "PG" : "PTG"}`;
  };
  try {
    const saved = localStorage.getItem("egerak-solat-zone");
    if (Object.hasOwn(zones,saved)) select.value = saved;
  } catch {}
  let active;
  let lastDate;
  async function refresh() {
    active?.abort();
    const request = active = new AbortController();
    const zone = select.value;
    const now = new Date();
    const today = lastDate = normalize(dateKey.format(now));
    dateLabel.textContent = displayDate.format(now);
    values.forEach(node => { node.textContent = "—"; });
    status.textContent = "Memuatkan waktu solat…";
    retry.hidden = true;
    const timeout = setTimeout(() => request.abort(),8000);
    try {
      const key = zone + ":" + today;
      let times = cache.get(key);
      if (!times) {
        const response = await fetch(`https://api.waktusolat.app/solat/${zone}`,{signal:request.signal,cache:"no-cache"});
        if (!response.ok) throw new Error("API tidak tersedia");
        const data = await response.json();
        const row = data.prayerTime?.find(item => normalize(item.date) === today);
        if (!row) throw new Error("Tiada jadual untuk tarikh ini");
        times = prayers.map(([field]) => formatTime(row[field]));
        cache.set(key,times);
      }
      if (request !== active) return;
      times.forEach((time,index) => { values[index].textContent = time; });
      status.textContent = "";
    } catch {
      if (request !== active) return;
      status.textContent = "Waktu solat tidak dapat dimuatkan.";
      retry.hidden = false;
    } finally {
      clearTimeout(timeout);
    }
  }
  select.addEventListener("change",() => {
    try { localStorage.setItem("egerak-solat-zone",select.value); } catch {}
    refresh();
  });
  retry.addEventListener("click",refresh);
  const checkDate = () => { if (normalize(dateKey.format(new Date())) !== lastDate) refresh(); };
  document.addEventListener("visibilitychange",() => { if (!document.hidden) checkDate(); });
  setInterval(checkDate,30000);
  refresh();
})();
