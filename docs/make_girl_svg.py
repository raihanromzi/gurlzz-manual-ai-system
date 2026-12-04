#!/usr/bin/env python3
"""Generate docs/girl.svg: an ASCII girl with a blinking eye and swaying hair.

The SVG uses only CSS keyframes, so it plays when embedded with <img> on GitHub.
Run: python3 docs/make_girl_svg.py
"""
from pathlib import Path
from xml.sax.saxutils import escape

WIDTH = 30              # grid width in characters
LEFT_HAIR = (0, 7)      # columns [start, end) that sway to the left
RIGHT_HAIR = (23, 30)   # columns [start, end) that sway to the right
EYES_ROW = 4            # row index holding the eyes
EYES_COL = 13           # column where the eyes start on EYES_ROW
OPEN_EYES = "o     o"
CLOSED_EYES = "-     -"

ROWS = [
    "          .-~~~~~~-.",
    "       .-'          '-.",
    "     .'   ..-------..   '.",
    "    /    /            \\    \\",
    "   |    |    o     o   |    |",
    "   |    |       ^       |    |",
    "   |    |    \\_____/    |    |",
    "    \\    \\            /    /",
    "     '.   '-._____.-'   .'",
    "       '-.           .-'",
]

CHAR_W = 8.4            # monospace advance at font-size 14px
LINE_H = 17
PAD = 16
FONT = "14px Menlo, Consolas, 'Courier New', monospace"


def build() -> str:
    assert all(len(r) <= WIDTH for r in ROWS), "no row may exceed WIDTH chars"
    rows = [r.ljust(WIDTH) for r in ROWS]
    width_px = WIDTH * CHAR_W + PAD * 2
    height_px = len(rows) * LINE_H + PAD * 2

    def text_at(row_index: int, col: int, segment: str, cls: str = "") -> str:
        x = PAD + col * CHAR_W
        y = PAD + (row_index + 1) * LINE_H
        class_attr = f' class="{cls}"' if cls else ""
        return (
            f'<text{class_attr} x="{x:.1f}" y="{y:.1f}" '
            f'xml:space="preserve">{escape(segment)}</text>'
        )

    left_lines, right_lines, face_lines = [], [], []
    face_start, face_end = LEFT_HAIR[1], RIGHT_HAIR[0]
    for i, row in enumerate(rows):
        left = row[LEFT_HAIR[0]:LEFT_HAIR[1]]
        right = row[RIGHT_HAIR[0]:RIGHT_HAIR[1]]
        if left.strip():
            left_lines.append(text_at(i, LEFT_HAIR[0], left))
        if right.strip():
            right_lines.append(text_at(i, RIGHT_HAIR[0], right))

        if i == EYES_ROW:
            # Draw the face around the eyes; the eyes are drawn separately so
            # they can blink.
            before = row[face_start:EYES_COL]
            after = row[EYES_COL + len(OPEN_EYES):face_end]
            if before.strip():
                face_lines.append(text_at(i, face_start, before))
            if after.strip():
                face_lines.append(text_at(i, EYES_COL + len(OPEN_EYES), after))
        else:
            seg = row[face_start:face_end]
            if seg.strip():
                face_lines.append(text_at(i, face_start, seg))

    eyes_open = text_at(EYES_ROW, EYES_COL, OPEN_EYES, "eyes-open")
    eyes_closed = text_at(EYES_ROW, EYES_COL, CLOSED_EYES, "eyes-closed")

    indent = "\n    "
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width_px:.0f}" height="{height_px:.0f}" viewBox="0 0 {width_px:.0f} {height_px:.0f}" role="img" aria-label="An ASCII girl whose eyes blink and whose hair sways">
  <style>
    text {{
      font: {FONT};
      fill: #e6e6e6;
    }}
    .hair-left {{ transform-box: fill-box; transform-origin: 100% 0%; animation: sway-left 3.2s ease-in-out infinite; }}
    .hair-right {{ transform-box: fill-box; transform-origin: 0% 0%; animation: sway-right 3.2s ease-in-out infinite; }}
    .eyes-open {{ animation: blink-open 4s linear infinite; }}
    .eyes-closed {{ opacity: 0; animation: blink-closed 4s linear infinite; }}
    @keyframes sway-left {{
      0%, 100% {{ transform: rotate(-1.5deg); }}
      50% {{ transform: rotate(1.5deg); }}
    }}
    @keyframes sway-right {{
      0%, 100% {{ transform: rotate(1.5deg); }}
      50% {{ transform: rotate(-1.5deg); }}
    }}
    @keyframes blink-open {{
      0%, 93%, 100% {{ opacity: 1; }}
      95%, 98% {{ opacity: 0; }}
    }}
    @keyframes blink-closed {{
      0%, 93%, 100% {{ opacity: 0; }}
      95%, 98% {{ opacity: 1; }}
    }}
    @media (prefers-reduced-motion: reduce) {{
      .hair-left, .hair-right, .eyes-open, .eyes-closed {{ animation: none; }}
      .eyes-closed {{ opacity: 0; }}
    }}
  </style>
  <rect width="100%" height="100%" fill="#0b0b0f"/>
  <g class="hair-left">
    {indent.join(left_lines)}
  </g>
  <g class="hair-right">
    {indent.join(right_lines)}
  </g>
  <g class="face">
    {indent.join(face_lines)}
    {eyes_open}
    {eyes_closed}
  </g>
</svg>
"""


def main() -> None:
    out = Path(__file__).with_name("girl.svg")
    out.write_text(build(), encoding="utf-8")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
