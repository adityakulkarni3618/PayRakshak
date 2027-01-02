import json
from typing import Literal
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..config import settings
from ..ctx import request_id
from ..db import get_db
from ..models import AuditEvent, Transaction
from ..services.provider import verify_provider_webhook_signature

router = APIRouter(prefix="/api/v1/webhooks", tags=["webhooks"])


class ProviderWebhookPayload(BaseModel):
    upi_ref: str = Field(min_length=4, max_length=40)
    provider_status: Literal["SUCCESS", "FAILED", "PENDING", "REVERSED"]
    reversal_status: Literal["NONE", "PENDING", "COMPLETED"] | None = None


@router.post("/provider")
async def receive_provider_webhook(
    request: Request,
    x_provider_signature: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """
    Accept signed bank/NPCI switch callbacks to mark matching transactions PROVIDER_VERIFIED.
    Rule §5: Only cryptographically signed provider payloads set PROVIDER_VERIFIED.
    Rule §1 & §2: Never automatically resolves, refunds, or transitions any Dispute.
    """
    secret = settings.provider_webhook_secret
    if not secret:
        raise HTTPException(503, "Provider webhook secret is not configured")

    raw_body = await request.body()
    if not verify_provider_webhook_signature(raw_body, x_provider_signature or "", secret):
        raise HTTPException(401, "Invalid provider webhook signature")

    try:
        parsed = ProviderWebhookPayload.model_validate(json.loads(raw_body.decode("utf-8")))
    except Exception as exc:
        raise HTTPException(422, "Invalid provider webhook payload") from exc

    txns = db.scalars(select(Transaction).where(Transaction.external_ref == parsed.upi_ref)).all()
    for txn in txns:
        txn.status = parsed.provider_status
        if parsed.reversal_status is not None:
            txn.reversal_status = parsed.reversal_status
        txn.data_source = "PROVIDER_VERIFIED"

    db.add(
        AuditEvent(
            actor_id="PROVIDER_WEBHOOK",
            actor_role="SYSTEM",
            action="PROVIDER_WEBHOOK_VERIFIED",
            entity_type="transaction",
            entity_id=parsed.upi_ref,
            detail={
                "updated_transactions": len(txns),
                "provider_status": parsed.provider_status,
                "provenance": "PROVIDER_VERIFIED",
            },
            request_id=request_id.get(),
        )
    )
    db.commit()
    return {
        "ok": True,
        "upi_ref": parsed.upi_ref,
        "updated_transactions": len(txns),
        "provenance": "PROVIDER_VERIFIED",
        "disputes_auto_closed": 0,
    }
