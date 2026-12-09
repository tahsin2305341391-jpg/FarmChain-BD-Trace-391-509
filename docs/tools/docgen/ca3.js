// CA3 – Progress 2: Activity, Sequence, Class and ER diagrams (numbering of the approved Assessment 03).
const fs = require('fs');
const { build, node: n } = require('./lib');
const REPO = require('path').resolve(__dirname, '../../..');
const C = `${REPO}/docs/CA3`;
const out = process.argv[2];

const meta = {
  assessment: 'Assessment 3',
  rubric: [['Level of Content', 3], ['Analysis', 5], ['Development', 4], ['Accuracy', 3]],
  total: 15, docTitle: 'System Design: Activity, Sequence, Class and Entity Relationship Diagrams',
  shortTitle: 'CA3 System Design', breakH1: true,
  revision: 'Progress 2 · Revised editable edition prepared 8 December 2026 from the approved Assessment 03 submission',
};

const adFiles = fs.readdirSync(`${C}/Activity-Diagrams/source`).filter((f) => /^AD-\d+.*\.png$/.test(f)).sort();
const adOrig = fs.readdirSync(`${C}/Activity-Diagrams/approved-original`).filter((f) => f.endsWith('.png')).sort();
const sdFiles = fs.readdirSync(`${C}/Sequence-Diagrams/source`).filter((f) => /^SD-\d+.*\.png$/.test(f)).sort();
const sdOrig = fs.readdirSync(`${C}/Sequence-Diagrams/approved-original`).filter((f) => f.endsWith('.png')).sort();
const adFile = (id) => `${C}/Activity-Diagrams/source/${adFiles.find((f) => f.startsWith(id))}`;
const sdFile = (id) => `${C}/Sequence-Diagrams/source/${sdFiles.find((f) => f.startsWith(id))}`;

