import logging
import os
import threading
import time
from collections import defaultdict, deque
from fastapi import HTTPException

log = logging.getLogger("upiresolve.ratelimit")

_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()
_redis_client = None
_redis_checked = False


def _get_redis():
    global _redis_client, _redis_checked
    if _redis_checked:
        return _redis_client
    _redis_checked = True
    url = os.getenv("REDIS_URL", "").strip()
    if not url:
        return None
    try:
        import redis  # type: ignore

        client = redis.Redis.from_url(url, socket_connect_timeout=1.0, socket_timeout=1.0, decode_responses=True)
        client.ping()
        _redis_client = client
        log.info("Rate limiter using Redis backend")
    except Exception as exc:
        log.warning("Redis unavailable (%s); using in-memory rate limiter", type(exc).__name__)
        _redis_client = None
    return _redis_client


def check(key: str, limit: int, window: int = 60):
    """Redis-backed fixed/sliding window limiter with safe in-memory fallback."""
    client = _get_redis()
    if client is not None:
        try:
            rkey = f"rl:{window}:{key}"
            pipe = client.pipeline()
            pipe.incr(rkey)
            pipe.expire(rkey, window, nx=True)
            count, _ = pipe.execute()
            if int(count) > limit:
                raise HTTPException(429, "Too many attempts. Please wait a minute and try again.")
            return
        except HTTPException:
            raise
        except Exception as exc:
            log.warning("Redis rate check failed (%s); falling back to memory", type(exc).__name__)

    now = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, "Too many attempts. Please wait a minute and try again.")
        q.append(now)


def reset():
    global _redis_client, _redis_checked
    with _lock:
        _hits.clear()
    _redis_client = None
    _redis_checked = False
