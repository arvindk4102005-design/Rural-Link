const API = "https://rural-link-aw4m.onrender.com";
let activeUser = null;

function switchAuth(mode) {
  document.getElementById("authError").innerText = "";
  document.getElementById("loginForm").classList.toggle("hidden", mode !== "login");
  document.getElementById("signupForm").classList.toggle("hidden", mode !== "signup");
  document.getElementById("tabLogin").classList.toggle("active", mode === "login");
  document.getElementById("tabSignup").classList.toggle("active", mode === "signup");
}

async function signupUser(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById("signName").value,
    email: document.getElementById("signEmail").value,
    role: document.getElementById("signRole").value,
    password: document.getElementById("signPass").value
  };
  try {
    const res = await fetch(`${API}/api/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) return (document.getElementById("authError").innerText = data.detail);
    enterPortal(data);
  } catch {
    document.getElementById("authError").innerText = "Start server.py first (uvicorn server:app --reload)";
  }
}

async function loginUser(e) {
  e.preventDefault();
  const payload = {
    email: document.getElementById("loginEmail").value,
    password: document.getElementById("loginPass").value
  };
  try {
    const res = await fetch(`${API}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) return (document.getElementById("authError").innerText = data.detail);
    enterPortal(data);
  } catch {
    document.getElementById("authError").innerText = "Start server.py first (uvicorn server:app --reload)";
  }
}

function enterPortal(user) {
  activeUser = user;
  document.getElementById("authScreen").classList.add("hidden");
  document.getElementById("portalScreen").classList.remove("hidden");
  document.getElementById("welcomeUser").innerText = `Welcome, ${user.name}`;
  document.getElementById("userRoleTag").innerText = `Role: ${user.role}`;
  loadComplaints();
  loadProducts();
}

function logoutUser() {
  activeUser = null;
  document.getElementById("portalScreen").classList.add("hidden");
  document.getElementById("authScreen").classList.remove("hidden");
}

function showSection(secId, el) {
  ["infraSec", "jobsSec", "marketSec", "schemesSec"].forEach(id => {
    document.getElementById(id).classList.add("hidden");
  });
  document.getElementById(secId).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  if (el) el.classList.add("active");
}

// --- 1. GRAMNIRMAN (INFRASTRUCTURE DAMAGE SCANNER) ---
function previewInfraImage(e) {
  const file = e.target.files[0];
  if (!file) return;
  const img = document.getElementById("infraPreview");
  img.src = URL.createObjectURL(file);
  img.classList.remove("hidden");
}

async function submitInfraReport(e) {
  e.preventDefault();
  const fileInput = document.getElementById("infraPhoto");
  if (!fileInput.files[0]) return;

  const box = document.getElementById("scanResultBox");
  box.innerHTML = "⏳ Scanning image with AI Vision & routing to authority...";
  box.classList.remove("hidden");

  const formData = new FormData();
  formData.append("file", fileInput.files[0]);
  formData.append("location", document.getElementById("infraLocation").value);
  formData.append("description", document.getElementById("infraDesc").value);
  formData.append("reporter", activeUser ? activeUser.name : "Villager");

  const res = await fetch(`${API}/api/infra/report`, { method: "POST", body: formData });
  const data = await res.json();

  box.innerHTML = `
    <strong>✅ Complaint Filed! Ticket ID: ${data.ticket_id}</strong><br/>
    <b>Detected Issue:</b> ${data.damage_type}<br/>
    <b>Routed To:</b> ${data.department}<br/>
    <b>Severity:</b> ${data.severity}
  `;
  e.target.reset();
  document.getElementById("infraPreview").classList.add("hidden");
  loadComplaints();
}

async function loadComplaints() {
  const res = await fetch(`${API}/api/infra/complaints`);
  const items = await res.json();
  document.getElementById("statComplaints").innerText = items.length;
  const list = document.getElementById("complaintList");

  if (items.length === 0) {
    list.innerHTML = "<p style='color:#777; margin-top:10px;'>No infrastructure complaints filed yet.</p>";
    return;
  }

  const isAuthority = activeUser && activeUser.role.includes("Authority");
  list.innerHTML = items.map(c => `
    <div class="item-card" style="margin-top:10px;">
      <div style="display:flex; justify-content:space-between;">
        <strong>${c.ticket_id} • ${c.damage_type}</strong>
        <span class="badge ${c.status === 'Resolved' ? 'badge-green' : ''}">${c.status}</span>
      </div>
      <p style="font-size:0.88rem; margin-top:4px;"><b>Location:</b> ${c.location} | <b>Dept:</b> ${c.department}</p>
      <p style="font-size:0.85rem; color:#555;">"${c.description}" — Reported by ${c.reporter}</p>
      ${isAuthority && c.status !== "Resolved" ? `<button class="btn-gold" style="margin-top:8px;" onclick="resolveTicket('${c.ticket_id}')">✓ Mark Resolved (Authority)</button>` : ""}
    </div>
  `).join("");
}

