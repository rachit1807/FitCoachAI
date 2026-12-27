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