const AD = [
  { id: 'AD-01', title: 'Registration', uc: 'UC-01', fr: 'FR01', sd: 'SD-01', actor: 'Farmer, Distributor or Retailer (visitor)', status: 'Approved',
    flow: 'The visitor opens the registration form and enters the account details. If the details are not valid (missing fields, weak password, invalid email or role) the visitor fixes them and re-enters them. Valid details are saved as a new account; the system checks email uniqueness and stores a bcrypt hash of the password. If the account cannot be saved (for example a duplicate email or a database error) the flow ends with “Save Failed”; otherwise it ends with “Registered” and the user is taken to the dashboard.',
    decisions: ['Details valid? – No: Fix Details and re-enter; Yes: Save Account.', 'Account saved? – No: Save Failed; Yes: Registered.'] },
  { id: 'AD-02', title: 'Log In', uc: 'UC-02', fr: 'FR02, FR04', sd: 'SD-02, SD-03', actor: 'Registered user', status: 'Approved',
    flow: 'The system shows the login page and the user enters email and password. Invalid credentials return the user to try again (the message does not reveal which field was wrong). For valid credentials of an ACTIVE account the system creates a session by issuing a signed JWT; the client stores it and opens the role dashboard. If no session can be created (for example the account is pending or suspended) the flow ends with “Login Failed”.',
    decisions: ['Credentials valid? – No: Try Again; Yes: Create Session.', 'Session created? – No: Login Failed; Yes: Logged In.'] },
  { id: 'AD-03', title: 'Manage Profile', uc: 'UC-03', fr: 'FR03', sd: 'SD-19', actor: 'Authenticated user', status: 'Approved',
    flow: 'The user opens the profile page and edits the permitted details (name, organisation, phone, location). Invalid values are returned for correction. Valid values are saved and recorded in the audit log, ending with “Profile Updated”; a failure while saving ends with “Update Failed”. The password-change path (UC-03 extension) follows the same pattern with an extra check of the current password.',
    decisions: ['Details valid? – No: Fix Details; Yes: Update Profile.', 'Profile saved? – No: Update Failed; Yes: Profile Updated.'] },
  { id: 'AD-04', title: 'Manage Product Catalogue', uc: 'UC-04', fr: 'FR05', sd: 'SD-04', actor: 'Farmer', status: 'Approved',
    flow: 'The Farmer opens the catalogue (My Products) and adds or edits a product. Invalid details are corrected and re-entered. Valid details are saved after the ownership check; a duplicate name and variety or another save error ends with “Save Failed”, otherwise the catalogue is updated.',
    decisions: ['Details valid? – No: Fix Details; Yes: Save Product.', 'Product saved? – No: Save Failed; Yes: Catalogue Updated.'] },
  { id: 'AD-05', title: 'Register Product Batch', uc: 'UC-05', fr: 'FR06, FR18', sd: 'SD-05', actor: 'Farmer', status: 'Approved',
    flow: 'The Farmer opens the batch form and enters the batch information (product, quantity, unit, harvest date, farm, location). Invalid details, such as a future harvest date or a non-positive quantity, are fixed and re-entered. For valid details the system generates the batch code (FCT-YYYY-NNNNNN) and public trace ID and, in one transaction, saves the batch and its genesis hash-linked custody event. A failed save rolls back and ends with “Save Failed”; success ends with “Batch Registered”.',
    decisions: ['Details valid? – No: Fix Details; Yes: Generate Batch Code.', 'Batch saved? – No: Save Failed; Yes: Batch Registered.'] },
  { id: 'AD-06', title: 'View / Search Batches', uc: 'UC-07', fr: 'FR08', sd: 'SD-13, SD-18', actor: 'Farmer, Distributor, Retailer or Administrator', status: 'Approved',
    flow: 'The user opens a batch list and enters search text or filters. If no batches are found within the user’s scope the user changes the search. Otherwise the user selects a batch; the system checks access and loads the batch detail and custody timeline (“Show Details”). If the batch cannot be loaded, for example because it is outside the user’s scope, the flow ends with “Load Failed”.',
    decisions: ['Batches found? – No: Change Search; Yes: Select Batch.', 'Batch loaded? – No: Load Failed; Yes: Show Details.'] },
  { id: 'AD-07', title: 'Request Custody Transfer', uc: 'UC-08', fr: 'FR09, FR18', sd: 'SD-06', actor: 'Current custodian (Farmer or Distributor)', status: 'Approved',
    flow: 'The custodian selects a batch and a receiver. Only an ACTIVE user of the next role (Distributor for a Farmer, Retailer for a Distributor) is eligible; otherwise the custodian changes the receiver. The request is then sent: the system checks custody, stage and that no other request is pending, saves a PENDING transfer and appends TRANSFER_REQUESTED. A rejected save ends with “Request Failed”; success ends with “Request Sent”. Custody does not change at this point.',
    decisions: ['Receiver eligible? – No: Change Receiver; Yes: Send Request.', 'Request saved? – No: Request Failed; Yes: Request Sent.'] },
  { id: 'AD-08', title: 'Accept / Reject Transfer', uc: 'UC-09', fr: 'FR10, FR18', sd: 'SD-07, SD-08', actor: 'Intended recipient (Distributor or Retailer)', status: 'Approved',
    flow: 'The recipient opens the incoming requests and selects one. If the recipient rejects, the transfer is marked REJECTED and custody stays with the sender. If the recipient accepts, the system updates the custodian and batch stage and appends TRANSFER_ACCEPTED in one transaction. If the update cannot be saved (for example custody changed since the request) the transaction is rolled back and the flow ends with “Update Failed”; otherwise “Transfer Accepted”.',
    decisions: ['Accept transfer? – No: Reject Transfer; Yes: Update Custody & Stage.', 'Update saved? – No: Update Failed; Yes: Transfer Accepted.'] },
  { id: 'AD-09', title: 'Record Product Movement', uc: 'UC-11', fr: 'FR12, FR18', sd: 'SD-09', actor: 'Distributor (current custodian)', status: 'Approved',
    flow: 'The Distributor selects a batch in its custody and enters the movement (type such as In transit, and location). Invalid details are corrected. For valid details the system appends a MOVEMENT_RECORDED trace event and stores the movement linked to it. A failure ends with “Save Failed”; success ends with “Movement Recorded”.',
    decisions: ['Details valid? – No: Fix Details; Yes: Append Trace Event.', 'Event saved? – No: Save Failed; Yes: Movement Recorded.'] },
  { id: 'AD-10', title: 'Manage Product Availability', uc: 'UC-12', fr: 'FR13, FR18', sd: 'SD-10', actor: 'Retailer (current custodian)', status: 'Approved',
    flow: 'The Retailer selects a product batch and sets its availability (In stock, Low stock or Out of stock with an available quantity). An invalid status or quantity (above the batch quantity, or zero without Out of stock) is changed by the Retailer. A valid status is saved with an AVAILABILITY_UPDATED event; a failure ends with “Update Failed”, success with “Status Updated”.',
    decisions: ['Status valid? – No: Change Status; Yes: Save Status.', 'Status saved? – No: Update Failed; Yes: Status Updated.'] },
  { id: 'AD-11', title: 'Generate QR Code', uc: 'UC-13', fr: 'FR14, FR18', sd: 'SD-11', actor: 'Retailer (current custodian)', status: 'Approved',
    flow: 'The Retailer selects a batch; the system creates its public trace URL. If the batch is not valid for QR generation (not yet with this Retailer) the Retailer selects again. For a valid batch the system generates the QR code (PNG and SVG), recording QR_GENERATED the first time only. A generation failure ends with “Generation Failed”; otherwise the QR code is shown for download or printing.',
    decisions: ['Batch valid? – No: Select Again; Yes: Generate QR Code.', 'QR generated? – No: Generation Failed; Yes: Show QR Code.'] },
  { id: 'AD-12', title: 'Scan QR / View Public Trace', uc: 'UC-14, UC-15', fr: 'FR15, FR16, FR17', sd: 'SD-12', actor: 'Consumer (no account)', status: 'Approved',
    flow: 'The Consumer scans the QR code (or enters the code) and the browser opens the trace URL. If no batch is found the Consumer scans again. For a found batch the system loads the custody history and checks the hash integrity of the chain. A valid chain shows the verified trace (origin, journey, availability and PASS badge); an invalid chain shows a warning and the failure is recorded for the Administrator.',
    decisions: ['Batch found? – No: Scan Again; Yes: Check Hash Integrity.', 'Hash valid? – No: Show Warning; Yes: Show Verified Trace.'] },
  { id: 'AD-13', title: 'Manage Users and Verify Integrity', uc: 'UC-17, UC-16, UC-18', fr: 'FR19, FR20, FR18', sd: 'SD-14, SD-15, SD-16, SD-17', actor: 'Administrator', status: 'Reconstructed — Original diagram unavailable for verification',
    flow: 'The Administrator opens the admin panel and chooses a task. To manage users, the Administrator selects a user and an action (activate, suspend or change role). The system checks the safeguards: no change to the Administrator’s own account, no role change for users with batches or transfers, and no demotion of the last active Administrator. A disallowed change shows an error; an allowed change updates the status or role and records an audit log entry. To verify integrity, the Administrator runs “Verify all batches”; the system re-computes every chain and either shows a PASS summary or lists the failed batches with their issues.',
    decisions: ['Which task? – Manage users or Verify integrity.', 'Change allowed? – No: Show Error; Yes: Update Status / Role, then Record Audit Log.', 'All chains PASS? – No: List Failed Batches; Yes: Show PASS Summary.'] },
];