async function resolveTicket(ticketId) {
  await fetch(`${API}/api/infra/update-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticket_id: ticketId, status: "Resolved" })
  });
  loadComplaints();
}

// --- 2. GRAMROZGAR (EMPLOYMENT MATCHER) ---
async function findMatchingJobs(e) {
  e.preventDefault();
  const payload = {
    qualification: document.getElementById("jobQual").value,
    skill: document.getElementById("jobSkill").value,
    work_type: document.getElementById("jobType").value
  };
  const res = await fetch(`${API}/api/jobs/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const jobs = await res.json();
  document.getElementById("jobResults").innerHTML = jobs.map(j => `
    <div class="item-card">
      <span class="badge badge-green">${j.match_score}% Match</span>
      <h3 style="margin-top:8px; color:#4a0e17;">${j.title}</h3>
      <p style="font-size:0.9rem; margin-top:6px;"><b>Pay:</b> ${j.pay}</p>
      <p style="font-size:0.85rem;"><b>Scheme:</b> ${j.scheme}</p>
      <p style="font-size:0.82rem; color:#555;"><b>Eligible Qual:</b> ${j.qual.join(", ")}</p>
      <button class="btn-maroon" style="padding:8px; margin-top:10px;" onclick="applyForJob('${j.title}')">Apply in 1-Click</button>
    </div>
  `).join("");
}

async function applyForJob(title) {
  const res = await fetch(`${API}/api/jobs/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, applicant: activeUser ? activeUser.name : "Applicant" })
  });
  const data = await res.json();
  alert(data.message);
}

// --- 3. GRAMBAZAAR (MARKETPLACE) ---
async function loadProducts() {
  const res = await fetch(`${API}/api/products`);
  const items = await res.json();
  document.getElementById("statProducts").innerText = items.length;
  document.getElementById("marketList").innerHTML = items.map(p => `
    <div class="item-card">
      <h3>🌾 ${p.crop_name}</h3>
      <p><b>Qty:</b> ${p.quantity} | <b>Price:</b> ${p.price}</p>
      <p><b>Location:</b> ${p.location}</p>
      <span class="badge">Seller: ${p.seller}</span>
    </div>
  `).join("");
}

async function postProduct(e) {
  e.preventDefault();
  const payload = {
    crop_name: document.getElementById("prodCrop").value,
    quantity: document.getElementById("prodQty").value,
    price: document.getElementById("prodPrice").value,
    location: document.getElementById("prodLoc").value,
    seller: activeUser ? activeUser.name : "Farmer"
  };
  await fetch(`${API}/api/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  e.target.reset();
  loadProducts();
}

// --- 4. FLOATING AI ASSISTANT ---
function toggleChat() {
  document.getElementById("chatDrawer").classList.toggle("hidden");
}

function sendChat() {
  const input = document.getElementById("chatInput");
  const msg = input.value.trim();
  if (!msg) return;
  const body = document.getElementById("chatBody");
  body.innerHTML += `<p style="margin-top:8px;"><strong>You:</strong> ${msg}</p>`;

  const q = msg.toLowerCase();
  let reply = "You can report road/streetlight damage in GramNirman, match jobs by qualification in GramRozgar, or sell produce directly in GramBazaar.";
  if (q.includes("road") || q.includes("light") || q.includes("damage")) {
    reply = "Open <b>GramNirman</b> in the left sidebar, upload a photo of the broken road or streetlight, and AI will automatically assign a ticket to the Rural Authority.";
  } else if (q.includes("job") || q.includes("work") || q.includes("10th") || q.includes("12th")) {
    reply = "Open <b>GramRozgar</b>, select your qualification (10th, 12th, ITI, Graduate) and skill, and click Match Applicable Jobs to apply in one click.";
  }
  body.innerHTML += `<p style="margin-top:6px; color:#4a0e17;"><strong>AI:</strong> ${reply}</p>`;
  body.scrollTop = body.scrollHeight;
  input.value = "";
}
