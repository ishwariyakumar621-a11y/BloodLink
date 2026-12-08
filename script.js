const groups = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];

const canGive = {
  "O-": groups,
  "O+": ["O+","A+","B+","AB+"],
  "A-": ["A-","A+","AB-","AB+"],
  "A+": ["A+","AB+"],
  "B-": ["B-","B+","AB-","AB+"],
  "B+": ["B+","AB+"],
  "AB-": ["AB-","AB+"],
  "AB+": ["AB+"]
};

function canReceive(g) {
  return groups.filter(x => canGive[x].includes(g));
}

function chips(list) {
  return list.map(x => `<span class="chip">${x}</span>`).join("");
}

function show(g) {
  document.getElementById("sel").textContent = g;
  document.getElementById("give").innerHTML = chips(canGive[g]);
  document.getElementById("get").innerHTML = chips(canReceive(g));
}

const box = document.getElementById("groups");
groups.forEach(g => {
  const b = document.createElement("button");
  b.textContent = g;
  b.className = "g";
  b.onclick = () => show(g);
  box.appendChild(b);
});

show("O+");
let role = "donor";
let mode = "login";

// ---------- saving and reading accounts ----------
function getUsers() {
  return JSON.parse(localStorage.getItem("users") || "[]");
}

function saveUsers(users) {
  localStorage.setItem("users", JSON.stringify(users));
}

// ---------- updating the card ----------
const LABELS = { donor: "Donor", receiver: "Receiver", hospital: "Hospital", camp: "Camp organiser" };

function refresh() {
  const label = LABELS[role];
  const needsGroup = role === "donor" || role === "receiver";

  document.getElementById("login-title").textContent =
    mode === "login" ? label + " login" : "Create " + label.toLowerCase() + " account";
  document.getElementById("reg-fields").hidden = mode === "login";
  document.getElementById("group-box").hidden = !needsGroup;
  document.getElementById("name-label").textContent =
    needsGroup ? "Full name" : (role === "hospital" ? "Hospital name" : "Organisation name");
  document.getElementById("submit-btn").textContent = mode === "login" ? "Log in" : "Create account";
  document.getElementById("swap").textContent =
    mode === "login" ? "New here? Create an account" : "Already registered? Log in";
  document.getElementById("error").hidden = true;

  document.querySelectorAll("#nav a").forEach(a =>
    a.classList.toggle("on", a.dataset.role === role));
}

function showError(msg) {
  const e = document.getElementById("error");
  e.textContent = msg;
  e.hidden = false;
}

// ---------- tabs and the swap link ----------
document.getElementById("tab-donor").onclick = () => { role = "donor"; refresh(); };
document.getElementById("tab-receiver").onclick = () => { role = "receiver"; refresh(); };
document.getElementById("swap").onclick = () => {
  mode = mode === "login" ? "register" : "login";
  refresh();
};

// ---------- the form ----------
document.getElementById("auth-form").onsubmit = function (e) {
  e.preventDefault();

  const email = document.getElementById("email").value.trim().toLowerCase();
  const pw = document.getElementById("pw").value;

  if (!email || !pw) {
    showError("Enter your email and password.");
    return;
  }

  const users = getUsers();

  if (mode === "register") {
    const name = document.getElementById("name").value.trim();
    const group = document.getElementById("group").value;
    const city = document.getElementById("city").value.trim();
    const phone = document.getElementById("phone").value.trim();

        const needsGroup = role === "donor" || role === "receiver";
    if (!name || (needsGroup && !group) || !city || !phone) {
      showError(needsGroup
        ? "Fill in your name, blood group, city and phone number."
        : "Fill in your name, city and phone number.");
      return;
    }
    if (pw.length < 6) {
      showError("Use a password with at least 6 characters.");
      return;
    }
    if (users.some(u => u.email === email)) {
      showError("This email is already registered. Log in instead.");
      return;
    }

    const user = { id: Date.now(), role, name, group, city, phone, email, pw };
    users.push(user);
    saveUsers(users);
    login(user);
  } else {
    const user = users.find(u => u.email === email && u.pw === pw && u.role === role);
    if (!user) {
      showError("Wrong email or password, or you are on the wrong tab.");
      return;
    }
    login(user);
  }
};

// ---------- logged-in state ----------
function login(user) {
  localStorage.setItem("currentUser", user.id);
  showUser();
  if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}
