from sqlalchemy import text
from sqlalchemy.engine import Engine

TARGET_APPOINTMENT_STATUS_LABELS = {"SCHEDULED", "COMPLETED", "CANCELLED"}


def migrate_appointment_status_enum(engine: Engine) -> bool:
    """
    Migrate the PostgreSQL appointmentstatus enum to the simplified scheduled/completed/cancelled lifecycle.

    @param engine: SQLAlchemy Engine connected to the application database.
    @return: True if a migration was executed, False if the enum is already up to date or absent.
    """
    with engine.begin() as conn:
        rows = conn.execute(
            text(
                """
                SELECT e.enumlabel
                FROM pg_enum e
                JOIN pg_type t ON e.enumtypid = t.oid
                WHERE t.typname = 'appointmentstatus'
                """
            )
        ).fetchall()

        if not rows:
            return False

        existing_labels = {row[0] for row in rows}
        if existing_labels == TARGET_APPOINTMENT_STATUS_LABELS:
            return False

        conn.execute(text("ALTER TABLE appointments ALTER COLUMN status DROP DEFAULT"))
        conn.execute(
            text("ALTER TABLE appointments ALTER COLUMN status TYPE VARCHAR(50) USING status::text")
        )
        conn.execute(
            text(
                """
                UPDATE appointments
                SET status = CASE
                    WHEN UPPER(status) IN ('PENDING', 'ACCEPTED', 'SCHEDULED') THEN 'SCHEDULED'
                    WHEN UPPER(status) IN ('DECLINED', 'CANCELLED') THEN 'CANCELLED'
                    WHEN UPPER(status) = 'COMPLETED' THEN 'COMPLETED'
                    ELSE 'CANCELLED'
                END
                """
            )
        )
        conn.execute(text("DROP TYPE appointmentstatus"))
        conn.execute(
            text("CREATE TYPE appointmentstatus AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED')")
        )
        conn.execute(
            text(
                """
                ALTER TABLE appointments
                ALTER COLUMN status TYPE appointmentstatus USING status::appointmentstatus
                """
            )
        )
        conn.execute(text("ALTER TABLE appointments ALTER COLUMN status SET DEFAULT 'SCHEDULED'"))
        return True
