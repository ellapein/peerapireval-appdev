import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CRITERIA, SCALE } from './peer';

const fmtScore = (n) => (n === null ? '—' : n.toFixed(1));

/**
 * Pure builder for the summary table headers, student rows, and team average footer row.
 * Exported separately so table formatting can be unit-tested independently of PDF rendering.
 */
export function buildSummaryTableData(rows, summary) {
  const head = [
    ['Student', 'Project Role', ...CRITERIA.map((c) => c.label), 'Overall', 'Received'],
  ];

  const body = rows.map((r) => [
    r.member.studentId ? `${r.member.name}\n(${r.member.studentId})` : r.member.name,
    r.member.projectRole,
    ...CRITERIA.map((c) => fmtScore(r.perCriterion[c.id])),
    fmtScore(r.overall),
    String(r.received.length),
  ]);

  const foot = [
    [
      'Team Average',
      `${rows.length} member${rows.length === 1 ? '' : 's'}`,
      ...CRITERIA.map((c) => fmtScore(summary.perCriterion[c.id])),
      fmtScore(summary.overall),
      String(summary.totalEvaluations),
    ],
  ];

  return { head, body, foot };
}

async function loadLogoDataUrl(src) {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 128;
        canvas.height = img.naturalHeight || 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates and downloads a formal A4 landscape PDF summary of a capstone team's evaluation table.
 */
export async function exportTeamSummaryPdf({
  team,
  term,
  adviserName,
  rows,
  summary,
  completion,
  generatedAt = new Date(),
}) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;

  // SorSU Maroon top institutional banner
  doc.setFillColor(129, 5, 4);
  doc.rect(0, 0, pageWidth, 68, 'F');

  const logoDataUrl = await loadLogoDataUrl('/sorsu.png');
  const titleOffsetX = logoDataUrl ? marginX + 46 : marginX;
  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.circle(marginX + 18, 34, 20, 'F');
    doc.addImage(logoDataUrl as string, 'PNG', marginX + 1, 17, 34, 34);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('PeerApirEval — Team Evaluation Summary Report', titleOffsetX, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Sorsogon State University · CICT Bulan Campus · IT Capstone Peer Evaluation', titleOffsetX, 48);

  doc.setFontSize(9);
  doc.text(`Period: ${term}`, pageWidth - marginX, 30, { align: 'right' });
  doc.text(`Generated: ${generatedAt.toLocaleDateString()}`, pageWidth - marginX, 46, { align: 'right' });

  // Team metadata block
  doc.setFillColor(248, 247, 247);
  doc.setDrawColor(229, 220, 222);
  doc.roundedRect(marginX, 84, pageWidth - marginX * 2, 56, 6, 6, 'FD');

  doc.setTextColor(92, 79, 82);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('TEAM & PROJECT', marginX + 14, 101);
  doc.text('ADVISER', marginX + 360, 101);
  doc.text('SUBMISSION PROGRESS', marginX + 575, 101);

  doc.setTextColor(28, 18, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${team.name} (${team.code})`, marginX + 14, 117);
  doc.text(adviserName || 'Capstone Adviser', marginX + 360, 117);
  doc.text(
    `${completion.given} / ${completion.expected} submitted (${completion.percent}%)`,
    marginX + 575,
    117,
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(92, 79, 82);
  const projectLine = doc.splitTextToSize(team.project, 330)[0] ?? team.project;
  doc.text(projectLine, marginX + 14, 131);
  doc.text(`Total evaluations recorded: ${summary.totalEvaluations}`, marginX + 575, 131);

  const { head, body, foot } = buildSummaryTableData(rows, summary);

  autoTable(doc, {
    startY: 156,
    head,
    body,
    foot,
    showFoot: 'lastPage',
    margin: { left: marginX, right: marginX, bottom: 52 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
      textColor: [28, 18, 20],
      lineColor: [229, 220, 222],
      lineWidth: 0.6,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [129, 5, 4],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'right',
    },
    footStyles: {
      fillColor: [243, 239, 240],
      textColor: [28, 18, 20],
      fontStyle: 'bold',
      halign: 'right',
    },
    alternateRowStyles: {
      fillColor: [251, 249, 249],
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 145 },
      1: { halign: 'left', cellWidth: 105 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right', fontStyle: 'bold' },
      9: { halign: 'right' },
    },
    didParseCell: (data) => {
      if ((data.section === 'head' || data.section === 'foot') && data.column.index <= 1) {
        data.cell.styles.halign = 'left';
      }
      if (data.section === 'body' && data.column.index === 8) {
        const raw = Number(data.cell.text[0]);
        if (!Number.isNaN(raw)) {
          if (raw >= 4) data.cell.styles.textColor = [21, 128, 61];
          else if (raw >= 3) data.cell.styles.textColor = [15, 118, 110];
          else data.cell.styles.textColor = [180, 83, 9];
        }
      }
    },
    didDrawPage: (data) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(92, 79, 82);
      const scaleText = `Rating scale: ${SCALE.map((s) => `${s.value} = ${s.label}`).join('  |  ')}`;
      doc.text(scaleText, marginX, pageHeight - 28);
      doc.text(
        `Page ${data.pageNumber} of ${doc.getNumberOfPages()}`,
        pageWidth - marginX,
        pageHeight - 28,
        { align: 'right' },
      );
    },
  });

  const filename = `${team.code}_${term}_evaluation_summary.pdf`;
  doc.save(filename);
  return filename;
}

export function buildGradebookTableData(gradebook) {
  const head = [
    [
      'Student',
      'Project Role',
      'Peer Avg (1-5)',
      'Peer %',
      'Contrib. Index',
      'Team Base %',
      'Integrated %',
      'PH Grade',
      'Status',
    ],
  ];

  const body = gradebook.rows.map((r) => [
    r.member.studentId ? `${r.member.name}\n(${r.member.studentId})` : r.member.name,
    r.member.projectRole,
    r.peerAvg !== null ? r.peerAvg.toFixed(1) : '—',
    r.peerPercent !== null ? `${r.peerPercent.toFixed(1)}%` : '—',
    r.contributionIndex !== null ? `${r.contributionIndex.toFixed(2)}x` : '—',
    `${r.teamGrade.toFixed(1)}%`,
    r.integratedPercent !== null ? `${r.integratedPercent.toFixed(1)}%` : 'Pending',
    r.phGrade ? r.phGrade.grade : '—',
    r.status === 'passed' ? 'Passed' : r.status === 'at-risk' ? 'Below Passing' : 'Pending',
  ]);

  const foot = [
    [
      'Team Mean',
      `${gradebook.stats.ratedCount}/${gradebook.stats.memberCount} rated`,
      gradebook.stats.teamPeerAvg !== null ? gradebook.stats.teamPeerAvg.toFixed(1) : '—',
      gradebook.stats.teamPeerAvg !== null ? `${((gradebook.stats.teamPeerAvg / 5) * 100).toFixed(1)}%` : '—',
      '1.00x',
      `${gradebook.config.teamGrade.toFixed(1)}%`,
      gradebook.stats.averageIntegrated !== null ? `${gradebook.stats.averageIntegrated.toFixed(1)}%` : '—',
      gradebook.stats.averageEquivalent ? gradebook.stats.averageEquivalent.grade : '—',
      `${gradebook.stats.passedCount} passed`,
    ],
  ];

  return { head, body, foot };
}

/**
 * Generates and downloads an A4 landscape PDF capstone gradebook combining team base grade and peer evaluation scores.
 */
export async function exportGradebookPdf({
  team,
  term,
  adviserName,
  gradebook,
  generatedAt = new Date(),
}) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;

  doc.setFillColor(129, 5, 4);
  doc.rect(0, 0, pageWidth, 68, 'F');

  const logoDataUrl = await loadLogoDataUrl('/sorsu.png');
  const titleOffsetX = logoDataUrl ? marginX + 46 : marginX;
  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.circle(marginX + 18, 34, 20, 'F');
    doc.addImage(logoDataUrl as string, 'PNG', marginX + 1, 17, 34, 34);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('PeerApirEval — Integrated Capstone Gradebook', titleOffsetX, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Sorsogon State University · CICT Bulan Campus · IT Capstone Grading Integration', titleOffsetX, 48);

  doc.setFontSize(9);
  doc.text(`Period: ${term}`, pageWidth - marginX, 30, { align: 'right' });
  doc.text(`Generated: ${generatedAt.toLocaleDateString()}`, pageWidth - marginX, 46, { align: 'right' });

  doc.setFillColor(248, 247, 247);
  doc.setDrawColor(229, 220, 222);
  doc.roundedRect(marginX, 84, pageWidth - marginX * 2, 56, 6, 6, 'FD');

  doc.setTextColor(92, 79, 82);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('TEAM & PROJECT', marginX + 14, 101);
  doc.text('GRADING WEIGHTS', marginX + 360, 101);
  doc.text('ADVISER & THRESHOLD', marginX + 575, 101);

  doc.setTextColor(28, 18, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${team.name} (${team.code})`, marginX + 14, 117);
  doc.text(
    `Team ${100 - gradebook.config.peerWeight}% + Peer ${gradebook.config.peerWeight}%`,
    marginX + 360,
    117,
  );
  doc.text(adviserName || 'Capstone Adviser', marginX + 575, 117);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(92, 79, 82);
  const projectLine = doc.splitTextToSize(team.project, 330)[0] ?? team.project;
  doc.text(projectLine, marginX + 14, 131);
  doc.text(`Base Grade: ${gradebook.config.teamGrade.toFixed(1)}%`, marginX + 360, 131);
  doc.text(`Passing Score: ${gradebook.config.passingGrade.toFixed(1)}%`, marginX + 575, 131);

  const { head, body, foot } = buildGradebookTableData(gradebook);

  autoTable(doc, {
    startY: 156,
    head,
    body,
    foot,
    showFoot: 'lastPage',
    margin: { left: marginX, right: marginX, bottom: 52 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
      textColor: [28, 18, 20],
      lineColor: [229, 220, 222],
      lineWidth: 0.6,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [129, 5, 4],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'right',
    },
    footStyles: {
      fillColor: [243, 239, 240],
      textColor: [28, 18, 20],
      fontStyle: 'bold',
      halign: 'right',
    },
    alternateRowStyles: {
      fillColor: [251, 249, 249],
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 145 },
      1: { halign: 'left', cellWidth: 110 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
      7: { halign: 'right', fontStyle: 'bold' },
      8: { halign: 'center' },
    },
    didParseCell: (data) => {
      if ((data.section === 'head' || data.section === 'foot') && data.column.index <= 1) {
        data.cell.styles.halign = 'left';
      }
      if (data.section === 'body' && data.column.index === 8) {
        const val = String(data.cell.text[0] ?? '');
        if (val === 'Passed') data.cell.styles.textColor = [21, 128, 61];
        else if (val === 'Below Passing') data.cell.styles.textColor = [185, 28, 28];
        else data.cell.styles.textColor = [180, 83, 9];
      }
    },
    didDrawPage: (data) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(92, 79, 82);
      doc.text(
        'Formula: Integrated % = Team Base % x (100 - Peer Weight)% + ((Peer Avg / 5) x 100) x Peer Weight%',
        marginX,
        pageHeight - 28,
      );
      doc.text(
        `Page ${data.pageNumber} of ${doc.getNumberOfPages()}`,
        pageWidth - marginX,
        pageHeight - 28,
        { align: 'right' },
      );
    },
  });

  const filename = `${team.code}_${term}_capstone_gradebook.pdf`;
  doc.save(filename);
  return filename;
}