document.getElementById("logout").onclick = () => {
  localStorage.removeItem("currentUser");
  if (document.fullscreenElement) document.exitFullscreen();
  showUser();
};
// ---------- helpers ----------
function getRequests() {
  return JSON.parse(localStorage.getItem("requests") || "[]");
}

function saveRequests(list) {
  localStorage.setItem("requests", JSON.stringify(list));
}

function currentUser() {
  const id = localStorage.getItem("currentUser");
  return getUsers().find(u => String(u.id) === id);
}

function updateUser(changes) {
  const users = getUsers();
  const i = users.findIndex(u => String(u.id) === localStorage.getItem("currentUser"));
  Object.assign(users[i], changes);
  saveUsers(users);
}

// stops text typed by users from being treated as HTML
function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- dashboard ----------
function showUser() {
  const user = currentUser();

  document.body.classList.toggle("loggedin", !!user);
  document.getElementById("auth-box").hidden = !!user;
  document.getElementById("user-box").hidden = !user;
  if (!user) return;

  document.getElementById("welcome").textContent = "Hello, " + user.name;
  document.getElementById("who").textContent =
    [user.role, user.group, user.city, user.phone].filter(Boolean).join(" · ");

  const r = user.role;
  document.getElementById("donor-panel").hidden = r !== "donor";
  document.getElementById("receiver-panel").hidden = r !== "receiver";
  document.getElementById("hospital-panel").hidden = r !== "hospital";
  document.getElementById("camp-panel").hidden = r !== "camp";

  if (r === "donor") showDonorPanel(user);
  if (r === "receiver") {
    showReceiverPanel(user);
    document.getElementById("hs-group").value = user.group;
    showHospSearch(user);
    document.getElementById("em-group").value = user.group;
    document.getElementById("em-city").value = user.city;
    showEmergency(user);
  }
  if (r === "hospital") showHospitalPanel(user);
  if (r === "camp") showCampPanel(user);
}

function showDonorPanel(user) {
  const on = user.available !== false;
  document.getElementById("avail").setAttribute("aria-pressed", on);
  document.getElementById("avail-text").textContent = on
    ? "Available. Receivers can find you."
    : "Not available. You are hidden from search.";
  document.getElementById("last").value = user.last || "";
  showRequests(user);
    showCamps(user);
  showAlerts(user);
}

function showRequests(user) {
  const list = getRequests().filter(r => r.donorId === user.id).reverse();
  const box = document.getElementById("requests");

  if (list.length === 0) {
    box.innerHTML = '<p class="empty">No requests yet. When a receiver asks for your blood, it appears here.</p>';
    return;
  }

  box.innerHTML = list.map(r => `
    <div class="item">
      <div>
        <b>${esc(r.rname)}</b> needs <span class="chip">${esc(r.rgroup)}</span>
        <small>${esc(r.rcity)}${r.status === "accepted" ? " · " + esc(r.rphone) : ""}</small>
      </div>
      ${r.status === "pending"
        ? `<div>
             <button class="btn-sm ok" data-id="${r.id}" data-v="accepted">Accept</button>
             <button class="btn-sm" data-id="${r.id}" data-v="declined">Decline</button>
           </div>`
        : `<span class="tag ${r.status}">${r.status}</span>`}
    </div>`).join("");
}

// ---------- donor actions ----------
document.getElementById("avail").onclick = () => {
  const user = currentUser();
  updateUser({ available: user.available === false });
  showDonorPanel(currentUser());
};

document.getElementById("last").onchange = e => {
  updateUser({ last: e.target.value });
};

document.getElementById("requests").onclick = e => {
  const b = e.target.closest("button[data-id]");
  if (!b) return;
  const list = getRequests();
  const r = list.find(x => String(x.id) === b.dataset.id);
  r.status = b.dataset.v;
  saveRequests(list);
  showRequests(currentUser());
};
// ---------- sample donors so search always has results ----------
const SAMPLE = [
  { id: "s1", name: "Arun Kumar",    group: "O+",  city: "Chennai",    phone: "98400 11122" },
  { id: "s2", name: "Divya Lakshmi", group: "A+",  city: "Chennai",    phone: "98400 22233" },
  { id: "s3", name: "Karthik R",     group: "B+",  city: "Coimbatore", phone: "98400 33344" },
  { id: "s4", name: "Meena S",       group: "O-",  city: "Madurai",    phone: "98400 44455" },
  { id: "s5", name: "Vignesh P",     group: "AB+", city: "Salem",      phone: "98400 55566" },
  { id: "s6", name: "Priya N",       group: "A-",  city: "Chennai",    phone: "98400 66677" }
];

