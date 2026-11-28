"""Remove diagonal name watermark text from UCO annexure PDF pages."""
from __future__ import annotations

import re
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ContentStream, NameObject

WM_RE = re.compile(r"(SIKONCHAN|CHAKMA|KONCHAN|52615)", re.I)
ROOT = Path(r"e:\WEB_BASE")
MASTER = ROOT / "Home Loan_Master_2025-26_21042025.pdf"
OUT_DIR = ROOT / "blank-forms"

RANGES = {
    "home-loan-blank.pdf": range(55, 63),
    "topup-loan-blank.pdf": range(63, 68),
    "corporate-loan-blank.pdf": range(68, 72),
}

TEXT_SHOW = {b"Tj", b"TJ", b"'", b'"'}
TEXT_STATE = {
    b"Tf",
    b"Tm",
    b"Td",
    b"TD",
    b"T*",
    b"Tc",
    b"Tw",
    b"Tz",
    b"TL",
    b"Tr",
    b"Ts",
}


def is_wm_text(operands) -> bool:
    return bool(WM_RE.search(str(operands)))


def clean_content_stream(page, reader) -> None:
    contents = page.get("/Contents")
    if contents is None:
        return

    cs = ContentStream(contents.get_object(), reader)
    out = []
    i = 0
    ops = cs.operations

    while i < len(ops):
        operands, op = ops[i]

        if op == b"BT":
            # Collect whole BT..ET block
            block = [(operands, op)]
            j = i + 1
            while j < len(ops) and ops[j][1] != b"ET":
                block.append(ops[j])
                j += 1
            if j < len(ops) and ops[j][1] == b"ET":
                block.append(ops[j])
                j += 1

            # Rebuild block without watermark shows; drop positioning that only served watermark
            rebuilt = []
            k = 0
            while k < len(block):
                b_operands, b_op = block[k]
                if b_op in TEXT_SHOW and is_wm_text(b_operands):
                    # remove immediately preceding text-state ops inside this block
                    while rebuilt and rebuilt[-1][1] in TEXT_STATE:
                        rebuilt.pop()
                    # also drop a preceding cm if it looks like rotation for watermark
                    # (keep page image cm outside BT)
                    k += 1
                    continue
                rebuilt.append((b_operands, b_op))
                k += 1

            has_show = any(op2 in TEXT_SHOW for _, op2 in rebuilt)
            if has_show:
                out.extend(rebuilt)
            i = j
            continue

        # Outside text objects: also drop lone watermark Tj if any
        if op in TEXT_SHOW and is_wm_text(operands):
            i += 1
            continue

        out.append((operands, op))
        i += 1

    new_cs = ContentStream(None, reader)
    new_cs.operations = out
    page[NameObject("/Contents")] = new_cs


def strip_file(src_reader: PdfReader, page_indices: range, out_path: Path) -> tuple[int, int]:
    writer = PdfWriter()
    cleaned = 0
    count = 0
    for i in page_indices:
        count += 1
        page = src_reader.pages[i]
        before = page.extract_text() or ""
        had = bool(WM_RE.search(before))
        clean_content_stream(page, src_reader)
        after = page.extract_text() or ""
        still = bool(WM_RE.search(after))
        if had and not still:
            cleaned += 1
        elif had and still:
            print(f"  WARN page {i + 1}: watermark still present")
        writer.add_page(page)

    with open(out_path, "wb") as f:
        writer.write(f)
    return count, cleaned


def main():
    reader = PdfReader(str(MASTER))
    for name, pages in RANGES.items():
        out = OUT_DIR / name
        n, cleaned = strip_file(reader, pages, out)
        print(f"{name}: {n} pages, watermark removed on {cleaned} -> {out}")

    for name in RANGES:
        r = PdfReader(str(OUT_DIR / name))
        bad = []
        for idx, page in enumerate(r.pages):
            if WM_RE.search(page.extract_text() or ""):
                bad.append(idx + 1)
        print(f"verify {name}: remaining wm pages {bad or 'none'}")


if __name__ == "__main__":
    main()
