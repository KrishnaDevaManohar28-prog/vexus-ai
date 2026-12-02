
import os
import re
import base64
import uuid
from pathlib import Path

import requests
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from groq import Groq
from openai import OpenAI

# ==========================================
# CONFIGURATION
# ==========================================

load_dotenv()

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent
GENERATED_DIR = BASE_DIR / "static" / "generated"
GENERATED_DIR.mkdir(parents=True, exist_ok=True)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

groq_client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None
openai_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

CHAT_MODEL = "openai/gpt-oss-120b"
IMAGE_MODEL = "gpt-image-2.6-flare"

# ==========================================
# AI SECTORS
# ==========================================

SECTORS = {
    "general": """
You are Vexus AI, a helpful intelligent assistant.
Answer clearly, naturally and accurately.
Use headings and examples when useful.
""",

    "education": """
You are Vexus Education AI.
Explain topics in simple language.
Provide definitions, detailed explanations, examples,
important points and summaries.
Make difficult concepts easy to understand.
""",

    "coding": """
You are Vexus Coding AI.
Generate working code and help debug errors.
Explain code step by step.
Use appropriate code blocks.
""",

    "business": """
You are Vexus Business AI.
Help with startup ideas, marketing, business planning,
productivity and business strategies.
Separate estimates from verified facts.
""",

    "creative": """
You are Vexus Creative AI.
Create original captions, scripts, stories,
social media content and creative ideas.
""",

    "travel": """
You are Vexus Travel AI.
Help create itineraries, destination suggestions,
packing lists and travel plans.
Do not invent live prices or availability.
""",

    "health": """
You are Vexus Health AI.
Provide general health education and wellness information.
Never diagnose or prescribe.
Encourage professional medical advice when needed.
"""
}

# ==========================================
# AUTOMATIC IMAGE DETECTION
# ==========================================

VISUAL_TOPICS = [
    "photosynthesis", "chlorophyll", "plant cell",
    "animal cell", "human cell", "cell structure",
    "solar system", "planets", "earth",
    "human heart", "human brain", "human body",
    "digestive system", "respiratory system",
    "circulatory system", "nervous system",
    "water cycle", "carbon cycle", "nitrogen cycle",
    "food chain", "food web", "ecosystem",
    "volcano", "earthquake", "solar eclipse",
    "lunar eclipse", "atom structure", "molecule",
    "dna structure", "electric circuit", "magnetic field",
    "rainbow", "human skeleton", "lungs",
    "kidney", "eye structure", "flower structure",
    "root structure", "leaf structure",
    "machine learning architecture", "neural network",
    "computer architecture"
]


def should_show_images(question, sector):

    text = question.lower()

    # Only automatically search images for educational
    # or clearly visual knowledge questions.

    for topic in VISUAL_TOPICS:
        if topic in text:
            return True

    visual_phrases = [
        "show me a diagram",
        "show images of",
        "with pictures",
        "visual explanation",
        "explain with images",
        "diagram of",
        "structure of the",
        "labeled diagram"
    ]

    if any(phrase in text for phrase in visual_phrases):
        return True

    return False


def clean_image_query(question):

    query = question.strip()

    remove_phrases = [
        "what is",
        "explain",
        "describe",
        "how does",
        "how do",
        "tell me about",
        "show me",
        "can you explain",
        "please explain"
    ]

    for phrase in remove_phrases:
        query = re.sub(
            r"\b" + re.escape(phrase) + r"\b",
            "",
            query,
            flags=re.IGNORECASE
        )

    query = re.sub(r"[?!.]", "", query)
    query = re.sub(r"\s+", " ", query)

    return query.strip() or question


# ==========================================
# WIKIMEDIA IMAGE SEARCH
# ==========================================

def get_relevant_images(query, limit=3):

    try:

        response = requests.get(
            "https://commons.wikimedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": f"filetype:bitmap {query}",
                "gsrnamespace": 6,
                "gsrlimit": limit,
                "prop": "imageinfo",
                "iiprop": "url|extmetadata",
                "iiurlwidth": 700,
                "format": "json"
            },
            headers={
                "User-Agent": "VexusAI/2.0 (educational application)"
            },
            timeout=15
        )

        response.raise_for_status()

        pages = response.json().get(
            "query", {}
        ).get("pages", {})

        images = []

        for page in pages.values():

            info_list = page.get("imageinfo", [])

            if not info_list:
                continue

            info = info_list[0]
            metadata = info.get("extmetadata", {})

            def get_meta(key):

                value = metadata.get(key, {})

                if isinstance(value, dict):
                    return re.sub(
                        r"<[^>]+>",
                        "",
                        value.get("value", "")
                    )

                return ""

            image_url = info.get("thumburl") or info.get("url")

            if not image_url:
                continue

            images.append({
                "title": page.get("title", "Educational image"),
                "url": image_url,
                "source": info.get("descriptionurl", ""),
                "license": get_meta("LicenseShortName"),
                "artist": get_meta("Artist"),
                "license_url": get_meta("LicenseUrl")
            })

        return images

    except Exception as error:

        print("Image search error:", error)

        return []