function donorsList() {
  return SAMPLE.concat(getUsers().filter(u => u.role === "donor"));
}

// fill the blood group dropdown once
document.getElementById("sg").innerHTML =
  groups.map(g => `<option>${g}</option>`).join("");

// ---------- receiver dashboard ----------
function showReceiverPanel(user) {
  document.getElementById("sg").value = user.group;
  document.getElementById("sc").value = "";
  showResults(user);
  showMyRequests(user);
}

function showResults(user) {
  const g = document.getElementById("sg").value;
  const city = document.getElementById("sc").value.trim().toLowerCase();
  const sentTo = getRequests()
    .filter(r => r.recvId === user.id)
    .map(r => r.donorId);

  const found = donorsList().filter(d =>
    d.available !== false &&
    canReceive(g).includes(d.group) &&   // for exact match only, use: d.group === g
    d.city.toLowerCase().includes(city)
  );

  const box = document.getElementById("results");
  if (found.length === 0) {
    box.innerHTML = '<p class="empty">No available donors match. Try another city or leave it blank.</p>';
    return;
  }

  box.innerHTML = found.map(d => `
    <div class="item">
      <div>
        <b>${esc(d.name)}</b> <span class="chip">${esc(d.group)}</span>
        <small>${esc(d.city)}</small>
      </div>
      ${sentTo.includes(d.id)
        ? '<span class="tag">Request sent</span>'
        : `<button class="btn-sm ok" data-id="${d.id}">Request blood</button>`}
    </div>`).join("");
}

function showMyRequests(user) {
  const list = getRequests().filter(r => r.recvId === user.id).reverse();
  const box = document.getElementById("my-requests");

  if (list.length === 0) {
    box.innerHTML = '<p class="empty">You have not asked any donor yet. Search above and send a request.</p>';
    return;
  }

  box.innerHTML = list.map(r => {
    const d = donorsList().find(x => x.id === r.donorId) || {};
    return `
    <div class="item">
      <div>
        <b>${esc(d.name || "Donor")}</b> <span class="chip">${esc(d.group || "")}</span>
        <small>${esc(d.city || "")}${r.status === "accepted" ? " · " + esc(d.phone) : ""}</small>
      </div>
      <span class="tag ${r.status}">${r.status}</span>
    </div>`;
  }).join("");
}

// ---------- receiver actions ----------
document.getElementById("search-form").onsubmit = e => {
  e.preventDefault();
  showResults(currentUser());
};

document.getElementById("results").onclick = e => {
  const b = e.target.closest("button[data-id]");
  if (!b) return;

  const user = currentUser();
  const donor = donorsList().find(d => String(d.id) === b.dataset.id);

  const list = getRequests();
  list.push({
    id: Date.now(),
    donorId: donor.id,
    recvId: user.id,
    rname: user.name,
    rgroup: user.group,
    rcity: user.city,
    rphone: user.phone,
    status: "pending"
  });
  saveRequests(list);

  showResults(user);
  showMyRequests(user);
};
// ---------- FAQ: open and close answers ----------
document.querySelectorAll(".faq-q").forEach(btn => {
  btn.onclick = () => {
    const item = btn.parentElement;
    const open = item.classList.toggle("open");
    btn.setAttribute("aria-expanded", open);
  };
});
// ---------- Urgent button ----------
document.getElementById("urgent").onclick = () => {
  const user = currentUser();
  const card = document.getElementById("login");

  if (!user) {
    role = "receiver";
    refresh();
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("email").focus({ preventScroll: true });
  } else if (user.role === "receiver") {
    document.getElementById("search-form").scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("sc").focus({ preventScroll: true });
  } else {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  }
};
// ---------- Show/hide password ----------
document.getElementById("pw-toggle").onclick = () => {
  const pw = document.getElementById("pw");
  const btn = document.getElementById("pw-toggle");
  const show = pw.type === "password";

  pw.type = show ? "text" : "password";
  btn.textContent = show ? "Hide" : "Show";
  btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
};
// ---------- Navigation bar ----------
const navBox = document.getElementById("nav");
const menuBtn = document.getElementById("menu-btn");

function closeMenu() {
  navBox.classList.remove("open");
  menuBtn.setAttribute("aria-expanded", "false");
}

