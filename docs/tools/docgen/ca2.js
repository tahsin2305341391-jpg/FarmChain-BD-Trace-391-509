// CA2 – Progress 1: Software Requirements Specification (+ standalone Use Case Descriptions).
// Usage: node ca2.js <SRS.docx> <Use-Case-Descriptions.docx>
const { build, node: n } = require('./lib');
const { FR, NFR, NFR_EVIDENCE, UC } = require('./srsdata');
const REPO = require('path').resolve(__dirname, '../../..');
const [outSrs, outUc] = process.argv.slice(2);

const meta = (docTitle, shortTitle) => ({
  assessment: 'Assessment 2',
  rubric: [['Level of Content', 3], ['Analysis', 5], ['Development', 4], ['Accuracy', 3]],
  total: 15, docTitle, shortTitle, breakH1: true,
  revision: 'Progress 1 · Revised editable edition prepared 8 December 2026 from the approved Assessment 02 submission',
});

const frTable = (f) => n.kv([
  ['Requirement ID', f.id], ['Name', f.name], ['Description', f.desc], ['Actor / Stakeholder', f.actor],
  ['Input', f.input], ['Processing', f.proc], ['Output', f.output], ['Priority', f.priority],
  ['Acceptance Criteria', f.accept], ['Verified by', f.verify],
], `${f.id} – ${f.name}`, { labelRatio: 0.22 });

const ucTable = (u) => n.kv([
  ['Use Case ID', u.id], ['Use Case Name', u.name], ['Primary Actor', u.primary], ['Secondary Actor', u.secondary],
  ['Related Requirements', u.fr], ['Preconditions', { bullets: u.pre }], ['Trigger', u.trigger],
  ['Main Flow', { steps: u.main }], ['Alternative Flow', { bullets: u.alt }], ['Exception Flow', { bullets: u.exc }],
  ['Postconditions', { bullets: u.post }], ['Design diagrams', `Activity: ${u.ad} · Sequence: ${u.sd}`],
], `${u.id} – ${u.name}`, { labelRatio: 0.22 });

const ucIntro = [
  n.p('Each description gives the use case ID and name, the primary and secondary actors, preconditions, trigger, the main success flow, alternative flows (other successful paths), exception flows (errors and rejections) and postconditions. Step numbers in the alternative and exception flows refer to the main flow step where the deviation starts. The behaviour described was cross-checked with the implementation in server/src and client/src and with the executed tests.'),
  n.table(['ID', 'Use Case', 'Primary Actor', 'Requirements'], UC.map((u) => [u.id, u.name, u.primary, u.fr]), [12, 30, 36, 22], 'Use case index'),
];
const ucBody = UC.map(ucTable);

