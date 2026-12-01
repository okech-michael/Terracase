from pathlib import Path
from uuid import uuid4


class LocalDocumentStorage:
    def __init__(self, root: str | None = None) -> None:
        if root is None:
            from app.core.config import get_settings
            root = get_settings().document_storage_root
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def save(self, complaint_id: str, original_name: str, content: bytes) -> tuple[str, str]:
        safe_name = Path(original_name).name
        directory = self.root / complaint_id
        directory.mkdir(parents=True, exist_ok=True)
        key = f"{uuid4().hex}-{safe_name}"
        path = directory / key
        path.write_bytes(content)
        relative_key = f"{complaint_id}/{key}"
        return str(path), relative_key

    def read(self, storage_key: str) -> bytes:
        path = (self.root / storage_key).resolve()
        if self.root.resolve() not in path.parents:
            raise FileNotFoundError(storage_key)
        if not path.exists():
            raise FileNotFoundError(storage_key)
        return path.read_bytes()
