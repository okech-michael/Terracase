from datetime import datetime
import secrets


def generate_complaint_reference() -> str:
    year = datetime.now().year
    suffix = secrets.token_hex(4).upper()
    return f"ACC-{year}-{suffix}"


def generate_case_reference() -> str:
    year = datetime.now().year
    suffix = secrets.token_hex(5).upper()
    return f"CASE-{year}-{suffix}"
