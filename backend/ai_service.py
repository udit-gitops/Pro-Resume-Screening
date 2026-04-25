import os
import json
import re
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

def analyze_resume(resume_text: str, job_description: str) -> dict:
    prompt = f"""
You are an expert ATS (Applicant Tracking System) analyst and resume coach.

Analyze the resume against the job description and return a JSON response ONLY.
No extra text, no markdown, no explanation outside the JSON.

Resume:
\"\"\"{resume_text}\"\"\"

Job Description:
\"\"\"{job_description}\"\"\"

Return this exact JSON structure:
{{
  "atsScore": <number between 0 and 100>,
  "matchedKeywords": [<keywords found in both resume and job description>],
  "missingKeywords": [<important keywords in job description missing from resume>],
  "suggestions": [<4 to 6 specific actionable suggestions to improve the resume>],
  "whyScoreLow": "<explanation of why the score is what it is>",
  "formattingFeedback": [<3 to 4 formatting and structure tips>],
  "templateSuggestion": "<one paragraph recommending best resume structure for this role>"
}}
"""

    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[
            {
                "role": "system",
                "content": "You are an expert ATS analyst. Always respond with valid JSON only. No markdown, no extra text."
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        temperature=0.3,
        max_tokens=1500,
        response_format={"type": "json_object"}  # forces pure JSON output, no parsing issues
    )

    raw = response.choices[0].message.content.strip()
    return json.loads(raw)