import hashlib
import hmac
import json
from sqlalchemy import select
from app.config import settings
from app.db import SessionLocal
from app.models import AuditEvent, Transaction
from app.services.provider import provider_adapter, verify_provider_webhook_signature
from .conftest import file_dispute, import_txns


def test_provider_webhook_hmac_verification_and_synthetic_guard():
    payload = b'{"upi_ref":"635492018472","status":"SUCCESS"}'
    secret = "test-webhook-secret"
    sig = "sha256=" + hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    assert verify_provider_webhook_signature(payload, sig, secret) is True
    assert verify_provider_webhook_signature(payload, "sha256=deadbeef", secret) is False
    assert verify_provider_webhook_signature(payload, sig, "") is False
    assert provider_adapter.verify_transaction("635492018472")["provenance"] == "SYNTHETIC"


def test_signed_provider_webhook_endpoint_updates_txn_provenance_without_closing_dispute(customer):
    _, items = import_txns(customer)
    target_ref = items[0]["external_ref"]
    cid = file_dispute(
        customer,
        items[0]["id"],
        "My payment failed but money was debited from my bank.",
        "FAILED_TRANSACTION",
    ).json()["case_id"]
    initial_status = customer.get(f"/api/v1/disputes/{cid}").json()["status"]

    raw_body = json.dumps({
        "upi_ref": target_ref,
        "provider_status": "FAILED",
        "reversal_status": "PENDING",
    }).encode("utf-8")
    prev_secret = settings.provider_webhook_secret
    try:
        settings.provider_webhook_secret = ""
        assert customer.post("/api/v1/webhooks/provider", content=raw_body).status_code == 503

        settings.provider_webhook_secret = "super-secret-provider-key"
        assert (
            customer.post(
                "/api/v1/webhooks/provider",
                content=raw_body,
                headers={"X-Provider-Signature": "sha256=bad"},
            ).status_code
            == 401
        )

        sig = "sha256=" + hmac.new(settings.provider_webhook_secret.encode(), raw_body, hashlib.sha256).hexdigest()
        res = customer.post(
            "/api/v1/webhooks/provider",
            content=raw_body,
            headers={"X-Provider-Signature": sig, "Content-Type": "application/json"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["provenance"] == "PROVIDER_VERIFIED"
        assert body["updated_transactions"] >= 1
        assert body["disputes_auto_closed"] == 0

        with SessionLocal() as db:
            txn = db.scalar(select(Transaction).where(Transaction.id == items[0]["id"]))
            assert txn is not None
            assert txn.data_source == "PROVIDER_VERIFIED"
            assert txn.reversal_status == "PENDING"
            evt = db.scalar(select(AuditEvent).where(AuditEvent.action == "PROVIDER_WEBHOOK_VERIFIED"))
            assert evt is not None

        # Non-negotiable Rule #1 & #2: Dispute stays open for human decision
        assert customer.get(f"/api/v1/disputes/{cid}").json()["status"] == initial_status
    finally:
        settings.provider_webhook_secret = prev_secret
