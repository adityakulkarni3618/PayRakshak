import hashlib
import hmac
from app.services.provider import provider_adapter, verify_provider_webhook_signature


def test_provider_webhook_hmac_verification_and_synthetic_guard():
    payload = b'{"upi_ref":"635492018472","status":"SUCCESS"}'
    secret = "test-webhook-secret"
    sig = "sha256=" + hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    assert verify_provider_webhook_signature(payload, sig, secret) is True
    assert verify_provider_webhook_signature(payload, "sha256=deadbeef", secret) is False
    assert verify_provider_webhook_signature(payload, sig, "") is False
    assert provider_adapter.verify_transaction("635492018472")["provenance"] == "SYNTHETIC"