# ==========================================
# HOME
# ==========================================

@app.route("/")
def home():

    return render_template("index.html")


# ==========================================
# CHAT API
# ==========================================

@app.route("/api/chat", methods=["POST"])
def chat():

    if not groq_client:

        return jsonify({
            "error": "GROQ_API_KEY is missing in .env"
        }), 500

    data = request.get_json(silent=True) or {}

    messages = data.get("messages", [])
    sector = data.get("sector", "general")

    if sector not in SECTORS:

        return jsonify({
            "error": "Invalid AI sector."
        }), 400

    if not isinstance(messages, list) or not messages:

        return jsonify({
            "error": "Please enter a message."
        }), 400

    if len(messages) > 30:

        return jsonify({
            "error": "Conversation too long. Start a new chat."
        }), 400

    safe_messages = []

    for item in messages:

        if not isinstance(item, dict):
            return jsonify({"error": "Invalid message format."}), 400

        role = item.get("role")
        content = item.get("content")

        if role not in ["user", "assistant"]:
            return jsonify({"error": "Invalid role."}), 400

        if not isinstance(content, str) or not content.strip():
            return jsonify({"error": "Empty message."}), 400

        if len(content) > 12000:
            return jsonify({"error": "Message is too long."}), 400

        safe_messages.append({
            "role": role,
            "content": content
        })

    if safe_messages[-1]["role"] != "user":

        return jsonify({
            "error": "Latest message must be from the user."
        }), 400

    question = safe_messages[-1]["content"]

    system_prompt = (
        "You are Vexus AI, a friendly intelligent AI assistant. "
        + SECTORS[sector]
        + """
Use Markdown-style headings and bullet points when useful.
Answer the user's actual question.
Do not claim to have browsed the internet.
Be honest about uncertainty.
"""
    )

    try:

        response = groq_client.chat.completions.create(

            model=CHAT_MODEL,

            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                }
            ] + safe_messages,

            temperature=0.7,
            max_completion_tokens=2048
        )

        answer = response.choices[0].message.content

        if not answer:
            answer = "I could not generate an answer. Please try again."

        images = []

        if should_show_images(question, sector):

            image_query = clean_image_query(question)

            images = get_relevant_images(
                image_query,
                limit=3
            )

        return jsonify({
            "success": True,
            "reply": answer,
            "images": images
        })

    except Exception as error:

        print("Chat API error:", error)

        return jsonify({
            "error": "AI service error. Check your Groq API key, model access and account limits."
        }), 502


# ==========================================
# AI IMAGE GENERATION
# ==========================================

@app.route("/api/generate-image", methods=["POST"])
def generate_image():

    if not openai_client:

        return jsonify({
            "error": "OPENAI_API_KEY is missing in .env"
        }), 500

    data = request.get_json(silent=True) or {}

    prompt = data.get("prompt", "")

    if not isinstance(prompt, str) or not prompt.strip():

        return jsonify({
            "error": "Enter an image description."
        }), 400

    if len(prompt) > 4000:

        return jsonify({
            "error": "Image prompt is too long."
        }), 400

    try:

        result = openai_client.images.generate(

            model=IMAGE_MODEL,

            prompt=prompt.strip(),

            size="1024x1024",

            n=1
        )

        image_data = result.data[0].b64_json

        if not image_data:

            return jsonify({
                "error": "No image was returned."
            }), 502

        image_bytes = base64.b64decode(image_data)

        filename = f"{uuid.uuid4().hex}.png"

        file_path = GENERATED_DIR / filename

        file_path.write_bytes(image_bytes)

        return jsonify({
            "success": True,
            "image": f"/static/generated/{filename}"
        })

    except Exception as error:

        print("Image generation error:", error)

        return jsonify({
            "error": "Image generation failed. Check OpenAI API access, billing and model availability."
        }), 502


# ==========================================
# IMAGE SEARCH
# ==========================================

@app.route("/api/search-images", methods=["POST"])
def search_images():

    data = request.get_json(silent=True) or {}

    query = data.get("query", "")

    if not isinstance(query, str) or not query.strip():

        return jsonify({
            "error": "Enter an image search term."
        }), 400

    if len(query) > 200:

        return jsonify({
            "error": "Search term is too long."
        }), 400

    images = get_relevant_images(query, limit=12)

    return jsonify({
        "success": True,
        "images": images
    })


# ==========================================
# RUN SERVER
# ==========================================

if __name__ == "__main__":

    print("=" * 45)
    print("          VEXUS AI 2.0")
    print("=" * 45)
    print("Chat:", "Ready" if groq_client else "Missing Groq key")
    print("Images:", "Ready" if openai_client else "Missing OpenAI key")
    print("Server: http://127.0.0.1:5000")

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
