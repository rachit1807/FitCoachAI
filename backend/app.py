from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
import os, sqlite3, json
from typing import Literal
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator

Exercise = Literal["squat", "pushup", "curl"]
DB = Path(os.environ.get("FITCOACH_DB", Path(__file__).resolve().parent / "fitcoach.sqlite3"))

def connect():
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with connect() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL,
            exercise TEXT NOT NULL CHECK(exercise IN ('squat','pushup','curl')),
            reps INTEGER NOT NULL CHECK(reps > 0), sets INTEGER NOT NULL CHECK(sets > 0),
            seconds INTEGER NOT NULL CHECK(seconds >= 0), scores TEXT NOT NULL)""")

@asynccontextmanager
async def lifespan(app):
    init_db()
    yield

app = FastAPI(title="FitCoachAI local workout API", version="1.0.0", lifespan=lifespan)

class Workout(BaseModel):
    exercise: Exercise
    reps: int = Field(gt=0, le=5000)
    sets: int = Field(gt=0, le=100)
    seconds: int = Field(ge=0, le=86400)
    scores: list[int] = Field(min_length=1, max_length=5000)

    @model_validator(mode="after")
    def validate_scores(self):
        if self.reps != len(self.scores) or any(not 0 <= s <= 100 for s in self.scores):
            raise ValueError("One score between 0 and 100 is required per rep")
        if self.sets > self.reps:
            raise ValueError("Sets cannot exceed completed reps")
        return self

def serialize(row):
    data = dict(row)
    data["scores"] = json.loads(data["scores"])
    data["average_score"] = round(sum(data["scores"]) / len(data["scores"]), 1)
    return data

@app.get("/api/health")
def health():
    return {"status": "ok", "storage": "local SQLite"}

@app.post("/api/workouts", status_code=201)
def save(workout: Workout):
    with connect() as conn:
        cursor = conn.execute(
            "INSERT INTO sessions(created_at,exercise,reps,sets,seconds,scores) VALUES (?,?,?,?,?,?)",
            (datetime.now(timezone.utc).isoformat(), workout.exercise, workout.reps, workout.sets, workout.seconds, json.dumps(workout.scores)))
        return serialize(conn.execute("SELECT * FROM sessions WHERE id=?", (cursor.lastrowid,)).fetchone())

@app.get("/api/workouts")
def history():
    with connect() as conn:
        return [serialize(row) for row in conn.execute("SELECT * FROM sessions ORDER BY created_at DESC,id DESC")]

@app.delete("/api/workouts/{workout_id}")
def delete(workout_id: int):
    with connect() as conn:
        result = conn.execute("DELETE FROM sessions WHERE id=?", (workout_id,))
        if not result.rowcount:
            raise HTTPException(404, "Workout not found")
    return {"deleted": workout_id}