const SD = [
  { group: 'Authentication and access control', intro: 'These three flows control who can use the system. Passwords are hashed with bcrypt (12 rounds), and logged-in users carry a JWT that expires after 8 hours.', items: [
    ['SD-01', 'User registration', 'UC-01', 'The visitor submits the form; the router applies the registration rate limit and validation; auth.service rejects ADMIN self-registration and duplicate emails (409), hashes the password with bcrypt (12 rounds), inserts the user (ACTIVE, or PENDING in approval mode), records USER_REGISTERED and signs a JWT unless the account is pending.'],
    ['SD-02', 'Login and session restore', 'UC-02', 'The login limiter and validation run first. auth.service loads the user and compares the password with bcrypt, using a dummy hash for unknown emails so that timing does not reveal accounts. Wrong credentials return the generic 401 and LOGIN_FAILED; pending or suspended accounts get 403; a valid login updates last_login_at, records LOGIN_SUCCESS and returns a JWT. On later visits the client restores the session with GET /api/auth/me.'],
    ['SD-03', 'Protected API request', 'All (FR04)', 'Every protected call carries the Bearer JWT. authenticate rejects missing, malformed, invalid or expired tokens (401) and re-loads the user, rejecting non-ACTIVE accounts; authorize returns 403 for a wrong role; validate returns 422 for bad input. Only then does the controller call the service, which uses parameterised SQL.'],
  ] },
  { group: 'Farmer', intro: 'A farmer builds a product catalogue first, then registers harvest batches against it. Registering a batch starts its hash chain.', items: [
    ['SD-04', 'Farmer adds a product', 'UC-04', 'After authentication, authorize(FARMER) and validation, product.service inserts the product with the farmer as owner. A duplicate name and variety violates a unique constraint (23505), which the error handler maps to 409; otherwise PRODUCT_CREATED is audited and 201 is returned.'],
    ['SD-05', 'Farmer registers a harvest batch', 'UC-05', 'batch.service checks the product (own, active) and the harvest date, then in one transaction inserts the batch (code FCT-YYYY-NNNNNN, random public trace ID, status AT_FARM), locks it and calls chain.service.appendEvent(BATCH_REGISTERED): previous hash = 64 zeros, event hash = SHA-256 of the canonical JSON, then the batch’s event count and chain head are updated. The audit entry is written and the transaction commits.'],
  ] },
  { group: 'Custody transfers', intro: 'Custody moves in two hand-overs: Farmer to Distributor, then Distributor to Retailer. Each request, acceptance, rejection and cancellation adds an event to the batch’s hash chain. The service always locks the batch row before the transfer row, which avoids deadlocks.', items: [
    ['SD-06', 'Request a custody transfer', 'UC-08', 'transfer.service locks the batch and checks that the requester is the current custodian, the stage allows a transfer, no transfer is pending and the recipient is an ACTIVE user of the next role. It inserts a PENDING transfer, appends TRANSFER_REQUESTED, audits and commits; any failed check rolls back.'],
    ['SD-07', 'Recipient accepts a custody transfer', 'UC-09', 'The recipient accepts; transfer.service locks the batch, then the transfer, and checks recipient, PENDING status, unchanged custody and stage. It marks the transfer ACCEPTED, updates the batch custodian and status (WITH_DISTRIBUTOR, or WITH_RETAILER with IN_STOCK and full quantity), appends TRANSFER_ACCEPTED, audits and commits – all in one transaction.'],
    ['SD-08', 'Reject or cancel a custody transfer', 'UC-09, UC-10', 'Two alternatives with the same locking order: the recipient rejects (status REJECTED, event TRANSFER_REJECTED) or the sender cancels (status CANCELLED, event TRANSFER_CANCELLED). In both cases the batch custodian is unchanged.'],
  ] },
  { group: 'Distributor and retailer', intro: 'Only the user who currently holds a batch can act on it, and only at the right stage. Each action locks the batch row and adds one event to its hash chain.', items: [
    ['SD-09', 'Distributor records a movement', 'UC-11', 'batch.service locks the batch, checks that the Distributor is custodian and the stage is WITH_DISTRIBUTOR, appends MOVEMENT_RECORDED and inserts the product_movements row with custody_event_id pointing to that event, then audits and commits.'],
    ['SD-10', 'Retailer updates product availability', 'UC-12', 'batch.service locks the batch, checks custody and stage WITH_RETAILER, rejects a quantity above the batch quantity or zero without OUT_OF_STOCK, updates availability, appends AVAILABILITY_UPDATED, audits and commits.'],
    ['SD-11', 'Retailer generates the consumer QR code', 'UC-13', 'batch.service locks the batch and checks custody and stage. On the first request it sets qr_generated_at and appends QR_GENERATED; later requests add no event (idempotent). The qrcode library renders a PNG data URL and an SVG for PUBLIC_APP_URL/trace/{publicTraceId}.'],
  ] },
  { group: 'Traceability and integrity', intro: 'Anyone can trace a batch from its QR code without logging in. The same hash-chain verification also runs for logged-in users and admins.', items: [
    ['SD-12', 'Consumer scans a QR code and views the product journey', 'UC-14, UC-15', 'The public limiter (60 per minute) and trace-code validation run first. public.service loads the batch by public trace ID and its timeline, and integrity.service verifies the chain; a FAIL result is stored (at most once per batch every 10 minutes for public checks). The response is built from an allowlist without emails, phones or internal IDs; unknown codes return 404.'],
    ['SD-13', 'View batch history and verify integrity', 'UC-07, UC-15, UC-16', 'For an authenticated user the service first checks access (owner, custodian, past handler or ADMIN). The timeline is returned in sequence order; verification recomputes the hashes, checks sequence, links, head hash, count and batch state, and stores a PASS or FAIL record.'],
  ] },
  { group: 'Administration', intro: 'Only the ADMIN role can reach /api/admin. Every change an admin makes is written to the audit log, and an admin cannot change their own status or role.', items: [
    ['SD-14', 'Admin approves or suspends a user account', 'UC-17', 'admin.service refuses the Administrator’s own account; otherwise it locks the user row, updates the status (ACTIVE or SUSPENDED) and records USER_STATUS_CHANGED. Because every request re-checks the user’s status, a suspended user’s token stops working immediately.'],
    ['SD-15', 'Admin changes a user role', 'UC-17', 'After refusing self-changes, admin.service locks the user and counts batches (as farmer or custodian) and transfers linked to the user. A user with custody history, or the last active ADMIN, cannot be re-roled (409); otherwise the role is updated and USER_ROLE_CHANGED is audited.'],
    ['SD-16', 'Admin verifies the integrity of all batches', 'UC-16', 'admin.service loads every batch ID and verifies each chain, storing an integrity_checks record (source ADMIN) per batch and an INTEGRITY_VERIFY_ALL audit entry. It returns {totalBatches, passed, failed, failedBatches, verifiedAt, disclaimer}.'],
    ['SD-17', 'Admin views the audit log', 'UC-18', 'The audit repository runs a parameterised, filtered and paginated query on audit_logs joined with users, newest first.'],
    ['SD-18', 'Role-based dashboard', 'UC-07, UC-18', 'dashboard.service returns different counts per role: products, batches by stage and pending transfers for a Farmer; incoming requests, inventory and movements for a Distributor; incoming requests, inventory and low-stock items for a Retailer; users, batches, transfers and recent integrity failures for an Administrator.'],
    ['SD-19', 'Update profile and change password', 'UC-03', 'Profile updates change only the permitted fields and record PROFILE_UPDATED. A password change verifies the current password, rejects a new password equal to the current one, stores a new bcrypt hash and records PASSWORD_CHANGED.'],
  ] },
];