menuBtn.onclick = () => {
  const open = navBox.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
};

document.querySelectorAll("#nav a").forEach(a => {
  a.onclick = e => {
    e.preventDefault();
    role = a.dataset.role;
    mode = "login";
    refresh();
    closeMenu();
    document.getElementById("login").scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("email").focus({ preventScroll: true });
  };
});

// ---------- Hospital portal ----------
function getHospReqs() { return JSON.parse(localStorage.getItem("hospRequests") || "[]"); }
function saveHospReqs(list) { localStorage.setItem("hospRequests", JSON.stringify(list)); }

// a hospital's stock, with 0 for any group it has not set yet
function stockOf(h) {
  const s = {};
  groups.forEach(g => { s[g] = (h.stock && h.stock[g]) || 0; });
  return s;
}

function stockLevel(n) { return n === 0 ? "none" : n < 5 ? "low" : "ok"; }
function stockText(n) { return n === 0 ? "Out of stock" : n < 5 ? "Low" : "Available"; }

function ago(ts) {
  if (!ts) return "never";
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return m + " min ago";
  const h = Math.round(m / 60);
  if (h < 24) return h + " hour" + (h === 1 ? "" : "s") + " ago";
  const d = Math.round(h / 24);
  return d + " day" + (d === 1 ? "" : "s") + " ago";
}

const isStale = ts => !ts || Date.now() - ts > 24 * 60 * 60 * 1000;

// ----- hospital dashboard -----
function showHospitalPanel(user) {
  const s = stockOf(user);
  const low = groups.filter(g => s[g] > 0 && s[g] < 5);
  const out = groups.filter(g => s[g] === 0);

  const alertBox = document.getElementById("hp-alert");
  alertBox.hidden = low.length + out.length === 0;
  alertBox.textContent = [
    low.length ? "Low stock: " + low.join(", ") + "." : "",
    out.length ? "Out of stock: " + out.join(", ") + "." : ""
  ].filter(Boolean).join(" ");

  document.getElementById("hp-updated").textContent = "· Updated " + ago(user.stockAt);

  document.getElementById("hp-tiles").innerHTML = groups.map(g => `
    <div class="tile">
      <h4>${g}</h4>
      <div class="units">${s[g]}</div>
      <button class="pm" data-g="${g}" data-d="-1" aria-label="Decrease ${g} units">−</button>
      <button class="pm" data-g="${g}" data-d="1" aria-label="Increase ${g} units">+</button>
      <div><span class="tag ${stockLevel(s[g])}">${stockText(s[g])}</span></div>
    </div>`).join("");

  showHospRequestsFor(user);
}

document.getElementById("hp-tiles").onclick = e => {
  const b = e.target.closest("button[data-g]");
  if (!b) return;
  const user = currentUser();
  const s = stockOf(user);
  s[b.dataset.g] = Math.max(0, s[b.dataset.g] + Number(b.dataset.d));
  updateUser({ stock: s, stockAt: Date.now() });
  showHospitalPanel(currentUser());
};

function showHospRequestsFor(user) {
  const list = getHospReqs().filter(r => r.hospId === user.id).reverse();
  const box = document.getElementById("hp-requests");

  if (list.length === 0) {
    box.innerHTML = '<p class="empty">No requests yet. When a receiver asks for units, it appears here.</p>';
    return;
  }

  box.innerHTML = list.map(r => `
    <div class="item">
      <div>
        <b>${esc(r.rname)}</b> needs ${r.units} unit${r.units === 1 ? "" : "s"} of <span class="chip">${esc(r.group)}</span>
        <small>${esc(r.rcity)} · ${esc(r.rphone)}</small>
      </div>
      ${r.status === "pending"
        ? `<div>
             <button class="btn-sm ok" data-id="${r.id}" data-v="accepted">Accept</button>
             <button class="btn-sm" data-id="${r.id}" data-v="declined">Decline</button>
           </div>`
        : `<span class="tag ${r.status}">${r.status}</span>`}
    </div>`).join("");
}

document.getElementById("hp-requests").onclick = e => {
  const b = e.target.closest("button[data-id]");
  if (!b) return;
  const user = currentUser();
  const list = getHospReqs();
  const r = list.find(x => String(x.id) === b.dataset.id);

  if (b.dataset.v === "accepted") {
    const s = stockOf(user);
    if (s[r.group] < r.units) {
      alert("Not enough " + r.group + " units in stock. Update your stock first.");
      return;
    }
    s[r.group] -= r.units;
    updateUser({ stock: s, stockAt: Date.now() });
  }

  r.status = b.dataset.v;
  saveHospReqs(list);
  showHospitalPanel(currentUser());
};

