# PROJECT PROPOSAL — FarmChain Trace

**Farm-to-Table Supply Chain Traceability Platform**

Submitted to **Daffodil International University (DIU)**

| Name   | Student ID | Role               |
|--------|------------|--------------------|
| Tahsin | 2305341391 | Software Developer |
| Joya   | 2305341509 | Software Developer |

- **Project Category:** Web-Based Software Application
- **Domain:** Agricultural Supply Chain Management and Traceability

> Features described as proposed or planned are not represented as completed unless separately verified.
> (Transcribed from the original PDF proposal. This document is the primary source of truth for scope.)

---

## 1. Introduction

Agriculture is one of the most important sectors of the economy. Agricultural products typically pass through several participants, including farmers, distributors, and retailers, before reaching consumers.

Traditional agricultural supply chains often lack reliable digital traceability systems. Consumers may not have sufficient information about product origins, harvesting dates, transportation history, and custody changes.

FarmChain Trace is a web-based agricultural supply chain traceability platform designed to address these challenges. It will provide a centralized digital environment where agricultural product batches can be registered, tracked, and verified throughout the supply chain.

The platform will use QR codes to provide consumers with access to product information and SHA-256 hash-linked custody records to support detection of unauthorized modifications to historical records.

## 2. Problem Statement

Traditional agricultural supply chains face several challenges:

- Lack of transparency regarding agricultural product origins.
- Difficulty verifying harvesting information.
- Fragmented and manually maintained supply chain records.
- Limited visibility into product movement and custody changes.
- Difficulty identifying unauthorized modifications to historical records.
- Limited consumer access to reliable product information.
- Lack of centralized monitoring and accountability.

These problems can reduce consumer confidence and make supply chain management less efficient. A centralized digital traceability platform is therefore proposed to improve transparency, accountability, and information accessibility.

## 3. Proposed Solution

FarmChain Trace will provide a centralized web-based platform for managing agricultural product batches and tracking their movement from farmers to distributors and retailers.

1. **Digital Product Registration:** Farmers will register batches with product names, quantities, units, harvest dates, and origin information.
2. **Role-Based Access Control:** Different user roles will have specific permissions so only authorized participants can perform relevant operations.
3. **Custody Transfer Management:** Product batches will move through the supply chain using authenticated transfer requests accepted by the intended recipient.
4. **QR-Code-Based Traceability:** Retailers will generate QR codes that allow consumers to access product information and supply chain history.
5. **Hash-Linked Custody Records:** SHA-256 cryptographic hashes will link chronological custody events to support integrity verification and tampering detection.
6. **Public Product Verification:** Consumers will access product traceability information without creating an account.
7. **Administrative Monitoring:** Administrators will monitor users, batches, custody records, and system activities.

The platform will use a centralized PostgreSQL database rather than implementing a full decentralized blockchain network.

## 4. Project Objectives

### 4.1 General Objective
To develop a web-based agricultural supply chain traceability platform that improves transparency, accountability, and product information accessibility from farm to table.

### 4.2 Specific Objectives
- Develop a digital agricultural product batch registration system.
- Maintain accurate product origin and harvesting information.
- Implement role-based authentication and authorization.
- Track product custody changes throughout the supply chain.
- Provide secure custody transfer management.
- Generate QR codes for agricultural product traceability.
- Allow consumers to access product information through QR codes.
- Implement SHA-256 hash-linked custody records.
- Verify the integrity of stored supply chain records.
- Provide administrative monitoring capabilities.
- Develop a responsive and user-friendly web application.

## 5. Project Scope

### 5.1 Farmer Module
- Register and log into accounts; access a personalized dashboard.
- Register batches with product details, quantity, unit, harvest date, and origin.
- View registered batches and initiate custody transfers to distributors.

### 5.2 Distributor Module
- Access an authorized dashboard and view incoming transfer requests.
- Accept or reject custody transfer requests.
- View batches under custody, record product movement and location, and transfer batches to retailers.

### 5.3 Retailer Module
- View and receive incoming product batches.
- Manage product availability.
- Generate QR codes for agricultural products and provide traceability information to consumers.

### 5.4 Consumer Module
- Scan product QR codes and access public traceability pages.
- View product names, origins, harvesting information, and chronological supply chain history.
- Check product availability and custody record integrity results.

