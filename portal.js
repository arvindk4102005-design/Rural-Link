// Local testing URL first — we will switch this to https://rural-link-aw4m.onrender.com when pushing online!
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
    document.getElementById("authError").innerText = "Start server.py first (python -m uvicorn server:app --reload)";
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
    document.getElementById("authError").innerText = "Start server.py first (python -m uvicorn server:app --reload)";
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
  ["infraSec", "jobsSec", "krishiSec", "diseaseSec", "marketSec", "schemesSec"].forEach(id => {
    document.getElementById(id).classList.add("hidden");
  });
  document.getElementById(secId).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  if (el) el.classList.add("active");
}

function previewImage(e, imgId) {
  const file = e.target.files[0];
  if (!file) return;
  const img = document.getElementById(imgId);
  img.src = URL.createObjectURL(file);
  img.classList.remove("hidden");
}

// --- 1. GRAMNIRMAN (INFRASTRUCTURE DAMAGE SCANNER) ---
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

// --- 3. KRISHIPREDICT (CROP & PRICE ML) ---
async function predictCrop(e) {
  e.preventDefault();
  const payload = {
    nitrogen: parseFloat(document.getElementById("soilN").value),
    phosphorus: parseFloat(document.getElementById("soilP").value),
    potassium: parseFloat(document.getElementById("soilK").value),
    temperature: parseFloat(document.getElementById("soilTemp").value),
    humidity: parseFloat(document.getElementById("soilHum").value),
    ph: parseFloat(document.getElementById("soilPh").value),
    rainfall: parseFloat(document.getElementById("soilRain").value)
  };
  const res = await fetch(`${API}/api/ml/recommend-crop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  const box = document.getElementById("cropResultBox");
  box.innerHTML = `<strong>✅ Recommended Optimal Crop:</strong> ${data.recommended_crop}`;
  box.classList.remove("hidden");
}

async function predictPrice(e) {
  e.preventDefault();
  const payload = {
    crop_code: parseInt(document.getElementById("priceCropCode").value),
    month: parseInt(document.getElementById("priceMonth").value),
    rainfall: parseFloat(document.getElementById("priceRain").value),
    demand: parseInt(document.getElementById("priceDemand").value)
  };
  const res = await fetch(`${API}/api/ml/predict-price`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  const box = document.getElementById("priceResultBox");
  box.innerHTML = `<strong>📈 Forecasted Mandi Price:</strong> ₹${data.predicted_price_per_quintal} / quintal (<b>₹${data.predicted_price_per_kg} / kg</b>)`;
  box.classList.remove("hidden");
}

// --- 4. CROPGUARD (LEAF DISEASE SCANNER) ---
async function scanLeafDisease(e) {
  e.preventDefault();
  const fileInput = document.getElementById("leafPhoto");
  if (!fileInput.files[0]) return;

  const box = document.getElementById("diseaseResultBox");
  box.innerHTML = "⏳ Scanning leaf tissue and chlorophyll ratios...";
  box.classList.remove("hidden");

  const formData = new FormData();
  formData.append("file", fileInput.files[0]);

  const res = await fetch(`${API}/api/dl/detect-disease`, { method: "POST", body: formData });
  const data = await res.json();
  box.innerHTML = `
    <strong>🔬 Diagnosis:</strong> ${data.disease} (${data.confidence}% confidence)<br/><br/>
    <strong>💊 Recommended Remedy:</strong> ${data.remedy}
  `;
}

// --- 5. GRAMBAZAAR (MARKETPLACE) ---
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

// --- 6. GRAMCONNECT (SMART SCHEME ML) ---
async function matchSchemeML(e) {
  e.preventDefault();
  const payload = {
    land_acres: parseFloat(document.getElementById("schLand").value),
    income_lakhs: parseFloat(document.getElementById("schIncome").value),
    crop_loss_risk: parseInt(document.getElementById("schRisk").value),
    needs_loan: parseInt(document.getElementById("schLoan").value)
  };
  const res = await fetch(`${API}/api/ml/recommend-scheme`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  const box = document.getElementById("schemeResultBox");
  box.innerHTML = `<strong>🎯 Best ML Scheme Match:</strong> ${data.recommended_scheme}`;
  box.classList.remove("hidden");
}

// --- 7. FLOATING AI ASSISTANT ---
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
  let reply = "You can report road/streetlight damage in GramNirman, match jobs in GramRozgar, predict crops/prices in KrishiPredict, scan leaves in CropGuard, or match schemes in GramConnect.";
  if (q.includes("road") || q.includes("light") || q.includes("damage")) {
    reply = "Open <b>GramNirman</b> in the left sidebar, upload a photo of the broken road or streetlight, and AI will automatically assign a ticket to the Rural Authority.";
  } else if (q.includes("job") || q.includes("work") || q.includes("10th") || q.includes("12th")) {
    reply = "Open <b>GramRozgar</b>, select your qualification and skill, and click Match Applicable Jobs to apply in one click.";
  } else if (q.includes("crop") || q.includes("price") || q.includes("soil")) {
    reply = "Open <b>KrishiPredict</b> to enter NPK/soil readings for crop recommendations or forecast upcoming mandi prices.";
  } else if (q.includes("leaf") || q.includes("disease") || q.includes("blight")) {
    reply = "Open <b>CropGuard</b>, upload a leaf photo, and the vision scanner will identify diseases and suggest remedies.";
  } else if (q.includes("scheme") || q.includes("loan") || q.includes("kisan")) {
    reply = "Open <b>GramConnect</b>, enter your land size and income, and our ML matcher will find your best government scheme.";
  }
  body.innerHTML += `<p style="margin-top:6px; color:#4a0e17;"><strong>AI:</strong> ${reply}</p>`;
  body.scrollTop = body.scrollHeight;
  input.value = "";
}