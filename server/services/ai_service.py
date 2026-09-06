import os
import json
import urllib.request
import urllib.error
from typing import Dict, Any, List, Optional

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

def call_gemini(prompt: str, system_instruction: str = "") -> Optional[str]:
    api_key = os.getenv("GEMINI_API_KEY", GEMINI_API_KEY)
    if not api_key or len(api_key.strip()) < 15 or "your_key" in api_key.lower():
        return None

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
    
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 600}
    }
    
    if system_instruction:
        payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            res_json = json.loads(resp.read().decode("utf-8"))
            candidates = res_json.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    return parts[0].get("text", "").strip()
    except Exception as e:
        print("[AI ASSISTANT NOTICE] Gemini API call error, using smart fallback:", e)
        return None

    return None

def generate_icebreaker(contact: Dict[str, Any], tone: str = "casual") -> str:
    name = contact.get("first_name") or "there"
    company = contact.get("company_name") or "your company"
    title = contact.get("title") or "Leader"

    prompt = f"""Write a single, natural, highly personalized 1-sentence opening icebreaker for a cold outreach email.
Recipient: {name}
Job Title: {title}
Company: {company}
Tone: {tone}
Rules:
- Keep it under 20 words.
- Return ONLY the icebreaker sentence, no quotes, no extra commentary."""

    ai_result = call_gemini(prompt)
    if ai_result:
        return ai_result.strip(' "\'\n')

    if tone == "direct":
        return f"I noticed your focus as {title} at {company} and wanted to reach out with a direct question."
    elif tone == "roi":
        return f"Saw your team's growth at {company} and wanted to share how similar teams are streamlining their pipeline."
    elif tone == "short":
        return f"Quick note regarding what your team is building at {company}."
    else:
        return f"Loved seeing {company}'s recent momentum and wanted to drop a quick hello."

def improve_email_copy(subject: str, body: str, tone: str = "direct") -> Dict[str, str]:
    tone_descriptions = {
        "casual": "Friendly, conversational, low pressure, human tone.",
        "direct": "Concise, respectful of time, executive B2B tone under 85 words.",
        "roi": "Results-oriented, focusing on efficiency, revenue, and solving pain points.",
        "short": "Ultra-punchy, 3-4 sentences total, under 60 words.",
    }

    tone_guide = tone_descriptions.get(tone, tone_descriptions["direct"])

    prompt = f"""You are an expert cold email conversion copywriter.
Rewrite this cold email to get maximum positive replies and avoid spam filters.
Tone: {tone_guide}

Current Subject: {subject}
Current Body:
{body}

Output format: Return ONLY valid JSON in this exact structure:
{{
  "subject": "Rewritten Subject Here",
  "body": "Rewritten Body Here",
  "tips": "1 sentence explaining why this version performs better"
}}"""

    ai_result = call_gemini(prompt)
    if ai_result:
        try:
            cleaned = ai_result.strip()
            if cleaned.startswith("```json"):
                cleaned = cleaned[7:]
            if cleaned.endswith("```"):
                cleaned = cleaned[:-3]
            data = json.loads(cleaned.strip())
            return {
                "subject": data.get("subject", subject),
                "body": data.get("body", body),
                "tips": data.get("tips", f"Polished for {tone} delivery & high inbox placement.")
            }
        except Exception:
            pass

    if tone == "short":
        new_sub = "Quick question regarding {{Company Name}}"
        new_body = (
            "Hi {{First Name}},\n\n"
            "I saw what you are building at {{Company Name}} and had a quick question.\n\n"
            "Would you be open to a 3-minute chat sometime next week to see how we help teams like yours?\n\n"
            "Best,\nColdMail Team"
        )
        return {"subject": new_sub, "body": new_body, "tips": "Shortened to under 50 words to increase mobile reply rates."}
    elif tone == "casual":
        new_sub = "Idea for {{Company Name}}"
        new_body = (
            "Hey {{First Name}},\n\n"
            "Hope you are having a productive week.\n\n"
            "I have been following {{Company Name}}'s journey and noticed your role as {{Title}}. We recently built a system that helps companies in your space automate outreach without getting caught in spam filters.\n\n"
            "Worth a brief look next Tuesday?\n\n"
            "Cheers,\nColdMail Team"
        )
        return {"subject": new_sub, "body": new_body, "tips": "Reframed with casual low-friction phrasing."}
    else:
        new_sub = "Partnership with {{Company Name}}"
        new_body = (
            "Hi {{First Name}},\n\n"
            "Reaching out directly given your leadership as {{Title}} at {{Company Name}}.\n\n"
            "We help organizations scale outreach while maintaining 99%+ inbox deliverability.\n\n"
            "Do you have 5 minutes this Thursday for a brief introduction?\n\n"
            "Best regards,\nColdMail Team"
        )
        return {"subject": new_sub, "body": new_body, "tips": "Structured with clear value proposition and specific call to action."}

def generate_subject_lines(topic_or_body: str, company_name: str = "") -> List[str]:
    prompt = f"""Generate 4 distinct, high-open-rate cold email subject lines based on this email:
Content: {topic_or_body[:400]}
Company: {company_name or '{{Company Name}}'}
Rules:
- Keep each under 6 words
- Avoid spam words
- Return as a JSON array of 4 strings: ["sub1", "sub2", "sub3", "sub4"]"""

    ai_result = call_gemini(prompt)
    if ai_result:
        try:
            cleaned = ai_result.strip()
            if cleaned.startswith("```json"):
                cleaned = cleaned[7:]
            if cleaned.endswith("```"):
                cleaned = cleaned[:-3]
            res = json.loads(cleaned.strip())
            if isinstance(res, list) and len(res) >= 2:
                return res[:4]
        except Exception:
            pass

    return [
        "Quick question regarding {{Company Name}}",
        "Idea for {{First Name}}",
        "Thoughts on outreach at {{Company Name}}?",
        "{{First Name}} / partnership opportunity"
    ]

def generate_followup(step_type: str, original_subject: str) -> Dict[str, str]:
    if step_type == "breakup":
        sub = f"Re: {original_subject}" if not original_subject.startswith("Re:") else original_subject
        body = (
            "Hi {{First Name}},\n\n"
            "I have not heard back, so I assume this is not a priority for {{Company Name}} right now — totally understand.\n\n"
            "I will step back for now. If your priorities change down the road, feel free to reach back out.\n\n"
            "Wishing you and the team continued success!\n\n"
            "Best regards,\nColdMail Team"
        )
        return {"subject": sub, "body": body, "step_title": "Step 3: Graceful Breakup (Day 7)"}
    else:
        sub = f"Re: {original_subject}" if not original_subject.startswith("Re:") else original_subject
        body = (
            "Hi {{First Name}},\n\n"
            "Quick follow-up on my note from earlier this week in case it got buried.\n\n"
            "Would you have 5 minutes for a brief chat, or is there someone else on your team I should connect with?\n\n"
            "Best,\nColdMail Team"
        )
        return {"subject": sub, "body": body, "step_title": "Step 2: Polite Follow-up Bump (Day 3)"}
