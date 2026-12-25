from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..db import get_db
from ..deps import COOKIE, get_current_user
from ..config import settings
from ..models import Dispute, Transaction, User, UserProfile
from ..schemas import LoginIn, PasswordChangeIn, ProfileUpdateIn, RegisterIn
from ..security import hash_password, verify_password, create_token
from ..services import ratelimit
from ..services.audit import log_event

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def user_out(u):
    return {"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role}


@router.post("/register", status_code=201)
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    ratelimit.check(f"reg:{request.client.host if request.client else 'x'}", 10, 3600)
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists")
    u = User(email=email, full_name=body.full_name.strip(), password_hash=hash_password(body.password), role="CUSTOMER")  # role is never client-supplied
    db.add(u)
    db.flush()
    log_event(db, u, "USER_REGISTERED", "user", u.id)
    db.commit()
    return user_out(u)


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = body.email.lower()
    ratelimit.check(f"login:{request.client.host if request.client else 'x'}:{email}", 8, 60)
    u = db.scalar(select(User).where(User.email == email))
    now = datetime.now(timezone.utc)
    if u and u.locked_until:
        lu = u.locked_until if u.locked_until.tzinfo else u.locked_until.replace(tzinfo=timezone.utc)
        if lu > now:
            raise HTTPException(423, "Account temporarily locked. Try again later.")
    if not u or not u.is_active or not verify_password(body.password, u.password_hash):
        if u:
            u.failed_logins += 1
            if u.failed_logins >= 5:
                u.locked_until, u.failed_logins = now + timedelta(minutes=15), 0
                log_event(db, u, "ACCOUNT_LOCKED", "user", u.id)
            db.commit()
        raise HTTPException(401, "Incorrect email or password")
    u.failed_logins, u.locked_until = 0, None
    log_event(db, u, "LOGIN", "user", u.id)
    db.commit()
    response.set_cookie(COOKIE, create_token(u.id), httponly=True, samesite=settings.cookie_samesite, secure=settings.cookie_secure,
                        max_age=settings.token_minutes * 60, path="/")
    return user_out(u)


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return user_out(user)


def _profile_out(db: Session, u: User, p: UserProfile | None) -> dict:
    txn_count = db.scalar(select(func.count()).select_from(Transaction).where(Transaction.owner_id == u.id)) or 0
    dispute_count = db.scalar(select(func.count()).select_from(Dispute).where(Dispute.owner_id == u.id)) or 0
    return {
        **user_out(u),
        "created_at": u.created_at,
        "upi_vpa": p.upi_vpa if p else None,
        "primary_bank": p.primary_bank if p else None,
        "preferred_psp": p.preferred_psp if p else None,
        "preferred_language": p.preferred_language if p else "en",
        "masked_phone": p.masked_phone if p else None,
        "two_factor_enabled": p.two_factor_enabled if p else False,
        "stats": {"transactions": txn_count, "disputes": dispute_count},
    }


@router.get("/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    return _profile_out(db, user, p)


@router.patch("/profile")
def update_profile(body: ProfileUpdateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    if not p:
        p = UserProfile(user_id=user.id)
        db.add(p)
    changed = []
    if body.full_name is not None:
        user.full_name = body.full_name.strip()
        changed.append("full_name")
    if "upi_vpa" in body.model_fields_set:
        p.upi_vpa = body.upi_vpa
        changed.append("upi_vpa")
    if "primary_bank" in body.model_fields_set:
        p.primary_bank = body.primary_bank.strip() if body.primary_bank else None
        changed.append("primary_bank")
    if "preferred_psp" in body.model_fields_set:
        p.preferred_psp = body.preferred_psp.strip() if body.preferred_psp else None
        changed.append("preferred_psp")
    if body.preferred_language is not None:
        p.preferred_language = body.preferred_language
        changed.append("preferred_language")
    if "phone_last4" in body.model_fields_set:
        p.masked_phone = f"+91 ••••••{body.phone_last4}" if body.phone_last4 else None
        changed.append("masked_phone")
    if body.two_factor_enabled is not None:
        p.two_factor_enabled = body.two_factor_enabled
        changed.append("two_factor_enabled")
    log_event(db, user, "PROFILE_UPDATED", "user", user.id, detail={"fields": changed})
    db.commit()
    db.refresh(p)
    return _profile_out(db, user, p)


@router.post("/change-password")
def change_password(body: PasswordChangeIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    log_event(db, user, "PASSWORD_CHANGED", "user", user.id)
    db.commit()
    return {"ok": True}
