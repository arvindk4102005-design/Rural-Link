import io
import certifi
from datetime import datetime
from PIL import Image
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Connect to MongoDB Atlas
MONGO_URI = "mongodb+srv://arvindk4102005_db_user:W1EFrShFWi2F48lD@cluster0.0n5poka.mongodb.net/?retryWrites=true&w=majority"
client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
db = client["rural_link_db"]

users_col = db["users"]
products_col = db["products"]
complaints_col = db["complaints"]
applications_col = db["job_applications"]


class SignupData(BaseModel):
    name: str
    email: str
    role: str
    password: str


class LoginData(BaseModel):
    email: str
    password: str


class ProductData(BaseModel):
    crop_name: str
    quantity: str
    price: str
    location: str
    seller: str


class JobQuery(BaseModel):
    qualification: str
    skill: str
    work_type: str


class StatusUpdate(BaseModel):
    ticket_id: str
    status: str


# --- AUTHENTICATION (MONGODB) ---
@app.post("/api/signup")
def signup(user: SignupData):
    if users_col.find_one({"email": user.email}):
        raise HTTPException(status_code=400, detail="Account already exists. Please Login.")
    users_col.insert_one(user.dict())
    return {"name": user.name, "email": user.email, "role": user.role}


@app.post("/api/login")
def login(data: LoginData):
    user = users_col.find_one({"email": data.email})
    if not user:
        raise HTTPException(status_code=404, detail="Account not found. Please Sign Up first.")
    if user["password"] != data.password:
        raise HTTPException(status_code=401, detail="Incorrect password.")
    return {"name": user["name"], "email": user["email"], "role": user["role"]}


# --- 1. GRAMBAZAAR (MARKETPLACE) ---
@app.get("/api/products")
def get_products():
    items = list(products_col.find({}, {"_id": 0}).sort("_id", -1))
    return items


@app.post("/api/products")
def add_product(item: ProductData):
    doc = item.dict()
    doc["created_at"] = datetime.now().strftime("%d %b %Y")
    products_col.insert_one(doc)
    return {"message": "Crop listed in MongoDB!"}


# --- 2. GRAMNIRMAN (AI INFRASTRUCTURE DAMAGE SCANNER & COMPLAINT FILING) ---
@app.post("/api/infra/report")
async def report_infrastructure(
    location: str = Form(...),
    description: str = Form(...),
    reporter: str = Form(...),
    file: UploadFile = File(...)
):
    contents = await file.read()
    img = Image.open(io.BytesIO(contents)).convert("RGB").resize((64, 64))
    arr = np.array(img, dtype=np.float32) / 255.0

    brightness = float(np.mean(arr))
    r_mean, g_mean, b_mean = float(np.mean(arr[:, :, 0])), float(np.mean(arr[:, :, 1])), float(np.mean(arr[:, :, 2]))

    # AI Vision classification based on visual features + context
    desc_lower = description.lower()
    if "light" in desc_lower or brightness < 0.32:
        damage_type = "Streetlight / Electrical Pole Fault"
        department = "Rural Electricity & Streetlight Board"
        severity = "High (Safety Hazard)"
    elif "water" in desc_lower or "pipe" in desc_lower or "drain" in desc_lower or b_mean > r_mean + 0.08:
        damage_type = "Water Pipeline Leak / Drainage Blockage"
        department = "Gram Panchayat Water & Sanitation Dept"
        severity = "Medium-High"
    else:
        damage_type = "Road Damage / Pothole / Culvert Crack"
        department = "Rural Public Works & Roads Authority (PMGSY)"
        severity = "High (Urgent Repair)"

    ticket_id = f"RL-{complaints_col.count_documents({}) + 101}"
    doc = {
        "ticket_id": ticket_id,
        "damage_type": damage_type,
        "department": department,
        "severity": severity,
        "location": location,
        "description": description,
        "reporter": reporter,
        "status": "Submitted to Authority",
        "date": datetime.now().strftime("%d %b %Y, %I:%M %p")
    }
    complaints_col.insert_one(doc)
    doc.pop("_id", None)
    return doc


@app.get("/api/infra/complaints")
def get_complaints():
    return list(complaints_col.find({}, {"_id": 0}).sort("_id", -1))


@app.post("/api/infra/update-status")
def update_complaint_status(data: StatusUpdate):
    complaints_col.update_one({"ticket_id": data.ticket_id}, {"$set": {"status": data.status}})
    return {"message": "Status updated"}


# --- 3. GRAMROZGAR (QUALIFICATION-BASED EMPLOYMENT MATCHER) ---
JOB_DATABASE = [
    {"title": "Gram Rozgar Sahayak / Data Entry Operator", "qual": ["12th Pass", "Graduate"], "skill": "Computer / Data Entry", "type": "Govt / Panchayat", "pay": "₹14,500 / month", "scheme": "Digital India & Panchayat E-Governance"},
    {"title": "Solar Pump & Microgrid Technician", "qual": ["10th Pass", "12th Pass", "ITI / Diploma"], "skill": "Electrical / Solar", "type": "Technical / Green Energy", "pay": "₹18,000 / month", "scheme": "PM-KUSUM Rural Energy Program"},
    {"title": "MGNREGA Rural Infrastructure Supervisor (Mate)", "qual": ["No Formal Degree", "10th Pass", "12th Pass"], "skill": "Mason / Construction", "type": "Govt / Panchayat", "pay": "₹340 / day (Guaranteed)", "scheme": "MGNREGA Rural Works"},
    {"title": "Agri-Logistics & Cold Chain Driver", "qual": ["No Formal Degree", "10th Pass", "12th Pass"], "skill": "Driving / Logistics", "type": "Local Enterprise", "pay": "₹16,000 / month", "scheme": "Agri-Infrastructure Fund"},
    {"title": "Women SHG Apparel & Tailoring Unit Lead", "qual": ["No Formal Degree", "10th Pass"], "skill": "Tailoring / Handicraft", "type": "Self-Help Group", "pay": "₹12,000 / month + Profit Share", "scheme": "DDU-GKY / NRLM Livelihood Mission"},
    {"title": "Soil Testing & Krishi Kendra Field Coordinator", "qual": ["12th Pass", "ITI / Diploma", "Graduate"], "skill": "Farming / Agri-Tech", "type": "Agri-Tech / NGO", "pay": "₹19,500 / month", "scheme": "Soil Health & Krishi Vigyan Kendra"},
]


@app.post("/api/jobs/match")
def match_jobs(query: JobQuery):
    scored = []
    for job in JOB_DATABASE:
        score = 50
        if query.qualification in job["qual"]:
            score += 30
        if query.skill == job["skill"]:
            score += 20
        scored.append({**job, "match_score": min(score, 99)})
    scored.sort(key=lambda x: x["match_score"], reverse=True)
    return scored


@app.post("/api/jobs/apply")
def apply_job(data: dict):
    applications_col.insert_one({**data, "applied_at": datetime.now().strftime("%d %b %Y")})
    return {"message": f"Application submitted for {data.get('title')}!"}