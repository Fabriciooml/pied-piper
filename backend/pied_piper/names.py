"""Bloco identity (ADR 0001): a Bloco is identified by its normalized name."""

import re
import unicodedata


def normalize_name(name: str) -> str:
    """Lowercase, no accents, no punctuation, single spaces."""
    without_accents = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    letters_and_digits = re.sub(r"[^a-z0-9]+", " ", without_accents.lower())
    return " ".join(letters_and_digits.split())
