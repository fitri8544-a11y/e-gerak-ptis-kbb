import { todayMY, isDateKey, hasLeaveRange, activeLeave, dateLabel, memberOnLeave } from "./leave-range.js";
/* =====================================================
   E-GERAK PTIS KBB V2
   Movement Manager V2
===================================================== */

/* =====================================================
   FIREBASE MODULAR
===================================================== */

import {
    startLiveLocation,
    stopLiveLocation,
    getCurrentLocation,
    getPlaceName
} from "./location.js";

import {

    auth,
    db

} from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {

    addDoc,
    collection,
    serverTimestamp,
    query,
    where,
    orderBy,
    onSnapshot,
    doc,
    getDoc,
    getDocs,
    getDocsFromServer,
    writeBatch,
    deleteDoc,
    updateDoc

} from
"https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* =====================================================
   GET STAFF DOCUMENT BY EMAIL
===================================================== */

async function getStaffDocByEmail(email){

    const q = query(

        collection(db,"staff"),

        where("email","==",email)

    );

    const snapshot = await getDocs(q);

    if(snapshot.empty){

        return null;

    }

    return snapshot.docs[0];

}

const MovementManager = {

    modal: null,
    fabButton: null,
    closeButton: null,
    cancelButton: null,
    saveButton: null,

    movementOptions: [
        ["office", "🏢 Di Pejabat", "office"],
        ["returnOffice", "🏢 Kembali ke Pejabat (Selesai Tugasan)", "office"],
        ["outsideOther", "🚗 Luar Pejabat / Lain-lain", "outsideSchool"],
        ["outsideSchool", "🏫 Lawatan Sekolah", "outsideSchool"],
        ["meeting", "👥 Mesyuarat", "meeting"],
        ["course", "🎓 Kursus / Bengkel", "course"],
        ["annualLeave", "🌴 Cuti Rehat", "leave", "Cuti Rehat (CR)"],
        ["sickLeave", "🏥 Cuti Sakit", "leave", "Cuti Sakit (MC)"],
        ["groupLeave", "🌴 Cuti Kelompok", "leave", "Cuti Kelompok"],
        ["hrmis", "📄 HRMIS (4 Jam)", "hrmis"]
    ],

    getMovementOption() {
        return this.movementOptions.find(([value]) => value === this.movementType?.value);
    },

    movementType: null,
    movementLocation: null,
    movementDate: null,
    movementTime: null,
    movementActivity: null,
    movementNote: null,
    calendarToggle: null,

    loadingOverlay: null,

    /* ======================================================
   COMPANION SELECT
====================================================== */

    companionSearch: null,

    companionList: null,

    selectedCompanionsContainer: null,

    selectedCompanions: [],

    allUsers: [],

    movementList: [],

    currentMovementList : [],

    unsubscribeCurrentMovement : null,

    unsubscribeMovement:null,

    currentPage:1,

    rowsPerPage:10,

    init() {

        this.modal = document.getElementById("movementModal");

        this.fabButton = document.getElementById("fabButton");
        this.closeButton = document.getElementById("closeModal");
        this.cancelButton = document.getElementById("cancelMovement");
        this.saveButton = document.getElementById("saveMovement");

        this.movementType = document.getElementById("movementType");
        if (this.movementType) {
            this.movementType.replaceChildren(
                new Option("-- Pilih Status --", ""),
                ...this.movementOptions.map(([value, label]) => new Option(label, value))
            );
        }

        this.movementLocation = document.getElementById("movementLocation");
        this.movementDate = document.getElementById("movementDate");
        if (this.movementDate?.parentElement) {
            const group = this.movementDate.parentElement;
            this.leaveDateLabel = group.querySelector("label");
            this.leaveDateLabel?.setAttribute("for", "movementDate");
            this.leaveEndGroup = document.createElement("div");
            this.leaveEndGroup.hidden = true;
            const label = document.createElement("label");
            label.htmlFor = "movementEndDate";
            label.textContent = "Tarikh Akhir";
            label.className = this.leaveDateLabel?.className || "block mb-2";
            const end = this.leaveEndDate = document.createElement("input");
            end.type = "date";
            end.id = "movementEndDate";
            end.className = this.movementDate.className;
            this.leaveEndGroup.append(label, end);
            group.after(this.leaveEndGroup);
            this.movementDate.addEventListener("change", () => {
                end.min = this.movementDate.value;
                if (!end.value || end.value < end.min) end.value = end.min;
                if (this.companionSearch?.value) this.searchCompanions();
                this.selectedCompanions = [];
                this.renderSelectedCompanions();
            });
        }
        this.movementTime = document.getElementById("movementTime");
        this.movementActivity = document.getElementById("movementActivity");
        this.movementNote = document.getElementById("movementNote");
        this.calendarToggle = document.getElementById("calendarToggle");

        this.companionSearch = document.getElementById("companionSearch");

        this.companionList = document.getElementById("companionList");

        this.selectedCompanionsContainer = document.getElementById("selectedCompanions");

        this.loadingOverlay =
        document.getElementById("loadingOverlay");

        this.registerEvents();

        this.loadCompanionUsers();

        onAuthStateChanged(auth, async (user) => {

            if (!user) return;

            this.loadCurrentStatus();

            await this.loadUserProfile(user);

            this.loadCurrentMovement();

            this.loadMovementHistory();

        });

    },

    registerEvents() {

        this.fabButton?.addEventListener(
            "click",
            ()=>this.openModal()
        );

        const adminMovementBtn =
        document.getElementById("adminMovementBtn");

        adminMovementBtn?.addEventListener(
            "click",
            ()=>this.openModal()
        );

        this.closeButton?.addEventListener(
            "click",
            ()=>this.closeModal()
        );

        this.cancelButton?.addEventListener(
            "click",
            ()=>this.closeModal()
        );

        this.modal?.addEventListener(
            "click",
            (e)=>{

                if(e.target===this.modal){

                    this.closeModal();

                }

            }
        );

        document.addEventListener(
            "keydown",
            (e)=>{

                if(e.key==="Escape"){

                    this.closeModal();

                }

            }
        );

        this.movementType?.addEventListener(

            "change",

            ()=>this.renderDynamicFields()

        );

        this.saveButton?.addEventListener(

            "click",

            ()=>this.saveMovement()

        );

/*==========================================
  GET CURRENT LOCATION
==========================================*/

const btnGetLocation =
document.getElementById("btnGetLocation");

btnGetLocation?.addEventListener(

    "click",

    async()=>{

        alert("Butang GPS ditekan");

        const status =
        document.getElementById("locationStatus");

        const input =
        document.getElementById("movementLocation");

        status.textContent =
        "📡 Mengesan lokasi...";

        try{

            const position =
            await getCurrentLocation();

            const lat =
            position.coords.latitude;

            const lng =
            position.coords.longitude;

            status.textContent =
            "📡 Mendapatkan nama lokasi...";

            const place =
            await getPlaceName(lat,lng);

            input.value =
            place;

            status.textContent =
            "🟢 Lokasi berjaya dikesan.";

        }

        catch(error){

            console.error(error);

            alert(
                "Kod: " + (error.code ?? "-") +
                "\nMesej: " + error.message
            );

            status.textContent =
            "🔴 " + error.message;

        }

    }

);


/*==========================================
  COMPANION SEARCH
==========================================*/

this.companionSearch?.addEventListener(

    "input",

    ()=>this.searchCompanions()

);

},

    /* ======================================================
   LOAD PTIS USERS
====================================================== */

async loadCompanionUsers(){

    try{

        const snapshot =
        await getDocs(
            collection(db,"staff")
        );

        this.allUsers = [];

        snapshot.forEach(doc=>{

            const data = doc.data();

            this.allUsers.push({

                uid: doc.id,

                email: data.email || "",

                role: data.role || "",

                zone: data.zone || "",

                status: data.status || "",

                name: data.nama || "Pengguna"

            });

        });

    }catch(error){

        console.error(
            "Load companion users:",
            error
        );

    }

},

/* ======================================================
   SEARCH COMPANION
====================================================== */

async searchCompanions(){
    if (!this.companionSearch || !this.companionList || this.companionSearch.disabled) return;
    const keyword = this.companionSearch.value.trim().toLowerCase();
    const date = this.movementDate.value;
    const current = () => !this.companionSearch.disabled &&
        this.companionSearch.value.trim().toLowerCase() === keyword && this.movementDate.value === date;
    if (!keyword || !isDateKey(date)) return this.renderCompanionList([]);
    try {
        this.companionLeaveCheck ??= this.loadLeaveRecords();
        const leave = await this.companionLeaveCheck;
        if (!current()) return;
        this.renderCompanionList(this.allUsers.filter(member =>
            member.name.toLowerCase().includes(keyword) && !memberOnLeave(member, leave, date)));
    } catch (error) {
        this.companionLeaveCheck = null;
        if (!current()) return;
        this.companionList.textContent = "Semakan cuti tidak berjaya. Cuba carian semula.";
        this.companionList.classList.remove("hidden");
    }
},

async loadLeaveRecords(){
    const snapshot = await getDocsFromServer(query(collection(db,"movements"), where("type","==","leave")));
    return snapshot.docs.map(doc => doc.data());
},

/* ======================================================
   RENDER COMPANION LIST
====================================================== */

renderCompanionList(users){

    if(!this.companionList) return;

    this.companionList.innerHTML="";

    if(users.length===0){

        this.companionList.classList.add("hidden");

        return;

    }

    this.companionList.classList.remove("hidden");

    users.forEach(user=>{

        const item =
        document.createElement("div");

        item.className =
        "px-4 py-3 cursor-pointer hover:bg-white/10 border-b border-white/10 transition";

        item.textContent = "👤 " + user.name;

        item.onclick = ()=>{
            if (this.companionSearch?.disabled) return;

            const exists =

            this.selectedCompanions.find(

                companion=>companion.uid===user.uid

            );

            if(exists){

                return;

            }

            this.selectedCompanions.push(user);

            this.renderSelectedCompanions();

            this.companionSearch.value="";

            this.companionList.innerHTML="";

            this.companionList.classList.add("hidden");

        };

        this.companionList.appendChild(item);

    });

},

/* ======================================================
   RENDER SELECTED COMPANIONS
====================================================== */

renderSelectedCompanions(){

    if(!this.selectedCompanionsContainer) return;

    this.selectedCompanionsContainer.innerHTML="";

    this.selectedCompanions.forEach(user=>{

        const badge =
        document.createElement("div");

        badge.className =

        "flex items-center gap-2 px-3 py-2 rounded-full bg-yellow-500/20 border border-yellow-500/30 text-yellow-300 text-sm";

        badge.innerHTML = `

            👤 ${user.name}

            <button
            type="button"
            class="font-bold">

                ✕

            </button>

        `;

        badge.querySelector("button").onclick = ()=>{

            this.selectedCompanions =

            this.selectedCompanions.filter(

                item=>item.uid!==user.uid

            );

            this.renderSelectedCompanions();

        };

        this.selectedCompanionsContainer.appendChild(

            badge

        );

    });

},

    openModal(){
        this.companionLeaveCheck = null;

        this.modal.classList.remove("hidden");

        this.modal.classList.add("flex");

        this.setCurrentDateTime();

        this.renderDynamicFields();

    },

    closeModal(){

        this.hideLoading();

        this.modal.classList.remove("flex");

        this.modal.classList.add("hidden");

        this.resetForm();

    },

    resetForm(){

        this.movementType.value="";

        this.movementLocation.value="";

        this.movementActivity.value="";

        this.movementNote.value="";

        this.calendarToggle.checked=false;

        this.selectedCompanions = [];

        this.renderSelectedCompanions();

        if(this.companionSearch){

            this.companionSearch.value="";

        }

        if(this.companionList){

            this.companionList.innerHTML="";

            this.companionList.classList.add("hidden");

        }

        this.setCurrentDateTime();

        const container =
        document.getElementById("dynamicContent");

        if(container){

            container.innerHTML="";

        }

    },

    setCurrentDateTime(){

        const now = new Date();

        const date =
        todayMY();

        const time =
        now.toLocaleTimeString(
            "en-GB",
            {
                hour:"2-digit",
                minute:"2-digit"
            }
        );

        this.movementDate.value=date;
        if (this.leaveEndDate) {
            this.leaveEndDate.value = date;
            this.leaveEndDate.min = date;
        }

        this.movementTime.value=time;

    },

    renderDynamicFields(){

    const container =
    document.getElementById("dynamicContent");

    const locationGroup =
    document.getElementById("locationGroup");

    const activityGroup =
    document.getElementById("activityGroup");

    const noteGroup =
    document.getElementById("noteGroup");

    const activityLabel =
    document.getElementById("activityLabel");

    const isLeave = this.getMovementOption()?.[2] === "leave";
    if (this.leaveEndGroup) this.leaveEndGroup.hidden = !isLeave;
    if (this.leaveDateLabel) this.leaveDateLabel.textContent = isLeave ? "Tarikh Mula" : "Tarikh";
    if (this.movementTime?.parentElement) this.movementTime.parentElement.hidden = isLeave;
    if (this.movementActivity) {
        this.movementActivity.disabled = isLeave;
        if (isLeave) this.movementActivity.value = "";
    }
    const companionGroup = document.getElementById("companionGroup");
    companionGroup?.classList.toggle("hidden", isLeave);
    if (this.companionSearch) this.companionSearch.disabled = isLeave;
    if (isLeave) {
        this.selectedCompanions = [];
        this.renderSelectedCompanions();
        if (this.companionSearch) this.companionSearch.value = "";
        this.renderCompanionList([]);
        locationGroup?.classList.add("hidden");
        activityGroup?.classList.add("hidden");
        noteGroup?.classList.add("hidden");
        if (container) container.replaceChildren();
        return;
    }

    if(!container) return;

    container.innerHTML = "";

    // Reset paparan
    locationGroup?.classList.remove("hidden");
    activityGroup?.classList.remove("hidden");
    noteGroup?.classList.remove("hidden");

    activityLabel.textContent = "Aktiviti";

    this.movementActivity.placeholder =
    "Nyatakan aktiviti";

    switch(this.movementType.value){

        case "office":
            this.movementActivity.placeholder = "Contoh: Tugasan di pejabat";
            break;

        case "returnOffice":

            activityLabel.textContent =
            "Ringkasan Tugasan";

            this.movementActivity.placeholder =
            "Contoh : Selesai penyelenggaraan dan kembali ke pejabat.";

        break;

        case "outsideOther":
            activityLabel.textContent = "Aktiviti / Tujuan";
            this.movementActivity.placeholder = "Contoh: Urusan rasmi di luar pejabat";
            break;

        case "outsideSchool":

            activityLabel.textContent =
            "Aktiviti / Tujuan Lawatan";

            this.movementActivity.placeholder =
            "Contoh : Lawatan penyelenggaraan SK Taman Mahsuri";

        break;

        case "meeting":

            activityLabel.textContent =
            "Nama Mesyuarat / Aktiviti";

            this.movementActivity.placeholder =
            "Contoh : Mesyuarat JTK Bil.2";

        break;

        case "course":

            activityLabel.textContent =
            "Nama Kursus / Aktiviti";

            this.movementActivity.placeholder =
            "Contoh : Bengkel AI";

        break;

        case "annualLeave":
        case "sickLeave":
        case "groupLeave":
            locationGroup?.classList.add("hidden");
            activityGroup?.classList.add("hidden");
            noteGroup?.classList.add("hidden");
            break;

        case "hrmis":

            activityLabel.textContent =
            "Tujuan HRMIS (4 Jam)";

            this.movementActivity.placeholder =
            "Contoh : Urusan Bank";

        break;

    }

},

validateForm(){
    const option = this.getMovementOption();
    if (!option) {
        alert("Sila pilih Status Pergerakan.");
        return false;
    }

    if (option[2] === "leave") {
        const start = this.movementDate?.value;
        const end = this.leaveEndDate?.value;
        if (!isDateKey(start) || !isDateKey(end) || end < start) {
            alert("Sila pilih Tarikh Mula dan Tarikh Akhir yang sah. Tarikh Akhir tidak boleh lebih awal.");
            return false;
        }
        return true;
    }

    if (!this.movementLocation.value.trim()) {
        alert("Sila masukkan Lokasi.");
        return false;
    }

    if (!this.movementActivity.value.trim()) {
        alert("Sila masukkan Aktiviti.");
        return false;
    }

    return true;
},

async saveMovement(){

    if(this.savingMovement || !this.validateForm()) return;

    const user = auth.currentUser;

    if(!user){

        alert("Sila log masuk semula.");

        return;

    }

    const [statusOption, , movementType, leaveType = ""] = this.getMovementOption();
    const isLeave = movementType === "leave";
    const movementData={

        uid:user.uid,

        email:user.email,

        name:user.displayName || "",

        companions:

        this.selectedCompanions.map(user=>({

            uid:user.uid,

            name:user.name,

            email:user.email,

            role:user.role,

            zone:user.zone

        })),

        type:movementType,
        statusOption,

        location:isLeave ? "" : this.movementLocation.value.trim(),

        date:this.movementDate.value,

        ...(isLeave ? { endDate: this.leaveEndDate.value } : {}),
        time:isLeave ? "" : this.movementTime.value,

        activity:isLeave ? "" : this.movementActivity.value.trim(),

        note:isLeave ? "" : this.movementNote.value.trim(),

        calendar:this.calendarToggle.checked,

        leaveType,

        status:"AKTIF",

        createdAt:
        serverTimestamp()

    };

    this.savingMovement = true;
    this.showLoading();

    try{
    if (!isLeave && movementData.companions.length) {
        const leave = await this.loadLeaveRecords();
        const blocked = movementData.companions.filter(member => memberOnLeave(member, leave, movementData.date));
        if (blocked.length) {
            alert("Rakan sedang bercuti pada tarikh pergerakan: " + blocked.map(member => member.name).join(", "));
            this.selectedCompanions = this.selectedCompanions.filter(member => !memberOnLeave(member, leave, movementData.date));
            this.renderSelectedCompanions();
            this.companionLeaveCheck = Promise.resolve(leave);
            this.searchCompanions();
            return;
        }
    }



    if (isLeave) {
        movementData.companions = [];
        movementData.calendar = false;
    }

    await addDoc(

        collection(db,"movements"),

        movementData

    );

/*==========================================
  UPDATE STAFF STATUS
==========================================*/

if (!isLeave) {
const batch = writeBatch(db);

/* Status mengikut jenis pergerakan */

/* ==========================================
   STATUS KEAHLIAN PTIS
========================================== */

const staffStatus = "aktif";

/* ===============================
   UPDATE KETUA
================================ */

const myStaffDoc =
await getStaffDocByEmail(
    user.email
);

if(myStaffDoc){

    batch.update(

        myStaffDoc.ref,

        {

            status: staffStatus,

            currentStatus: movementType,

            currentLocation:
            this.movementLocation.value.trim(),

            currentActivity:
            this.movementActivity.value.trim(),

            updatedAt:
            serverTimestamp()

        }

    );

}

/* ===============================
   UPDATE RAKAN
================================ */

for(const companion of movementData.companions){

    const companionStaffDoc =
    await getStaffDocByEmail(
        companion.email
    );

    if(companionStaffDoc){

        batch.update(

            companionStaffDoc.ref,

            {

                status: staffStatus,

                currentStatus: movementType,

                currentLocation:
                this.movementLocation.value.trim(),

                currentActivity:
                this.movementActivity.value.trim(),

                updatedAt:
                serverTimestamp()

            }

        );

    }

}

await batch.commit();
}

    /*==========================================
      LIVE LOCATION
    ==========================================*/

    if (!isLeave || activeLeave(movementData, todayMY())) switch(movementType){

        case "outsideSchool":

        case "meeting":

        case "course":

            await startLiveLocation();

            break;

        default:

            await stopLiveLocation();

            break;

    }

    this.hideLoading();

    alert("Pergerakan berjaya disimpan.");

    this.closeModal();

}catch(error){

    console.error(error);

    this.hideLoading();

    alert("Ralat semasa menyimpan data atau menyemak cuti rakan. Sila cuba lagi.");

} finally {
    this.savingMovement = false;
    this.hideLoading();
}

},

loadCurrentStatus(){

    console.log("loadCurrentStatus dipanggil");

    const user = auth.currentUser;

    if(!user) return;

    const statusTitle =
    document.getElementById("currentStatus");

    const statusLocation =
    document.getElementById("currentLocation");

    const statusActivity =
    document.getElementById("currentActivity");

    const statusTime =
    document.getElementById("currentTime");

    const q = query(

        collection(db,"movements"),

        where("uid","==",user.uid),

        orderBy("createdAt","desc")

    );

    onSnapshot(q,(snapshot)=>{

        if(snapshot.empty){

            return;

        }

        const records = snapshot.docs.map(doc => doc.data());
        const today = todayMY();
        const data = records.find(row => activeLeave(row, today)) ||
            records.find(row => !hasLeaveRange(row)) || { type: "office" };

        const statusMap={

            office:"🟢 DI PEJABAT",

            outsideSchool:"🚗 LUAR BERTUGAS",

            meeting:"👥 MESYUARAT",

            course:"🎓 BERKURSUS",

            leave:"🌴 CUTI",

            hrmis:"📄 HRMIS"

        };

        if(statusTitle){

            statusTitle.textContent =
            statusMap[data.type] || data.type;

        }

        if(statusLocation){

            statusLocation.textContent =
            data.location || "-";

        }

        if(statusActivity){

            statusActivity.textContent =
            data.activity || "-";

        }

        if(statusTime){

            statusTime.textContent =
            hasLeaveRange(data) ? dateLabel(data) : data.time || "-";

        }

    });

},

/* =====================================================
   LOAD MOVEMENT HISTORY
===================================================== */

loadMovementHistory(){

    const user =
    auth.currentUser;

    if(!user) return;

    if(this.unsubscribeMovement){

        this.unsubscribeMovement();

    }

    let movementQuery;

if(this.currentUserRole === "admin"){

    movementQuery = query(

        collection(db,"movements"),

        orderBy("createdAt","desc")

    );

}else{

    movementQuery = query(

        collection(db,"movements"),

        where("uid","==",user.uid),

        orderBy("createdAt","desc")

    );

}

    this.unsubscribeMovement =
    onSnapshot(movementQuery,(snapshot)=>{

        this.movementList=[];

        snapshot.forEach(doc=>{

            this.movementList.push({

                id:doc.id,

                ...doc.data()

            });

        });

        this.renderMovementTable();

    });

},

/* =====================================================
   RENDER TABLE
===================================================== */

renderMovementTable(){

    const tbody =
    document.getElementById("movementTable");

    if(!tbody) return;

    tbody.innerHTML="";

    if(this.movementList.length===0){

        tbody.innerHTML=`

        <tr>

            <td
            colspan="5"
            class="text-center py-8 text-slate-400">

                Tiada rekod.

            </td>

        </tr>

        `;

        return;

    }

    const start =
    (this.currentPage-1)
    *
    this.rowsPerPage;

    const pageData =
    this.movementList.slice(

        start,

        start+this.rowsPerPage

    );

    const statusMap={

        office:"🟢 Di Pejabat",

        outsideSchool:"🚗 Luar Bertugas",

        meeting:"👥 Mesyuarat",

        course:"🎓 Kursus",

        leave:"🌴 Cuti",

        hrmis:"📄 HRMIS"

    };

    pageData.forEach(item=>{

        tbody.innerHTML+=`

        <tr
        class="border-b hover:bg-slate-50">

            <td class="px-5 py-4">

                ${dateLabel(item)}

            </td>

            <td class="px-5 py-4">

    ${item.time || "-"}

</td>

<td class="px-5 py-4 font-semibold">

    ${item.name || item.nama || this.currentUserName || "-"}

</td>

<td class="px-5 py-4">

    ${statusMap[item.type] || item.type}

</td>

            <td class="px-5 py-4">

                ${item.location||"-"}

            </td>

            <td class="px-5 py-4">

                ${item.activity||"-"}

            </td>

        </tr>

        `;

    });

    this.renderMovementPagination();

},

/* =====================================================
   PAGINATION
===================================================== */

renderMovementPagination(){

    const container =
    document.getElementById("movementPagination");

    container.innerHTML="";

    const totalPages =

    Math.ceil(

        this.movementList.length

        /

        this.rowsPerPage

    );

    if(totalPages<=1){

        return;

    }

    container.classList.add("flex-wrap");
    const current = this.currentPage;
    const add = (text, page, disabled = false) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = text;
        btn.disabled = disabled;
        btn.className = "px-3 py-2 rounded-lg disabled:opacity-40 " +
            (typeof text === "number" && page === current
                ? "bg-blue-600 text-white" : "bg-slate-200 hover:bg-slate-300");
        if (typeof text === "number" && page === current) btn.setAttribute("aria-current", "page");
        btn.onclick = () => { this.currentPage = page; this.renderMovementTable(); };
        container.append(btn);
    };
    add("‹ Sebelum", current - 1, current <= 1);
    let previous = 0;
    for (const page of [...new Set([1, 2, current - 1, current, current + 1, totalPages])].sort((a,b) => a-b)) {
        if (page < 1 || page > totalPages) continue;
        if (previous && page - previous > 1) container.append("…");
        add(page, page);
        previous = page;
    }
    add("Seterusnya ›", current + 1, current >= totalPages);

},

