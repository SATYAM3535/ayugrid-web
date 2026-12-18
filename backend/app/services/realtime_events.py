"""In-process Server-Sent Events (SSE) broadcast hub for instant multi-desk updates."""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Set


class RealtimeEventBroker:
    """Thread-safe async pub/sub hub pushing ledger events to connected browsers."""

    def __init__(self) -> None:
        self._subscribers: Set[asyncio.Queue[str]] = set()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._seq: int = 0
        self._latest: dict = {
            "seq": 0,
            "event_type": "CONNECTED",
            "district": "ALL",
            "summary": "Live DVDMS stream connected",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    def attach_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def latest(self) -> dict:
        return dict(self._latest)

    def subscribe(self) -> asyncio.Queue[str]:
        q: asyncio.Queue[str] = asyncio.Queue(maxsize=100)
        self._subscribers.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue[str]) -> None:
        self._subscribers.discard(q)

    def publish(self, event_type: str, district: str, summary: str) -> None:
        self._seq += 1
        event_obj = {
            "seq": self._seq,
            "event_type": event_type,
            "district": district,
            "summary": summary,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        self._latest = event_obj
        payload = json.dumps(event_obj)
        for q in list(self._subscribers):
            if self._loop and self._loop.is_running():
                self._loop.call_soon_threadsafe(self._safe_put, q, payload)
            else:
                self._safe_put(q, payload)

    @staticmethod
    def _safe_put(q: asyncio.Queue[str], item: str) -> None:
        try:
            if q.full():
                q.get_nowait()
            q.put_nowait(item)
        except asyncio.QueueFull:
            pass


event_broker = RealtimeEventBroker()
