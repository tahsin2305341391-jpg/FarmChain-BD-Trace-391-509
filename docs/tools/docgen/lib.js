// Shared builder for the FarmChain Trace academic documents (docx 9.x).
// Content is written as a list of nodes; build() turns it into a .docx with an
// assessment cover page, table of contents, captions, header/footer and page numbers.
const fs = require('fs');
const path = require('path');
const D = require('docx');

const FONT = 'Times New Roman';
const A4 = { width: 11906, height: 16838 };
const MARGIN = 1134; // 0.79 in
const PORTRAIT_W = A4.width - 2 * MARGIN; // DXA
const LANDSCAPE_W = A4.height - 2 * MARGIN;
const DXA_PER_PX = 15; // 96 dpi
const BORDER = { style: D.BorderStyle.SINGLE, size: 4, color: '808080' };
const BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER, insideHorizontal: BORDER, insideVertical: BORDER };
const HEAD_FILL = 'DCE6F1';
const LABEL_FILL = 'EEF3F8';

// ---------- inline text: **bold**, *italic*, `code`
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let last = 0; let m;
  const s = String(text);
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(new D.TextRun({ text: s.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new D.TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else if (t.startsWith('`')) out.push(new D.TextRun({ text: t.slice(1, -1), font: 'Liberation Mono', size: (base.size || 24) - 3, ...{ ...base, font: 'Liberation Mono' } }));
    else out.push(new D.TextRun({ text: t.slice(1, -1), italics: true, ...base }));
    last = m.index + t.length;
  }
  if (last < s.length) out.push(new D.TextRun({ text: s.slice(last), ...base }));
  return out;
}

const P = (text, opts = {}) => new D.Paragraph({ children: runs(text, opts.run), spacing: { after: 120, line: 276 }, alignment: opts.align || D.AlignmentType.JUSTIFIED, ...opts.para });

let listCounter = 0;
function bullets(items, level = 0) {
  return items.flatMap((it) => (Array.isArray(it)
    ? bullets(it, level + 1)
    : [new D.Paragraph({ children: runs(it), numbering: { reference: 'bullets', level }, spacing: { after: 60, line: 264 } })]));
}
function steps(items) {
  const instance = ++listCounter;
  return items.map((it) => new D.Paragraph({ children: runs(it), numbering: { reference: 'steps', level: 0, instance }, spacing: { after: 60, line: 264 } }));
}

// ---------- cell content: string | {bullets:[]} | {steps:[]} | array of strings (one paragraph each)
function cellParas(v, opt = {}) {
  const base = { size: opt.size || 21, bold: opt.bold };
  const mk = (t, extra = {}) => new D.Paragraph({ children: runs(t, base), spacing: { after: 40, line: 252 }, ...extra });
  if (v == null) return [mk('—')];
  if (v === '') return [new D.Paragraph({ children: [], spacing: { after: 40 } })];
  if (typeof v === 'string' || typeof v === 'number') return String(v).split('\n').map((t) => mk(t));
  if (Array.isArray(v)) return v.map((t) => mk(t));
  if (v.bullets) return v.bullets.map((t) => mk(t, { numbering: { reference: 'cellbullets', level: 0 } }));
  if (v.steps) { const instance = ++listCounter; return v.steps.map((t) => mk(t, { numbering: { reference: 'cellsteps', level: 0, instance } })); }
  return [mk(String(v))];
}
function cell(v, width, opt = {}) {
  return new D.TableCell({
    children: cellParas(v, opt),
    width: { size: width, type: D.WidthType.DXA },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: opt.fill ? { type: D.ShadingType.CLEAR, color: 'auto', fill: opt.fill } : undefined,
    verticalAlign: D.VerticalAlign.TOP,
    columnSpan: opt.span,
  });
}

class Ctx {
  constructor() { this.fig = 0; this.tab = 0; this.chapter = null; }
}

// ---------- node types
const h = (level, text) => ({ t: 'h', level, text });
const node = {
  h1: (t) => h(1, t), h2: (t) => h(2, t), h3: (t) => h(3, t),
  p: (t, o) => ({ t: 'p', text: t, o }),
  note: (t) => ({ t: 'note', text: t }),
  bullets: (items) => ({ t: 'bullets', items }),
  steps: (items) => ({ t: 'steps', items }),
  table: (headers, rows, widths, caption, o = {}) => ({ t: 'table', headers, rows, widths, caption, o }),
  kv: (rows, caption, o = {}) => ({ t: 'kv', rows, caption, o }),
  fig: (file, caption, o = {}) => ({ t: 'fig', file, caption, o }),
  pageBreak: () => ({ t: 'pb' }),
  landscape: (children) => ({ t: 'landscape', children }),
};

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(12) !== 0x49484452) throw new Error(`not a PNG: ${file}`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b };
}