### 5.5 Administrator Module
- Manage registered user accounts, roles, and account status.
- View registered product batches and monitor custody transfer histories.
- Review system activities and integrity verification results.

Consumers will not require registered accounts to access public traceability information.

## 6. Proposed Technology Stack

| Component          | Technology                |
|--------------------|---------------------------|
| Frontend           | React.js                  |
| UI Framework       | Tailwind CSS              |
| Backend            | Node.js                   |
| Backend Framework  | Express.js                |
| Database           | PostgreSQL                |
| Authentication     | JSON Web Token (JWT)      |
| Password Security  | bcrypt                    |
| Data Integrity     | SHA-256                   |
| QR Code Generation | qrcode                    |
| QR Code Scanning   | html5-qrcode              |
| API Architecture   | RESTful API               |
| Version Control    | Git and GitHub            |
| Project Management | Notion                    |
| Planned Deployment | Vercel, Render or Railway |

## 7. System Architecture

FarmChain Trace will follow a three-tier architecture.

### 7.1 Presentation Layer
The presentation layer will provide user interfaces for farmers, distributors, retailers, administrators, and consumers. React.js and Tailwind CSS will be used to develop responsive and interactive interfaces.

### 7.2 Application Layer
The application layer will handle business logic and communication between the frontend and database. Node.js and Express.js will manage authentication, authorization, batch registration, custody transfers, product availability, QR-related API operations, hash generation, and integrity verification.

### 7.3 Data Layer
PostgreSQL will store user information, agricultural product batches, custody transfer records, chronological custody logs, audit logs, and related system data. The three layers will communicate through RESTful APIs.

## 8. Proposed System Workflow

**Primary supply chain workflow:** Farmer → Distributor → Retailer → Consumer

- **Step 1: Product Registration** — The farmer registers an agricultural product batch by providing the required product information. The system generates a unique batch identifier and records the initial custody event.
- **Step 2: Transfer Request** — The farmer initiates a custody transfer request to an authorized distributor. The transfer remains pending until the intended recipient accepts or rejects it.
- **Step 3: Distributor Acceptance** — After accepting the transfer, the distributor becomes the current custodian. The system records the custody event and updates the hash chain.
- **Step 4: Retailer Transfer** — The distributor initiates another transfer request to an authorized retailer. After acceptance, the retailer becomes the current custodian.
- **Step 5: QR Code Generation** — The retailer generates a QR code associated with the product batch's public traceability identifier.
- **Step 6: Consumer Verification** — Consumers scan the QR code and access the public traceability page, which displays available product information, custody history, and integrity verification results.

## 9. Data Integrity and Security Mechanism

FarmChain Trace will use SHA-256 hash-linked custody records to support the detection of unauthorized modifications.

Each custody event will contain relevant information, including batch identifier, sequence number, event type, actor identifier, previous and new custodian, transfer identifier, event data, event timestamp, and previous event hash.

A cryptographic hash will be generated for each event. The hash of the previous event will be included in the next event, creating a chronological hash chain.

During verification, the system will:

1. Retrieve custody events in chronological order.
2. Check event sequence numbers.
3. Validate previous hash references.
4. Recalculate each event hash.
5. Compare calculated hashes with stored hashes.
6. Verify the final batch hash and event count.

**Important limitation:** Hash-linked records support tampering detection but do not independently guarantee physical product authenticity or the accuracy of information originally entered into the system.

## 10. Development Methodology

The project will follow an iterative software development approach.

- **Phase 1: Requirement Analysis** — Identify system problems and objectives; identify user roles and responsibilities; define functional and non-functional requirements; determine project scope and constraints.
- **Phase 2: System Analysis and Design** — Prepare the SRS; design system architecture and use-case diagrams; design the database and ER diagram; prepare DFDs, API structures, and interfaces.
- **Phase 3: Database Development** — Create the PostgreSQL database and tables; establish primary and foreign key relationships; implement database constraints and migration scripts.
- **Phase 4: Backend Development** — Implement user registration, login, JWT authentication, and role-based authorization; develop batch registration and custody transfer operations; develop hash generation, verification services, and public traceability APIs.
- **Phase 5: Frontend Development** — Develop the application interface and role-specific dashboards; implement registration, login, product management, and custody transfer interfaces; implement QR code generation, scanning, and public traceability pages.
- **Phase 6: System Integration** — Integrate frontend and backend; connect the application to PostgreSQL; integrate QR functionality and verify system communication.
- **Phase 7: Testing and Validation** — Perform unit, integration, functional, and security testing; test custody transfer workflows and hash-chain integrity verification; identify and resolve software defects.
- **Phase 8: Deployment and Documentation** — Configure production environments and database; deploy the frontend and backend; prepare technical documentation and complete final testing.

