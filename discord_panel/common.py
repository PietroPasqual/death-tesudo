"""Input validation shared by the live and demonstration dashboards."""
import re


class PanelError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def exact_id(value, label="ID"):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{1,20}", value) or int(value) == 0:
        raise PanelError(f"{label} inválido.")
    return value


def text_value(value, label, maximum, *, allow_empty=False):
    if not isinstance(value, str):
        raise PanelError(f"{label} deve ser um texto.")
    if not allow_empty and not value.strip():
        raise PanelError(f"Informe {label.lower()}.")
    if len(value) > maximum:
        raise PanelError(f"{label} deve ter no máximo {maximum} caracteres.")
    return value


def integer_value(value, label, minimum, maximum):
    if isinstance(value, bool) or not isinstance(value, int) or not minimum <= value <= maximum:
        raise PanelError(f"{label} deve estar entre {minimum} e {maximum}.")
    return value
