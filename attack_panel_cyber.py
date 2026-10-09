import asyncio
import getpass
import math
import os
import re
import shlex
import sys
import threading
from typing import NamedTuple
from datetime import datetime, timedelta
from pathlib import Path

# ----------------------------------------------------------------------------
# Tema / cores (estilo cybersec: verde neon, ciano, magenta)
# Desative com NO_COLOR=1; force com FORCE_COLOR=1
# ----------------------------------------------------------------------------

USE_COLOR = bool(getattr(sys.stdout, "isatty", lambda: False)() or os.environ.get("FORCE_COLOR")) and not os.environ.get(
    "NO_COLOR"
)
if USE_COLOR and os.name == "nt":
    os.system("")  # habilita sequências ANSI no terminal do Windows


def _c(code: str) -> str:
    return f"\033[{code}m" if USE_COLOR else ""


def fg(n: int) -> str:
    return _c(f"38;5;{n}")


RESET = _c("0")
BOLD = _c("1")
DIM = _c("38;5;244")  # cinza
GREEN = fg(46)  # verde neon
LIME = fg(118)
CYAN = fg(51)
BLUE = fg(39)
MAGENTA = fg(201)
ORANGE = fg(208)
YELLOW = fg(226)
RED = fg(196)
CLEAR_LINE = "\r\033[K" if USE_COLOR else "\r"

AUTHOR_PALETTE = [CYAN, GREEN, MAGENTA, ORANGE, BLUE, LIME]


def ok(t: str) -> str:
    return f"{GREEN}[+]{RESET} {t}"


def info(t: str) -> str:
    return f"{CYAN}[*]{RESET} {t}"


def warn(t: str) -> str:
    return f"{YELLOW}[~]{RESET} {YELLOW}{t}{RESET}"


def err(t: str) -> str:
    return f"{RED}[!]{RESET} {RED}{t}{RESET}"


# ----------------------------------------------------------------------------
# Banner ASCII // 1984.net
# --preview: demonstracao offline; --loop: anima continuamente na demonstracao.
# --no-animation ou NO_ANIMATION=1: quadro estatico. NO_COLOR=1: sem ANSI.
# ----------------------------------------------------------------------------

import functools
import shutil
import unicodedata

try:
    from wcwidth import iter_graphemes, wcswidth
except ImportError as exc:
    raise SystemExit(
        "Instale a dependência de renderização: "
        "python -m pip install 'wcwidth>=0.8.2,<0.9'"
    ) from exc

ANSI_RE = re.compile(r"\033\[[0-9;]*m")
ART_W = 41
ART_H = 17
FRAME_TIME = 0.04  # 25 quadros por segundo
FRAME_COUNT = 150
OPEN_SECONDS = (FRAME_COUNT - 1) * FRAME_TIME  # duracao da abertura (~6 s)


def _ticks(seconds: float) -> int:
    """Converte segundos em quadros (minimo 1) conforme FRAME_TIME."""
    return max(1, round(seconds / FRAME_TIME))


INK = fg(250)
MUTED = fg(244)
TRACE = fg(60)
TEAL = fg(37)
ACCENT = fg(86)
ICE = fg(159)
WHITE = fg(231)
CABINET = fg(240)  # gabinete da teletela (cinza neutro, linha dupla)
SCREEN = fg(30)  # cantos da tela em volta do olho
# Tela em volta do olho dentro da arte: (x0, x1, y0, y1), inclusive.
SCREEN_BOX = (0, 40, 1, 16)
SCREEN_BOX_COMPACT = (8, 32, 3, 15)
# Rastreador de missil: a reticula persegue a iris com atraso, depois a mira fecha e trava.
TRACK_FROM = 0.60  # progresso em que a reticula aparece (VARRENDO O SETOR)
LOCK_FROM = 0.88  # progresso em que a mira comeca a fechar
LOCK_DONE = 0.96  # progresso em que a mira esta travada
LOCK_TICKS = round((LOCK_DONE - LOCK_FROM) * (FRAME_COUNT - 1))  # quadros do fechamento (~0,5 s)
LOCK_BEEPS = 3  # piscadas do fechamento; aceleram (bip) ate quase uma por quadro
LOCK_FLASH = 3  # quadros de clarao vermelho logo ao travar
TRACK_TAU = 0.2  # segundos de atraso da reticula atras da iris
TRACK_SETTLE = 0.7  # distancia (celulas) abaixo da qual a mira pode fechar
TRACK_WINDOW = 100  # quadros de historico recalculados a cada quadro
TRACK_SEED = (10, -3)  # onde a reticula surge, relativo ao centro do olho
TRACK_BLINK = (1.6, 0.7)  # --loop: periodo (s) e fracao acesa do "ALVO TRAVADO"
TRACK_COLOR = fg(86)  # procurando (ciano/teal)
TRACK_TEXT = fg(37)
LOCK_AMBER = fg(208)
LOCK_RED = fg(196)

# Iris sombreada: raios (colunas, linhas) e degrade das fibras (pupila -> borda).
IRIS_SIZE = (8.6, 4.1)
IRIS_SIZE_SMALL = (5.2, 2.6)
IRIS_GRADIENT = (195, 159, 123, 87, 80, 44, 43, 37, 30, 30)
IRIS_COLLAR = 0.10  # espessura do colarete (fracao do raio) logo apos o anel da pupila
IRIS_WAVE_PERIOD = 1.6  # segundos entre ondas de brilho
IRIS_WAVE_TRAVEL = 1.12  # segundos que a onda leva da pupila ate a borda
IRIS_WAVE_LIFT = 3  # tons de brilho a mais no pico da onda
CELL_ASPECT = 2.1  # altura de uma celula do terminal em larguras

# Abertura das palpebras: (inicio, fim, de, para) em fracao do progresso (1.0 = OPEN_SECONDS).
EYE_TIMELINE = (
    (0.08, 0.30, 0.0, 0.42),    # desperta devagar (~1,3 s)
    (0.30, 0.335, 0.42, 0.04),  # pisca: fecha em ~0,2 s
    (0.345, 0.52, 0.04, 1.0),   # abre de vez (~1 s)
    (0.52, 0.58, 1.0, 0.93),    # musculo relaxa um pouco (overshoot)
    (0.58, 0.65, 0.93, 1.0),    # e assenta totalmente aberta
)
# Direcao do olhar (colunas, linhas): cima-esquerda, baixo-direita e encara.
GAZE_TIMELINE = ((0.66, -4, -1), (0.77, 4, 1), (0.88, 0, 0))
SACCADE = 0.16  # duracao da sacada em segundos (4 quadros, ease-in-out)
# Pupila: dilatada no escuro, contrai com a luz e assenta; hippus no meio.
PUPIL_DARK, PUPIL_LIGHT, PUPIL_REST = 0.42, 0.26, 0.30
PUPIL_CONTRACT = (0.37, 0.50)  # contracao quando o olho abre de vez
PUPIL_SETTLE = (0.50, 0.95)    # volta a 0.30 devagar
HIPPUS = (0.012, 0.50, 0.90, 5.0)  # amplitude, janela e ciclos da oscilacao
PUPIL_BUMP = 0.025  # dilata um pouco a cada sacada e relaxa
PUPIL_BUMP_FALL = 0.5  # segundos para relaxar depois de subir (sobe junto da sacada)
# Modo --loop: ciclo de IDLE_CYCLE segundos, tudo funcao so do tick.
IDLE_CYCLE = 20.0
IDLE_BLINKS = (1.0, 5.3, 9.4, 9.9, 14.4)  # instantes irregulares, com piscada dupla
BLINK_TIMES = (0.14, 0.02, 0.14)  # fecha, segura e abre (piscada completa ~0,3 s)
BLINK_DEPTH = 0.08  # abertura minima da piscada (sem cilios)
IDLE_GAZE = (  # (segundo, coluna, linha); ajustes de 1 coluna entre as sacadas
    (1.5, -4, -1), (2.4, -3, -1), (3.9, 0, 0), (5.6, 4, 1), (7.2, 3, 1), (8.5, 0, 0),
    (10.4, -2, -1), (11.6, 0, 0), (13.4, 4, -1), (15.2, 0, 0), (17.6, 1, 0), (18.6, 0, 0),
)
PUPIL_BREATH = (0.014, 9.0)  # amplitude e periodo (segundos) da respiracao
REC_BLINK = (1.0, 0.6)  # luz REC: periodo em segundos (1 Hz) e fracao acesa


@functools.lru_cache(maxsize=4096)
def _cell_width(grapheme: str) -> int:
    """Largura de um grafema completo, inclusive sequencias de emoji."""
    return max(0, wcswidth(grapheme))


def vlen(text: str) -> int:
    return sum(_cell_width(part) for part in iter_graphemes(ANSI_RE.sub("", text)))


def _clean_label(value, limit=28) -> str:
    # Nomes externos nunca podem introduzir controles de terminal no banner.
    # Joiners e tags de emoji sao formadores de grafemas, nao controles de terminal.
    text = "".join(
        ch for ch in str(value)
        if not unicodedata.category(ch).startswith("C")
        or ch in ("\u200c", "\u200d") or "\U000e0020" <= ch <= "\U000e007f"
    )
    return ANSI_RE.sub("", _fit(text, limit)).rstrip()  # sem o RESET final do _fit


def _fit(text: str, width: int) -> str:
    """Trunca por grafemas completos e preserva as cores ANSI."""
    width = max(0, width)
    cells, keep = 0, 0
    for part in iter_graphemes(ANSI_RE.sub("", text)):
        size = _cell_width(part)
        if cells + size > width:
            break
        cells += size
        keep += len(part)

    # O corte usa o texto sem cor; isso tambem preserva grafemas com SGR no meio.
    result, chars, i = [], 0, 0
    while i < len(text):
        match = ANSI_RE.match(text, i)
        if match:
            result.append(match.group())
            i = match.end()
            continue
        if chars >= keep:
            break
        result.append(text[i])
        chars += 1
        i += 1
    return "".join(result) + RESET + " " * (width - cells)


