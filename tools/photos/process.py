"""Restaura, amplia e recorta uma foto antiga. Uso: python process.py ENTRADA SAIDA [--crop L T R B]."""
from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove

_MODEL = "isnet-general-use"
_session = None


def _get_session():
    global _session
    if _session is None:
        _session = new_session(_MODEL)
    return _session


def process(
    src: Path,
    out: Path,
    *,
    scale: int = 4,
    crop: tuple[int, int, int, int] | None = None,
    min_height: int = 1200,
) -> None:
    """Foto -> WebP RGBA recortado. `crop` = (esquerda, topo, direita, base) em px da foto original."""
    img = Image.open(src).convert("RGB")
    if crop:
        img = img.crop(crop)

    bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    bgr = cv2.fastNlMeansDenoisingColored(bgr, None, 4, 4, 7, 21)
    factor = max(1, scale)
    while bgr.shape[0] * factor > min_height * 2 and factor > 1:
        factor -= 1
    if bgr.shape[0] * factor < min_height:
        factor = int(np.ceil(min_height / bgr.shape[0]))
    bgr = cv2.resize(bgr, None, fx=factor, fy=factor, interpolation=cv2.INTER_LANCZOS4)
    blur = cv2.GaussianBlur(bgr, (0, 0), 2.0)
    bgr = cv2.addWeighted(bgr, 1.35, blur, -0.35, 0)

    rgb = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    cut = remove(rgb, session=_get_session(), post_process_mask=True).convert("RGBA")

    alpha = np.array(cut.getchannel("A"))
    alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8), iterations=1)
    alpha = cv2.GaussianBlur(alpha, (0, 0), 1.0)
    alpha[:3, :] = 0
    alpha[-3:, :] = 0
    alpha[:, :3] = 0
    alpha[:, -3:] = 0
    cut.putalpha(Image.fromarray(alpha))

    out.parent.mkdir(parents=True, exist_ok=True)
    cut.save(out, "WEBP", quality=90, method=6)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("src", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--crop", type=int, nargs=4, metavar=("L", "T", "R", "B"))
    a = ap.parse_args()
    process(a.src, a.out, crop=tuple(a.crop) if a.crop else None)


def trim_to_alpha(src: Path, out: Path, *, pad: int = 8) -> tuple[int, int]:
    """Recorta o WebP RGBA ao retângulo mínimo com conteúdo (alpha > 8) + `pad` px. Devolve (largura, altura)."""
    im = Image.open(src).convert("RGBA")
    mask = im.getchannel("A").point(lambda a: 255 if a > 8 else 0)
    box = mask.getbbox()
    if box is None:
        raise ValueError("imagem totalmente transparente")
    l, t, r, b = box
    im = im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))
    im.save(out, "WEBP", quality=90, method=6)
    return im.size
