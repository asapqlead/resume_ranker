import csv
import io
import statistics

from app.storage.data_models import CATEGORIES


def rank(items):
    candidates = []
    for item in items:
        if item["status"] != "completed":
            continue
        result = item["analysis"]
        candidates.append(
            dict(
                resume_id=item["id"],
                original_filename=item["filename"],
                score=result["overall_score"],
                category_scores=result["category_scores"],
                highlights=result["highlights"],
                analysis=result,
            )
        )
    candidates.sort(key=lambda x: (-x["score"], x["resume_id"]))
    for i, candidate in enumerate(candidates, 1):
        candidate["rank"] = i
    scores = [c["score"] for c in candidates]
    return {
        "ranked_candidates": candidates,
        "total_candidates": len(scores),
        "summary_stats": {
            "total_candidates": len(scores),
            "average_score": round(statistics.mean(scores), 2) if scores else None,
            "median_score": statistics.median(scores) if scores else None,
            "score_range": {
                "min": min(scores, default=None),
                "max": max(scores, default=None),
            },
        },
    }


def export_csv(candidates):
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        ["Rank", "Filename", "Score", *CATEGORIES, "Top skills", "Strengths"]
    )
    for item in candidates:
        name = item["original_filename"]
        if name.lstrip().startswith(("=", "+", "-", "@")):
            name = "'" + name
        writer.writerow(
            [
                item["rank"],
                name,
                item["score"],
                *(item["category_scores"][key] for key in CATEGORIES),
                ", ".join(item["highlights"]["top_skills"]),
                ", ".join(item["highlights"]["strengths"]),
            ]
        )
    return output.getvalue()
