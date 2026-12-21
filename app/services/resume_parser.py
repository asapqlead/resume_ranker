import re
from io import BytesIO
from typing import Any
from zipfile import ZipFile

from docx import Document
from fastapi import HTTPException
from pypdf import PdfReader

from app.core.config import MAX_PDF_PAGES, MAX_TEXT_CHARS


def parse_resume(content: bytes, filename: str):
    try:
        stream = BytesIO(content)
        if filename.lower().endswith(".pdf"):
            if not content.startswith(b"%PDF-"):
                raise ValueError
            pdf = PdfReader(stream)
            if pdf.is_encrypted or len(pdf.pages) > MAX_PDF_PAGES:
                raise ValueError
            text = "\n".join(page.extract_text() or "" for page in pdf.pages)
        else:
            with ZipFile(stream) as archive:
                if (
                    len(archive.infolist()) > 1000
                    or sum(i.file_size for i in archive.infolist()) > 40_000_000
                ):
                    raise ValueError
                archive.getinfo("word/document.xml")
            doc = Document(stream)
            text = "\n".join(
                [p.text for p in doc.paragraphs]
                + [
                    cell.text
                    for table in doc.tables
                    for row in table.rows
                    for cell in row.cells
                ]
            )
        text = text.strip()
        if not 1 <= len(text) <= MAX_TEXT_CHARS:
            raise ValueError
    except Exception as exc:
        raise HTTPException(
            422,
            f"Use a readable PDF or DOCX with up to {MAX_TEXT_CHARS:,} characters "
            f"and at most {MAX_PDF_PAGES} PDF pages.",
        ) from exc
    return {"extracted_text": text, **parse_structured_data(text)}


def parse_structured_data(text: str) -> dict[str, Any]:
    """Parse structured data from resume text"""
    data = {
        "contact_info": extract_contact_info(text),
        "skills": extract_skills(text),
        "experience": extract_experience(text),
        "education": extract_education(text),
        "summary": extract_summary(text),
    }

    return data


def extract_contact_info(text: str) -> dict[str, str]:
    """Extract contact information"""
    contact_info = {}

    # Email
    email_pattern = r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
    email_match = re.search(email_pattern, text)
    if email_match:
        contact_info["email"] = email_match.group()

    # Phone
    phone_pattern = r"(\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}"
    phone_match = re.search(phone_pattern, text)
    if phone_match:
        contact_info["phone"] = phone_match.group()

    # LinkedIn
    linkedin_pattern = r"linkedin\.com/in/[\w-]+"
    linkedin_match = re.search(linkedin_pattern, text, re.IGNORECASE)
    if linkedin_match:
        contact_info["linkedin"] = linkedin_match.group()

    return contact_info


def extract_skills(text: str) -> list:
    """Extract skills from resume text"""
    skills = []

    # Common technical skills
    tech_skills = [
        "Python",
        "Java",
        "JavaScript",
        "React",
        "Node.js",
        "SQL",
        "HTML",
        "CSS",
        "Git",
        "Docker",
        "AWS",
        "Azure",
        "MongoDB",
        "PostgreSQL",
        "FastAPI",
        "Django",
        "Flask",
        "Machine Learning",
        "AI",
        "Data Science",
    ]

    text_lower = text.lower()
    for skill in tech_skills:
        if re.search(r"(?<!\w)" + re.escape(skill.lower()) + r"(?!\w)", text_lower):
            skills.append(skill)

    return skills


def extract_experience(text: str) -> list:
    """Extract work experience"""
    experience = []

    lines = text.split("\n")
    for line in lines:
        if any(
            word in line.lower()
            for word in ["experience", "work", "employment", "position"]
        ):
            experience.append(line.strip())

    return experience


def extract_education(text: str) -> list:
    """Extract education information"""
    education = []

    # Look for education keywords
    education_keywords = [
        "education",
        "degree",
        "university",
        "college",
        "bachelor",
        "master",
        "phd",
    ]

    lines = text.split("\n")
    for line in lines:
        if any(keyword in line.lower() for keyword in education_keywords):
            education.append(line.strip())

    return education


def extract_summary(text: str) -> str:
    """Extract resume summary/objective"""
    lines = text.split("\n")

    for i, line in enumerate(lines):
        if any(
            word in line.lower()
            for word in ["summary", "objective", "profile", "about"]
        ):
            # Return next few lines as summary
            summary_lines = lines[i : i + 3]
            return " ".join(summary_lines).strip()
    return ""
