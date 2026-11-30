"""Hermetic unit tests for the Python FastAPI microservice."""

from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

SERVICE_DIR = Path(__file__).resolve().parent.parent
if str(SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(SERVICE_DIR))

os.environ.setdefault("APP_ENV", "test")

from app.main import create_app  # noqa: E402


class PythonServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = create_app()
        self.client = TestClient(self.app)

    def test_health_and_ready_emit_zero_cache_headers(self) -> None:
        for endpoint in ("/health", "/ready", "/api/py/health"):
            res = self.client.get(endpoint)
            self.assertEqual(res.status_code, 200)
            self.assertIn("no-store", res.headers.get("cache-control", ""))
            body = res.json()
            self.assertTrue(body["success"])
            self.assertEqual(body["data"]["status"], "ok")
            self.assertEqual(body["data"]["service"], "python-service")

    def test_example_info_and_echo(self) -> None:
        info_res = self.client.get("/api/py/info")
        self.assertEqual(info_res.status_code, 200)
        info_data = info_res.json()["data"]
        self.assertEqual(info_data["service"], "python-service")
        self.assertIn("pythonVersion", info_data)

        echo_res = self.client.post(
            "/api/py/echo",
            json={"message": "hello boilerplate", "uppercase": True},
        )
        self.assertEqual(echo_res.status_code, 200)
        self.assertEqual(
            echo_res.json()["data"],
            {"echo": "HELLO BOILERPLATE", "length": 17},
        )

    def test_validation_error_uses_standard_envelope(self) -> None:
        res = self.client.post("/api/py/echo", json={"message": ""})
        self.assertEqual(res.status_code, 400)
        body = res.json()
        self.assertFalse(body["success"])
        self.assertEqual(body["error"]["code"], "VALIDATION_ERROR")


if __name__ == "__main__":
    unittest.main()
