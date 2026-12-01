from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoints():
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "service": "terracase-api"}

        live_response = client.get("/api/v1/health/live")
        assert live_response.status_code == 200
