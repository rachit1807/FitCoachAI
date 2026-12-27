from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
import os, sqlite3, json
from typing import Literal, get_args
from statistics import mean
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator

Exercise = Literal["squat", "pushup", "curl", "pullup", "shoulder_press", "lunge", "lateral_raise", "front_raise", "jumping_jack", "situp", "glute_bridge", "calf_raise", "deadlift", "tricep_extension", "knee_raise"]
EXERCISES = get_args(Exercise)
DB = Path(os.environ.get("FITCOACH_DB", Path(__file__).resolve().parent / "fitcoach.sqlite3"))

def connect():
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn

def create_table(conn, table):
    allowed = ", ".join("'" + exercise + "'" for exercise in EXERCISES)
    conn.execute(f"""CREATE TABLE {table} (
        id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL,
        exercise TEXT NOT NULL CHECK(exercise IN ({allowed})),
        reps INTEGER NOT NULL CHECK(reps > 0), sets INTEGER NOT NULL CHECK(sets > 0),
        seconds INTEGER NOT NULL CHECK(seconds >= 0), scores TEXT NOT NULL, analytics TEXT, routine TEXT)""")

def init_db():
    # Transactional upgrade of the original three-exercise CHECK constraint.
    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='sessions'").fetchone()
        if row is None:
            create_table(conn, "sessions")
        elif not all("'" + exercise + "'" in row["sql"] for exercise in EXERCISES):
            previous_sequence = conn.execute("SELECT seq FROM sqlite_sequence WHERE name='sessions'").fetchone()
            create_table(conn, "sessions_upgrade")
            conn.execute("""INSERT INTO sessions_upgrade(id, created_at, exercise, reps, sets, seconds, scores)
                          SELECT id, created_at, exercise, reps, sets, seconds, scores FROM sessions""")
            conn.execute("DROP TABLE sessions")
            conn.execute("ALTER TABLE sessions_upgrade RENAME TO sessions")
            if previous_sequence:
                current = conn.execute("SELECT seq FROM sqlite_sequence WHERE name='sessions'").fetchone()
                if current is None:
                    conn.execute("INSERT INTO sqlite_sequence(name, seq) VALUES('sessions', ?)", (previous_sequence["seq"],))
                elif current["seq"] < previous_sequence["seq"]:
                    conn.execute("UPDATE sqlite_sequence SET seq=? WHERE name='sessions'", (previous_sequence["seq"],))
        columns = {r["name"] for r in conn.execute("PRAGMA table_info(sessions)")}
        if "analytics" not in columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN analytics TEXT")
        if "routine" not in columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN routine TEXT")


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield

app = FastAPI(title="FitCoachAI local workout API", version="1.0.0", lifespan=lifespan)

class RepTiming(BaseModel):
    total: float = Field(gt=0, le=86400)
    outward: float = Field(ge=0, le=86400)
    return_: float = Field(alias="return", ge=0, le=86400)
    @model_validator(mode="after")
    def consistent(self):
        if abs(self.total - self.outward - self.return_) > 0.005:
            raise ValueError("Timing segments must add to total")
        return self

class Analytics(BaseModel):
    timings: list[RepTiming] = Field(min_length=1, max_length=5000)
    symmetry: list[float | None] = Field(min_length=1, max_length=5000)
    @model_validator(mode="after")
    def valid_symmetry(self):
        if any(x is not None and not 0 <= x <= 180 for x in self.symmetry):
            raise ValueError("Symmetry values must be between 0 and 180 degrees")
        return self

class RoutineContext(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=60)
    step: int = Field(ge=1, le=12)
    total: int = Field(ge=1, le=12)
    @model_validator(mode="after")
    def valid_step(self):
        if self.step > self.total:
            raise ValueError("Routine step cannot exceed total")
        return self

class Workout(BaseModel):
    exercise: Exercise
    reps: int = Field(gt=0, le=5000)
    sets: int = Field(gt=0, le=100)
    seconds: int = Field(ge=0, le=86400)
    scores: list[int] = Field(min_length=1, max_length=5000)
    analytics: Analytics | None = None
    routine: RoutineContext | None = None

    @model_validator(mode="after")
    def validate_scores(self):
        if self.reps != len(self.scores) or any(not 0 <= s <= 100 for s in self.scores):
            raise ValueError("One score between 0 and 100 is required per rep")
        if self.sets > self.reps:
            raise ValueError("Sets cannot exceed completed reps")
        if self.analytics and (len(self.analytics.timings) != self.reps or len(self.analytics.symmetry) != self.reps):
            raise ValueError("One timing and symmetry result per rep")
        return self

def serialize(row):
    data = dict(row)
    data["scores"] = json.loads(data["scores"])
    data["average_score"] = round(sum(data["scores"]) / len(data["scores"]), 1)
    raw = json.loads(data["analytics"]) if data.get("analytics") else None
    data["routine"] = json.loads(data["routine"]) if data.get("routine") else None
    if raw:
        timing = raw["timings"]
        symmetry = [x for x in raw["symmetry"] if x is not None]
        data["analytics"] = {**raw, "tempo": {key: round(mean(t[key] for t in timing), 2) for key in ("total","outward","return")}, "symmetry": round(mean(symmetry), 1) if symmetry else None, "rep_symmetry": raw["symmetry"]}
    else:
        data["analytics"] = None
    return data

@app.get("/api/health")
def health():
    return {"status": "ok", "storage": "local SQLite"}

@app.post("/api/workouts", status_code=201)
def save(workout: Workout):
    with connect() as conn:
        cursor = conn.execute(
            "INSERT INTO sessions(created_at,exercise,reps,sets,seconds,scores,analytics,routine) VALUES (?,?,?,?,?,?,?,?)",
            (datetime.now(timezone.utc).isoformat(), workout.exercise, workout.reps, workout.sets, workout.seconds, json.dumps(workout.scores), workout.analytics.model_dump_json(by_alias=True) if workout.analytics else None, workout.routine.model_dump_json() if workout.routine else None))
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