function render(nodes, ctx, landscape) {
  const W = landscape ? LANDSCAPE_W : PORTRAIT_W;
  const maxHpx = landscape ? 520 : 780;
  const out = [];
  for (const n of nodes) {
    switch (n.t) {
      case 'h': {
        const lvl = [null, D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3][n.level];
        out.push(new D.Paragraph({ heading: lvl, children: [new D.TextRun({ text: n.text })], pageBreakBefore: n.level === 1 && !n.noBreak && (ctx.breakH1 || /^Appendix/.test(n.text)) }));
        break;
      }
      case 'p': out.push(P(n.text, n.o)); break;
      case 'note': out.push(new D.Paragraph({
        children: runs(n.text, { size: 21, italics: false }),
        border: { left: { style: D.BorderStyle.SINGLE, size: 18, color: '2E75B6', space: 8 } },
        shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: 'F2F6FB' },
        spacing: { before: 60, after: 160, line: 264 }, indent: { left: 200, right: 120 },
      })); break;
      case 'bullets': out.push(...bullets(n.items)); break;
      case 'steps': out.push(...steps(n.items)); break;
      case 'pb': out.push(new D.Paragraph({ children: [new D.PageBreak()] })); break;
      case 'table': case 'kv': {
        if (n.caption) {
          ctx.tab += 1;
          out.push(new D.Paragraph({ children: runs(`Table ${ctx.tab}: ${n.caption}`, { bold: true, size: 21 }), alignment: D.AlignmentType.CENTER, spacing: { before: 160, after: 80 }, keepNext: true }));
        }
        let widths; let rows;
        if (n.t === 'kv') {
          const lw = Math.round(W * (n.o.labelRatio || 0.24));
          widths = [lw, W - lw];
          rows = n.rows.map(([k, v]) => new D.TableRow({ cantSplit: false, children: [cell(k, widths[0], { bold: true, fill: LABEL_FILL }), cell(v, widths[1])] }));
          if (n.o.title) rows.unshift(new D.TableRow({ tableHeader: true, children: [cell(n.o.title, W, { bold: true, fill: HEAD_FILL, span: 2, size: 22 })] }));
        } else {
          const tot = n.widths.reduce((a, b) => a + b, 0);
          widths = n.widths.map((x) => Math.floor((x / tot) * W));
          widths[widths.length - 1] += W - widths.reduce((a, b) => a + b, 0);
          rows = [new D.TableRow({ tableHeader: true, children: n.headers.map((hd, i) => cell(hd, widths[i], { bold: true, fill: HEAD_FILL, size: n.o.size })) })];
          rows.push(...n.rows.map((r) => new D.TableRow({ children: r.map((v, i) => cell(v, widths[i], { size: n.o.size })) })));
        }
        out.push(new D.Table({ width: { size: W, type: D.WidthType.DXA }, columnWidths: widths, rows, borders: BORDERS }));
        out.push(new D.Paragraph({ children: [], spacing: { after: 120 } }));
        break;
      }
      case 'fig': {
        const { w, h: hh, data } = pngSize(n.file);
        let wpx = (n.o.widthRatio || 1) * (W / DXA_PER_PX);
        let hpx = (wpx * hh) / w;
        const mh = n.o.maxH || maxHpx;
        if (hpx > mh) { hpx = mh; wpx = (hpx * w) / hh; }
        ctx.fig += 1;
        out.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: [new D.ImageRun({ type: 'png', data, transformation: { width: Math.round(wpx), height: Math.round(hpx) }, altText: { title: n.caption, description: n.caption, name: path.basename(n.file) } })] }));
        out.push(new D.Paragraph({ children: runs(`Figure ${ctx.fig}: ${n.caption}`, { italics: true, size: 21 }), alignment: D.AlignmentType.CENTER, spacing: { after: 200 } }));
        break;
      }
      default: throw new Error(`unknown node ${n.t}`);
    }
  }
  return out;
}

