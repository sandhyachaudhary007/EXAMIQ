from sqlalchemy import inspect, text

from database import engine


def migrate():
    inspector = inspect(engine)

    columns = [
        column["name"]
        for column in inspector.get_columns("questions")
    ]

    if "solved" in columns:
        print("Solved column already exists.")
        return

    with engine.begin() as connection:
        connection.execute(
            text(
                """
                ALTER TABLE questions
                ADD COLUMN solved BOOLEAN
                NOT NULL DEFAULT 0
                """
            )
        )

    print("Migration completed successfully!")
    print("All existing questions are marked unsolved.")


if __name__ == "__main__":
    migrate()