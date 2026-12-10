from fastapi import FastAPI, UploadFile, File
from pydantic import BaseModel
from typing import List, Optional
from matcher import extract_image_embedding, calculate_hybrid_match

app = FastAPI(title="CampusPulse Lost & Found AI Service")

class MatchRequest(BaseModel):
    lost_embedding: Optional[List[float]] = []
    found_embedding: Optional[List[float]] = []
    lost_text: str
    found_text: str

@app.get("/")
def health_check():
    return {"status": "CampusPulse AI Matcher is running!"}

@app.post("/extract-features")
async def extract_features(file: UploadFile = File(...)):
    image_bytes = await file.read()
    embedding = extract_image_embedding(image_bytes)
    return {"embedding": embedding}

@app.post("/compare")
async def compare_items(req: MatchRequest):
    result = calculate_hybrid_match(
        lost_img_vec=req.lost_embedding,
        found_img_vec=req.found_embedding,
        lost_text=req.lost_text,
        found_text=req.found_text
    )
    return result