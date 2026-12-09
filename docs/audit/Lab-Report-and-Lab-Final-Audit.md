# Audit: Lab Report and Lab Final (existing submissions)

> **Team decision (9 December 2026):** the Lab Report and Lab Final are submitted **exactly as originally prepared**.
> No corrected copies were made, and the original documents and PDFs were not modified, regenerated or replaced.
> This audit is kept only as a record of the differences found. It does not authorise any change to those documents.

- **Audited:** 9 December 2026. Read-only: no submitted file was changed.
- **Lab Report:** Google Doc *Lab Report_391_509_Farmchain* (last edited 8 Dec 14:37) and its PDF (7 Dec 21:15). Both are on Drive.
- **Lab Final:** *Lab Final Report_391_509.docx* (8 Dec 17:05) and its PDF (8 Dec 17:06, 118 pages). Both are on Drive.
- **Measured against:**
  - The teacher's Lab Report and Lab Final requirements, as given in the project brief.
  - The source code at commit `087fe2f`.
  - The revised CA1, CA2 and CA3.
  - The executed test evidence of 8 Dec: 31/31 manual cases and 99/99 automated tests.

**Legend**
- ✅ Present and correct
- ✏️ Present but needs correction
- ❌ Missing
- ⚠️ Inconsistent with the source code or the test evidence

The Lab Final has no separate User Manual on Drive. The manual is §9.11 of the Lab Final.

---

## A. Lab Report

| # | Requirement | Status | Finding | Location |
|---|---|---|---|---|
| A1 | Cover page and rubric | ✏️ | Present. The Section field (C1) is missing; the Lab Final cover includes it. | Cover |
| A2 | Section numbering (teacher: 1.5.1, 1.5.2, 1.5.3, 1.10.1, 1.10.2) | ✏️ | The report uses 4.1, 4.2, 5 and 6.6/6.7. See note A2 below. | Whole document |
| A3 | Table of contents | ✏️ | "2. PROJECT OVERVIEW", "3.2" and "4. DATA FLOW DIAGRAM" are not heading-styled, so they are missing from the contents list or appear under the wrong parent. 4.1.4 is also missing from it. | Contents page |
| A4 | Technology stack | ✏️ | The frontend is missing (React 18, Vite, Tailwind, html5-qrcode, react-router-dom). There are no version numbers, and the table ends in two empty rows. | §3.1 |
| A5 | DFD Level 0: entities, single process, input and output flows | ✅ | The figure is correct: Gane & Sarson notation, process 0, 5 entities and 38 numbered flows, all of which match the code. | §4.1, Fig. 2 |
| A6 | DFD Level 0 data flow table | ✏️ | Coarse, and does not use the figure's flow numbers 1–38. For example, the Consumer row lists a "verification request" with no matching numbered flow, and the Distributor row omits registration (flow 7). | §4.1.3 |
| A7 | DFD Level 1: processes, data stores, entities, flows, numbering | ✅ | The figure is correct. It has processes 1.0–7.0 and stores D1–D8, and the 38 flows are numbered the same as in Level 0. D1–D8 match the 8 PostgreSQL tables in `server/migrations`. | §4.2, Fig. 3 |
| A8 | DFD Level 1 text versus figure | ✏️ | The process names differ from the figure: "Custody History and Hash-Chain Verification" versus "Batch Records, Custody History & Verification" (4.0), and "Admin Monitoring and Audit" versus "Administration, Monitoring & Audit" (7.0). §4.6 lists 12 generic flows instead of the 38 numbered ones. The figure also shows a stray large "Level 1" label inside process 4.0. | §4.2.2, §4.4, §4.6 |
| A9 | Data store description | ✏️ | The draft note "The final data-store mapping must be checked against the actual PostgreSQL schema." was left in. The check is done (it matches), so the note should be removed. There is also an empty 9-row table after the data store table. | §4.5 |
| A10 | AI pipeline: purpose, input, output, workflow, anomaly stages, integration point | ✅ | Purpose, the 8 stages (collection → admin decision), Isolation Forest, inputs, outputs, read-only database access and integration through the admin dashboard are all present. | §5 |
| A11 | AI pipeline labelled as proposed or future work | ✏️ | Labelled only in the "Implementation Status" paragraph near the end. The section heading ("5. AI PIPELINE") is not labelled, and there is a typo: "Pandas Numphy" should read "Pandas, NumPy". The Lab Final's AI figure carries a "Proposed Future Enhancement – Not Yet Implemented" badge; I could not confirm from the text export whether the Lab Report contains the figure. | §5, §5.3 |
| A12 | Manual UI testing: required fields (ID, Name, Module, Preconditions, Steps, Data, Expected, Actual, Pass/Fail, Evidence) | ❌⚠️ | The table has only ID, Module, Expected, Actual and Status. **All 11 cases say "To be recorded / Pending"**, so it was never filled in. MT-05 (Batch) has the wrong expected result ("Product saved"). The screenshots in §6.6.4 have no figure numbers and are not linked to case IDs. | §6.6.3, §6.6.4 |
| A13 | Test case design (TC-01 to TC-18) | ✏️ | No actual results are recorded, and the draft note "Record actual execution results only after executing each test" was left in. All 18 scenarios are covered by the executed automated suites, including TC-17 (malformed JSON, 400) and TC-18 (body over 100 KB, 413) in `middleware.test.js`. They can be mapped to tests with Pass results. | §6.4 |
| A14 | Automation testing: environment | ⚠️ | Says macOS, with Node and PostgreSQL unversioned. The verified run of 8 Dec 19:24 UTC used Linux, Node 22.23.5, PostgreSQL 16 and Jest. If the screenshot came from a macOS run, state its date; otherwise use the verified run. | §6.2 |
| A15 | Automation testing: suites, commands, results | ✅ | 10 suites, matching `server/tests`. The result of 10/10 suites and 99/99 tests matches the 8 Dec run. | §6.5, §6.7 |
| A16 | Automation testing: test cases | ✏️ | Only a suite-level table. The 99 individual tests are listed in the repository (`docs/LAB-REPORT/Testing/Automation-Testing/Automation-Test-Results.md`) but not in the report. | §6.7.2 |
| A17 | Coverage | ⚠️ | The figures 87.13 / 68.21 / 90.60 / 91.88 % come from the **older 63-test run**, but are presented alongside the 99-test results. The 8 Dec 99-test run measured **87.53 / 69.53 / 91.76 / 91.52 %**. The 4th row is labelled "Functions" but should read "Lines", and the line-coverage sentence breaks off mid-sentence. | §6.8.2, §6.8.3 |
| A18 | Conclusion | ✏️ | Correct apart from the coverage reference, which changes once A17 is corrected. | §7 |

