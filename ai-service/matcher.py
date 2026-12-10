import numpy as np
from PIL import Image
import io
from tensorflow.keras.applications.mobilenet_v2 import MobileNetV2, preprocess_input
from tensorflow.keras.preprocessing import image as keras_image
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Load pre-trained MobileNetV2 model to convert images into 1,280 numerical features
model = MobileNetV2(weights="imagenet", include_top=False, pooling="avg")

def extract_image_embedding(image_bytes: bytes) -> list:
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img = img.resize((224, 224))
    img_array = keras_image.img_to_array(img)
    img_array = np.expand_dims(img_array, axis=0)
    img_array = preprocess_input(img_array)

    embedding = model.predict(img_array, verbose=0)[0]
    norm = np.linalg.norm(embedding)
    if norm > 0:
        embedding = embedding / norm
    return embedding.tolist()

def compute_image_similarity(vec1: list, vec2: list) -> float:
    if not vec1 or not vec2:
        return 0.0
    v1 = np.array(vec1).reshape(1, -1)
    v2 = np.array(vec2).reshape(1, -1)
    score = float(cosine_similarity(v1, v2)[0][0])
    return max(0.0, min(1.0, score))

def compute_text_similarity(text1: str, text2: str) -> float:
    if not text1.strip() or not text2.strip():
        return 0.0
    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        tfidf_matrix = vectorizer.fit_transform([text1.lower(), text2.lower()])
        score = float(cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0])
        return max(0.0, min(1.0, score))
    except ValueError:
        return 0.0

def calculate_hybrid_match(
    lost_img_vec: list,
    found_img_vec: list,
    lost_text: str,
    found_text: str,
    img_weight: float = 0.65,
    text_weight: float = 0.35
) -> dict:
    img_score = compute_image_similarity(lost_img_vec, found_img_vec)
    txt_score = compute_text_similarity(lost_text, found_text)

    if not lost_img_vec or not found_img_vec:
        final_score = txt_score
    else:
        final_score = (img_weight * img_score) + (text_weight * txt_score)

    return {
        "image_score": round(img_score, 4),
        "text_score": round(txt_score, 4),
        "final_score": round(final_score, 4),
        "is_match": final_score >= 0.60
    }