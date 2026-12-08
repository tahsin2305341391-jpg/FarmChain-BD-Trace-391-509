# Document generator (CA1, CA2, CA3)

Rebuilds the editable assessment documents in `docs/CA1`, `docs/CA2` and `docs/CA3` from the
text in these scripts and the diagram files committed under `docs/`.

Requirements: Node.js with the `docx` package (`npm install docx`), and LibreOffice with its
Python UNO bridge (used to fill the table of contents and to export PDF).

```bash
node ca1.js /tmp/CA1.docx && python3 convert.py /tmp/CA1.docx ../../CA1 Project-Proposal
node ca2.js /tmp/SRS.docx /tmp/UC.docx
python3 convert.py /tmp/SRS.docx ../../CA2 SRS
python3 convert.py /tmp/UC.docx ../../CA2 Use-Case-Descriptions
node ca3.js /tmp/CA3.docx && python3 convert.py /tmp/CA3.docx ../../CA3 CA3-System-Design
```

- `lib.js`: page layout (A4), assessment cover page, table of contents, numbered table and figure captions, "Page X of Y" footer.
- `srsdata.js`: the 20 functional requirements, 12 non-functional requirements and 18 use case descriptions.
- `convert.py`: updates the table of contents and fields, then saves the DOCX and PDF.

The submitted assessment PDFs are not touched by these scripts.