**Note A2:** The teacher's numbering 1.5.x / 1.10.x places DFD and AI under §1.5 and testing under §1.10. Renumbering the whole report is a structural change, so I need your decision. The alternative is to keep 4/5/6 and add the teacher's numbers in the headings, e.g. "4.1 DFD Level 0 (1.5.1)".

---

## B. Lab Final

| # | Teacher section | Status | Finding | Page |
|---|---|---|---|---|
| B1 | Cover, contents, page numbers | ✏️ | Present, and the contents page numbers are correct. Some heading numbers are malformed or duplicated: "9.1Functional", "9.4Use", "9.7.Sequence", "9.8Class Diagram:", "9.9Entity"; "9.5.2" is used twice ("9.5.2 DFD Level 0 Diagram" should be 9.5.1.3); "9.5.3.1" is used twice (the second should be 9.5.3.2); and "6.7.4", "6.8.2" and "6.8.3" sit inside §9.10.2 (copied from the Lab Report). | pp. 2–4, 37, 44, 93, 96 |
| B2 | 1. Introduction, 1.1 Problem, 1.2 Objectives | ✅ | Accurate, and says clearly that the system is not a blockchain. | p. 5 |
| B3 | 2. Key Features | ✅ | 10 features. "40 REST API endpoints" is verified (40 routes). The rules (8 h JWT, 10 failed logins per 15 min, one pending transfer per batch) match the code. | pp. 6–7 |
| B4 | 3. Scenario Writing | ✅ | One main end-to-end scenario plus 4 exception scenarios, all consistent with the code. Minor: the scenario names (Rahim, FarmConnect Distributors, Green Valley Supermarket) differ from the demo-seed names used in §5 (Abdul Karim, Northern Agro Logistics, Fresh Basket Superstore). Both sets are fictional, so this is optional to align. | pp. 7–8 |
| B5 | 4. Stakeholders | ✅ | The five real roles. Explicitly drops the template's Judges and Event Participants. | pp. 8–9 |
| B6 | 5. User Profile: role, responsibilities, goals, system requirements, permissions, expected interactions, technical familiarity | ✏️ | Each profile has Example, Background, Technical skill, Goals, Needs, Frequency, Pages used and Permissions. **"Responsibilities" and "System requirements" (device and browser) rows are missing.** "Expected interactions" is covered by "Pages used" but could be named to match. | pp. 9–11 |
| B7 | 6. Scope: in, out, technical boundaries, user boundaries, future enhancements | ✏️ | In-scope and out-of-scope lists are present and accurate. **No sub-sections for technical boundaries, user boundaries or future enhancements**; future items appear only in §10.3. | pp. 11–12 |
| B8 | 7. Feasibility: technical, economic, operational, schedule, with disclosed estimates | ✏️⚠️ | All four are covered, plus legal and a risk table. Economic gives no disclosed estimate (for example, the free-tier limits and the cost of a paid tier). Schedule says "63 of 63 automated tests and the 12-step end-to-end test"; the current evidence is 99/99. | pp. 12–13 |
| B9 | 8. Block Diagrams: one per stakeholder, role-specific | ✅ | 8.1 overall plus 8.2–8.6, each showing a different role-specific workflow (pages, API modules, tables). They are not copies with only the name changed. | pp. 13–18 |
| B10 | 9.1 Functional Requirements | ✅ | FR01–FR20 match CA2 and the code. | pp. 18–23 |
| B11 | 9.2 Non-Functional Requirements | ✅ | 12 NFRs, matching CA2. | pp. 23–26 |
| B12 | 9.3 Use Case Diagram | ⚠️ | The figure is the original **13-oval** diagram, while §9.4 describes **18 use cases** (UC-01 to UC-18). The revised CA2 diagram shows all 18 with include and extend relationships. | p. 27 |
| B13 | 9.4 Use Case Descriptions | ✏️ | All 18 are present, but each is a single-sentence main flow. There is no secondary actor, no numbered alternative or exception flow and no postcondition, and every use case has the **same** success and failure end-condition text. UC-05 says "genesis custody events" (plural; it is one event). UC-08 omits the TRANSFER_REQUESTED chain event. The complete versions are in the revised CA2. | pp. 27–34 |
| B14 | 9.5 System Design: DFD 0, DFD 1, AI pipeline | ✏️ | The same text and figures as the Lab Report, so findings **A6, A8, A9 and A11** apply here too. The AI section is correctly labelled "Implementation Status: proposed" and §6.2 lists AI as out of scope. | pp. 34–47 |
| B15 | 9.6 Activity Diagrams | ⚠️ | The text says "**Seven** activity diagrams … Each has a lane for the user and a lane for the system", but **12** diagrams appear (pp. 48–59) and none has swimlanes. CA3 says **13**. AD-13 (Manage Users and Verify Integrity) is missing here. See section D. | pp. 48–59 |
| B16 | 9.7 Sequence Diagrams | ✅✏️ | All 19 are present, and the index matches CA3 and the code. Stray characters: "==" (p. 65, after SD-05) and "h" (p. 72, after SD-16). There are no figure captions or numbers. | pp. 60–73 |
| B17 | 9.8 Class Diagram | ✅✏️ | 8 classes, consistent with the code. The heading reads "9.8Class Diagram:" and the figure has no caption. | p. 74 |
| B18 | 9.9 ERD | ✅ | 8 entities and 18 relationships (17 one-to-many, 1 one-to-one), verified against the migrations. | pp. 75–76 |
| B19 | 9.10 intro | ⚠️ | "derived from the functional requirements (**FR-01 to FR-23**)" is wrong: there are 20 FRs, FR01–FR20. | p. 77 |
| B20 | 9.10.1 Manual UI Testing: required fields | ✏️ | 24 executed cases (MT-01 to MT-24, run on 7 Dec, all Pass). Columns present: ID, Module, Steps, Expected, Actual, Status. **Name, Preconditions, Test data and Evidence reference are missing.** The 24 screenshots on pp. 80–90 have labels but no figure numbers or case IDs. | pp. 77–90 |
| B21 | 9.10.2 Automation Testing | ⚠️ | Two results that contradict each other. pp. 91–93 give **5 suites, 63/63 tests, 87.13 %** (an older run). The "6.7.4" block on p. 93 then gives **10 suites, 99/99 tests**. The coverage table on p. 96 uses the 63-run figures and has the "Functions/Lines" label error and the truncated sentence (A17). The 12-step Playwright E2E table is valid: `scripts/e2e.js` exists. | pp. 91–96 |
| B22 | Overall test summary table | ⚠️ | 24 manual / 63 automated / 12 E2E. The current verified evidence is 31 manual / 99 automated / 12 E2E. | p. 93 |
| B23 | 9.11 User Manual: system requirements, access, registration, login | ✅ | Present. Every button and page named (Get started, Verify a product, My Products, Incoming Requests, Verify all batches, Failures, and others) **exists in `client/src`**. | pp. 97–98 |
| B24 | Password procedures | ✏️ | Only one line ("Profile lets you … change your password"). There is no step-by-step, no password rule, and no statement that no reset-by-email exists (that limitation is noted only in §6.2 and §10.2). | p. 97 |
| B25 | Role workflows: farmer, distributor, retailer, consumer, QR scanning, admin | ✅ | Present, with screenshots. Minor: batch correction (UC-06) and cancelling a pending transfer are each covered in one line only. | pp. 99–116 |
| B26 | Common errors and troubleshooting | ❌ | Missing. For example: the camera needs HTTPS or localhost; "Invalid email or password."; the 10-attempts-per-15-minutes lockout; a pending or suspended account; "The harvest date cannot be in the future."; "Product not found". | — |
| B27 | Logout | ✏️ | One sentence in §9.11.2 only; there is no subsection or screenshot. | p. 97 |
| B28 | 10. Conclusion | ⚠️ | "24 of 24 manual … 63 of 63 automated … 87.13 %" needs to match whatever figures §9.10 finally uses. | p. 117 |
| B29 | Figure numbering | ✏️ | Mixed numbering schemes: Figure 1, 2, 3, 5 (there is no Figure 4); Figure 8.x; Figure 9.11.x; and "Figure:9.11.22". The AD, SD, Class and ERD figures and the testing screenshots have no captions at all. | Throughout |
| B30 | Separate User Manual (DOCX + PDF) | ❌ / decision | The project brief lists `User-Manual.docx/.pdf` as separate deliverables. The manual currently exists only inside the Lab Final, and you asked for **no duplicate documents**. | — |