// ---------- cover in the format of the submitted assessment covers
function cover(meta) {
  const c = (t, w, o = {}) => cell(t, w, { size: 22, ...o });
  const rub = meta.rubric; // [[criterion, marks], ...]
  const W = PORTRAIT_W;
  const cw = [Math.round(W * 0.29), Math.round(W * 0.145), Math.round(W * 0.13), Math.round(W * 0.13), Math.round(W * 0.13)];
  cw.push(W - cw.reduce((a, b) => a + b, 0));
  const rubric = new D.Table({
    width: { size: W, type: D.WidthType.DXA }, columnWidths: cw, borders: BORDERS,
    rows: [
      new D.TableRow({ children: [c('Only for course Teacher', cw[0], { bold: true, fill: HEAD_FILL }), c('Needs Improvement', cw[1], { fill: HEAD_FILL }), c('Developing', cw[2], { fill: HEAD_FILL }), c('Sufficient', cw[3], { fill: HEAD_FILL }), c('Above Average', cw[4], { fill: HEAD_FILL }), c('Total Mark', cw[5], { fill: HEAD_FILL, bold: true })] }),
      new D.TableRow({ children: [c('Allocate mark & Percentage', cw[0], { bold: true }), c('25%', cw[1]), c('50%', cw[2]), c('75%', cw[3]), c('100%', cw[4]), c(String(meta.total), cw[5], { bold: true })] }),
      ...rub.map(([k, v]) => new D.TableRow({ children: [c(k, cw[0]), c('', cw[1]), c('', cw[2]), c('', cw[3]), c('', cw[4]), c(String(v), cw[5])] })),
      new D.TableRow({ children: [c('Total obtained mark', cw[0], { bold: true, span: 5 }), c('', cw[5])] }),
      new D.TableRow({ children: [c('Comments', cw[0], { bold: true }), c('', W - cw[0], { span: 5 })] }),
    ],
  });
  const line = (k, v) => new D.Paragraph({ spacing: { after: 60 }, children: [new D.TextRun({ text: `${k}: `, bold: true, size: 24 }), new D.TextRun({ text: v, size: 24 })] });
  const gw = [Math.round(W * 0.35), W - Math.round(W * 0.35)];
  const group = new D.Table({
    width: { size: W, type: D.WidthType.DXA }, columnWidths: gw, borders: BORDERS,
    rows: [
      new D.TableRow({ children: [c('Student ID', gw[0], { bold: true, fill: HEAD_FILL }), c('Student Name', gw[1], { bold: true, fill: HEAD_FILL })] }),
      new D.TableRow({ children: [c('232-35-391', gw[0]), c('Taskin Tanisha Tahsin', gw[1])] }),
      new D.TableRow({ children: [c('232-35-509', gw[0]), c('Tasmim Jewel Joya', gw[1])] }),
    ],
  });
  return [
    new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 60 }, children: [new D.TextRun({ text: 'Daffodil International University', bold: true, size: 30 })] }),
    new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 240 }, children: [new D.TextRun({ text: 'Department of Software Engineering', size: 24 })] }),
    new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 200 }, children: [new D.TextRun({ text: meta.assessment, bold: true, size: 36 })] }),
    rubric,
    new D.Paragraph({ spacing: { after: 200 }, children: [] }),
    line('Semester', 'Fall 2026'),
    line('Submission Date', '09/12/2026'),
    new D.Paragraph({ spacing: { after: 60 }, children: [new D.TextRun({ text: 'Course Code: ', bold: true, size: 24 }), new D.TextRun({ text: 'SE 331', size: 24 }), new D.TextRun({ text: '        Section: ', bold: true, size: 24 }), new D.TextRun({ text: 'C1', size: 24 })] }),
    line('Course Name', 'Software Engineering Design Capstone Project'),
    line('Course Teacher Name', 'Md. Shohel Arman'),
    line('Designation', 'Assistant Professor'),
    new D.Paragraph({ spacing: { before: 120, after: 80 }, children: [new D.TextRun({ text: 'Group Member Details:', bold: true, size: 24 })] }),
    group,
    new D.Paragraph({ spacing: { before: 360, after: 60 }, alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: meta.docTitle, bold: true, size: 32, color: '1F3864' })] }),
    new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 60 }, children: [new D.TextRun({ text: 'FarmChain Trace – Farm-to-Table Agricultural Supply Chain Traceability Platform', size: 24, italics: true })] }),
    new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: meta.revision, size: 20, color: '595959' })] }),
  ];
}

