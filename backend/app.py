import os
import io
import json
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
import fitz  # PyMuPDF for PDF
import docx  # python-docx for DOCX
from ai_service import analyze_resume

load_dotenv()

# Point Flask to serve the frontend folder
app = Flask(
    __name__,
    static_folder=os.path.join(os.path.dirname(__file__), "../frontend"),
    static_url_path=""
)
CORS(app)


# ── Serve Frontend ──────────────────────────────────────────
@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


# ── Analyze Route ───────────────────────────────────────────
@app.route("/api/analyze", methods=["POST"])
def analyze():
    job_description = request.form.get("jobDescription", "").strip()
    resume_text_input = request.form.get("resumeText", "").strip()
    file = request.files.get("resume")

    # Validate job description
    if not job_description or len(job_description) < 20:
        return jsonify({"error": "Please provide a valid job description."}), 400

    # Extract resume text
    resume_text = ""

    if file and file.filename:
        filename = file.filename.lower()
        file_bytes = file.read()

        if filename.endswith(".pdf"):
            # Extract text from PDF using PyMuPDF
            pdf_doc = fitz.open(stream=file_bytes, filetype="pdf")
            for page in pdf_doc:
                resume_text += page.get_text()
            pdf_doc.close()

        elif filename.endswith(".docx"):
            # Extract text from DOCX
            doc = docx.Document(io.BytesIO(file_bytes))
            resume_text = "\n".join([para.text for para in doc.paragraphs])

        else:
            return jsonify({"error": "Only PDF and DOCX files are supported."}), 400

    elif resume_text_input and len(resume_text_input) > 50:
        resume_text = resume_text_input

    else:
        return jsonify({"error": "Please upload a resume file or paste resume text."}), 400

    # Call Gemini
    try:
        result = analyze_resume(resume_text, job_description)
        return jsonify({"success": True, "data": result})

    except json.JSONDecodeError:
        return jsonify({"error": "AI returned unexpected format. Please try again."}), 500

    except Exception as e:
        print(f"Analysis error: {e}")
        return jsonify({"error": str(e)}), 500


# ── Run Server ──────────────────────────────────────────────
if __name__ == "__main__":
    app.run(debug=True, port=5000)