---

## C. Are the 31 manual and 99 automated results represented?

| Evidence (executed 8 Dec 2026) | Lab Report | Lab Final |
|---|---|---|
| 31 manual cases, all Pass, with every required field and 39 screenshots | ❌ 11 placeholder rows, all "Pending" | ✏️ 24 cases from 7 Dec (MT-01 to MT-24); MT-25 to MT-31 (profile, password change, reject, logout, suspension) are absent |
| 99 automated tests, 10/10 suites | ✅ counts correct; individual tests not listed | ⚠️ both 63 and 99 are stated |
| Coverage 87.53 / 69.53 / 91.76 / 91.52 % | ⚠️ the older 63-run figures | ⚠️ the older 63-run figures |
| 12-step E2E (Playwright) | not mentioned | ✅ |

---

## D. Diagram counts and the AD-13 discrepancy

| Diagram | Lab Report | Lab Final | Revised CA2 / CA3 | Status |
|---|---|---|---|---|
| Use case | — | 1 (13 ovals) | 1 (18 use cases) | ⚠️ B12 |
| DFD Level 0 / Level 1 | 1 / 1 | 1 / 1 | — | ✅ |
| AI pipeline | not confirmed from the text export | 1 (labelled proposed) | — | ✅ |
| Block diagrams | — | 6 (8.1–8.6) | — | ✅ |
| Activity | — | text says **7**; **12** included | **13** (AD-13 reconstructed) | ⚠️ B15 |
| Sequence | — | 19 | 19 | ✅ |
| Class | — | 1 (8 classes) | 1 | ✅ |
| ERD | — | 1 (8 entities, 18 relationships) | 1 | ✅ |

**AD-13**
- The submitted CA3 DOCX's contents list puts the Activity Diagram section on pp. 2–14 (13 pages) and the Sequence Diagrams from p. 15.
- With one diagram per page, that means the **original CA3 very probably contains its own 13th diagram**.
- I could not extract the images from Drive to confirm this; the files are too large for the connector's download.
- The AD-13 in the revised CA3 is reconstructed from the CA3 text and `admin.service.js`. It should be replaced by the original if you can supply the original image.