## 11. Functional Requirements

| ID     | Functional Requirement                   |
|--------|------------------------------------------|
| FR-001 | User registration                        |
| FR-002 | User authentication                      |
| FR-003 | Role-based authorization                 |
| FR-004 | Farmer product batch registration        |
| FR-005 | Product batch information management     |
| FR-006 | Custody transfer request creation        |
| FR-007 | Transfer acceptance and rejection        |
| FR-008 | Current custodian management             |
| FR-009 | Product movement information management  |
| FR-010 | Product availability management          |
| FR-011 | QR code generation                       |
| FR-012 | QR code scanning                         |
| FR-013 | Public product traceability              |
| FR-014 | Chronological custody history            |
| FR-015 | SHA-256 hash generation                  |
| FR-016 | Custody chain integrity verification     |
| FR-017 | Administrative user management           |
| FR-018 | System activity monitoring               |

## 12. Non-Functional Requirements

### 12.1 Security
- Passwords will be stored using secure password hashing.
- Authentication will use signed JWT tokens.
- Protected operations will enforce role-based permissions.
- Database operations will use parameterized queries.
- Sensitive configuration information will be protected.

### 12.2 Performance
- API endpoints should respond efficiently.
- Product traceability information should load within an acceptable time.
- Hash verification should support the expected project workload.

### 12.3 Usability
- Interfaces should be simple and user-friendly.
- Navigation should be consistent across dashboards.
- Product information should be presented clearly.
- The public traceability interface should be accessible to non-technical users.

### 12.4 Reliability
- Database transactions should preserve data consistency.
- Failed custody transfers should not create partial updates.
- Historical custody records should remain consistent.

### 12.5 Scalability
- The architecture should support future feature expansion.
- Database structures should support additional product batches and custody events.

### 12.6 Compatibility
- The web application should support commonly used modern browsers.
- The interface should be responsive across desktop and mobile devices.

## 13. Expected Outcomes

1. A functional web-based agricultural traceability platform.
2. Secure user registration and authentication.
3. Role-specific dashboards for supply chain participants.
4. Digital agricultural product batch registration.
5. Chronological custody transfer records.
6. QR-code-based public product traceability.
7. SHA-256 hash-linked custody history.
8. Product custody integrity verification.
9. Administrative monitoring capabilities.
10. Complete technical and project documentation.
11. A publicly accessible deployed web application.

## 14. Project Limitations

- The platform will use a centralized database rather than a decentralized blockchain network.
- The system will depend on the accuracy of information entered by authorized users.
- Hash verification can identify inconsistencies but cannot independently prove physical product authenticity.
- Automated GPS tracking and IoT sensor integration will not be included.
- Machine learning-based anomaly detection will not be included.
- Online payment processing will not be supported.
- Dedicated native mobile applications and multilingual support will not be included in the initial version.

## 15. Future Improvements

- Full blockchain integration.
- IoT-based agricultural product monitoring.
- GPS-based transportation tracking.
- Temperature and humidity monitoring.
- AI-based anomaly detection.
- Advanced analytics and reporting.
- Multilingual user interfaces.
- Dedicated Android and iOS applications.
- Integration with agricultural certification systems.

## 16. Conclusion

FarmChain Trace aims to develop a centralized digital platform that improves agricultural supply chain traceability from farmers to consumers. By combining role-based access control, digital batch registration, custody transfer management, QR-code-based public traceability, and SHA-256 hash-linked records, the platform will provide a structured approach to agricultural product tracking.

## 17–18. Team and Institution

Daffodil International University (DIU) — Development Approach: Iterative Software Development — Primary Objective: Farm-to-Table Product Traceability.