loadCurrentMovement(){

    if(this.unsubscribeCurrentMovement){

        this.unsubscribeCurrentMovement();

    }

    const movementQuery = query(

        collection(db,"movements"),

        orderBy("createdAt","desc")

    );

    this.unsubscribeCurrentMovement =
    onSnapshot(movementQuery,(snapshot)=>{

        const latestMovement = Object.create(null);
        const today = todayMY();

        snapshot.forEach(doc=>{

            const data = doc.data();

            console.log("Movement :", data);

            if (hasLeaveRange(data) && !activeLeave(data, today)) return;
            if (!latestMovement[data.uid] ||
                (activeLeave(data, today) && !activeLeave(latestMovement[data.uid], today))) {

                latestMovement[data.uid] = data;

            }

        });

        this.currentMovementList =
        Object.values(latestMovement);

        console.log(this.currentMovementList);

        this.renderCurrentMovement();

    });

},

renderCurrentMovement(){

    const tbody =
    document.getElementById("currentMovementTable");

    if(!tbody) return;

    tbody.innerHTML = "";

    const total =
    document.getElementById(
        "currentMovementTotal"
    );

    tbody.innerHTML = "";

    if(total){

        total.textContent =
        this.currentMovementList.length;

    }

    if(this.currentMovementList.length===0){

        tbody.innerHTML = `

        <tr>

            <td colspan="5"
                class="text-center py-10 text-slate-400">

                Tiada data.

            </td>

        </tr>

        `;

        return;

    }

    const statusColor={

        "Dalam Pejabat":
        "bg-green-500/20 text-green-300",

        "Luar Bertugas":
        "bg-yellow-500/20 text-yellow-300",

        "Mesyuarat":
        "bg-blue-500/20 text-blue-300",

        "Cuti":
        "bg-red-500/20 text-red-300"

    };

    const statusMap = {

        office: "🟢 Di Pejabat",

        outsideSchool: "🚗 Luar Bertugas",

        meeting: "👥 Mesyuarat",

        course: "🎓 Kursus",

        leave: "🌴 Cuti",

        hrmis: "📄 HRMIS"

    };

    this.currentMovementList.forEach(item=>{

    tbody.innerHTML += `

    <tr class="border-b hover:bg-slate-50">

    <td class="px-6 py-4 font-semibold">
        ${item.name || "-"}
    </td>

    <td class="px-6 py-4">
        ${statusMap[item.type] || item.type}
    </td>

    <td class="px-6 py-4">
        ${item.location || "-"}
    </td>

    <td class="px-6 py-4">
        ${item.time || "-"}
    </td>

</tr>

    `;

});

},