def _ease(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


class EyePose(NamedTuple):
    openness: float  # 0 fechado .. 1 aberto
    gaze_x: int  # deslocamento da iris em colunas
    gaze_y: int  # deslocamento da iris em linhas
    pupil: float  # raio da pupila em fracao do raio da iris


def _gaze_at(timeline, now: float, duration: float):
    """Olhar interpolado (ease-in-out) entre alvos; devolve (x, y, inicio da ultima sacada)."""
    gx = gy = 0.0
    previous, last = (0, 0), None
    for start, tx, ty in timeline:
        if now >= start:
            k = _ease((now - start) / duration)
            gx = previous[0] + (tx - previous[0]) * k
            gy = previous[1] + (ty - previous[1]) * k
            previous, last = (tx, ty), start
    return gx, gy, last


def _pupil_bump(since: float) -> float:
    """Dilatacao da pupila numa sacada: sobe junto com ela e relaxa (segundos desde o inicio)."""
    rise = _ease(since / SACCADE)
    fall = max(0.0, 1 - max(0.0, since - SACCADE) / PUPIL_BUMP_FALL) ** 2
    return PUPIL_BUMP * rise * fall


def _blink_openness(since: float) -> float:
    """Abertura durante uma piscada, `since` segundos apos o inicio (1.0 fora dela)."""
    close, hold, reopen = BLINK_TIMES
    if since < 0 or since >= close + hold + reopen:
        return 1.0
    if since < close:
        return 1 - (1 - BLINK_DEPTH) * _ease(since / close)
    if since < close + hold:
        return BLINK_DEPTH
    return BLINK_DEPTH + (1 - BLINK_DEPTH) * _ease((since - close - hold) / reopen)


def _eye_motion(tick: int, progress: float) -> EyePose:
    """Pose do olho no quadro: abertura, direcao do olhar e tamanho da pupila."""
    openness = 0.0
    for start, end, a, b in EYE_TIMELINE:
        if progress >= start:
            openness = a + (b - a) * _ease((progress - start) / (end - start))
    idle = tick - (FRAME_COUNT - 1)
    if progress < 1 or idle <= 0:
        # Sequencia de abertura: cada sacada e suave e termina fixa.
        gx, gy, last = _gaze_at(GAZE_TIMELINE, progress, SACCADE / OPEN_SECONDS)
        pupil = PUPIL_DARK
        c0, c1 = PUPIL_CONTRACT
        if progress >= c0:
            pupil += (PUPIL_LIGHT - PUPIL_DARK) * _ease((progress - c0) / (c1 - c0))
        s0, s1 = PUPIL_SETTLE
        if progress >= s0:
            pupil += (PUPIL_REST - PUPIL_LIGHT) * _ease((progress - s0) / (s1 - s0))
        amp, h0, h1, cycles = HIPPUS
        if h0 < progress < h1:
            u = (progress - h0) / (h1 - h0)
            pupil += amp * math.sin(math.pi * u) * math.sin(2 * math.pi * cycles * u)
        if last is not None:
            pupil += _pupil_bump((progress - last) * OPEN_SECONDS)
        if progress >= 1:
            pupil, gx, gy = PUPIL_REST, 0, 0
        return EyePose(min(1.0, openness), round(gx), round(gy), round(pupil, 3))
    # Modo --loop: piscadas irregulares, olhares variados e pupila respirando.
    cycle = _ticks(IDLE_CYCLE)
    phase = (idle % cycle) * FRAME_TIME  # segundos dentro do ciclo
    openness = 1.0
    for begin in IDLE_BLINKS:
        openness = min(openness, _blink_openness(phase - begin))
    gx, gy, last = _gaze_at(IDLE_GAZE, phase, SACCADE)
    amp, period = PUPIL_BREATH
    pupil = PUPIL_REST + amp * math.sin(2 * math.pi * idle * FRAME_TIME / period)
    if last is not None:
        pupil += _pupil_bump(phase - last)
    return EyePose(openness, round(gx), round(gy), round(pupil, 3))


def _lid_cells(curve, x0: int, x1: int) -> dict[int, tuple[int, str]]:
    """Quantiza uma curva em quartos de linha com _ . - ' (traco continuo)."""
    xs = range(x0, x1 + 1)
    exact = [4 * curve(x) + 2 for x in xs]  # quartos de linha contados do topo
    q = [round(v) for v in exact]
    n = len(q)
    steep = [abs(curve(x + 1) - curve(x - 1)) >= 0.9 for x in xs]
    for i in [i for i in range(n) if steep[i]]:  # vizinhos de um degrau forte tambem
        for j in (i - 1, i + 1):
            if 0 <= j < n and abs(q[j] - q[i]) >= 2:
                steep[j] = True
    # Trechos planos de ' ou . parecem pontilhados: viram - ou _.
    i = 0
    while i < n:
        j = i
        while j + 1 < n and q[j + 1] == q[i] and not steep[j + 1]:
            j += 1
        if j > i and q[i] % 2 and not steep[i]:
            mean = sum(exact[i:j + 1]) / (j + 1 - i)
            q[i:j + 1] = [q[i] + (1 if mean > q[i] else -1)] * (j + 1 - i)
        i = j + 1
    # Degraus de meia linha ganham um glifo de transicao ("___.---'___").
    for i in range(n - 1):
        a, b = q[i], q[i + 1]
        if abs(a - b) == 2 and a % 2 == 0 and not (steep[i] or steep[i + 1]):
            mid = (a + b) // 2
            q[i if abs(exact[i] - mid) < abs(exact[i + 1] - mid) else i + 1] = mid
    cells = {}
    for i, x in enumerate(xs):
        row, level = divmod(q[i] - 1, 4)
        cells[x] = (row, ("'" if level < 2 else ".") if steep[i] else "'-._"[level])
    return cells


def _iris_cells(ix: int, iy: int, rx: float, ry: float, pupil: float = 0.3,
                tick: int = 0) -> dict[tuple[int, int], tuple[str, int]]:
    """Anel escuro (#), colarete, fibras radiais com pontilhado e anel da pupila."""
    pupil = max(0.12, min(0.55, pupil))
    if rx < 6 and pupil > 0.3:  # iris pequena: comprime a dilatacao para sobrar fibras
        pupil = 0.3 + (pupil - 0.3) * 0.5
    # Onda de brilho: sai da pupila rumo a borda a cada IRIS_WAVE_PERIOD s e
    # descansa no fim do ciclo; no quadro final (FRAME_COUNT - 1) fica em repouso.
    phase = ((tick - (FRAME_COUNT - 1)) % _ticks(IRIS_WAVE_PERIOD)) * FRAME_TIME
    wave = -0.25 + 1.5 * phase / IRIS_WAVE_TRAVEL if phase <= IRIS_WAVE_TRAVEL else None
    ring = max(0.07, min(0.14, 0.14 - 0.5 * (pupil - 0.3)))  # anel mais fino se dilatada
    cells = {}

    def radius(x, y):
        return math.hypot((x - ix) / rx, (y - iy) / ry)

    for y in range(math.floor(iy - ry), math.ceil(iy + ry) + 1):
        for x in range(math.floor(ix - rx), math.ceil(ix + rx) + 1):
            dx, dy = x - ix, (y - iy) * CELL_ASPECT
            r = radius(x, y)
            if r > 1.02 or r <= pupil:  # fora da iris ou dentro da pupila (escura)
                continue
            if r > 0.86:
                # Topo e base do anel: a borda ali e quase reta e a fileira de '#'
                # pesa demais colada na palpebra. Usa traco leve; os lados seguem '#'.
                flat = abs(dx) < abs(dy) * 0.6
                cells[x, y] = (('-' if dy < 0 else '_') if flat else '#', 23)
                continue
            # Anel da pupila: borda de 1 celula (vizinhos 4-conexos) => sempre continuo.
            if r <= pupil + ring or any(radius(x + a, y + b) <= pupil
                                        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                cells[x, y] = ("o", 195)
                continue
            start = pupil + ring
            band = (r - start) / (0.86 - start)  # 0 junto a pupila .. 1 no limbo
            collar = r - start <= IRIS_COLLAR
            # Faixas espelhadas nos dois eixos para o desenho ficar simetrico.
            fiber = collar or int(math.degrees(math.atan2(abs(dy), abs(dx))) / 18) % 2 == 0
            ch = "-\\|/-"[round(math.degrees(math.atan2(dy, dx)) % 180 / 45)] if fiber else ":"
            shade = max(0, min(9, int(band * 10)))
            if collar:
                shade = max(0, shade - 1)  # colarete um tom mais claro que as fibras
            if wave is not None:
                shade -= round(IRIS_WAVE_LIFT * math.exp(-((band - wave) / 0.2) ** 2))
            cells[x, y] = (ch, IRIS_GRADIENT[max(0, shade)])
    return cells


@functools.lru_cache(maxsize=1024)
def _iris_at(tick: int, compact: bool, cx: int, cy: int) -> tuple[int, int]:
    """Centro da iris no quadro `tick` (mesmo calculo do desenho)."""
    pose = _eye_motion(tick, min(1.0, tick / (FRAME_COUNT - 1)))
    gx = round(pose.gaze_x * 0.55) if compact else pose.gaze_x
    return cx + gx, cy - 1 + pose.gaze_y


def _track_state(tick: int, compact: bool, cx: int, cy: int):
    """Mira no quadro `tick`: (x, y, idade, alvo_x, alvo_y) ou None se ainda nao apareceu.

    A reticula (x, y) segue a iris com atraso exponencial, recalculado do historico
    (funcao so do tick). idade < 0: procurando; 0..LOCK_TICKS: fechando; depois: travada.
    """
    last = FRAME_COUNT - 1
    first = math.ceil(TRACK_FROM * last)
    if tick < first:
        return None
    lock_at = math.ceil(LOCK_FROM * last)
    alpha = 1 - math.exp(-FRAME_TIME / TRACK_TAU)
    t0 = max(first, tick - TRACK_WINDOW)
    tx, ty = _iris_at(t0, compact, cx, cy)
    if t0 == first:  # abertura: a reticula surge deslocada e vai buscar a iris
        px, py, age = cx + TRACK_SEED[0], cy + TRACK_SEED[1], -1
    else:  # historico longo o bastante: a reticula ja alcancou a iris
        px, py, age = tx, ty, LOCK_TICKS + LOCK_FLASH
    prev = (tx, ty)
    for t in range(t0 + 1, tick + 1):
        tx, ty = _iris_at(t, compact, cx, cy)
        px += (tx - px) * alpha
        py += (ty - py) * alpha
        if t <= last:  # abertura: o travamento segue o roteiro de progresso
            age = t - lock_at if t >= lock_at else -1
        elif (tx, ty) != prev or math.hypot(tx - px, ty - py) > TRACK_SETTLE:
            age = -1  # o olho mexeu: destrava e persegue de novo
        else:
            age += 1
        prev = (tx, ty)
    return px, py, age, tx, ty


def _cyber_art(tick: int = 0, compact: bool = False, progress: float = 1.0) -> list[str]:
    """Olho ASCII: fechado no inicio, desperta, pisca, abre e procura em volta."""
    grid = [[(" ", "") for _ in range(ART_W)] for _ in range(ART_H)]
    left, right = (8, 33) if compact else (0, ART_W)
    pose = _eye_motion(tick, progress)
    openness = pose.openness
    cx, cy = 20, 10
    if compact:
        radius, top, bottom, sag, size, lashes = 11, 3.4, 2.6, 0.9, IRIS_SIZE_SMALL, (2, 5)
        lid = 1.0
    else:
        radius, top, bottom, sag, size, lashes = 19, 4.7, 3.6, 1.4, IRIS_SIZE, (2, 5, 8)
        lid = 0.8

    def put(x, y, text, color):
        for offset, ch in enumerate(text):
            if 0 <= x + offset < ART_W and 0 <= y < ART_H:
                grid[y][x + offset] = (ch, color)

    def shape(x, power):
        u = (x - cx) / radius
        return max(0.0, 1 - u * u) ** power

    # Fechadas, as palpebras coincidem num arco caido; ao abrir, a de cima
    # sobe bem mais que a de baixo (como num olho de verdade).
    low_open = min(1.0, openness * 1.5)

    def upper_curve(x):
        return cy + shape(x, lid) * (sag - (top + sag) * openness)

    def lower_curve(x):
        return cy + shape(x, lid) * sag * (1 - low_open) + shape(x, 0.55) * bottom * low_open

    span = (cx - radius + 1, cx + radius - 1)
    upper, lower = _lid_cells(upper_curve, *span), _lid_cells(lower_curve, *span)

    # HUD: tela da teletela (cantos arredondados), identificacao e luz de gravacao.
    x0, x1, y0, y1 = SCREEN_BOX_COMPACT if compact else SCREEN_BOX
    for y, (a, b) in ((y0, "╭╮"), (y1, "╰╯")):
        put(x0, y, a + "───", SCREEN)
        put(x1 - 3, y, "───" + b, SCREEN)
    for x in (x0, x1):
        put(x, y0 + 1, "│", SCREEN)
        put(x, y1 - 1, "│", SCREEN)
    put(x0 + 2, y0 + 1, "TELETELA", MUTED)
    put(x0 + 11, y0 + 1, "01", ICE)
    if not compact:
        put(x0 + 13, y0 + 1, " · SETOR 1984", MUTED)
    # REC apagado enquanto o olho esta fechado; aberto, a luz vermelha pisca.
    awake = openness > 0.9
    lit = awake and (progress >= 1 or tick % _ticks(REC_BLINK[0]) < _ticks(REC_BLINK[0] * REC_BLINK[1]))
    put(x1 - 6, y0 + 1, "●" if lit else "○", RED if lit else TRACE)
    put(x1 - 4, y0 + 1, "REC", INK if awake else MUTED)

    def visible(x, y):
        return x in upper and upper[x][0] < y < lower[x][0]

    # Iris (com o reflexo) so aparece no vao entre as palpebras.
    # No olho compacto o mesmo olhar anda menos (senao a iris encosta no canto).
    gx = round(pose.gaze_x * 0.55) if compact else pose.gaze_x
    ix, iy = cx + gx, cy - 1 + pose.gaze_y
    for (x, y), (ch, color) in _iris_cells(ix, iy, *size, pose.pupil, tick).items():
        if visible(x, y):
            put(x, y, ch, fg(color))
    if openness > 0.8 and visible(ix - 1, iy):
        put(ix - 1, iy, "*", WHITE)

    # Cilios caidos so enquanto o olho esta fechado (somem quando ele abre).
    if openness < 0.08:
        for d in lashes:
            put(cx - d, upper[cx - d][0] + 1, "/", TRACE)
            put(cx + d, upper[cx + d][0] + 1, "\\", TRACE)
    for x, (y, ch) in lower.items():
        # Com a fresta estreita demais, a palpebra de cima cobre a de baixo.
        if lower_curve(x) - upper_curve(x) >= 0.6:
            put(x, y, ch, TEAL)
    lid_color = BOLD + CYAN  # palpebra de cima mais grossa que a de baixo
    for x, (y, ch) in upper.items():
        put(x, y, ch, lid_color)
    put(cx - radius, cy, "<", lid_color)
    put(cx + radius, cy, ">", lid_color)

    # Mira de missil: depois do olho; so ocupa celulas vazias (a reticula pequena pode cobrir a iris).
    track = _track_state(tick, compact, cx, cy)
    if track is not None:
        px, py, age, tx, ty = track
        lo_x, hi_x, lo_y, hi_y = x0 + 2, x1 - 2, y0 + 3, y1 - 2  # fora do OSD e da linha de texto

        def mark(x, y, text, color, force=False):
            for offset, ch in enumerate(text):
                if lo_x - 1 <= x + offset <= hi_x + 1 and lo_y <= y <= hi_y and (
                        force or grid[y][x + offset][0] == " "):
                    put(x + offset, y, ch, color)

        def brackets(mx, my, half_w, closed, color, force=False):
            """Colchetes grossos dos dois lados da iris; `closed` 0 (largos) .. 1 (justos)."""
            fit_h = 2  # meia altura final (linhas)
            ym = round(my)
            for x, sx in ((round(mx - half_w), 1), (round(mx + half_w), -1)):
                x = max(lo_x, min(hi_x, x))
                top, bot = max(lo_y, ym - 5), min(hi_y, ym + 5)  # largos: quase a tela toda
                fit_top, fit_bot = ym - fit_h, ym + fit_h
                if openness > 0.9 and x in upper and x in lower:  # justos: dentro do vao do olho
                    fit_top = max(fit_top, upper[x][0] + 1)
                    fit_bot = min(fit_bot, lower[x][0] - 1)
                top = round(top + (fit_top - top) * closed)
                bot = round(bot + (fit_bot - bot) * closed)
                bot = max(bot, top + 1)
                mark(x, top, "┏" if sx > 0 else "┓", color, force)
                mark(x + sx, top, "━", color, force)
                mark(x, bot, "┗" if sx > 0 else "┛", color, force)
                mark(x + sx, bot, "━", color, force)
                for y in range(top + 1, bot):
                    mark(x, y, "┃", color, force)
                if top < ym < bot:  # marca de mira no meio
                    mark(x, ym, "┠" if sx > 0 else "┨", color, force)
                    mark(x + sx, ym, "─", color, force)

        text_y = y1 - 1
        shown = (round(px) if age < 0 else tx, round(py) if age < 0 else ty)
        coords = f"X{shown[0] - cx:+03d} Y{cy - 1 - shown[1]:+03d}"
        if age < 0:
            # Procurando: reticula teal que persegue a iris com atraso.
            rx, ry = round(px), round(py)
            mark(rx - 2, ry, "[ ┼ ]", TRACK_COLOR, True)
            put(x0 + 2, text_y, "RASTREANDO", TRACK_TEXT)
            put(x0 + 13, text_y, "◂" if tick // 6 % 2 == 0 else " ", TRACK_COLOR)
            if not compact:
                put(x1 - 11, text_y, coords, MUTED)
        elif age < LOCK_TICKS:
            # Travando: os cantos fecham da borda da tela para a iris, piscando cada vez mais rapido.
            k = age / LOCK_TICKS
            e = _ease(k)
            mx, my = px + (tx - px) * e, py + (ty - py) * e
            wide, fit = (hi_x - lo_x) / 2, 8 if compact else 11
            if LOCK_BEEPS * k * k % 1.0 < 0.6:
                brackets(mx, my, wide + (fit - wide) * e, e, LOCK_AMBER if k < 0.5 else LOCK_RED, True)
            put(x0 + 2, text_y, "TRAVANDO", LOCK_AMBER)
            put(x0 + 11, text_y, "▸◂" if LOCK_BEEPS * k * k % 1.0 < 0.6 else "  ", LOCK_RED)
            if not compact:
                put(x1 - 11, text_y, coords, MUTED)
        else:
            # Travado: colchetes justos em volta da iris, parados, com marcas de mira nas laterais.
            flash = age < LOCK_TICKS + LOCK_FLASH
            brackets(tx, ty, 8 if compact else 11, 1, LOCK_RED if flash else LOCK_AMBER)
            idle = tick - (FRAME_COUNT - 1)
            if idle <= 0 or idle % _ticks(TRACK_BLINK[0]) < _ticks(TRACK_BLINK[0] * TRACK_BLINK[1]):
                put(x0 + 2, text_y, "◆", LOCK_RED)
                put(x0 + 4, text_y, "ALVO TRAVADO", LOCK_AMBER)
            if not compact:
                put(x1 - 11, text_y, coords, MUTED)

    rows = []
    for row in grid:
        parts, previous = [], None
        for ch, color in row[left:right]:
            if ch != " " and color != previous:
                parts.append(color)
                previous = color
            parts.append(ch)
        rows.append("".join(parts) + RESET)
    return rows


# Titulo em blocos com sombra (estilo "ANSI Shadow"); ".net" fica na linha de base.
TITLE = (
    " ██╗ █████╗  █████╗ ██╗  ██╗",
    "███║██╔══██╗██╔══██╗██║  ██║",
    "╚██║╚██████║╚█████╔╝███████║",
    " ██║ ╚═══██║██╔══██╗╚════██║",
    " ██║ █████╔╝╚█████╔╝     ██║",
    " ╚═╝ ╚════╝  ╚════╝      ╚═╝",
)
TITLE_COLORS = (231, 195, 159, 123, 87)  # branco -> gelo -> ciano, de cima para baixo
TITLE_SHADOW = 30
TITLE_SHINE = (0.85, 0.95)  # brilho atravessa o titulo quando o olho trava no alvo
TITLE_DECODE = (0.02, 0.23)  # janela (progress) em que os blocos travam, esquerda -> direita
TITLE_JITTER = 0.03  # desordem por celula no instante em que o bloco trava
TITLE_NOISE = 0.06  # quanto antes de travar a celula comeca a embaralhar
TITLE_NOISE_COLORS = {"░": 30, "▒": 37, "▓": 87}  # tom do ruido por caractere
TITLE_IDLE = (6.0, 3.0, 1.2)  # --loop: periodo, fase da 1a passada e duracao do brilho (s)
TITLE_GLITCH = (13.0, 8.0)  # --loop: periodo e fase do glitch raro de 2 quadros (s)
TITLE_NET_AT = 0.31  # ".net" comeca a ser digitado depois que o "4" decodifica
TITLE_NET_STEP = 0.035  # progress por letra de ".net"
BAR_WIDTH = 27  # barra + " 100%" ocupa a mesma largura do titulo com ".net"
BAR_GRADIENT = (30, 30, 36, 37, 43, 44, 50, 51, 87, 123, 159, 195)  # teal -> gelo
BAR_RAMP = BAR_GRADIENT + (231,)  # mesma rampa ate o branco (o reflexo sobe nela)
BAR_TRACK = 237  # trilho apagado
BAR_MARK_OFF = 240  # marca de etapa ainda nao cumprida
BAR_DONE = 86  # tom uniforme da barra cheia (igual ao status final)
BAR_HEAD_PULSE = (159, 195, 231, 195)  # cores da cabeca ao longo do pulso
BAR_HEAD_HZ = 0.8  # pulsos da cabeca por segundo
BAR_EDGE = (238, 240, 242, 244, 30, 36, 43)  # 1/8..7/8 da celula da ponta: acende aos poucos
BAR_SHINE_SPEED = 7.0  # celulas por segundo do reflexo
BAR_SHINE_REACH = 3.0  # raio do reflexo em celulas
BAR_SHINE_LIFT = 3  # degraus da rampa no pico do reflexo
BAR_MARK_FLASH = 0.7  # segundos de flash na marca recem-cumprida
STAGES = (
    (0.30, "LIGANDO A TELETELA"),
    (0.60, "ABRINDO O OLHO"),
    (1.00, "VARRENDO O SETOR"),
)
COLUMN_W = len(TITLE[0]) + 4  # medida da coluna de dados: "1984" + ".net"
LABEL_W = 12
# Placas do gabinete: da mais longa para a mais curta (usa a que couber).
NAMEPLATE = ("MINISTÉRIO DA VERDADE", "1984.net")
MOTTO = ("O GRANDE IRMÃO ESTÁ DE OLHO EM VOCÊ", "DE OLHO EM VOCÊ", "DE OLHO")
PREVIEW_NOTE = ("PRÉVIA LOCAL · DADOS FICTÍCIOS", "PRÉVIA · DADOS FICTÍCIOS", "PRÉVIA")
CLIENT_NOTE = ("CONTROLE DE SERVIDORES · DISCORD", "CLI DO DISCORD")
COMMANDS = ("/ajuda", "/servidores", "/canais", "/sair")
KEY_GAP = f" {CABINET}│{RESET} "  # divisoria entre os botoes do painel


def _progress_bar(progress: float, tick: int, width: int = BAR_WIDTH) -> str:
    """Barra com 1/8 de celula de resolucao, marcas de etapa, cabeca pulsante e reflexo."""
    width = min(BAR_WIDTH, width)  # encolhe em vez de cortar a porcentagem
    done = progress >= 1
    # Nunca mostra 100% antes da barra cheia.
    percent = f"{100 if done else min(99, int(progress * 100)):3d}%"
    if width < 1:
        return f"{INK}{percent}{RESET}"
    eighths = width * 8 if done else int(progress * width * 8)
    full, frac = divmod(eighths, 8)
    # Marcas no fim de cada etapa (menos a ultima, que e o fim da barra).
    marks = {}
    if width >= 9:
        for end, _ in STAGES[:-1]:
            marks[max(0, min(width - 2, round(end * width) - 1))] = end
    if not USE_COLOR:
        cells = ["━" if i < full else ("╸" if i == full and frac >= 4 else "·")
                 for i in range(width)]
        for i, end in marks.items():
            cells[i] = "┿" if progress >= end else "┼"
        return "".join(cells) + f" {percent}"
    secs = tick * FRAME_TIME  # tudo em segundos reais, independente do ritmo dos quadros
    head = full - 1 if frac == 0 else full  # celula da ponta (parcial ou ultima cheia)
    pulse = BAR_HEAD_PULSE[int(secs * BAR_HEAD_HZ * len(BAR_HEAD_PULSE)) % len(BAR_HEAD_PULSE)]
    shine = -99.0 if done else (secs * BAR_SHINE_SPEED) % (width + 4 * BAR_SHINE_REACH) - 2 * BAR_SHINE_REACH
    parts = []
    for i in range(width):
        if i in marks:
            end = marks[i]
            if done:
                color = BAR_DONE
            elif progress >= end:  # etapa cumprida: flash e assenta no gelo
                age = (progress - end) * (FRAME_COUNT - 1) * FRAME_TIME
                color = 231 if age < BAR_MARK_FLASH else 159
            else:
                color = BAR_MARK_OFF
            parts.append(f"{fg(color)}┿")
        elif i < full:
            if done:
                color = BAR_DONE
            else:
                base = i * len(BAR_GRADIENT) // width
                lift = max(0.0, 1 - abs(i - shine) / BAR_SHINE_REACH) * BAR_SHINE_LIFT
                color = BAR_RAMP[min(len(BAR_RAMP) - 1, base + round(lift))]
                if i == head:
                    color = pulse
            parts.append(f"{fg(color)}━")
        elif i == full and frac:
            parts.append(f"{fg(pulse if frac == 7 else BAR_EDGE[frac - 1])}{'╸' if frac >= 4 else '╴'}")
        else:
            parts.append(f"{fg(BAR_TRACK)}━")  # trilho apagado
    return "".join(parts) + f"{RESET} {BOLD + ACCENT if done else INK}{percent}{RESET}"


def _cell_hash(r: int, c: int, k: int) -> int:
    """Hash inteiro deterministico por (linha, coluna, passo): base do ruido e da desordem."""
    h = (r * 73856093 ^ c * 19349663 ^ k * 83492791) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 0x5BD1E995) & 0xFFFFFFFF
    return h ^ (h >> 15)


def _title_net(progress: float, tick: int) -> str:
    """".net" digitado letra a letra, com cursor, so depois do 4 decodificar."""
    if progress >= TITLE_NET_AT + 4 * TITLE_NET_STEP:
        return f"{BOLD}{ACCENT}.net{RESET}"
    typed = 0 if progress < TITLE_NET_AT else int((progress - TITLE_NET_AT) / TITLE_NET_STEP) + 1
    cursor = "▌" if progress > TITLE_NET_AT - 0.04 and typed < 4 and tick % 12 < 8 else ""
    return f"{BOLD}{ACCENT}{('.net'[:typed] + cursor).ljust(4)}{RESET}"


def _title(progress: float, room: int, tick: int = 0) -> list[str]:
    """Letreiro 1984 em blocos: decodifica no inicio, brilho diagonal e glitch raro."""
    if room < COLUMN_W:
        return [f"{BOLD}{ICE}1 9 8 4{RESET}{ACCENT} .net{RESET}"]
    width = len(TITLE[0])
    d0, d1 = TITLE_DECODE
    # Brilho diagonal: abertura (3 tons) ou, no --loop, passada sutil a cada ~6 s.
    start, end = TITLE_SHINE
    shine, tones = -99.0, (231, 195, 159)
    if start < progress < end:
        shine = -6 + (progress - start) / (end - start) * 50
    elif progress >= 1 and tick >= FRAME_COUNT:
        period, phase, dur = TITLE_IDLE
        t = ((tick - (FRAME_COUNT - 1)) * FRAME_TIME + phase) % period
        if t < dur:
            shine, tones = -6 + t / dur * 50, (195, 159, 123)
    # Glitch raro: uma linha desliza 1 coluna por 2 quadros.
    glitch_row = -1
    if progress >= 1 and tick >= FRAME_COUNT:
        period, phase = TITLE_GLITCH
        n = tick - (FRAME_COUNT - 1) - int(phase / FRAME_TIME)
        per = int(period / FRAME_TIME)
        if n >= 0 and n % per < 2:
            glitch_row = _cell_hash(n // per, 7, 3) % 5
    lines = []
    for r, text in enumerate(TITLE):
        parts, previous = [], None
        for c in range(width):
            ch = text[c]
            if r == glitch_row:
                ch = text[c - 1] if c else " "
            if ch == " ":
                parts.append(" ")
                continue
            base = d0 + c / (width - 1) * (d1 - d0)  # instante base da coluna
            if ch == "█":
                # Bloco da frente: vazio escuro -> ruido -> trava em █ (flash curto).
                lock = base + _cell_hash(r, c, 0) % 1024 / 1023 * TITLE_JITTER
                if progress < lock - TITLE_NOISE:
                    ch, color, bold = "░", 235, False
                elif progress < lock:
                    ch = "░▒▓"[_cell_hash(r, c, tick // 2 + 1) % 3]
                    color, bold = TITLE_NOISE_COLORS[ch], False
                else:
                    age = (progress - lock) / 0.012
                    color = 195 if age < 1 else TITLE_COLORS[r]
                    bold = False
                    dist = abs(c + 2 * r - shine)
                    if dist < 4.5:
                        color = tones[0] if dist < 1.5 else tones[1] if dist < 3 else tones[2]
                        bold = True
            else:
                # Sombra: so aparece depois que os blocos da frente travaram.
                lock = base + TITLE_JITTER + 0.035 + _cell_hash(r, c, 0) % 256 / 255 * 0.015
                if progress < lock - 0.03:
                    parts.append(" ")
                    continue
                if progress < lock:
                    ch = "░▒"[_cell_hash(r, c, tick // 2 + 1) % 2]
                    color, bold = 23, False
                else:
                    color, bold = TITLE_SHADOW, False
                    if abs(c + 2 * r - shine) < 3:
                        color = 37
            style = f"{BOLD if bold else ''}{fg(color)}"
            if style != previous:
                parts.append(RESET + style)
                previous = style
            parts.append(ch)
        lines.append("".join(parts) + RESET)
    lines[4] += _title_net(progress, tick)
    return lines


def _spread(left: str, right: str, width: int) -> str:
    """Encosta `right` na margem direita; sem espaco, fica so `left`."""
    gap = width - vlen(left) - vlen(right)
    return f"{left}{' ' * gap}{right}" if gap >= 2 else left


def _info_column(client=None, tick=0, progress=1.0, preview=False, room=99) -> list[str]:
    measure = min(COLUMN_W, room)
    if preview:
        # 4 de abril de 1984, 13h: o dia em que Winston comeca o diario.
        user, guilds, latency, since = "winston#1984", "03", "42 ms", "04/04/1984 13:00"
        mode = "DEMONSTRAÇÃO"
    elif client is None:
        user, guilds, latency, since = "—", "—", "—", "—"
        mode = "DESCONECTADA"
    else:
        user = _clean_label(client.user, 99)
        guilds = f"{len(client.guilds):02d}"
        lat = client.latency
        latency = f"{round(lat * 1000)} ms" if math.isfinite(lat) else "—"
        since = datetime.now().strftime("%d/%m/%Y %H:%M")
        mode = "CONECTADA" if client.is_ready() else "CONECTANDO"

    if progress >= 1:
        lamp, stage, step, color = f"{ACCENT}●", "VIGILÂNCIA ATIVA", 4, BOLD + ACCENT
    else:
        step = next(i for i, (end, _) in enumerate(STAGES) if progress < end) + 1
        lamp = f"{TEAL}{'◐◓◑◒'[int(tick * FRAME_TIME * 8) % 4]}"  # ~8 Hz em tempo real
        stage, color = STAGES[step - 1][1], INK
    status = _spread(f"{lamp} {RESET}{color}{stage}{RESET}", f"{MUTED}{step}/4{RESET}", measure)

    def kv(label, value, color=INK):
        fits = measure - LABEL_W
        if vlen(value) > fits > 1:  # valor longo: corta e indica com reticencias
            value = _clean_label(value, fits - 1) + "…"
        return f"{MUTED}{label:<{LABEL_W}}{RESET}{color}{value}{RESET}"

    words = ("VIGIAR", "CONECTAR", "GERENCIAR")
    while len(words) > 1 and vlen(" · ".join(words)) > measure:
        words = words[:-1]  # em telas estreitas a chamada perde palavras inteiras
    tagline = f" {TEAL}·{MUTED} ".join(words)
    return [
        *_title(progress, room, tick),
        f"{MUTED}{tagline}{RESET}",
        f"{SCREEN}{'─' * measure}{RESET}",
        kv("Sessão", mode, BOLD + ACCENT),
        kv("Bot", user, ICE),
        kv("Servidores", guilds),
        kv("Latência", latency),
        kv("Início", since),
        "",
        _progress_bar(progress, tick, measure - 5),
        status,
    ]


def banner_frame(client=None, tick=0, progress=1.0, width=96, preview=False) -> list[str]:
    """Retorna um quadro deterministico, compartilhado pela UI e pela previa."""
    width = max(4, min(104, width))
    inner = width - 4
    compact = width < 47
    art = _cyber_art(tick, compact=compact, progress=progress)
    art_width = 25 if compact else ART_W
    room = inner - ART_W - 2 if width >= 79 else inner  # celulas livres para a coluna de dados
    details = _info_column(client, tick, progress, preview, room)
    rows = []

    def row(text=""):
        return f"{CABINET}║{RESET} {_fit(text, inner)} {CABINET}║{RESET}"

    def edge(corners, fill, plates=(), ink=MUTED):
        # Linha do gabinete com uma placa centralizada: ═══╡ TEXTO ╞═══
        span = width - 2
        plate = next((p for p in plates if vlen(p) + 6 <= span), "")
        if plate:
            plate = f"╡ {ink}{plate}{CABINET} ╞"
        side = span - vlen(plate)
        return (f"{CABINET}{corners[0]}{fill * (side // 2)}{plate}"
                f"{fill * (side - side // 2)}{corners[1]}{RESET}")

    rows.append(edge("╔╗", "═", NAMEPLATE))
    if width >= 79:
        # Olho + coluna formam um bloco centralizado dentro do gabinete.
        block = ART_W + 2 + COLUMN_W
        margin = " " * max(0, (inner - block) // 2)
        rows.append(row())
        _, _, y0, y1 = SCREEN_BOX
        for i, left in enumerate(art[y0:y1 + 1]):
            right = details[i] if i < len(details) else ""
            rows.append(row(f"{margin}{left}  {right}"))
        rows.append(row())
    else:
        block = min(inner, COLUMN_W)
        margin = " " * max(0, (inner - block) // 2)
        if width >= 29:
            pad = " " * max(0, (inner - art_width) // 2)
            _, _, y0, y1 = SCREEN_BOX_COMPACT if compact else SCREEN_BOX
            rows.extend(row(pad + line) for line in art[y0:y1 + 1])
        rows.append(row())
        rows.extend(row(margin + line) for line in details)
        rows.append(row())

    # Painel de botoes: comandos a esquerda, aviso encostado a direita.
    keys = [f"{TEAL}/{INK if i else BOLD + ICE}{name[1:]}{RESET}" for i, name in enumerate(COMMANDS)]
    notes = PREVIEW_NOTE if preview else CLIENT_NOTE
    rows.append(edge("╟╢", "─"))
    if width >= 79:
        bar = f"{ACCENT}❯{RESET} " + KEY_GAP.join(keys)
        note = next((n for n in notes if vlen(bar) + 2 + vlen(n) <= block), "")
        rows.append(row(margin + _spread(bar, f"{MUTED}{note}{RESET}", block)))
    else:
        lines = [f"{ACCENT}❯{RESET} {keys[0]}"]
        for key in keys[1:]:  # quebra os comandos em mais linhas quando falta espaco
            if vlen(lines[-1]) + vlen(KEY_GAP) + vlen(key) > inner:
                lines.append(key)
            else:
                lines[-1] += KEY_GAP + key
        note = next((n for n in notes if vlen(n) <= inner), "")
        if note:
            lines.append(f"{MUTED}{note}{RESET}")
        rows.extend(row(" " * max(0, (inner - vlen(line)) // 2) + line) for line in lines)
    rows.append(edge("╚╝", "═", MOTTO, INK if progress >= 1 else MUTED))
    return rows


async def show_banner(client=None, *, preview=False, loop=False):
    if sys.stdout is None:
        return
    size = shutil.get_terminal_size((100, 40))
    width = max(4, size.columns - 1)
    final = banner_frame(client, FRAME_COUNT - 1, 1.0, width, preview)
    # Sem movimento de cursor em pipes, terminais pequenos ou modo reduzido.
    animate = (
        USE_COLOR and sys.stdout.isatty()
        and not os.environ.get("NO_ANIMATION")
        and "--no-animation" not in sys.argv
        and os.environ.get("TERM") != "dumb"
        and size.lines > len(final) + 1
    )
    if not animate:
        print("\n".join(final) + "\n")
        return

    tick, height = 0, 0
    sys.stdout.write("\033[?25l")
    try:
        while True:
            current_size = shutil.get_terminal_size((100, 40))
            if current_size != size:
                # O reflow invalida a posicao anterior. Imprime um quadro completo
                # abaixo da animacao, sem tentar subir ate as linhas antigas.
                width = max(4, current_size.columns - 1)
                lines = banner_frame(client, FRAME_COUNT - 1, 1.0, width, preview)
                sys.stdout.write("\n".join(f"\r{line}\033[K" for line in lines) + "\n")
                sys.stdout.flush()
                break
            progress = min(1.0, tick / (FRAME_COUNT - 1))
            lines = banner_frame(client, tick, progress, width, preview)
            if height:
                sys.stdout.write(f"\033[{height}A")
            sys.stdout.write("\n".join(f"\r{line}\033[K" for line in lines) + "\n")
            sys.stdout.flush()
            height = len(lines)
            if tick >= FRAME_COUNT - 1 and not (preview and loop):
                break
            tick += 1
            await asyncio.sleep(FRAME_TIME)
    finally:
        sys.stdout.write(f"{RESET}\033[?25h\n")
        sys.stdout.flush()


# A previa requer wcwidth, mas nao importa Discord nem le tokens.
if __name__ == "__main__" and "--preview" in sys.argv:
    try:
        asyncio.run(show_banner(preview=True, loop="--loop" in sys.argv))
    except KeyboardInterrupt:
        pass
    raise SystemExit(0)


import discord



# ----------------------------------------------------------------------------
# Token salvo em pasta oculta (no diretório onde o programa foi executado)
#   <diretório atual>/.discord_cli/token
# O arquivo guarda o token em texto puro, protegido apenas por permissões
# (700 na pasta e 600 no arquivo em Linux/macOS). Use /esquecer-token ou
# --esquecer-token para apagar.
# ----------------------------------------------------------------------------

DATA_DIR_NAME = ".discord_cli"  # o ponto no início esconde a pasta em Linux/macOS


def data_dir() -> Path:
    if getattr(sys, "frozen", False) and sys.platform == "win32":
        local = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local")
        return local / "1984.net" / ".discord_cli"
    return Path.cwd() / DATA_DIR_NAME


def token_file() -> Path:
    return data_dir() / "token"


def _hide_on_windows(path: Path):
    if os.name != "nt":
        return
    try:
        import ctypes

        ctypes.windll.kernel32.SetFileAttributesW(str(path), 0x02)  # FILE_ATTRIBUTE_HIDDEN
    except Exception:  # noqa: BLE001
        pass


def _is_link(caminho: Path) -> bool:
    """True se for link simbólico (ou junction no Windows). Não segue o link."""
    import stat

    junction = getattr(caminho, "is_junction", None)  # Python 3.12+
    if caminho.is_symlink() or bool(junction and junction()):
        return True
    # Python anterior a 3.12 também precisa rejeitar junctions/reparse points.
    if os.name == "nt":
        try:
            attributes = getattr(caminho.lstat(), "st_file_attributes", 0)
        except FileNotFoundError:
            return False
        return bool(attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)
    return False


def load_token() -> str | None:
    import stat

    try:
        d, f = data_dir(), token_file()
        if _is_link(d) or _is_link(f):
            return None
        directory = d.lstat()
        if not stat.S_ISDIR(directory.st_mode):
            raise OSError(f"{d} não é uma pasta; recusando ler o token")
        if hasattr(os, "getuid"):
            if directory.st_uid != os.getuid():
                raise OSError(f"a pasta {d} pertence a outro usuário; recusando ler o token")
            if stat.S_IMODE(directory.st_mode) != 0o700:
                os.chmod(d, 0o700)
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
        fd = os.open(f, flags)
        with os.fdopen(fd, "r", encoding="utf-8") as fh:
            stored = os.fstat(fd)
            if not stat.S_ISREG(stored.st_mode) or stored.st_nlink != 1:
                raise OSError(f"{f} não é um arquivo regular exclusivo; recusando ler o token")
            if hasattr(os, "getuid"):
                if stored.st_uid != os.getuid():
                    raise OSError(f"o arquivo {f} pertence a outro usuário; recusando ler o token")
                if stat.S_IMODE(stored.st_mode) != 0o600:
                    os.fchmod(fd, 0o600)
            token = fh.read().strip()
    except (FileNotFoundError, UnicodeError):
        return None
    return token or None


def save_token(token: str):
    import tempfile

    d = data_dir()
    if _is_link(d):
        raise OSError(f"{d} é um link simbólico; recusando salvar o token por segurança")
    d.mkdir(mode=0o700, parents=True, exist_ok=True)
    if hasattr(os, "getuid"):  # POSIX: a pasta tem de ser do usuário atual e privada
        if os.lstat(d).st_uid != os.getuid():
            raise OSError(f"a pasta {d} pertence a outro usuário; recusando salvar o token")
        os.chmod(d, 0o700)
    _hide_on_windows(d)

    # .gitignore evita que o token vá parar num repositório git por acidente
    # Trocar um arquivo temporário privado preserva o token anterior em caso de
    # falha de escrita e nunca trunca o alvo de um hardlink existente.
    for nome, conteudo in ((".gitignore", "*\n"), ("token", token)):
        f = d / nome
        if _is_link(f):
            raise OSError(f"{f} é um link simbólico; recusando gravar por segurança")
        fd, temporary = tempfile.mkstemp(prefix=f".{nome}.", dir=d)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                if hasattr(os, "fchmod"):
                    os.fchmod(fd, 0o600)
                fh.write(conteudo)
                fh.flush()
                os.fsync(fd)
            os.replace(temporary, f)
        finally:
            try:
                os.unlink(temporary)
            except FileNotFoundError:
                pass


def forget_token() -> bool:
    """Apaga o token salvo e a pasta (se ficar vazia). Retorna True se havia token."""
    d = data_dir()
    if _is_link(d):
        raise OSError(f"{d} é um link simbólico; recusando apagar o token por segurança")
    try:
        token_file().unlink()  # remove só o link, nunca o alvo
    except FileNotFoundError:
        existed = False
    else:
        existed = True
    # Só a limpeza auxiliar é opcional. Uma falha em remover o token deve
    # chegar ao chamador para impedir uma confirmação falsa de sucesso.
    try:
        (d / ".gitignore").unlink()
    except OSError:
        pass
    try:
        d.rmdir()
    except OSError:
        pass  # pasta tem outros arquivos ou não existe
    return existed


# ----------------------------------------------------------------------------
# Texto externo (Discord) -> terminal
# Nomes, mensagens e URLs vêm de qualquer pessoa do servidor: passe por safe()
# antes de imprimir. Nunca use em texto do próprio programa (as cores ANSI
# precisam do ESC).
# ----------------------------------------------------------------------------

# Remove os controles Cc (C0, DEL e C1: ESC, CSI/OSC de 8 bits, \r, sino,
# backspace...) e os controles bidi U+202A..U+202E e U+2066..U+2069.
# Outros caracteres de formato (ZWJ de emojis, U+200B do @everyone) ficam.
_SAFE_STRIP = dict.fromkeys(
    [*range(0x20), *range(0x7F, 0xA0), *range(0x202A, 0x202F), *range(0x2066, 0x206A)]
)
_SAFE_STRIP[ord("\t")] = " "
_SAFE_LINE = {**_SAFE_STRIP, ord("\n"): " "}
_SAFE_MULTILINE = {k: v for k, v in _SAFE_STRIP.items() if k != ord("\n")}


def safe(value, multiline=False) -> str:
    """Texto externo sem controles de terminal. multiline=True mantém o "\\n"."""
    return str(value).translate(_SAFE_MULTILINE if multiline else _SAFE_LINE)


# ----------------------------------------------------------------------------
# Cliente do bot (eventos em tempo real)
# ----------------------------------------------------------------------------


class BotClient(discord.Client):
    def __init__(self, cli_getter, **kwargs):
        super().__init__(**kwargs)
        self.cli_getter = cli_getter
        self.ready_event = asyncio.Event()

    async def on_ready(self):
        # Um novo READY recria o cache do discord.py. Preserve a seleção pelos
        # IDs, sem continuar usando objetos do servidor/canal da conexão antiga.
        cli = self.cli_getter()
        if cli is not None:
            previous_guild, previous_channel = cli.guild, cli.channel
            cli.guild = self.get_guild(previous_guild.id) if previous_guild else None
            cli.channel = (
                cli.guild.get_channel_or_thread(previous_channel.id)
                if cli.guild and previous_channel else None
            )
            if previous_guild is not cli.guild:
                if cli.guild is None:
                    cli.notify(warn("o servidor ativo não está mais disponível; selecione outro servidor"))
                elif previous_channel is not None and cli.channel is None:
                    cli.channels_changed(warn("o canal ativo não está mais disponível; selecione outro canal"))
                else:
                    cli.channels_changed(info("conexão restabelecida; dados do servidor atualizados"))
        self.ready_event.set()

    def _active(self, guild):
        """Retorna o CLI se o evento pertence ao servidor ativo."""
        cli = self.cli_getter()
        if cli and cli.guild and guild.id == cli.guild.id:
            return cli
        return None

    # ---- mensagens do canal ativo ----

    async def on_message(self, message: discord.Message):
        cli = self.cli_getter()
        if cli and cli.channel and message.channel.id == cli.channel.id:
            cli.notify(fmt_msg(message))

    async def on_message_edit(self, before: discord.Message, after: discord.Message):
        cli = self.cli_getter()
        if cli and cli.channel and after.channel.id == cli.channel.id:
            if before.content != after.content:
                cli.notify(f"{YELLOW}[editada]{RESET} {fmt_msg(after)}")

    async def on_raw_message_delete(self, payload: discord.RawMessageDeleteEvent):
        cli = self.cli_getter()
        if cli and cli.channel and payload.channel_id == cli.channel.id:
            cli.notify(f"{RED}[apagada]{RESET} {DIM}mensagem id {payload.message_id}{RESET}")

    # ---- canais do servidor ----

    async def on_guild_channel_create(self, channel):
        cli = self._active(channel.guild)
        if cli:
            icon = CHANNEL_ICONS.get(channel.type, "[?]")
            cli.channels_changed(
                f"{GREEN}[+] canal criado{RESET} {GREEN}{icon}{RESET} {safe(channel.name)}"
            )

    async def on_guild_channel_delete(self, channel):
        cli = self._active(channel.guild)
        if not cli:
            return
        text = f"{RED}[-] canal excluído{RESET} {safe(channel.name)}"
        if cli.channel and cli.channel.id == channel.id:
            cli.channel = None
            text += f"  {DIM}(era o canal ativo, voltando para a lista){RESET}"
        cli.channels_changed(text)

    async def on_guild_channel_update(self, before, after):
        cli = self._active(after.guild)
        if not cli:
            return
        if before.name != after.name:
            cli.channels_changed(
                f"{YELLOW}[~] canal renomeado{RESET} {safe(before.name)} "
                f"{DIM}->{RESET} {safe(after.name)}"
            )
        elif before.category != after.category:
            cat = safe(after.category.name) if after.category else "sem categoria"
            cli.channels_changed(
                f"{YELLOW}[~] canal movido{RESET} {safe(after.name)} {DIM}->{RESET} {cat}"
            )


def fmt_msg(m: discord.Message) -> str:
    ts = m.created_at.astimezone().strftime("%d/%m %H:%M")
    text = safe(m.clean_content or "", multiline=True)
    att = ""
    if m.attachments:
        att = " " + " ".join(f"{MAGENTA}[anexo: {safe(a.url)}]{RESET}" for a in m.attachments)
    elif m.embeds and not text:
        text = f"{DIM}[embed]{RESET}"
    color = AUTHOR_PALETTE[m.author.id % len(AUTHOR_PALETTE)]
    bot = f" {YELLOW}[bot]{RESET}" if m.author.bot else ""
    return (
        f"{DIM}[{ts}]{RESET} {color}{BOLD}{safe(m.author.display_name)}{RESET}{bot} "
        f"{DIM}›{RESET} {text}{att}"
    )


CHANNEL_ICONS = {
    discord.ChannelType.text: "[#]",
    discord.ChannelType.voice: "[voz]",
    discord.ChannelType.news: "[aviso]",
    discord.ChannelType.stage_voice: "[palco]",
    discord.ChannelType.forum: "[forum]",
}

# ----------------------------------------------------------------------------
# CLI
# ----------------------------------------------------------------------------

HELP = """
COMO FUNCIONA
  Sem canal selecionado: digite o NÚMERO ou o NOME de um canal para entrar.
  Dentro de um canal:    tudo que você digitar é enviado como mensagem,
                         e as mensagens novas aparecem sozinhas.
  Comandos começam com "/" (ex.: /voltar). Para enviar uma mensagem que
  começa com "/", digite "//".
  A lista de canais se atualiza sozinha quando algo é criado, apagado ou
  renomeado.

GERAL
  /ajuda                        mostra esta ajuda
  /servidores                   lista os servidores onde o bot está
  /servidor <n|nome|id>         seleciona o servidor ativo
  /info                         informações do servidor ativo
  /esquecer-token               apaga o token salvo na pasta oculta
  /sair                         encerra o programa

CANAIS E MENSAGENS
  /canais                       mostra a lista de canais
  /voltar                       sai do canal atual e volta para a lista
  /usar <n|canal>               entra em outro canal (número, nome ou id)
  /msgem <canal> <texto>        envia mensagem em outro canal (sem trocar)
  /historico [n]                últimas n mensagens do canal ativo (padrão 15)
  /responder <msg_id> <texto>   responde a uma mensagem
  /apagar-msg <msg_id>          apaga uma mensagem
  /limpar <n>                   apaga as últimas n mensagens do canal ativo

ADMINISTRAÇÃO DE CANAIS
  /criar-texto <nome> [categoria]
  /criar-voz <nome> [categoria]
  /criar-categoria <nome>
  /excluir-canal <canal>
  /renomear <canal> <novo_nome>
  /topico <texto>               muda o tópico do canal ativo
  /slowmode <segundos>          modo lento do canal ativo (0 desliga)

MEMBROS E CARGOS
  /membros [filtro]             lista membros
  /cargos                       lista cargos
  /kick <membro> [motivo]
  /ban <membro|id> [motivo]
  /unban <user_id> [motivo]
  /timeout <membro> <minutos> [motivo]   (0 remove o timeout)
  /apelido <membro> <novo_apelido>       (sem apelido = remove)
  /cargo-dar <membro> <cargo>
  /cargo-tirar <membro> <cargo>

Dica: use aspas para nomes com espaço, ex.: /cargo-dar "Fulano" "Cargo VIP"
"""


def render_help() -> str:
    out = []
    for line in HELP.splitlines():
        s = line.strip()
        if s and not line.startswith(" ") and line == line.upper():
            out.append(f"{MAGENTA}{BOLD}▌{line}{RESET}")
            continue
        m = re.match(r"^(\s+)(/\S.*?)(\s{2,})(\S.*)$", line)
        if m:
            out.append(f"{m[1]}{GREEN}{m[2]}{RESET}{m[3]}{DIM}{m[4]}{RESET}")
        elif s.startswith("/"):
            indent = line[: len(line) - len(line.lstrip())]
            out.append(f"{indent}{GREEN}{s}{RESET}")
        else:
            out.append(line)
    return "\n".join(out)


ALIASES = {
    "help": "ajuda",
    "?": "ajuda",
    "exit": "sair",
    "quit": "sair",
    "guilds": "servidores",
    "channels": "canais",
    "back": "voltar",
    "history": "historico",
    "members": "membros",
    "roles": "cargos",
    "purge": "limpar",
}


async def ainput(prompt: str = "") -> str:
    """input() sem travar o loop nem a saida do programa.

    asyncio.to_thread(input) usa uma thread nao-daemon: no Ctrl+C o asyncio
    cancela a tarefa, mas o encerramento fica esperando a leitura do teclado
    terminar (o programa congela). Aqui a leitura roda numa thread daemon e usa
    sys.stdin.readline: input() numa thread daemon tambem prende a saida.
    """
    loop = asyncio.get_running_loop()
    future = loop.create_future()

    def deliver(result, error):
        if future.done():  # cancelado pelo Ctrl+C enquanto esperava
            return
        if error is None:
            future.set_result(result)
        else:
            future.set_exception(error)

    def read():
        try:
            sys.stdout.write(prompt)
            sys.stdout.flush()
            line = sys.stdin.readline()
            if not line:
                raise EOFError  # Ctrl+D volta para quem chamou, como no input()
            result, error = line.rstrip("\r\n"), None
        except Exception as e:
            result, error = None, e
        try:
            loop.call_soon_threadsafe(deliver, result, error)
        except RuntimeError:
            pass  # loop ja encerrado: o programa esta saindo

    threading.Thread(target=read, daemon=True).start()
    return await future


class CLI:
    def __init__(self, client: BotClient):
        self.client = client
        self.guild: discord.Guild | None = None
        self.channel: discord.abc.GuildChannel | None = None

    # ---------- utilidades ----------

    def prompt(self) -> str:
        g = safe(self.guild.name) if self.guild else "-"
        if self.channel:
            c = f"{CYAN}#{safe(self.channel.name)}{RESET}"
        else:
            c = f"{DIM}-{RESET}"
        return (
            f"{DIM}[{RESET}{GREEN}{g}{RESET}{DIM}|{RESET}{c}{DIM}]{RESET} "
            f"{MAGENTA}{BOLD}❯{RESET} "
        )

    def notify(self, text: str):
        """Imprime um aviso em tempo real sem bagunçar o prompt."""
        print(f"{CLEAR_LINE}{text}\n{self.prompt()}", end="", flush=True)

    def channels_changed(self, text: str):
        """Aviso de mudança em canais. Sem canal ativo, redesenha a lista inteira."""
        if self.channel is None and self.guild is not None:
            self.notify(f"{text}\n\n{self.render_channels()}")
        else:
            self.notify(text)

    @staticmethod
    def split(args: str) -> list[str]:
        try:
            return shlex.split(args)
        except ValueError as e:
            raise ValueError(f"Erro nas aspas: {e}") from None

    def need_guild(self) -> discord.Guild:
        if not self.guild:
            raise ValueError("Nenhum servidor selecionado. Digite o número ou nome do servidor.")
        return self.guild

    def need_channel(self):
        if not self.channel:
            raise ValueError("Nenhum canal selecionado. Digite o número ou nome de um canal.")
        return self.channel

    def ensure_messageable(self, ch):
        """Levanta ValueError se o canal não aceita mensagens (categoria, fórum etc.)."""
        if isinstance(ch, discord.CategoryChannel):
            raise ValueError("Isso é uma categoria, escolha um canal.")
        if not isinstance(ch, discord.abc.Messageable):
            raise ValueError("Esse tipo de canal não suporta mensagens por aqui.")

    # ---------- lista de canais ----------

    def channel_groups(self):
        """[(categoria|None, [canais])] na ordem em que aparecem na lista."""
        g = self.need_guild()
        sem_cat = sorted(
            (c for c in g.channels
             if c.category is None and not isinstance(c, discord.CategoryChannel)),
            key=lambda c: c.position,
        )
        groups = []
        if sem_cat:
            groups.append((None, sem_cat))
        for cat in g.categories:
            groups.append((cat, list(cat.channels)))
        return groups

    def selectable_channels(self):
        return [c for _, chans in self.channel_groups() for c in chans]

    def render_channels(self) -> str:
        g = self.need_guild()
        lines = [f"{CYAN}{BOLD}┌─[ CANAIS // {safe(g.name).upper()} ]{RESET}"]
        n = 0
        for cat, chans in self.channel_groups():
            if cat:
                lines.append(
                    f"{MAGENTA}{BOLD}▌{safe(cat.name).upper()}{RESET} {DIM}(id: {cat.id}){RESET}"
                )
            else:
                lines.append(f"{DIM}▌(sem categoria){RESET}")
            for c in chans:
                n += 1
                icon = CHANNEL_ICONS.get(c.type, "[?]")
                mark = f"  {YELLOW}◄ ativo{RESET}" if self.channel and c.id == self.channel.id else ""
                lines.append(
                    f"  {DIM}{n:>2}.{RESET} {GREEN}{icon}{RESET} {safe(c.name)} "
                    f"{DIM}(id: {c.id}){RESET}{mark}"
                )
        if n == 0:
            lines.append(f"  {DIM}(nenhum canal){RESET}")
        lines.append(
            f"{CYAN}└─{RESET} {DIM}digite o número, nome ou id de um canal para entrar "
            f"(/ajuda para comandos){RESET}"
        )
        return "\n".join(lines)

    # ---------- buscas ----------

    def find_channel(self, query: str):
        g = self.need_guild()
        q = query.strip().lstrip("#")
        mention = re.fullmatch(r"<#(\d+)>", q)
        if mention:
            q = mention.group(1)
        if q.isdecimal():
            ch = g.get_channel(int(q))
            if ch:
                return ch
            raise ValueError(f"Canal com id {q} não encontrado.")
        if not q:
            raise ValueError("Informe o nome ou id do canal.")
        matches = [c for c in g.channels if c.name.lower() == q.lower()]
        if not matches:
            matches = [c for c in g.channels if q.lower() in c.name.lower()]
        if not matches:
            raise ValueError(f"Canal '{query}' não encontrado.")
        if len(matches) > 1:
            lista = ", ".join(f"{c.name} ({c.id})" for c in matches)
            raise ValueError(f"Vários canais encontrados: {lista}. Use o id.")
        return matches[0]

    def find_category(self, query: str) -> discord.CategoryChannel:
        g = self.need_guild()
        q = query.strip()
        if q.isdecimal():
            category = next((c for c in g.categories if c.id == int(q)), None)
            if category:
                return category
            raise ValueError(f"Categoria com id {q} não encontrada.")
        matches = [c for c in g.categories if c.name.lower() == q.lower()]
        if not matches:
            raise ValueError(f"Categoria '{query}' não encontrada.")
        if len(matches) > 1:
            lista = ", ".join(f"{c.name} ({c.id})" for c in matches)
            raise ValueError(f"Várias categorias encontradas: {lista}. Use o id.")
        return matches[0]

    def find_member(self, query: str) -> discord.Member:
        g = self.need_guild()
        q = query.strip()
        mention = re.fullmatch(r"<@!?(\d+)>", q)
        if mention:
            q = mention.group(1)
        q = q.lstrip("@")
        if q.isdecimal():
            m = g.get_member(int(q))
            if m:
                return m
            raise ValueError(
                f"Membro com id {q} não encontrado (a intent de membros está ativada?)."
            )
        if not q:
            raise ValueError("Informe o nome ou id do membro.")
        ql = q.lower()
        exact = [
            m for m in g.members
            if ql in (m.name.lower(), m.display_name.lower(), (m.global_name or "").lower())
        ]
        if not exact:
            exact = [
                m for m in g.members
                if ql in m.name.lower() or ql in m.display_name.lower()
            ]
        if not exact:
            raise ValueError(
                f"Membro '{query}' não encontrado (a intent de membros está ativada?)."
            )
        if len(exact) > 1:
            lista = ", ".join(f"{m.display_name} (@{m.name}, id: {m.id})" for m in exact[:10])
            raise ValueError(f"Vários membros encontrados: {lista}. Use o id ou @usuario exato.")
        return exact[0]

    def find_role(self, query: str) -> discord.Role:
        g = self.need_guild()
        q = query.strip()
        mention = re.fullmatch(r"<@&(\d+)>", q)
        if mention:
            q = mention.group(1)
        q = q.lstrip("@")
        if q.isdecimal():
            r = g.get_role(int(q))
            if r:
                return r
            raise ValueError(f"Cargo com id {q} não encontrado.")
        matches = [r for r in g.roles if r.name.lower() == q.lower()]
        if not matches:
            raise ValueError(f"Cargo '{query}' não encontrado.")
        if len(matches) > 1:
            lista = ", ".join(f"{r.name} ({r.id})" for r in matches)
            raise ValueError(f"Vários cargos encontrados: {lista}. Use o id.")
        return matches[0]

    async def confirm(self, text: str) -> bool:
        try:
            resp = await ainput(f"{YELLOW}[?] {text}{RESET} {DIM}[s/N]{RESET} ")
        except EOFError:  # Ctrl+D na confirmacao = nao
            print()
            return False
        return resp.strip().lower() in ("s", "sim", "y", "yes")

    def select_guild(self, g: discord.Guild):
        self.guild = g
        self.channel = None
        print(ok(f"servidor ativo: {BOLD}{safe(g.name)}{RESET}\n"))
        print(self.render_channels())

    # ---------- loop principal ----------

    async def run(self):
        await show_banner(self.client)
        guilds = self.client.guilds
        print(info(f'digite {GREEN}/ajuda{RESET} para ver os comandos\n'))
        if not guilds:
            print(warn("O bot não está em nenhum servidor. Convide-o primeiro."))
        elif len(guilds) == 1:
            self.select_guild(guilds[0])
        else:
            await self.cmd_servidores("")
            print(info("digite o número ou nome do servidor para entrar."))

        while True:
            try:
                line = await ainput(self.prompt())
            except EOFError:  # Ctrl+D; o Ctrl+C cancela a tarefa e encerra pelo main
                print()
                return
            line = line.strip()
            if not line:
                continue

            try:
                if line.startswith("/") and not line.startswith("//"):
                    parts = line[1:].split(maxsplit=1)
                    if not parts:
                        continue
                    cmd = parts[0].lower()
                    args = parts[1] if len(parts) > 1 else ""
                    cmd = ALIASES.get(cmd, cmd).replace("-", "_")

                    if cmd == "sair":
                        return

                    handler = getattr(self, f"cmd_{cmd}", None)
                    if handler is None:
                        print(err(f"Comando desconhecido: /{parts[0]}. Digite /ajuda."))
                        continue
                    await handler(args)
                else:
                    if line.startswith("//"):
                        line = line[1:]  # escape: "//texto" vira "/texto"
                    await self.handle_text(line)
            except discord.Forbidden:
                print(err("O bot não tem permissão para isso (verifique cargos/permissões)."))
            except discord.HTTPException as e:
                print(err(f"Erro da API do Discord: {safe(e)}"))
            except ValueError as e:
                print(err(safe(e)))
            except Exception as e:  # noqa: BLE001
                print(err(f"Erro inesperado: {type(e).__name__}: {safe(e)}"))

    async def handle_text(self, text: str):
        """Texto sem '/': escolhe servidor, escolhe canal ou envia mensagem."""
        if not self.guild:
            return await self.cmd_servidor(text)
        if not self.channel:
            return await self.cmd_usar(text)
        # A própria mensagem volta pelo evento on_message e aparece na tela.
        await self.channel.send(text)

    # ---------- comandos gerais ----------

    async def cmd_ajuda(self, args):
        print(render_help())

    async def cmd_servidores(self, args):
        for i, g in enumerate(self.client.guilds, 1):
            mark = f"{GREEN}*{RESET}" if g == self.guild else " "
            print(
                f" {mark}{DIM}{i}.{RESET} {BOLD}{safe(g.name)}{RESET} "
                f"{DIM}(id: {g.id}) - {g.member_count} membros{RESET}"
            )

    async def cmd_servidor(self, args):
        if not args.strip():
            return await self.cmd_servidores("")
        q = args.strip()
        guilds = self.client.guilds
        if q.isdecimal():
            guild = next((g for g in guilds if g.id == int(q)), None)
            if guild:
                return self.select_guild(guild)
            if 1 <= int(q) <= len(guilds):
                return self.select_guild(guilds[int(q) - 1])
            raise ValueError(f"Servidor com id ou número {q} não encontrado.")
        matches = [g for g in guilds if g.name.lower() == q.lower()]
        if not matches:
            matches = [g for g in guilds if q.lower() in g.name.lower()]
        if not matches:
            raise ValueError("Servidor não encontrado.")
        if len(matches) > 1:
            lista = ", ".join(f"{g.name} ({g.id})" for g in matches)
            raise ValueError(f"Vários servidores encontrados: {lista}. Use o número ou o id.")
        return self.select_guild(matches[0])

    async def cmd_info(self, args):
        g = self.need_guild()

        def kv(k, v):
            print(f"{CYAN}{k:<10}{RESET} {v}")

        kv("Nome", safe(g.name))
        kv("Dono", safe(g.owner))
        kv("Membros", g.member_count)
        kv("Canais", f"{len(g.text_channels)} texto, {len(g.voice_channels)} voz, "
                     f"{len(g.categories)} categorias")
        kv("Cargos", len(g.roles))
        kv("Criado em", f"{g.created_at.astimezone():%d/%m/%Y %H:%M}")
        admin = g.me.guild_permissions.administrator
        kv("Bot", f"{RED}ADMINISTRADOR{RESET}" if admin else "permissões limitadas")

    async def cmd_esquecer_token(self, args):
        if forget_token():
            print(ok("token salvo removido (na próxima execução ele será pedido de novo)"))
        else:
            print(warn("não há token salvo nesta pasta"))

    # ---------- canais e mensagens ----------

    async def cmd_canais(self, args):
        print(self.render_channels())

    async def cmd_voltar(self, args):
        self.need_guild()
        self.channel = None
        print(self.render_channels())

    async def cmd_usar(self, args):
        q = args.strip()
        if not q:
            raise ValueError("Uso: /usar <número|canal>")
        g = self.need_guild()

        lista = self.selectable_channels()
        ch = g.get_channel(int(q)) if q.isdecimal() else None
        if ch is None:
            if q.isdecimal() and 1 <= int(q) <= len(lista):
                ch = lista[int(q) - 1]
            else:
                ch = self.find_channel(q)

        self.ensure_messageable(ch)
        self.channel = ch
        print(f"\n{CYAN}{BOLD}══[ #{safe(ch.name)} ]══{RESET}")
        msgs = [m async for m in ch.history(limit=15)]
        if not msgs:
            print(f"{DIM}(sem mensagens){RESET}")
        for m in reversed(msgs):
            print(fmt_msg(m))
        print(
            f"{GREEN}── ao vivo ──{RESET} {DIM}tudo que você digitar será enviado. "
            f"/voltar = lista de canais{RESET}"
        )

    async def cmd_msgem(self, args):
        # Interpreta as aspas só no canal; o corpo da mensagem permanece literal.
        lexer = shlex.shlex(args, posix=True)
        lexer.whitespace_split = True
        lexer.commenters = ""
        try:
            target = next(lexer, None)
        except ValueError as e:
            raise ValueError(f"Erro nas aspas: {e}") from None
        message = args[lexer.instream.tell():].lstrip()
        if not target or not message:
            raise ValueError("Uso: /msgem <canal> <texto>")
        ch = self.find_channel(target)
        self.ensure_messageable(ch)
        await ch.send(message)
        print(ok(f"enviada em #{safe(ch.name)}"))

    async def cmd_responder(self, args):
        ch = self.need_channel()
        parts = args.split(maxsplit=1)
        if len(parts) < 2 or not parts[0].isdecimal():
            raise ValueError("Uso: /responder <msg_id> <texto>")
        msg = await ch.fetch_message(int(parts[0]))
        await msg.reply(parts[1])

    async def cmd_historico(self, args):
        ch = self.need_channel()
        n = int(args) if args.strip().isdecimal() else 15
        n = max(1, min(n, 100))
        msgs = [m async for m in ch.history(limit=n)]
        if not msgs:
            print(f"{DIM}(sem mensagens){RESET}")
        for m in reversed(msgs):
            print(fmt_msg(m))

    async def cmd_apagar_msg(self, args):
        ch = self.need_channel()
        if not args.strip().isdecimal():
            raise ValueError("Uso: /apagar-msg <msg_id>")
        msg = await ch.fetch_message(int(args))
        await msg.delete()
        print(ok("mensagem apagada"))

    async def cmd_limpar(self, args):
        ch = self.need_channel()
        if not args.strip().isdecimal():
            raise ValueError("Uso: /limpar <n>")
        n = int(args)
        if not await self.confirm(f"Apagar as últimas {n} mensagens de #{safe(ch.name)}?"):
            return print(warn("Cancelado."))
        deleted = await ch.purge(limit=n)
        print(ok(f"{len(deleted)} mensagens apagadas"))

    # ---------- administração de canais ----------

    async def cmd_criar_texto(self, args):
        g = self.need_guild()
        a = self.split(args)
        if not a:
            raise ValueError("Uso: /criar-texto <nome> [categoria]")
        cat = self.find_category(a[1]) if len(a) > 1 else None
        await g.create_text_channel(a[0], category=cat)

    async def cmd_criar_voz(self, args):
        g = self.need_guild()
        a = self.split(args)
        if not a:
            raise ValueError("Uso: /criar-voz <nome> [categoria]")
        cat = self.find_category(a[1]) if len(a) > 1 else None
        await g.create_voice_channel(a[0], category=cat)

    async def cmd_criar_categoria(self, args):
        g = self.need_guild()
        if not args.strip():
            raise ValueError("Uso: /criar-categoria <nome>")
        await g.create_category(args.strip())

    async def cmd_excluir_canal(self, args):
        if not args.strip():
            raise ValueError("Uso: /excluir-canal <canal>")
        ch = self.find_channel(args)
        if not await self.confirm(f"Excluir '{safe(ch.name)}' PERMANENTEMENTE?"):
            return print(warn("Cancelado."))
        await ch.delete()

    async def cmd_renomear(self, args):
        a = self.split(args)
        if len(a) < 2:
            raise ValueError("Uso: /renomear <canal> <novo_nome>")
        ch = self.find_channel(a[0])
        await ch.edit(name=" ".join(a[1:]))

    async def cmd_topico(self, args):
        ch = self.need_channel()
        if not isinstance(ch, discord.TextChannel):
            raise ValueError("Só canais de texto têm tópico.")
        await ch.edit(topic=args or None)
        print(ok("tópico atualizado"))

    async def cmd_slowmode(self, args):
        ch = self.need_channel()
        if not args.strip().isdecimal():
            raise ValueError("Uso: /slowmode <segundos> (0 desliga)")
        if not isinstance(ch, (discord.TextChannel, discord.VoiceChannel, discord.StageChannel)):
            raise ValueError("Esse canal não tem modo lento.")
        await ch.edit(slowmode_delay=min(int(args), 21600))
        print(ok("slowmode atualizado"))

    # ---------- membros e cargos ----------

    async def cmd_membros(self, args):
        g = self.need_guild()
        q = args.strip().lower()
        members = [m for m in g.members
                   if not q or q in m.name.lower() or q in m.display_name.lower()]
        for m in sorted(members, key=lambda m: m.display_name.lower())[:100]:
            tag = f" {YELLOW}[bot]{RESET}" if m.bot else ""
            print(
                f"  {GREEN}{safe(m.display_name)}{RESET} "
                f"{DIM}(@{safe(m.name)}, id: {m.id}){RESET}{tag}"
            )
        extra = " (mostrando 100)" if len(members) > 100 else ""
        print(f"{DIM}{len(members)} membro(s){extra}{RESET}")

    async def cmd_cargos(self, args):
        g = self.need_guild()
        for r in reversed(g.roles):
            print(
                f"  {MAGENTA}{safe(r.name)}{RESET} "
                f"{DIM}(id: {r.id}; {len(r.members)} membros){RESET}"
            )

    async def cmd_kick(self, args):
        a = self.split(args)
        if not a:
            raise ValueError("Uso: /kick <membro> [motivo]")
        m = self.find_member(a[0])
        reason = " ".join(a[1:]) or None
        if not await self.confirm(f"Expulsar {safe(m.display_name)}?"):
            return print(warn("Cancelado."))
        await m.kick(reason=reason)
        print(ok("membro expulso"))

    async def cmd_ban(self, args):
        g = self.need_guild()
        a = self.split(args)
        if not a:
            raise ValueError("Uso: /ban <membro|id> [motivo]")
        reason = " ".join(a[1:]) or None
        if a[0].isdecimal():
            target = g.get_member(int(a[0])) or discord.Object(id=int(a[0]))
        else:
            target = self.find_member(a[0])
        nome = safe(getattr(target, "display_name", f"usuário {target.id}"))
        if not await self.confirm(f"Banir {nome} (id: {target.id}), preservando as mensagens?"):
            return print(warn("Cancelado."))
        await g.ban(target, reason=reason, delete_message_seconds=0)
        print(ok("membro banido"))

    async def cmd_unban(self, args):
        g = self.need_guild()
        a = self.split(args)
        if not a or not a[0].isdecimal():
            raise ValueError("Uso: /unban <user_id> [motivo]")
        await g.unban(discord.Object(id=int(a[0])), reason=" ".join(a[1:]) or None)
        print(ok("banimento removido"))

    async def cmd_timeout(self, args):
        a = self.split(args)
        if len(a) < 2 or not a[1].isdecimal():
            raise ValueError("Uso: /timeout <membro> <minutos> [motivo]")
        m = self.find_member(a[0])
        minutos = int(a[1])
        reason = " ".join(a[2:]) or None
        if minutos == 0:
            await m.timeout(None, reason=reason)
            print(ok("timeout removido"))
        else:
            # Discord limita o timeout a 28 dias (40320 min)
            aplicados = min(minutos, 40320)
            await m.timeout(timedelta(minutes=aplicados), reason=reason)
            aviso = " (máximo do Discord: 28 dias)" if aplicados < minutos else ""
            print(ok(f"{safe(m.display_name)} em timeout por {aplicados} min{aviso}"))

    async def cmd_apelido(self, args):
        a = self.split(args)
        if not a:
            raise ValueError("Uso: /apelido <membro> <novo_apelido>")
        m = self.find_member(a[0])
        nick = " ".join(a[1:]) or None
        await m.edit(nick=nick)
        print(ok("apelido atualizado" if nick else "apelido removido"))

    async def cmd_cargo_dar(self, args):
        a = self.split(args)
        if len(a) < 2:
            raise ValueError("Uso: /cargo-dar <membro> <cargo>")
        m, r = self.find_member(a[0]), self.find_role(a[1])
        await m.add_roles(r)
        print(ok(f"cargo '{safe(r.name)}' dado a {safe(m.display_name)}"))

    async def cmd_cargo_tirar(self, args):
        a = self.split(args)
        if len(a) < 2:
            raise ValueError("Uso: /cargo-tirar <membro> <cargo>")
        m, r = self.find_member(a[0]), self.find_role(a[1])
        await m.remove_roles(r)
        print(ok(f"cargo '{safe(r.name)}' removido de {safe(m.display_name)}"))


# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------


def prepare_session() -> tuple[str, bool, bool] | None:
    """Resolve o token antes de abrir o loop do asyncio.

    Fica fora do asyncio de proposito: assim o Ctrl+C interrompe input/getpass
    na hora (e o getpass restaura o eco do terminal). Retorna
    (token, salvar_depois_do_login, veio_do_arquivo) ou None para encerrar.
    """
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    positional = [a for a in sys.argv[1:] if not a.startswith("--")]

    if "--esquecer-token" in flags:
        try:
            removed = forget_token()
        except OSError as e:
            sys.exit(f"Erro: não foi possível remover o token salvo: {safe(e)}")
        if removed:
            print(ok("token salvo removido"))
        else:
            print(warn("não há token salvo nesta pasta"))
        return None

    # Ordem: variável DISCORD_TOKEN > argumento > token salvo > pergunta
    env_token = os.environ.get("DISCORD_TOKEN")
    token = env_token or (positional[0] if positional else None)
    save_pending = bool(token) and not env_token  # veio por argumento
    from_saved = False
    if save_pending:
        print(warn("token passado como argumento fica no histórico do shell e visível no 'ps'; "
                   "prefira a variável DISCORD_TOKEN ou o token salvo"))

    saved_token = None
    if not token or save_pending:
        try:
            saved_token = load_token()
        except OSError as e:
            if not token:
                sys.exit(f"Erro: não foi possível ler o token salvo: {safe(e)}")
            print(warn(
                f"não foi possível ler o token salvo: {safe(e)}; usando o token informado"
            ))

    if not token:
        token = saved_token
        if token:
            from_saved = True
            print(info(f"usando token salvo em {DIM}{DATA_DIR_NAME}/token{RESET}"))

    if not token:
        try:
            token = getpass.getpass(
                f"{GREEN}Token do bot{RESET} {DIM}(não aparece ao digitar){RESET}: "
            ).strip()
        except EOFError:
            token = ""
        save_pending = bool(token)

    if not token:
        sys.exit("Token não informado.")

    if save_pending and token != saved_token:
        try:
            resp = input(
                f"{YELLOW}[?] Salvar o token na pasta oculta {DATA_DIR_NAME}/ ?{RESET} "
                f"{DIM}[S/n]{RESET} "
            )
        except EOFError:
            resp = "n"
        save_pending = resp.strip().lower() in ("", "s", "sim", "y", "yes")
    else:
        save_pending = False
    return token, save_pending, from_saved


async def main(token: str, save_pending: bool, from_saved: bool):
    intents = discord.Intents.default()
    intents.message_content = True  # Privileged: ler o texto das mensagens
    intents.members = True          # Privileged: listar/achar membros

    cli_ref: dict[str, CLI | None] = {"cli": None}
    client = BotClient(lambda: cli_ref["cli"], intents=intents)

    try:
        async with client:
            runner = asyncio.create_task(client.start(token))
            waiter = asyncio.create_task(client.ready_event.wait())
            tasks = [runner, waiter]
            try:
                done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                if runner in done:
                    runner.result()
                    raise RuntimeError("a conexão foi encerrada antes de ficar pronta")

                if save_pending:  # só salva depois que o login deu certo
                    try:
                        save_token(token)
                        print(ok(f"token salvo em {DIM}{DATA_DIR_NAME}/token{RESET}"))
                    except OSError as e:
                        print(warn(f"não foi possível salvar o token: {safe(e)}"))

                cli = CLI(client)
                cli_ref["cli"] = cli
                cli_runner = asyncio.create_task(cli.run())
                tasks.append(cli_runner)
                done, _ = await asyncio.wait(
                    {runner, cli_runner}, return_when=asyncio.FIRST_COMPLETED
                )
                if runner in done:
                    runner.result()
                    raise RuntimeError("a conexão com o Discord foi encerrada")
                await cli_runner
            finally:
                # Inclui o waiter inicial e o CLI: não deixa tarefas pendentes
                # nem exceções sem leitura quando qualquer parte da sessão acaba.
                for task in tasks:
                    if not task.done():
                        task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
    except discord.LoginFailure:
        if from_saved:
            try:
                removed = forget_token()
            except OSError as e:
                sys.exit(
                    "Erro: o token salvo é inválido. "
                    f"Não foi possível remover o token salvo: {safe(e)}"
                )
            if removed:
                sys.exit(
                    "Erro: o token salvo é inválido e foi removido. "
                    "Rode de novo para informar outro."
                )
            sys.exit("Erro: o token usado é inválido; não há mais token salvo nesta pasta.")
        sys.exit("Erro: Token inválido.")
    except discord.PrivilegedIntentsRequired:
        sys.exit(
            "Erro: Ative 'Server Members Intent' e 'Message Content Intent' em "
            "Developer Portal > seu app > Bot > Privileged Gateway Intents."
        )
    except Exception as e:
        sys.exit(f"Erro: a sessão foi interrompida: {safe(e)}")
    print(f"{DIM}// sessão encerrada. até mais.{RESET}")


if __name__ == "__main__":
    try:
        session = prepare_session()
        if session:
            asyncio.run(main(*session))
    except KeyboardInterrupt:
        print(f"\n{DIM}// sessão encerrada.{RESET}")
