import logging
import time
from collections.abc import Callable
from functools import lru_cache
from typing import TypeVar

import httpx
from supabase import Client, create_client

from app.core.config import get_settings

logger = logging.getLogger(__name__)
Result = TypeVar("Result")


def execute_with_retry(operation: Callable[[], Result], name: str) -> Result:
    for attempt in range(2):
        try:
            return operation()
        except httpx.TransportError:
            if attempt == 1:
                raise
            logger.warning(
                "Transient Supabase transport failure during %s; retrying", name
            )
            time.sleep(0.15)
    raise RuntimeError("Supabase retry loop ended unexpectedly")


@lru_cache
def get_supabase() -> Client:
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
