"""Thin ASGI entrypoint re-exporting app.main:app for `uvicorn main:app`."""

from app.main import app

__all__ = ["app"]