// ----- receiver: hospital availability -----
const HOSP_SAMPLE = [
  { id: "h1", name: "Lifeline Memorial Hospital", city: "Chennai", phone: "044 2000 1111", stockAt: Date.now() - 2 * 3600000,
    stock: { "A+": 12, "A-": 2, "B+": 8,  "B-": 0, "AB+": 5, "AB-": 1, "O+": 15, "O-": 3 } },
  { id: "h2", name: "Sunrise Care Hospital", city: "Chennai", phone: "044 2000 2222", stockAt: Date.now() - 5 * 3600000,
    stock: { "A+": 4,  "A-": 0, "B+": 6,  "B-": 1, "AB+": 2, "AB-": 0, "O+": 9,  "O-": 0 } },
  { id: "h3", name: "Riverside Medical Centre", city: "Coimbatore", phone: "0422 200 3333", stockAt: Date.now() - 1 * 3600000,
    stock: { "A+": 7,  "A-": 3, "B+": 10, "B-": 4, "AB+": 6, "AB-": 2, "O+": 11, "O-": 5 } },
  { id: "h4", name: "Greenfield Hospital", city: "Madurai", phone: "0452 200 4444", stockAt: Date.now() - 30 * 3600000,
    stock: { "A+": 0,  "A-": 0, "B+": 3,  "B-": 0, "AB+": 1, "AB-": 0, "O+": 5,  "O-": 2 } }
];

// sample hospitals + hospitals that registered on this site
function allHospitals() {
  return HOSP_SAMPLE.concat(getUsers().filter(u => u.role === "hospital"));
}

document.getElementById("hs-group").innerHTML =
  '<option value="">All groups</option>' + groups.map(g => `<option>${g}</option>`).join("");

function showHospSearch(user) {
  const g = document.getElementById("hs-group").value;
  const city = document.getElementById("hs-city").value.trim().toLowerCase();
  const sent = getHospReqs().filter(r => r.recvId === user.id);

  const list = allHospitals()
    .filter(h => h.city.toLowerCase().includes(city))
    .sort((a, b) => g ? stockOf(b)[g] - stockOf(a)[g] : 0);   // most units first

  const box = document.getElementById("hs-list");
  if (list.length === 0) {
    box.innerHTML = '<p class="empty">No hospitals found in that city.</p>';
  } else {
    box.innerHTML = list.map(h => {
      const s = stockOf(h);
      const isSample = typeof h.id === "string";
      const pending = sent.some(r => r.hospId === h.id && r.group === g && r.status === "pending");

      let action;
      if (isSample) {
        action = `<a class="btn-sm" href="tel:${h.phone.replace(/\s/g, "")}">Call hospital</a>`;
      } else if (!g) {
        action = '<span class="mut">Choose a blood group to request units.</span>';
      } else if (pending) {
        action = '<span class="tag">Request sent</span>';
      } else {
        action = `<select class="u" data-u="${h.id}" aria-label="Units needed">
                    ${[1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join("")}
                  </select>
                  <button class="btn-sm ok" data-h="${h.id}">Request ${g} blood</button>`;
      }

      return `
      <div class="item hosp">
        <div>
          <b>${esc(h.name)}</b>
          <small>${esc(h.city)} · ${esc(h.phone)}</small>
          <small>Updated ${ago(h.stockAt)}${isStale(h.stockAt) ? ' · <span class="stale">May be outdated, call to confirm</span>' : ""}</small>
        </div>
        <div class="stock-tags">
          ${(g ? [g] : groups).map(x =>
            `<span class="tag ${stockLevel(s[x])}">${x}: ${s[x]} units</span>`).join("")}
        </div>
        <div class="camp-actions">${action}</div>
      </div>`;
    }).join("");
  }

  showHospMine(user);
}

function showHospMine(user) {
  const list = getHospReqs().filter(r => r.recvId === user.id).reverse();
  const box = document.getElementById("hs-mine");

  if (list.length === 0) {
    box.innerHTML = '<p class="empty">You have not asked any hospital yet.</p>';
    return;
  }

  box.innerHTML = list.map(r => {
    const h = allHospitals().find(x => x.id === r.hospId) || {};
    return `
    <div class="item">
      <div>
        <b>${esc(h.name || "Hospital")}</b> <span class="chip">${esc(r.group)}</span>
        <small>${r.units} unit${r.units === 1 ? "" : "s"} · ${esc(h.city || "")}${r.status === "accepted" ? " · " + esc(h.phone || "") : ""}</small>
      </div>
      <span class="tag ${r.status}">${r.status}</span>
    </div>`;
  }).join("");
}

