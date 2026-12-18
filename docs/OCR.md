# OCR review log

Baseline 25e6996, local browser, English Tesseract.js worker, one generated control and seven public-image inputs from five distinct documents. These are public examples, not authenticated hospital submissions or Bihar records. No patient material was requested. Test observations are descriptive. Do not convert them into an accuracy rate.

| Source and transformation | Observed medicine draft before the guard | Disposition |
|---|---|---|
| Generated label | Paracetamol 500 mg, AG-204, 2028-09-30, 120 | All four fields read. Pharmacist review still required |
| [WHO manual figure 6](https://www.who.int/docs/default-source/documents/publications/gmp/malaria-case-management-operations-manual.pdf#page=47), cropped | Artemether-lumefantrine misspelled, 20 mg/120 mg visible | Reject |
| Same crop rotated 7 degrees and compressed | Both name and strength degraded | Reject |
| Same full page | Wrong spelling and unrelated page text | Reject |
| [Puskesmas card](https://www.scribd.com/document/658009006/kartu-stok-obat) | No medicine draft | Manual review |
| [Tearfund aspirin card](https://learn.tearfund.org/en/resources/footsteps/footsteps-11-20/footsteps-11/record-keeping) | Strength and header text, medicine missing | Reject |
| [Paracetamol bin card](https://image.slidesharecdn.com/lecturetwomedicineresourcesmanagement-111221051924-phpapp01/95/hospital-pharmacy-lecture-two-51-728.jpg?cb=1324444867) | Name and strength present with pack-size text | No reliable movement or balance extraction |
| [Inventory exercise](https://www.scribd.com/document/838090321/Cost-analysis-and-RRF-exercise-with-solved-problems) | Cephalexin heading, second record ignored | Reject mixed rows |

The revised parser returned an empty draft on replay of all seven table transcripts. This is a conservative refusal to prefill, not successful row recognition. It will also reject some good labels. Length, headings and multiple candidate lines are heuristics. A noisy short line may still slip through.

## Reproduce without retaining images

Use Facility, Photo OCR, Try sample. Compare the four fields. For each permitted public example use Upload in visitor mode and compare the displayed text with the original. Never save a table as one stock entry. Check normal, skewed and low-resolution versions independently. A derivative is not a new register.

## Proposed validation

Get written permission for cropped, de-identified forms. Keep facilities separate between development and evaluation. Include Hindi, English, handwriting, shadows, folded pages, mixed pack sizes, corrections and multiple batches. Two reviewers should label each row independently and resolve disagreements before scoring. Report exact name, strength, unit, batch, date and balance matches separately. Also report whole-row agreement, abstentions, wrong accepted entries and median correction time. Score against every eligible row and report missing fields. Stop on an unreviewed stock write. Retain only approved evidence for the agreed period.
