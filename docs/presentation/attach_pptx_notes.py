"""Attach speaker notes from Presentation_Speaker_Notes.md directly into PowerPoint presenter notes."""
import os, re
from pptx import Presentation

PRES = r"e:\MY-PROJECTS\solar panel\docs\presentation"
md_path = os.path.join(PRES, "Presentation_Speaker_Notes.md")
pptx_in = os.path.join(PRES, "SolarX_Presentation.pptx")
pptx_out = os.path.join(PRES, "SolarX_Presentation_With_Notes.pptx")

text = open(md_path, "r", encoding="utf-8").read()
blocks = re.split(r"(?=### Slide \d+)", text)
notes = [b.strip() for b in blocks if b.strip().startswith("### Slide ")]

prs = Presentation(pptx_in)
assert len(notes) == len(prs.slides), f"Notes {len(notes)} != Slides {len(prs.slides)}"
for slide, note in zip(prs.slides, notes):
    slide.notes_slide.notes_text_frame.text = note

prs.save(pptx_in)  # Keep primary PPTX enriched with presenter notes too
try:
    prs.save(pptx_out)
except PermissionError:
    print("NOTE: SolarX_Presentation_With_Notes.pptx is currently open in another program; updated SolarX_Presentation.pptx.")
print("Attached presenter notes to", len(prs.slides), "slides!")