document.getElementById("hs-group").onchange = () => showHospSearch(currentUser());
document.getElementById("hs-city").oninput = () => showHospSearch(currentUser());

document.getElementById("hs-list").onclick = e => {
  const b = e.target.closest("button[data-h]");
  if (!b) return;
  const user = currentUser();
  const g = document.getElementById("hs-group").value;
  const units = Number(document.querySelector(`select[data-u="${b.dataset.h}"]`).value);

  const list = getHospReqs();
  list.push({
    id: Date.now(),
    hospId: Number(b.dataset.h),
    recvId: user.id,
    rname: user.name, rcity: user.city, rphone: user.phone,
    group: g, units, status: "pending"
  });
  saveHospReqs(list);
  showHospSearch(user);
};
// ---------- Camp organiser ----------
function getMyCamps() { return JSON.parse(localStorage.getItem("camps") || "[]"); }
function saveMyCamps(list) { localStorage.setItem("camps", JSON.stringify(list)); }

// sample camps + camps added by organisers
function allCamps() { return CAMPS.concat(getMyCamps()); }

function showCampPanel(user) {
  const city = document.getElementById("cp-city");
  if (!city.value) city.value = user.city;

  const list = getMyCamps()
    .filter(c => c.orgId === user.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const regs = getRegs();
  const users = getUsers();
  const box = document.getElementById("cp-list");

  if (list.length === 0) {
    box.innerHTML = '<p class="empty">You have not added any camp yet.</p>';
    return;
  }

  box.innerHTML = list.map(c => {
    const donors = regs
      .filter(r => r.campId === c.id)
      .map(r => users.find(u => u.id === r.userId))
      .filter(Boolean);
    const when = new Date(c.date + "T00:00:00").toLocaleDateString("en-IN",
      { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const names = donors.map(d => esc(d.name) + " (" + esc(d.group) + ")").join(", ");

    return `
    <div class="item hosp">
      <div>
        <b>${esc(c.name)}</b>
        <small>${esc(when)} · ${esc(c.time)}</small>
        <small>${esc(c.venue)}, ${esc(c.city)}</small>
        <small>${donors.length} donor${donors.length === 1 ? "" : "s"} registered${names ? ": " + names : ""}</small>
      </div>
      <div class="camp-actions"><button class="btn-sm" data-del="${c.id}">Delete camp</button></div>
    </div>`;
  }).join("");
}

document.getElementById("camp-form").onsubmit = e => {
  e.preventDefault();
  const user = currentUser();
  const name = document.getElementById("cp-name").value.trim();
  const date = document.getElementById("cp-date").value;
  const time = document.getElementById("cp-time").value.trim();
  const venue = document.getElementById("cp-venue").value.trim();
  const city = document.getElementById("cp-city").value.trim();
  const err = document.getElementById("cp-error");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!name || !date || !time || !venue || !city) {
    err.textContent = "Fill in all the fields.";
    err.hidden = false;
    return;
  }
  if (new Date(date + "T00:00:00") < today) {
    err.textContent = "Choose a date from today onwards.";
    err.hidden = false;
    return;
  }

  err.hidden = true;
  const list = getMyCamps();
  list.push({ id: "m" + Date.now(), orgId: user.id, name, date, time, venue, city });
  saveMyCamps(list);
  e.target.reset();
  showCampPanel(user);
};

document.getElementById("cp-list").onclick = e => {
  const b = e.target.closest("button[data-del]");
  if (!b || !confirm("Delete this camp?")) return;
  saveMyCamps(getMyCamps().filter(c => c.id !== b.dataset.del));
  saveRegs(getRegs().filter(r => r.campId !== b.dataset.del));
  showCampPanel(currentUser());
};

// ---------- Shortage alerts for donors ----------
function showAlerts(user) {
  const box = document.getElementById("dp-alerts");
  const mine = user.city.toLowerCase();

  // every low or empty group, in this city, that this donor's blood can give to
  const found = [];
  allHospitals()
    .filter(h => h.city.toLowerCase() === mine)
    .forEach(h => {
      const s = stockOf(h);
      canGive[user.group].forEach(g => {
        if (s[g] < 5) found.push({ h, g, n: s[g] });
      });
    });

  found.sort((a, b) => a.n - b.n);              // most urgent first
  const top = found.slice(0, 3);
  if (top.length === 0) { box.innerHTML = ""; return; }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const camp = allCamps()
  downloadIcs(allCamps().find)
    .filter(c => c.city.toLowerCase() === mine && new Date(c.date + "T00:00:00") >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  const nearest = camp
    ? "Nearest camp: " + esc(camp.name) + " on " +
      new Date(camp.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) +
      " at " + esc(camp.venue)
    : "No camp in your city yet.";

  box.innerHTML = `
    <div class="shortage" role="status">
      <b>Blood needed in ${esc(user.city)}</b>
      ${top.map(a => `<div>${esc(a.h.name)} is ${a.n === 0 ? "out of" : "low on"} <b>${a.g}</b>
        (${a.n} unit${a.n === 1 ? "" : "s"}). Your ${esc(user.group)} blood can help.</div>`).join("")}
      <div class="nearest">${nearest}</div>
    </div>`;
}

// ---------- Emergency: rank the best donors ----------
function scoreDonor(d, group, city) {
  if (d.available === false) return null;                // not available
  if (!canGive[d.group].includes(group)) return null;    // blood is not compatible

  let score = 0;
  const reasons = [];

  if (d.group === group) { score += 40; reasons.push("Same blood group"); }
  else                   { score += 25; reasons.push("Compatible group"); }

  if (city && d.city.toLowerCase() === city.toLowerCase()) {
    score += 35;
    reasons.push("Same city");
  }

  const days = d.last ? (Date.now() - new Date(d.last + "T00:00:00")) / 86400000 : Infinity;
  if (days >= 90) {
    score += 25;
    reasons.push(d.last ? "Last donated " + Math.floor(days) + " days ago" : "Ready to donate");
  } else {
    reasons.push("Donated recently (" + Math.floor(days) + " days ago)");
  }

  return { d, score, reasons };
}

function showEmergency(user) {
  const group = document.getElementById("em-group").value;
  const city = document.getElementById("em-city").value.trim();
  const sent = getRequests().filter(r => r.recvId === user.id).map(r => r.donorId);

  const ranked = donorsList()
    .map(d => scoreDonor(d, group, city))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const msg = "Urgent: " + group + " blood needed" + (city ? " in " + city : "") +
    ". Contact " + user.name + ", " + user.phone + ".";
  const wa = "https://wa.me/?text=" + encodeURIComponent(msg);

  const list = ranked.length === 0
    ? '<p class="empty">No matching donors yet. Share your request so more people see it.</p>'
    : ranked.map((x, i) => `
      <div class="item hosp">
        <div>
          <b>${i + 1}. ${esc(x.d.name)}</b> <span class="chip">${esc(x.d.group)}</span>
          <small>${esc(x.d.city)} · Score <b>${x.score}</b> out of 100</small>
        </div>
        <div class="stock-tags">${x.reasons.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <div class="camp-actions">
          ${sent.includes(x.d.id)
            ? '<span class="tag">Request sent</span>'
            : `<button class="btn-sm ok" data-e="${x.d.id}">Request blood</button>`}
        </div>
      </div>`).join("");

  document.getElementById("em-results").innerHTML =
    list + `<p><a class="btn-sm" href="${wa}" target="_blank" rel="noopener">Share on WhatsApp</a></p>`;
}

document.getElementById("em-group").innerHTML =
  groups.map(g => `<option>${g}</option>`).join("");

document.getElementById("em-form").onsubmit = e => {
  e.preventDefault();
  showEmergency(currentUser());
};

document.getElementById("em-results").onclick = e => {
  const b = e.target.closest("button[data-e]");
  if (!b) return;

  const user = currentUser();
  const donor = donorsList().find(d => String(d.id) === b.dataset.e);

  const list = getRequests();
  list.push({
    id: Date.now(),
    donorId: donor.id,
    recvId: user.id,
    rname: user.name,
    rgroup: document.getElementById("em-group").value,
    rcity: user.city,
    rphone: user.phone,
    status: "pending"
  });
  saveRequests(list);

  showEmergency(user);
  showMyRequests(user);
};
// start the page (keep these two lines last in the file)
refresh();
showUser();