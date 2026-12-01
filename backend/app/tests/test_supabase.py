import httpx
import pytest

from app.core import supabase


def test_execute_with_retry_retries_transient_transport_error(monkeypatch) -> None:
    attempts = 0
    sleeps: list[float] = []

    def operation() -> str:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise httpx.RemoteProtocolError("connection closed")
        return "ok"

    monkeypatch.setattr(supabase.time, "sleep", sleeps.append)

    assert supabase.execute_with_retry(operation, "test lookup") == "ok"
    assert attempts == 2
    assert sleeps == [0.15]


def test_execute_with_retry_propagates_persistent_transport_error(
    monkeypatch,
) -> None:
    attempts = 0
    monkeypatch.setattr(supabase.time, "sleep", lambda _: None)

    def operation() -> None:
        nonlocal attempts
        attempts += 1
        raise httpx.RemoteProtocolError("connection closed")

    with pytest.raises(httpx.RemoteProtocolError):
        supabase.execute_with_retry(operation, "test lookup")

    assert attempts == 2