const srs = [
  n.h1('1. Introduction'),
  n.p('This Software Requirements Specification (SRS) defines the functional and non-functional requirements of **FarmChain Trace**, a web-based farm-to-table traceability platform for agricultural produce. It is the Progress 1 (Assessment 2) deliverable of SE 331 and builds on the approved project proposal (Assessment 1).'),
  n.h2('1.1 Purpose'),
  n.p('The purpose of this document is to state, in a verifiable form, what FarmChain Trace must do and the qualities it must have. It serves as the agreed baseline for design (Assessment 3), implementation, testing and the final report. Its intended readers are the course teacher, the two team members and anyone who maintains or evaluates the system.'),
  n.h2('1.2 Scope'),
  n.p('FarmChain Trace records each agricultural product batch from registration at the farm, through custody transfers to a distributor and a retailer, to public viewing by consumers. The software:'),
  n.bullets([
    'lets Farmers, Distributors and Retailers register, log in and manage their profiles; an Administrator is provisioned by a protected script;',
    'lets Farmers maintain a product catalogue and register harvest batches with a unique batch code and public trace ID;',
    'manages custody transfers that change custody only when the intended recipient accepts (Farmer → Distributor → Retailer);',
    'lets Distributors record movements and Retailers manage stock availability and generate QR codes;',
    'stores every custody event in an append-only log linked by SHA-256 hashes and verifies the chain on demand;',
    'shows consumers, without login, the product origin, journey, availability and integrity result through a QR code or trace code;',
    'gives Administrators user management, monitoring, audit logs and all-batch integrity verification.',
  ]),
  n.p('The system is centralised (one PostgreSQL database) and is **not** a blockchain. Payments, IoT/GPS tracking, native mobile apps and AI-based analysis are outside the scope; an AI pipeline appears in the Lab Report only as proposed future work.'),
  n.h2('1.3 Definitions, Acronyms and Abbreviations'),
  n.table(['Term', 'Definition'], [
    ['Batch', 'A quantity of one product harvested by one Farmer, identified by a batch code (FCT-YYYY-NNNNNN) and a public trace ID.'],
    ['Custodian', 'The user who currently holds a batch. Only the custodian can transfer, move, update availability of or generate a QR code for it.'],
    ['Custody event', 'An append-only record of a significant action on a batch (registration, correction, transfer request/acceptance/rejection/cancellation, movement, availability update, QR issue).'],
    ['Custody transfer', 'A request from the current custodian to the next role; it is PENDING until the recipient accepts or rejects it, or the sender cancels it.'],
    ['Hash chain', 'A sequence of custody events in which each event stores the SHA-256 hash of its own canonical content and the hash of the previous event.'],
    ['Genesis hash', 'The previous-hash value of the first event of every batch: 64 zero characters.'],
    ['Integrity check', 'Re-computation of a batch’s hash chain and comparison with stored values; the result is PASS or FAIL.'],
    ['Public trace ID', 'A random 16-character code that identifies a batch on the public trace page and in its QR code.'],
    ['API', 'Application Programming Interface; here a REST API exchanging JSON over HTTPS.'],
    ['JWT', 'JSON Web Token – a signed token that identifies a logged-in user (8-hour expiry).'],
    ['bcrypt', 'Adaptive password-hashing function used to store passwords (12 rounds).'],
    ['SHA-256', 'Secure Hash Algorithm producing a 256-bit (64 hexadecimal character) digest.'],
    ['QR code', 'Quick Response two-dimensional barcode that encodes the public trace URL.'],
    ['RBAC', 'Role-Based Access Control.'],
    ['CORS', 'Cross-Origin Resource Sharing – browser rule that limits which web origins may call the API.'],
    ['SRS / FR / NFR / UC', 'Software Requirements Specification / Functional Requirement / Non-Functional Requirement / Use Case.'],
  ], [22, 78], 'Definitions and acronyms'),

  n.h1('2. Overall Description'),
  n.h2('2.1 Product Perspective'),
  n.p('FarmChain Trace is a new, self-contained web system. It does not replace or integrate with an existing system. It follows a three-tier client–server architecture: a React single-page web application in the browser, an Express REST API on Node.js and a PostgreSQL relational database. The API is the only component that reads or writes the database, and it enforces all authentication, authorisation and business rules.'),
  n.fig(`${REPO}/docs/LAB-FINAL/Block-Diagrams/8.1-Overall-System.png`, 'Product perspective – overall system block diagram (from the approved Lab Final report, Figure 8.1)', { maxH: 600 }),
  n.table(['Interface', 'Description'], [
    ['User interface', 'Responsive React pages: public landing, scan and trace pages; login and registration; a dashboard and sidebar per role.'],
    ['Software interface', '40 REST endpoints under /api (auth, profile, products, batches, transfers, admin, public, health), JSON request and response bodies.'],
    ['Database interface', 'PostgreSQL 16 accessed through the pg driver with parameterised SQL; 8 tables created by numbered migrations.'],
    ['Hardware interface', 'Any device with a modern browser; a camera is optional for QR scanning.'],
    ['Communication interface', 'HTTPS in production; Bearer JWT in the Authorization header; CORS limited to the configured web origin.'],
  ], [24, 76], 'System interfaces'),
  n.h2('2.2 User Classes and Characteristics'),
  n.table(['User class', 'Account', 'Characteristics and technical skill', 'Main functions'], [
    ['Farmer', 'Self-registered', 'Small or medium producer; basic skill, often on a phone; uses the system at harvest and dispatch.', 'Product catalogue, batch registration and correction, transfer to distributors.'],
    ['Distributor', 'Self-registered', 'Wholesaler or logistics company; moderate skill; daily use.', 'Accept/reject incoming batches, record movements, transfer to retailers.'],
    ['Retailer', 'Self-registered', 'Shop or supermarket; moderate skill; daily use.', 'Accept/reject batches, manage availability, generate and print QR codes.'],
    ['Consumer', 'None (public)', 'General public; basic skill; scans a QR code with a phone.', 'View the public trace page and integrity result.'],
    ['Administrator', 'Created by the create-admin script', 'Platform operator; high skill; daily monitoring.', 'User status and role management, monitoring, audit logs, verify all batches.'],
  ], [15, 17, 36, 32], 'User classes'),
  n.h2('2.3 Operating Environment'),
  n.table(['Component', 'Environment'], [
    ['Client', 'Current versions of Chrome, Edge, Firefox and Safari on desktop, tablet and mobile. Camera scanning requires HTTPS or localhost and camera permission.'],
    ['Web application', 'React 18 single-page application built with Vite and styled with Tailwind CSS; static hosting (deployment configured for Vercel). The API URL is set at build time with VITE_API_URL.'],
    ['Application server', 'Node.js 20 or later (22 used in development and deployment configuration) running Express 5; configured for Render (render.yaml), health check GET /api/health.'],
    ['Database', 'PostgreSQL 16 (managed PostgreSQL on Render in the deployment configuration).'],
    ['Configuration', 'Environment variables: DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN, BCRYPT_SALT_ROUNDS, CLIENT_URL, PUBLIC_APP_URL, REQUIRE_ADMIN_APPROVAL, TRUST_PROXY. Secrets are never committed.'],
    ['Development and test', 'Git/GitHub; Jest 30 and Supertest 7 against a separate test database; Playwright with Chromium for UI tests.'],
  ], [22, 78], 'Operating environment'),

  n.h1('3. Functional Requirements'),
  n.p('The twenty functional requirements below keep the IDs, names, descriptions and stakeholders approved in Assessment 2. For each requirement this revision adds the input, processing, output, priority and acceptance criteria, derived from the implemented API (server/src/routes, validators and services), together with the tests that verify it.'),
  n.p('**Priority:** High = needed for the core farm-to-consumer custody workflow or its security; Medium = supporting function whose absence does not block the core workflow.'),
  n.table(['ID', 'Requirement', 'Actor', 'Priority'], FR.map((f) => [f.id, f.name, f.actor, f.priority]), [10, 38, 38, 14], 'Functional requirements summary'),
  ...FR.map(frTable),

  n.h1('4. Non-Functional Requirements'),
  n.p('The non-functional requirements keep their approved IDs and wording. The “Realisation and evidence” column, added in this revision, states how the delivered system meets each requirement and where the evidence is; where no measurement exists, this is stated rather than assumed.'),
  ...NFR.flatMap((g, gi) => [
    n.h2(`4.${gi + 1} ${g.cat}`),
    n.table(['ID', 'Requirement', 'Description', 'Stakeholder', 'Realisation and evidence'],
      g.items.map(([id, t, d, s]) => [id, t, d, s, NFR_EVIDENCE[id]]), [8, 15, 35, 14, 28], g.cat, { size: 20 }),
  ]),

  n.h1('5. Constraints'),
  n.table(['Type', 'Constraint'], [
    ['Architecture', 'Single centralised PostgreSQL database. The system must not be described or built as a blockchain or distributed ledger.'],
    ['Technology', 'JavaScript stack chosen in the proposal: React (Vite, Tailwind CSS) for the client, Node.js and Express for the API, PostgreSQL for storage.'],
    ['Security', 'Passwords 8–72 characters with a letter and a number (bcrypt input limit 72 bytes); JWT expiry 8 hours; rate limits: login 10 failed attempts per 15 minutes, registration 30 per hour, public API 60 per minute.'],
    ['Data rules', 'Custody events are append-only (database trigger). Custody changes only on recipient acceptance. One pending transfer per batch. Transfer path Farmer → Distributor → Retailer only. Batch quantity > 0 with at most 2 decimals; harvest date not in the future.'],
    ['Privacy', 'Public responses are built from an allowlist and must not contain emails, phone numbers, password hashes, tokens or internal user IDs.'],
    ['Browser', 'Camera-based QR scanning works only in a secure context (HTTPS or localhost) with camera permission; manual code entry must always be available.'],
    ['Language', 'The user interface is in English.'],
    ['Hosting', 'Free hosting tiers (Render, Vercel) may sleep when idle and do not guarantee uptime.'],
    ['Schedule', 'Delivery within the Fall 2026 semester by a two-person team; submission date 09/12/2026.'],
  ], [18, 82], 'Design and implementation constraints'),

  n.h1('6. Assumptions and Dependencies'),
  n.h2('6.1 Assumptions'),
  n.bullets([
    'Participants enter truthful product, harvest and movement information; the system cannot verify the physical product or the accuracy of first-entered data.',
    'Hash-chain verification detects later changes to stored records; it is not proof of physical authenticity or quality.',
    'Users have internet access and a modern browser; consumers have a phone camera or can type a code.',
    'The Administrator account is created by an authorised operator with the create-admin script and its password is kept secret.',
    'Each supply chain follows the single path Farmer → Distributor → Retailer.',
    'Retailers print or display the QR code beside the product.',
  ]),
  n.h2('6.2 Dependencies'),
  n.table(['Dependency', 'Used for'], [
    ['PostgreSQL 16', 'Relational storage, transactions, row locks, unique indexes and the append-only trigger.'],
    ['Node.js and npm packages: express, pg, jsonwebtoken, bcrypt, helmet, cors, express-rate-limit, express-validator, qrcode, dotenv', 'API, database access, authentication, password hashing, security headers, rate limiting, validation and QR generation.'],
    ['Node.js crypto module', 'SHA-256 hashing of custody events.'],
    ['React, react-router-dom, html5-qrcode, Vite, Tailwind CSS', 'Web interface, routing, QR scanning and build.'],
    ['Hosting providers (Render for API and database, Vercel for the web app)', 'Public deployment, as configured in render.yaml and client/vercel.json.'],
    ['GitHub', 'Version control and collaboration.'],
  ], [45, 55], 'External dependencies'),

  n.h1('7. Use Case Diagram'),
  n.p('The use case diagram shows the system boundary, the six actors and the eighteen use cases (UC-01 to UC-18) described in Section 8. Farmer, Distributor, Retailer and Administrator specialise the abstract actor Registered User (generalisation), which is associated with the use cases every account holder can perform. The Consumer is a public actor without an account.'),
  n.landscape([n.fig(`${REPO}/docs/CA2/Use-Case-Diagram.png`, 'Use case diagram – FarmChain Trace (UML; association, «include», «extend» and generalisation)', { maxH: 600 })]),
  n.table(['Relationship', 'Where it is used'], [
    ['Association', 'Each actor to the use cases it starts; Registered User to Log In and Manage Profile; Consumer to Public Trace.'],
    ['Generalisation', 'Farmer, Distributor, Retailer and Administrator are specialisations of Registered User.'],
    ['«include»', 'Registration includes Validate Account Details; Log In includes Verify Credentials; Register Batch includes Generate Batch Code & Trace ID; Request Transfer includes Check Eligible Recipient; Register Batch, Correct Batch, Request Transfer, Accept/Reject Transfer, Cancel Transfer, Record Movement, Update Availability and Generate QR include Append Hash-Linked Event; Public Trace includes View Custody History and Verify Integrity.'],
    ['«extend»', 'Change Password extends Manage Profile; Approve Pending Account extends Manage Users (only when admin approval is enabled).'],
  ], [20, 80], 'Use case relationships'),
  n.p('The diagram submitted in Assessment 2 is preserved unchanged in Appendix B. It showed thirteen use cases; this revision adds the four that had descriptions but no oval (Correct Batch, Cancel Transfer, View Custody History, Monitor Audit), separates Verify Integrity from Manage Users, and adds the «include», «extend» and generalisation relationships.'),

  n.h1('8. Use Case Descriptions'),
  ...ucIntro,
  ...ucBody,

  n.h1('Appendix A. Requirements Traceability'),
  n.table(['Requirement', 'Use case(s)', 'Activity diagram', 'Sequence diagram', 'Test evidence'], [
    ...FR.map((f) => {
      const ucs = UC.filter((u) => u.fr.split(', ').includes(f.id));
      return [f.id, ucs.map((u) => u.id).join(', ') || 'All (cross-cutting)', ucs.map((u) => u.ad.split(' ')[0]).filter((x) => x.startsWith('AD')).join(', ') || '—', ucs.map((u) => u.sd).join(', ').replace(/ \(.*?\)/g, '') || 'SD-03', f.verify];
    }),
  ], [10, 15, 14, 16, 45], 'Functional requirement traceability', { size: 19 }),

  n.h1('Appendix B. Approved Use Case Diagram (as submitted)'),
  n.p('The use case diagram exactly as submitted in Assessment 2 and reproduced in the Lab Final report (Figure 9.3). It is kept unchanged for reference.'),
  n.fig(`${REPO}/docs/CA2/approved-original/Use-Case-Diagram-as-submitted.png`, 'Use case diagram as submitted in Assessment 2 (unchanged)', { maxH: 600 }),

  n.h1('Appendix C. Revision Notes'),
  n.table(['Change', 'Reason'], [
    ['Added Sections 1–2 and 5–6 (Introduction, Purpose, Scope, Definitions, Overall Description, Product Perspective, User Classes, Operating Environment, Constraints, Assumptions and Dependencies).', 'Required SRS sections; the approved submission began directly with the functional requirements.'],
    ['Kept FR01–FR20 and all twelve NFRs with their approved IDs, names, descriptions and stakeholders.', 'Preserve the approved requirements.'],
    ['Added Input, Processing, Output, Priority, Acceptance Criteria and Verified-by fields to each FR.', 'Required FR fields; derived from the implemented code and executed tests.'],
    ['Priority values (High/Medium) are new in this revision.', 'No priorities were defined in the approved submission.'],
    ['Added a “Realisation and evidence” column to the NFRs.', 'Shows how each NFR is met without changing the approved wording.'],
    ['Replaced the use case diagram with a UML diagram covering all 18 use cases; original kept in Appendix B.', 'The submitted diagram had 13 use cases and no include/extend/generalisation relationships.'],
    ['Expanded each use case description with ID, Secondary Actor, separate Alternative and Exception flows and Postconditions.', 'Required use case fields; the approved descriptions combined alternative and exception flows and used generic end conditions.'],
    ['Corrected the Final report’s statement “FR-01 to FR-23” to FR01–FR20.', 'There are twenty approved functional requirements.'],
  ], [58, 42], 'Changes from the approved submission'),
  n.p('The original Assessment 02 PDF is preserved unchanged; this document does not replace it.'),
];

const ucDoc = [
  n.h1('1. Use Case Diagram'),
  n.landscape([n.fig(`${REPO}/docs/CA2/Use-Case-Diagram.png`, 'Use case diagram – FarmChain Trace', { maxH: 600 })]),
  n.p('The diagram, its relationships and the requirements behind it are explained in the Software Requirements Specification (SRS.docx, Sections 7–8).'),
  n.h1('2. Use Case Descriptions'),
  ...ucIntro,
  ...ucBody,
];

(async () => {
  console.log('SRS', await build(meta('Software Requirements Specification', 'CA2 Software Requirements Specification'), srs, outSrs));
  console.log('UC', await build(meta('Use Case Descriptions', 'CA2 Use Case Descriptions'), ucDoc, outUc));
})();