const body = [
  n.h1('1. Activity Diagram'),
  n.h2('1.1 Overview'),
  n.p('The activity diagrams of FarmChain Trace represent the step-by-step workflow of the system. They illustrate how different actors, including Farmers, Distributors, Retailers, Consumers, and Administrators, interact with the system to perform their respective activities.'),
  n.p('A total of 13 activity diagrams are designed based on the main use cases of the system. These include registration, login, profile management, product catalogue management, batch registration, batch searching, custody transfer, transfer acceptance or rejection, product movement, product availability, QR code generation, public trace viewing, and user management and integrity verification.'),
  n.p('Each diagram uses initial nodes, activity nodes, decision nodes, control flows, and final nodes to represent the workflow. Decision nodes illustrate different conditions, including successful operations, invalid inputs, and failed operations.'),
  n.h2('1.2 Notation'),
  n.table(['Symbol', 'Meaning'], [
    ['Filled black circle', 'Initial node – where the activity starts.'],
    ['Rounded rectangle', 'Action (activity) node – one step performed by the actor or the system.'],
    ['Diamond', 'Decision node – the outgoing flows are labelled with their guard (Yes/No or the chosen option).'],
    ['Arrow', 'Control flow – the order in which actions happen; a flow back to an earlier action is a loop (e.g. “Fix Details”).'],
    ['Bullseye (ringed circle)', 'Activity final node – the activity ends (success or failure outcome shown in the action before it).'],
    ['Green / red outcome node', 'Successful outcome / failed outcome (visual aid only).'],
  ], [28, 72], 'Activity diagram notation'),
  n.h2('1.3 Activity Diagrams and Use Case Mapping'),
  n.table(['Diagram', 'Activity', 'Use case(s)', 'Requirements', 'Sequence diagram(s)', 'Source'],
    AD.map((a) => [a.id, a.title, a.uc, a.fr, a.sd, a.status]), [10, 25, 15, 15, 17, 18], 'Activity diagram index', { size: 20 }),
  n.p('Two use cases have no separate activity diagram: **UC-06 Correct Batch** (the same validate–save–append-event pattern as AD-05; behaviour specified in FR07) and **UC-10 Cancel Transfer** (shown in sequence diagram SD-08). No diagram is duplicated to reach the count of thirteen.'),
  n.h2('1.4 Activity Diagram Count – Discrepancy Explanation'),
  n.p('Three different counts of activity diagrams appear in the submitted documents. They are reconciled below; the CA3 target of thirteen is used in this revision.'),
  n.table(['Source', 'Count', 'Finding'], [
    ['Lab Final report, §9.6 text', '7', '“Seven activity diagrams cover the main workflows. Each has a lane for the user and a lane for the system.” The count and the description of swimlanes do not match the diagrams actually included, which have no swimlanes.'],
    ['Lab Final report, pages of §9.6', '12', 'Twelve diagrams are included (AD-01 to AD-12). They are preserved unchanged in Appendix A.1.'],
    ['Assessment 03 (CA3) as submitted', '13 stated / 12 included', 'The text says “A total of 13 activity diagrams…”, listing the twelve workflows above plus “user management and integrity verification”, but the submitted PDF contains only twelve diagrams (pp. 3–14, Activity Diagram-1 to Activity Diagram-12; checked 9 December 2026).'],
    ['This revision', '13', 'AD-01 to AD-12 are redrawn node-for-node from the approved diagrams (editable Mermaid sources). AD-13 is reconstructed from the CA3 description and the administrator code paths (server/src/services/admin.service.js), because no thirteenth diagram exists in any submitted document. It is labelled “Reconstructed — Original diagram unavailable for verification” and is not an approved original.'],
  ], [24, 9, 67], 'Reconciliation of activity diagram counts'),
  n.note('The swimlane statement in the Lab Final report should read “Each diagram shows the user’s and the system’s actions in sequence, with decisions shown as diamonds.” AD-13 is a reconstruction, not an approved original.'),
  ...AD.flatMap((a, i) => [
    n.h2(`1.${i + 5} ${a.id}: ${a.title}`),
    n.kv([
      ['Use case(s)', a.uc], ['Actor', a.actor], ['Requirements', a.fr], ['Related sequence diagram(s)', a.sd],
      ['Description', a.flow], ['Decision nodes', { bullets: a.decisions }],
      ['Status', a.status === 'Approved' ? 'Approved diagram (Lab Final report); redrawn without change to nodes or flows. Original in Appendix A.1.' : 'Reconstructed — Original diagram unavailable for verification. Not an approved original: drawn in this revision from the CA3 written description and server/src/services/admin.service.js.'],
    ], `${a.id} – ${a.title}`, { labelRatio: 0.26 }),
    n.fig(adFile(a.id), a.id === 'AD-13' ? `${a.id}: ${a.title} activity diagram (${a.status})` : `${a.id}: ${a.title} activity diagram`, { maxH: a.id === 'AD-13' ? 700 : 560 }),
  ]),

  n.h1('2. Sequence Diagrams'),
  n.h2('2.1 Overview'),
  n.p('FarmChain Trace has 19 sequence diagrams, one for each user flow in the system. Each diagram follows the real code: the API route, middleware, controller, service, database queries and error responses in server/src, plus the matching client code in client/src.'),
  n.h2('2.2 Participants'),
  n.table(['Lifeline', 'What it is in the code'], [
    ['Actor', 'Farmer, Distributor, Retailer, Admin, Consumer or Visitor'],
    ['React Client', 'React 18 pages, AuthContext, api/http.js (sends the JWT as a Bearer token)'],
    ['Express API (Router + Middleware)', 'routes/index.js: helmet, CORS, rate limiters, authenticate, authorize(role), validate'],
    ['Controller', 'controllers/index.js: turns a request into a service call and a JSON reply'],
    ['Service', 'Business logic, e.g. auth.service, batch.service, transfer.service'],
    ['chain.service', 'Appends SHA-256 hash-linked custody events and verifies the chain'],
    ['PostgreSQL', 'Tables reached through the repositories (users, batches, custody_events, …)'],
  ], [30, 70], 'Sequence diagram participants'),
  n.p('Numbered solid arrows are calls or requests; dashed arrows are replies. “alt” frames show alternative outcomes (error or success), and activation bars show when a participant is processing.'),
  n.h2('2.3 Diagram Index'),
  n.table(['No.', 'Scenario', 'Use case(s)'], SD.flatMap((g) => g.items.map(([id, t, uc]) => [id, t, uc])), [12, 60, 28], 'Sequence diagram index'),
  n.landscape(SD.flatMap((g, gi) => [
    n.h2(`2.${gi + 4} ${g.group}`),
    n.p(g.intro),
    ...g.items.flatMap(([id, t, uc, d], ii) => [
      ...(ii > 0 ? [n.pageBreak()] : []),
      n.h3(`${id}: ${t}`),
      n.p(`**Use case(s):** ${uc}. ${d}`),
      n.fig(sdFile(id), `${id}: ${t}`, { maxH: ii === 0 ? 430 : 470 }),
    ]),
    ...(gi < SD.length - 1 ? [n.pageBreak()] : []),
  ])),

  n.h1('3. Class Diagram'),
  n.p('The class diagram represents the structural design of the FarmChain Trace system. It consists of eight main domain classes: User, Product, Batch, CustodyTransfer, CustodyEvent, ProductMovement, IntegrityCheck, and AuditLog. Each class contains relevant attributes and operations that represent its responsibilities within the system.'),
  n.p('The relationships and multiplicities illustrate how users manage products, register batches, transfer custody, record product movements, and verify product traceability. The diagram also includes enumerations to represent predefined roles, statuses, units, and event types. The hash-linked custody events support traceability and data integrity throughout the agricultural supply chain.'),
  n.fig(`${C}/Class-Diagram/Class-Diagram.png`, 'Class diagram – eight domain classes and enumerations', { maxH: 720 }),
  n.note('The figure is embedded at 300 dpi; zoom in the PDF or open the vector file docs/CA3/Class-Diagram/Class-Diagram.svg to read every attribute at full size.'),
  n.table(['Class', 'Responsibility', 'Key operations'], [
    ['User', 'Account of a Farmer, Distributor, Retailer or Administrator; role and status.', 'register, login, updateProfile, changePassword, setStatus, setRole'],
    ['Product', 'Farmer’s catalogue entry (name, category, variety); can be deactivated.', 'create, update, setActive'],
    ['Batch', 'Harvested quantity of a product; current custodian, stage, availability, QR and chain head.', 'create, update, recordMovement, updateAvailability, generateQr, getTimeline'],
    ['CustodyTransfer', 'Request to hand a batch to the next role; PENDING until decided.', 'create, accept, reject, cancel'],
    ['CustodyEvent', 'Append-only, SHA-256 hash-linked record of a batch event (composition with Batch).', 'computeHash, verifyChain'],
    ['ProductMovement', 'Distributor movement (type, location, note) linked to exactly one custody event.', 'record'],
    ['IntegrityCheck', 'Stored result of a chain verification (PASS/FAIL, issues, source).', 'record'],
    ['AuditLog', 'Record of a significant user or administrator action.', 'record, list'],
  ], [18, 52, 30], 'Domain classes'),
  n.table(['Association', 'Multiplicity'], [
    ['User (farmer) owns Product', '1 – 0..*'], ['Product is harvested as Batch', '1 – 0..*'], ['User (farmer) registers Batch', '1 – 0..*'],
    ['User (current custodian) holds Batch', '1 – 0..*'], ['User (sender / recipient) sends / receives CustodyTransfer', '1 – 0..* (each)'],
    ['Batch has CustodyTransfer', '1 – 0..*'], ['Batch is composed of CustodyEvent (ordered hash chain)', '1 – 1..*'],
    ['User (actor, previous / new custodian) appears in CustodyEvent', '1 / 0..1 – 0..*'], ['CustodyTransfer is recorded by CustodyEvent', '0..1 – 0..*'],
    ['Batch is moved in ProductMovement', '1 – 0..*'], ['CustodyEvent backs ProductMovement', '1 – 0..1'], ['User records ProductMovement', '1 – 0..*'],
    ['Batch is verified by IntegrityCheck', '1 – 0..*'], ['User checks IntegrityCheck', '0..1 – 0..*'], ['User performs AuditLog', '0..1 – 0..*'],
  ], [70, 30], 'Class associations and multiplicities'),

  n.h1('4. Entity Relationship Diagram (ERD)'),
  n.p('The Entity Relationship Diagram (ERD) represents the database structure of the FarmChain Trace system. It illustrates the entities, attributes, primary keys, foreign keys, and relationships within the PostgreSQL database.'),
  n.p('The system consists of eight main entities: Users, Products, Batches, Custody Transfers, Custody Events, Product Movements, Integrity Checks, and Audit Logs.'),
  n.p('The ERD contains 18 relationships, including 17 one-to-many relationships and one one-to-one relationship. Crow’s Foot notation is used to represent cardinality and optional or mandatory participation.'),
  n.p('The database supports product registration, batch tracking, custody transfer, movement recording, QR-based traceability, and data integrity verification. The hash-linked custody events help maintain a secure and traceable history of agricultural products throughout the supply chain.'),
  n.fig(`${C}/ERD/ERD.png`, 'Entity relationship diagram (Crow’s Foot notation) – 8 entities, 18 relationships', { maxH: 860 }),
  n.note('Embedded at 300 dpi; the vector file docs/CA3/ERD/ERD.svg shows every column at full size.'),
  n.table(['Entity', 'Description'], [
    ['Users', 'Stores user accounts, roles, and account status.'],
    ['Products', 'Stores agricultural product catalogue information.'],
    ['Batches', 'Stores registered product batches and custody information.'],
    ['Custody Transfers', 'Records custody transfer requests and responses.'],
    ['Custody Events', 'Maintains hash-linked product trace history.'],
    ['Product Movements', 'Records product transportation and location.'],
    ['Integrity Checks', 'Stores hash-chain verification results.'],
    ['Audit Logs', 'Records system activities for monitoring.'],
  ], [28, 72], 'Entities'),
  n.table(['#', 'Parent → Child', 'Foreign key', 'Cardinality'], [
    ['1', 'users → products', 'products.farmer_id', '1 : 0..*'],
    ['2', 'products → batches', 'batches.product_id', '1 : 0..*'],
    ['3', 'users → batches', 'batches.farmer_id', '1 : 0..*'],
    ['4', 'users → batches', 'batches.current_custodian_id', '1 : 0..*'],
    ['5', 'batches → custody_transfers', 'custody_transfers.batch_id', '1 : 0..*'],
    ['6', 'users → custody_transfers', 'custody_transfers.from_user_id', '1 : 0..*'],
    ['7', 'users → custody_transfers', 'custody_transfers.to_user_id', '1 : 0..*'],
    ['8', 'batches → custody_events', 'custody_events.batch_id', '1 : 0..*'],
    ['9', 'users → custody_events', 'custody_events.actor_id', '1 : 0..*'],
    ['10', 'users → custody_events', 'custody_events.previous_custodian_id', '0..1 : 0..*'],
    ['11', 'users → custody_events', 'custody_events.new_custodian_id', '0..1 : 0..*'],
    ['12', 'custody_transfers → custody_events', 'custody_events.transfer_id', '0..1 : 0..*'],
    ['13', 'batches → product_movements', 'product_movements.batch_id', '1 : 0..*'],
    ['14', 'custody_events → product_movements', 'product_movements.custody_event_id (UNIQUE)', '1 : 0..1 (one-to-one)'],
    ['15', 'users → product_movements', 'product_movements.recorded_by', '1 : 0..*'],
    ['16', 'batches → integrity_checks', 'integrity_checks.batch_id', '1 : 0..*'],
    ['17', 'users → integrity_checks', 'integrity_checks.checked_by', '0..1 : 0..*'],
    ['18', 'users → audit_logs', 'audit_logs.actor_id', '0..1 : 0..*'],
  ], [6, 34, 40, 20], 'Relationships (18 foreign keys in server/migrations)', { size: 20 }),

  n.h1('Appendix A. Approved Original Diagrams (as submitted)'),
  n.p('The diagrams below are reproduced unchanged from the approved Lab Final report (images extracted from the submitted PDF). They are kept for reference and comparison with the editable versions in Sections 1–4.'),
  n.h2('A.1 Activity Diagrams AD-01 to AD-12'),
  ...adOrig.map((f) => n.fig(`${C}/Activity-Diagrams/approved-original/${f}`, `Approved original – ${f.replace('.png', '').replace(/-/g, ' ').replace(/^AD (\d+)/, 'AD-$1:')}`, { maxH: 640 })),
  n.landscape([
    n.h2('A.2 Sequence Diagrams SD-01 to SD-19'),
    ...sdOrig.map((f) => n.fig(`${C}/Sequence-Diagrams/approved-original/${f}`, `Approved original – ${f.replace('.png', '').replace(/-/g, ' ').replace(/^SD (\d+)/, 'SD-$1:')}`, { maxH: 500 })),
    n.h2('A.3 Class Diagram'),
    n.fig(`${C}/Class-Diagram/approved-original/Class-Diagram.png`, 'Approved original – class diagram', { maxH: 500 }),
    n.h2('A.4 Entity Relationship Diagram'),
    n.fig(`${C}/ERD/approved-original/ERD.png`, 'Approved original – entity relationship diagram', { maxH: 500 }),
  ]),

  n.h1('Appendix B. Revision Notes'),
  n.table(['Change', 'Reason'], [
    ['Activity, sequence and class diagrams and the ERD are provided as editable Mermaid sources with PNG/SVG renders (docs/CA3/…/source).', 'Editable sources were required; the approved diagrams existed only as images.'],
    ['AD-01 to AD-12 redrawn with identical nodes, decisions and flows; originals kept in Appendix A.1.', 'Preserve the approved design while providing editable files.'],
    ['AD-13 “Manage Users and Verify Integrity” added and labelled “Reconstructed — Original diagram unavailable for verification”.', 'CA3 states 13 activity diagrams, but the submitted CA3 and Lab Final contain only 12 (see §1.4).'],
    ['Added the use case mapping table, notation table and a description for every activity diagram.', 'Descriptions were required for each diagram.'],
    ['Sequence diagrams redrawn from server/src with numbered messages and placed on landscape pages; a description added for each.', 'Readability at page size; content cross-checked with the code. Originals in Appendix A.2.'],
    ['Added class responsibility and multiplicity tables and the list of 18 foreign keys.', 'Supports the approved class diagram and ERD text with checkable detail; verified against server/migrations.'],
  ], [58, 42], 'Changes from the approved submission'),
  n.p('The original Assessment 03 PDF is preserved unchanged; this document does not replace it.'),
];

build(meta, body, out).then((r) => console.log('CA3 built', r));