function build(meta, nodes, outFile) {
  listCounter = 0;
  const ctx = new Ctx();
  ctx.breakH1 = meta.breakH1 !== false;
  // split into portrait/landscape runs
  const groups = [];
  let cur = { landscape: false, nodes: [] };
  for (const n of nodes) {
    if (n.t === 'landscape') { groups.push(cur); groups.push({ landscape: true, nodes: n.children }); cur = { landscape: false, nodes: [] }; } else cur.nodes.push(n);
  }
  groups.push(cur);
  const header = new D.Header({ children: [new D.Paragraph({ alignment: D.AlignmentType.RIGHT, border: { bottom: { style: D.BorderStyle.SINGLE, size: 4, color: 'A6A6A6', space: 4 } }, children: [new D.TextRun({ text: `FarmChain Trace · ${meta.shortTitle}`, size: 18, color: '595959' })] })] });
  const footer = new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: 'Page ', size: 18, color: '595959' }), new D.TextRun({ children: [D.PageNumber.CURRENT], size: 18, color: '595959' }), new D.TextRun({ text: ' of ', size: 18, color: '595959' }), new D.TextRun({ children: [D.PageNumber.TOTAL_PAGES], size: 18, color: '595959' })] })] });
  const empty = { default: new D.Header({ children: [new D.Paragraph('')] }) };
  const emptyF = { default: new D.Footer({ children: [new D.Paragraph('')] }) };
  const page = (land) => ({ size: { width: A4.width, height: A4.height, orientation: land ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN, header: 500, footer: 500 } });
  const sections = [
    { properties: { page: page(false) }, headers: empty, footers: emptyF, children: cover(meta) },
    { properties: { page: page(false), type: D.SectionType.NEXT_PAGE }, headers: { default: header }, footers: { default: footer }, children: [
      new D.Paragraph({ children: [new D.TextRun({ text: 'Table of Contents', bold: true, size: 32, color: '1F3864' })], spacing: { after: 200 } }),
      new D.TableOfContents('Table of Contents', { hyperlink: true, headingStyleRange: '1-3' }),
    ] },
  ];
  groups.forEach((g, i) => {
    if (!g.nodes.length) return;
    if (g.nodes[0] && g.nodes[0].t === 'h') g.nodes[0].noBreak = true;
    const kids = render(g.nodes, ctx, g.landscape);
    // first heading of first content section should not add an extra page (section already starts a new page)
    sections.push({ properties: { page: page(g.landscape), type: D.SectionType.NEXT_PAGE }, headers: { default: header }, footers: { default: footer }, children: kids });
  });
  const doc = new D.Document({
    creator: 'FarmChain Trace team', title: meta.docTitle, description: meta.revision,
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: FONT, size: 24 } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true, color: '1F3864' }, paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: '1F3864' }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 24, bold: true, color: '2E5597' }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } },
      ],
    },
    numbering: { config: [
      { reference: 'bullets', levels: [0, 1, 2].map((l) => ({ level: l, format: D.LevelFormat.BULLET, text: ['•', '–', '▪'][l], alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 540 + l * 360, hanging: 270 } } } })) },
      { reference: 'steps', levels: [{ level: 0, format: D.LevelFormat.DECIMAL, text: '%1.', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] },
      { reference: 'cellbullets', levels: [{ level: 0, format: D.LevelFormat.BULLET, text: '•', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 260, hanging: 200 } } } }] },
      { reference: 'cellsteps', levels: [{ level: 0, format: D.LevelFormat.DECIMAL, text: '%1.', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 260 } } } }] },
    ] },
    sections,
  });
  return D.Packer.toBuffer(doc).then((buf) => { fs.mkdirSync(path.dirname(outFile), { recursive: true }); fs.writeFileSync(outFile, buf); return { figures: ctx.fig, tables: ctx.tab }; });
}

module.exports = { build, node, PORTRAIT_W };
