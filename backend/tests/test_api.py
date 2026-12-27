import pytest
from fastapi.testclient import TestClient
from backend import app as module

@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(module,"DB",tmp_path/"test.sqlite3")
    with TestClient(module.app) as test_client:
        yield test_client

GOOD = {"exercise":"squat","reps":3,"sets":1,"seconds":32,"scores":[80,90,100]}

def test_health(client):
    assert client.get("/api/health").json()["status"]=="ok"

def test_save_history_and_delete(client):
    assert client.get("/api/workouts").json()==[]
    response=client.post("/api/workouts",json=GOOD)
    assert response.status_code==201
    workout=response.json()
    assert workout["average_score"]==90
    assert workout["scores"]==[80,90,100]
    assert client.get("/api/workouts").json()==[workout]
    assert client.delete("/api/workouts/"+str(workout["id"])).status_code==200
    assert client.get("/api/workouts").json()==[]

@pytest.mark.parametrize("change",[{"exercise":"unknown"},{"reps":0},{"sets":4},{"scores":[1,2]},{"scores":[1,2,101]},{"seconds":-1}])
def test_validation(client,change):
    assert client.post("/api/workouts",json={**GOOD,**change}).status_code==422

def test_missing_delete(client):
    assert client.delete("/api/workouts/999").status_code==404

def test_persistence(client):
    client.post("/api/workouts",json=GOOD)
    with TestClient(module.app) as another:
        assert another.get("/api/workouts").json()[0]["reps"]==3

@pytest.mark.parametrize("exercise", module.EXERCISES)
def test_all_exercises_can_be_saved(client, exercise):
    result = client.post("/api/workouts", json={**GOOD, "exercise": exercise})
    assert result.status_code == 201
    assert result.json()["exercise"] == exercise
    assert client.get("/api/workouts").json()[0]["exercise"] == exercise

def test_upgrade_preserves_original_workouts(tmp_path, monkeypatch):
    import sqlite3
    db = tmp_path / "old.sqlite3"
    monkeypatch.setattr(module, "DB", db)
    with sqlite3.connect(db) as conn:
        conn.execute("""CREATE TABLE sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL,
            exercise TEXT NOT NULL CHECK(exercise IN ('squat','pushup','curl')),
            reps INTEGER NOT NULL CHECK(reps > 0), sets INTEGER NOT NULL CHECK(sets > 0),
            seconds INTEGER NOT NULL CHECK(seconds >= 0), scores TEXT NOT NULL)""")
        conn.execute("INSERT INTO sessions VALUES(7,'2026-12-20T10:00:00Z','squat',2,1,30,'[80,95]')")
        conn.execute("INSERT INTO sessions VALUES(9,'2026-12-20T10:00:00Z','curl',2,1,30,'[80,95]')")
        conn.execute("DELETE FROM sessions WHERE id=9")
    with TestClient(module.app) as test_client:
        history = test_client.get("/api/workouts").json()
        assert history[0]["id"] == 7
        assert history[0]["scores"] == [80,95]
        response = test_client.post("/api/workouts", json={**GOOD,"exercise":"pullup"})
        assert response.status_code == 201
        assert response.json()["id"] == 10
    with TestClient(module.app) as second_client:
        assert len(second_client.get("/api/workouts").json()) == 2

def test_advanced_analytics_routine(client):
    payload={**GOOD,"analytics":{"timings":[{"total":2,"outward":1,"return":1}]*3,"symmetry":[12,None,8]},
             "routine":{"id":"run-1","name":"Full body","step":1,"total":2}}
    response=client.post("/api/workouts",json=payload)
    assert response.status_code==201,response.text
    data=response.json()
    assert data["analytics"]["tempo"]=={"total":2,"outward":1,"return":1}
    assert data["analytics"]["symmetry"]==10
    assert data["analytics"]["rep_symmetry"]==[12,None,8]
    assert data["routine"]["name"]=="Full body"
    assert client.get("/api/workouts").json()[0]==data

@pytest.mark.parametrize("analytics",[
    {"timings":[{"total":2,"outward":1,"return":1}],"symmetry":[1]},
    {"timings":[{"total":9,"outward":1,"return":1}]*3,"symmetry":[1,1,1]},
    {"timings":[{"total":2,"outward":1,"return":1}]*3,"symmetry":[1,1,181]}
])
def test_reject_bad_analytics(client,analytics):
    assert client.post("/api/workouts",json={**GOOD,"analytics":analytics}).status_code==422

def test_upgrade_fifteen_exercise_database(tmp_path,monkeypatch):
    import sqlite3
    db=tmp_path/"old15.sqlite3";monkeypatch.setattr(module,"DB",db)
    allowed=", ".join("'"+x+"'" for x in module.EXERCISES)
    with sqlite3.connect(db) as conn:
        conn.execute(f"""CREATE TABLE sessions(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT NOT NULL,exercise TEXT NOT NULL CHECK(exercise IN ({allowed})),reps INTEGER NOT NULL,sets INTEGER NOT NULL,seconds INTEGER NOT NULL,scores TEXT NOT NULL)""")
        conn.execute("INSERT INTO sessions VALUES (5,'2026-12-20T10:00:00Z','pullup',2,1,30,'[88,90]')")
    with TestClient(module.app) as client:
        data=client.get("/api/workouts").json()[0]
        assert data["id"]==5 and data["analytics"] is None and data["routine"] is None
        assert client.post("/api/workouts",json=GOOD).status_code==201
