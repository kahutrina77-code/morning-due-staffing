from sqlalchemy import event, text
from sqlalchemy.orm import Session

_SET_ACTOR = text("SELECT set_config('app.user_id', :uid, true)")


def set_audit_user(db: Session, user_id) -> None:
    """Tell Postgres which user is making changes in this request."""
    uid = str(user_id)
    db.info["audit_user_id"] = uid
    # Applies to the transaction already in progress...
    db.execute(_SET_ACTOR, {"uid": uid})


@event.listens_for(Session, "after_begin")
def _apply_audit_user(session, transaction, connection) -> None:
    # ...and to every later transaction on the same session (after a commit)
    uid = session.info.get("audit_user_id")
    if uid:
        connection.execute(_SET_ACTOR, {"uid": uid})