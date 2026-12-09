# Contributing to FarmChain Trace

This file records **who did what, based on verified Git commit history**. It also sets the workflow the team uses.
No contribution percentages are given. Commit counts measure how many commits each person made, not how much
effort went into them.

## 1. Team

| Member | Student ID | GitHub account | Responsibility area |
|---|---|---|---|
| Taskin Tanisha Tahsin | 232-35-391 | [`tahsin2305341391-jpg`](https://github.com/tahsin2305341391-jpg) | Backend, security, database integration, SHA-256 hash-chain, testing, deployment |
| Tasmim Jewel Joya | 232-35-509 | [`joya2305341509-lab`](https://github.com/joya2305341509-lab) | Frontend, initial database schema, SRS, project proposal and testing documentation |

The two areas are kept separate below. Work is credited only to the member whose Git account authored the commit.

## 2. Verified commit history

Counts were taken from `git log` on 9 December 2026, grouped by author account.

| Repository | Period | Taskin | Joya | AI-assisted (`Claude`) |
|---|---|---|---|---|
| [FarmChain-Trace](https://github.com/tahsin2305341391-jpg/FarmChain-Trace) (first repository, branch `develop`) | 28 Nov – 1 Dec 2026 | 20 | 10 | 0 |
| [FarmChain-BD-Trace-391-509](https://github.com/tahsin2305341391-jpg/FarmChain-BD-Trace-391-509) (this repository) | 3 – 9 Dec 2026 | 23 | 17 | see §2.3 |

AI-assisted commits were made during a working session at the team's request. They are listed in §2.3 and are not
counted as either member's work.

### 2.1 Taskin Tanisha Tahsin: backend, security, database integration, hash-chain, testing, deployment

**First repository**
- c2f6da2 repository initialisation
- 30e53bd folder structure; 4b04a08 .gitignore; 8e6c3dc README overview; 5d06f29 development journal
- 4224c38 Notion workspace link
- SRS:
  - 945c132 introduction and product overview
  - 7ff6380 and abc2a3e functional requirements
  - ad21244 external interface requirements
  - d5421ae business rules and system constraints
  - 67c39b2 completion and traceability matrix
- Progress-record commits: 7eb9749, 3bff967, 8a48364, 80cd3d5, aa81c31, 05e7b4b, 73a215b
- 96ed739 complete backend implementation

**This repository**

| Area | Commits |
|---|---|
| Backend services and security | 3bb670f core backend services and security; e4a1823 user/product/dashboard services; 9812a76 repositories and utilities; d7701f4 public traceability services; 5389f3b dependencies and scripts |
| Database integration | 9305d39 migrations and admin setup; a019e21 seeding and hash-chain integrity (tamper) demo; b5aec69 database/server environment |
| Security hardening | 92ea865 authentication timing protection; a76950d pagination input validation |
| Testing | d3b134c service and API tests; e4e5279 end-to-end verification; 3ac91e4 format/pagination; e97f41c middleware/error handling; 631b8e7 rate limiting; 0c8c011 API security |
| Deployment | f4c94dd production deployment (`render.yaml`, `vercel.json`); 7541d8e environment examples |
| Documentation | 68c24c8 Git configuration; 3f5de77 architecture and API docs; 768c8dd security audit and deployment docs; 1aca0df README and progress |
| Other | 89be327 project update (5 Dec). This also reverted 92ea865, a76950d and 95a7215; restored in 1fe4566. |

### 2.2 Tasmim Jewel Joya: frontend, database schema, documentation

**First repository**
- 04033fd project proposal; 6f0ee33 team responsibilities and contribution guidelines
- SRS:
  - df50da9 user classes and operating environment
  - 41c42c1 non-functional requirements
  - e537ff5 data requirements, logical data model and security requirements
  - e0aa84d assumptions, dependencies and design references
- Progress-record commits: c5c3b45, 4988cf5, caeb0d7, 00728cc

**This repository**

| Area | Commits |
|---|---|
| Database schema | c2340c6 initial database schema; 1dc7656 database design documentation |
| Frontend | b25a97c components and layouts; dfbe539 dashboard and management pages; dad1a9e farmer product/batch interfaces; 46c9bea distributor workflow; 4809785 administrator interfaces; 15a5ec4 public verification pages; 1046b11 API integration and protected routing; d0f0e34 app shell and styling; 4b74a74 frontend build configuration; e957f08 photography and credits |
| Frontend fix | 95a7215 prevent duplicate batch form submissions |
| Documentation | 360eed5 project proposal; b17049b SRS; 28049ac system testing procedures; cfa3501 frontend design and interface improvements |

### 2.3 AI-assisted commits (not credited to either member)

| Commit | Date | Purpose |
|---|---|---|
| 1fe4566 | 8 Dec | Restored the pagination, auth-timing and batch-form fixes undone by 89be327 |
| bfb69a4 | 8 Dec | Editable UML/DFD sources, rendered diagrams, executed test evidence |
| f718dc5 | 8 Dec | CA1 Project Proposal (DOCX + PDF) |
| bee9948 | 8 Dec | CA2 SRS and use case descriptions (DOCX + PDF) |
| 087fe2f | 8 Dec | CA3 System Design (DOCX + PDF) and document generator |
| 163e7f2 | 9 Dec | Lab Report / Lab Final audit; AD-13 labelled reconstructed |
| 376a96c | 9 Dec | JOURNAL.md, CONTRIBUTING.md, README update; CA1 commit-count fix |
| 3307b73 | 9 Dec | Final repository checklist; deployment status; Notion links |

Any later documentation-only commit authored as `Claude` is also AI-assisted.

### 2.4 Planned versus actual distribution

The first repository's guidelines (6f0ee33, 29 Nov) planned a different split. For example, they assigned the
hash-chain and testing to Joya and the frontend integration to Taskin. **The commit history above shows what each
member actually delivered**, and this file follows it.

## 3. How to reproduce these numbers

```bash
git log --format='%an' | sort | uniq -c
git log --reverse --date=format:'%Y-%m-%d %H:%M' --format='%h %ad %an %s'
```

## 4. Workflow

1. Check your Git identity: `git config user.name` / `user.email` must match your own GitHub account.
2. Pull the latest `main` before starting.
3. Stay inside your responsibility area. Agree on anything that crosses areas (e.g. API contract changes) first.
4. Run checks before committing:
   - Server: `cd server && npm test` (needs `.env.test`).
   - Client: `cd client && npm run build`.
5. Commit with a Conventional Commit message: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `security:`.
   Make one logical change per commit.
6. Push, then add a dated entry to `JOURNAL.md` and the same entry to the Notion daily journal tracker.
7. Never commit `.env` files, database dumps, passwords, JWT secrets or deployment tokens.
8. Never rewrite published history (`git push --force` on `main`).
   - If a commit breaks something, fix it with a new commit.
   - Before committing a bulk update, check that it does not revert newer fixes (see 89be327).

## 5. Accuracy rules for project records

- The AI traceability pipeline is **proposed future work** and must be labelled that way.
- The system uses SHA-256 hash-linked records in a centralised PostgreSQL database. Do **not** describe it as
  blockchain-based.
- Do not record activities without evidence (a commit, file, test log or Notion entry), and do not invent
  contribution percentages.