async loadUserProfile(user){

    if(!user) return;

    try{

        const userRef = doc(db,"users",user.uid);

        const snap = await getDoc(userRef);

        let role = "staff";
        let name = user.displayName || user.email || "Pengguna";

        if(snap.exists()){

            const data = snap.data();

            role = data.role || "staff";
            name = data.nama || name;

            this.currentUserRole = role;
            this.currentUserName = name;
            this.currentUserEmail = data.email || user.email;

        }else{

            this.currentUserRole = "staff";
            this.currentUserName = name;
            this.currentUserEmail = user.email;

        }

        const avatar =
        name
        .trim()
        .split(" ")
        .map(word => word.charAt(0))
        .join("")
        .substring(0,2)
        .toUpperCase();

        const userName =
        document.getElementById("userName");

        const userAvatar =
        document.getElementById("userAvatar");

        if(userName){

            userName.textContent = name;

        }

        

    }catch(error){

        console.error(error);

    }

},

    showLoading(){

    if(!this.loadingOverlay) return;

    this.loadingOverlay.classList.remove("hidden");

    this.loadingOverlay.classList.add("flex");

    if(this.saveButton){

        this.saveButton.disabled = true;

        this.saveButton.innerHTML = `
            ⏳  Menyimpan...
        `;

    }

},

hideLoading(){

    if(!this.loadingOverlay) return;

    this.loadingOverlay.classList.remove("flex");

    this.loadingOverlay.classList.add("hidden");

    if(this.saveButton){

        this.saveButton.disabled = false;

        this.saveButton.innerHTML = `
            💾 Simpan Pergerakan
        `;

    }

}

};

document.addEventListener(

    "DOMContentLoaded",

    ()=>{

        MovementManager.init();

    }

);