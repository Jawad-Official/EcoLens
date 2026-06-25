from collections.abc import Awaitable, Callable
from typing import Any

import httpx

from app.services.cache import ResponseCache


class UpstreamUnavailable(RuntimeError):
    pass


async def cached_get_json(
    cache: ResponseCache,
    cache_key: str,
    fetcher: Callable[[], Awaitable[Any]],
) -> tuple[Any, bool, bool]:
    cached = cache.get(cache_key)
    if cached is not None:
        payload, stale = cached
        return payload, True, stale

    try:
        payload = await fetcher()
        cache.set(cache_key, payload)
        return payload, False, False
    except (httpx.HTTPError, UpstreamUnavailable):
        stale_cached = cache.get(cache_key, allow_stale=True)
        if stale_cached is None:
            raise
        payload, _ = stale_cached
        return payload, True, True

