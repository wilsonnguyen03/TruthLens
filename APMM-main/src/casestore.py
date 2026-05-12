"""
CaseStore — logs every pipeline inference to SQLite.
Enables drift detection, active learning, and retraining.
"""
import sqlite3, json, time
from pathlib import Path

DB_PATH = Path("/home/Student/s4826850/apmm/data/casestore.db")

def init():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS cases (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            ts           REAL,
            video_path   TEXT,
            raw_score    REAL,
            cal_score    REAL,
            verdict      TEXT,
            uncertainty  REAL,
            flags        TEXT,
            ground_truth INTEGER DEFAULT NULL
        )
    """)
    conn.commit()
    conn.close()

def log(result):
    init()
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        INSERT INTO cases
        (ts, video_path, raw_score, cal_score, verdict, uncertainty, flags)
        VALUES (?,?,?,?,?,?,?)
    """, (
        time.time(),
        result.video_path,
        getattr(result, 'raw_score', result.overall_manipulation_confidence),
        result.overall_manipulation_confidence,
        result.verdict,
        result.uncertainty_score,
        json.dumps(result.all_flags),
    ))
    conn.commit()
    conn.close()

def stats():
    init()
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute("""
        SELECT verdict, COUNT(*) FROM cases GROUP BY verdict
    """).fetchall()
    conn.close()
    return dict(rows)
