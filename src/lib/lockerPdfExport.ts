import { LockerCabinet, LockerSlot, LockerZone } from '../types/inventory';

const PAGE_W_MM = 210; // A4 Portrait width
const PAGE_H_MM = 297; // A4 Portrait height
const PX_PER_MM = 10; // 2100 x 2970 high-DPI canvas per A4 portrait page
const CANVAS_W = PAGE_W_MM * PX_PER_MM; // 2100
const CANVAS_H = PAGE_H_MM * PX_PER_MM; // 2970

const MARGIN_X = 70; // 7mm
const MARGIN_TOP = 54; // 5.4mm
const HEADER_H = 164;
const FOOTER_H = 50;
const CONTENT_W = CANVAS_W - MARGIN_X * 2; // 1960
const CONTENT_TOP = MARGIN_TOP + HEADER_H + 16; // 234
const CONTENT_BOTTOM = CANVAS_H - FOOTER_H - 14; // 2906
const CONTENT_H = CONTENT_BOTTOM - CONTENT_TOP; // 2672

const CABINETS_PER_ROW = 2;
const COL_GAP = 22;
const ROW_GAP = 14;

const CAB_HEADER_H = 64;
const GRID_PAD_X = 10;
const GRID_PAD_Y = 8;
const TARGET_CELL_H = 70; // Compact slot height (~2/3 of previous 104px)

const FONT_SANS = '"Inter", "Segoe UI", "Roboto", Arial, sans-serif';
const FONT_MONO = '"JetBrains Mono", "Consolas", "Courier New", monospace';

function removeAccentsForSlug(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatDateTimeNowVN(): { display: string; fileDate: string } {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return {
    display: `${dd}/${mm}/${yyyy} ${hh}:${min}`,
    fileDate: `${yyyy}-${mm}-${dd}`,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitTextSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 0 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed ? `${trimmed}…` : '';
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          const remaining = [word, ...words.slice(i + 1)].join(' ');
          const last = lines[maxLines - 1];
          if (remaining) {
            lines[maxLines - 1] = fitTextSingleLine(ctx, `${last}…`, maxWidth);
          }
          return lines;
        }
        current = word;
        if (ctx.measureText(current).width > maxWidth) {
          current = fitTextSingleLine(ctx, current, maxWidth);
        }
      } else {
        lines.push(fitTextSingleLine(ctx, word, maxWidth));
        if (lines.length === maxLines) return lines;
        current = '';
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(fitTextSingleLine(ctx, current, maxWidth));
  }
  return lines;
}

function tryWrapTextExact(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] | null {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (ctx.measureText(word).width > maxWidth) {
      return null;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) return null;
      }
      current = word;
    }
  }

  if (current) {
    if (lines.length >= maxLines) return null;
    lines.push(current);
  }
  return lines;
}

interface PlannedRow {
  cabinets: LockerCabinet[];
  height: number;
}

interface PdfPagePlan {
  zone: LockerZone;
  zoneStats: {
    cabinetCount: number;
    totalSlots: number;
    occupied: number;
    empty: number;
    maintenance: number;
  };
  rows: PlannedRow[];
}

function computeRowHeight(pair: LockerCabinet[]): number {
  const maxSlotRows = Math.max(1, ...pair.map((c) => c.rowsCount));
  const gapY = maxSlotRows >= 6 ? 4 : 5;
  const ideal = CAB_HEADER_H + GRID_PAD_Y * 2 + maxSlotRows * TARGET_CELL_H + (maxSlotRows - 1) * gapY;
  return Math.min(CONTENT_H, ideal);
}

function buildPagePlans(
  zones: LockerZone[],
  allCabinets: LockerCabinet[],
  allSlots: LockerSlot[]
): PdfPagePlan[] {
  const plans: PdfPagePlan[] = [];

  for (const zone of zones) {
    const zoneCabinets = allCabinets
      .filter((c) => c.zoneId === zone.id)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'));

    const zoneSlots = allSlots.filter((s) => s.zoneId === zone.id);
    const zoneStats = {
      cabinetCount: zoneCabinets.length,
      totalSlots: zoneSlots.length,
      occupied: zoneSlots.filter((s) => s.status === 'OCCUPIED').length,
      empty: zoneSlots.filter((s) => s.status === 'EMPTY').length,
      maintenance: zoneSlots.filter((s) => s.status === 'MAINTENANCE').length,
    };

    if (zoneCabinets.length === 0) {
      plans.push({ zone, zoneStats, rows: [] });
      continue;
    }

    const allRows: PlannedRow[] = [];
    for (let i = 0; i < zoneCabinets.length; i += CABINETS_PER_ROW) {
      const pair = zoneCabinets.slice(i, i + CABINETS_PER_ROW);
      allRows.push({
        cabinets: pair,
        height: computeRowHeight(pair),
      });
    }

    // Greedily pack rows onto A4 Portrait pages by vertical height budget
    let currentRows: PlannedRow[] = [];
    let usedHeight = 0;

    for (const row of allRows) {
      const nextHeight = currentRows.length === 0 ? row.height : usedHeight + ROW_GAP + row.height;
      if (currentRows.length > 0 && nextHeight > CONTENT_H) {
        plans.push({ zone, zoneStats, rows: currentRows });
        currentRows = [row];
        usedHeight = row.height;
      } else {
        currentRows.push(row);
        usedHeight = nextHeight;
      }
    }

    if (currentRows.length > 0) {
      plans.push({ zone, zoneStats, rows: currentRows });
    }
  }

  return plans;
}

function drawLegendItem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: string,
  border: string,
  label: string
): number {
  drawRoundedRect(ctx, x, y, 22, 22, 4);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.font = `600 21px ${FONT_SANS}`;
  ctx.fillStyle = '#334155';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 30, y + 11);
  return x + 30 + ctx.measureText(label).width + 30;
}

function drawCabinetCard(
  ctx: CanvasRenderingContext2D,
  cabinet: LockerCabinet,
  cabSlots: LockerSlot[],
  x: number,
  y: number,
  w: number,
  h: number
) {
  const occupiedCount = cabSlots.filter((s) => s.status === 'OCCUPIED').length;
  const emptyCount = cabSlots.filter((s) => s.status === 'EMPTY').length;
  const maintCount = cabSlots.filter((s) => s.status === 'MAINTENANCE').length;

  // Outer Card
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Compact 2-line Cabinet Header Strip
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x, y, w, CAB_HEADER_H);
  ctx.beginPath();
  ctx.moveTo(x, y + CAB_HEADER_H);
  ctx.lineTo(x + w, y + CAB_HEADER_H);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();
  ctx.restore();

  const padX = 14;
  ctx.textBaseline = 'middle';

  // Header Line 1: Cabinet name + code badge + occupancy summary
  const line1Y = y + 22;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillStyle = '#0f172a';
  ctx.fillText(cabinet.name, x + padX, line1Y);
  const cursorX = x + padX + ctx.measureText(cabinet.name).width + 10;

  const codeText = cabinet.code;
  ctx.font = `700 16px ${FONT_MONO}`;
  const codeW = ctx.measureText(codeText).width + 14;
  drawRoundedRect(ctx, cursorX, line1Y - 12, codeW, 24, 4);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillText(codeText, cursorX + 7, line1Y);

  const statsParts = [
    `Dùng: ${occupiedCount}/${cabSlots.length}`,
    `Trống: ${emptyCount}`,
  ];
  if (maintCount > 0) statsParts.push(`Bảo trì: ${maintCount}`);
  const statsText = statsParts.join(' · ');
  ctx.font = `600 18px ${FONT_SANS}`;
  const statsW = ctx.measureText(statsText).width;
  ctx.fillStyle = '#334155';
  ctx.fillText(statsText, x + w - padX - statsW, line1Y);

  // Header Line 2: Dimensions & Location
  const line2Y = y + 48;
  const metaParts: string[] = [
    `${cabinet.rowsCount} hàng × ${cabinet.colsCount} cột (${cabSlots.length} ô)`,
  ];
  if (cabinet.location && cabinet.location.trim()) {
    metaParts.push(`Vị trí: ${cabinet.location.trim()}`);
  }
  ctx.font = `500 16px ${FONT_SANS}`;
  ctx.fillStyle = '#64748b';
  ctx.fillText(fitTextSingleLine(ctx, metaParts.join('  ·  '), w - padX * 2), x + padX, line2Y);

  // Grid Body
  const gridX = x + GRID_PAD_X;
  const gridY = y + CAB_HEADER_H + GRID_PAD_Y;
  const gridW = w - GRID_PAD_X * 2;
  const gridH = h - CAB_HEADER_H - GRID_PAD_Y * 2;

  const rows = Math.max(1, cabinet.rowsCount);
  const cols = Math.max(1, cabinet.colsCount);
  const gapX = cols >= 7 ? 4 : 5;
  const gapY = rows >= 6 ? 4 : 5;

  const cellW = (gridW - gapX * (cols - 1)) / cols;
  const cellH = (gridH - gapY * (rows - 1)) / rows;

  const slotByPos = new Map<string, LockerSlot>();
  const sortedSlots = [...cabSlots].sort((a, b) => a.slotNumber - b.slotNumber);
  sortedSlots.forEach((s) => {
    slotByPos.set(`${s.rowIndex}_${s.colIndex}`, s);
  });

  const labelFontSize = cellW < 145 || cellH < 64 ? 14 : 15;
  const preferredNameFontSize = cellW >= 180 ? 22 : cellW >= 145 ? 20 : 18;
  const subFontSize = 14;

  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const slot =
        slotByPos.get(`${r}_${c}`) ||
        sortedSlots[(r - 1) * cols + (c - 1)];

      const cx = gridX + (c - 1) * (cellW + gapX);
      const cy = gridY + (r - 1) * (cellH + gapY);

      const status = slot?.status || 'EMPTY';
      const isOccupied = status === 'OCCUPIED';
      const isMaint = status === 'MAINTENANCE';

      const fill = isOccupied ? '#ecfdf5' : isMaint ? '#fff1f2' : '#fefce8';
      const border = isOccupied ? '#6ee7b7' : isMaint ? '#fda4af' : '#fde047';
      const latch = isOccupied ? '#10b981' : isMaint ? '#f43f5e' : '#eab308';
      const labelColor = isOccupied ? '#065f46' : isMaint ? '#9f1239' : '#854d0e';

      drawRoundedRect(ctx, cx, cy, cellW, cellH, 5);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = border;
      ctx.stroke();

      const innerPadX = 4;
      const topPadY = 2;

      const slotLabel =
        slot?.label?.trim() ||
        `${cabinet.code}-${String((r - 1) * cols + c).padStart(2, '0')}`;

      ctx.font = `700 ${labelFontSize}px ${FONT_MONO}`;
      ctx.fillStyle = labelColor;
      ctx.textBaseline = 'top';
      ctx.fillText(
        fitTextSingleLine(ctx, slotLabel, cellW - innerPadX * 2 - 7),
        cx + innerPadX,
        cy + topPadY
      );

      // Latch bar on top right
      drawRoundedRect(ctx, cx + cellW - innerPadX - 3, cy + topPadY + 2, 3, 11, 1.5);
      ctx.fillStyle = latch;
      ctx.fill();

      const bodyTopY = cy + topPadY + labelFontSize + 2;
      const textMaxW = cellW - innerPadX * 2;

      if (isOccupied && slot) {
        const availableForText = cy + cellH - 3 - bodyTopY;
        const empName = slot.employeeName || '';
        let chosenSize = preferredNameFontSize;
        let nameLines: string[] | null = null;

        for (let fs = preferredNameFontSize; fs >= 14; fs--) {
          ctx.font = `600 ${fs}px ${FONT_SANS}`;
          const lh = fs + 1;
          const ml = Math.max(1, Math.min(3, Math.floor(availableForText / lh)));
          const exact = tryWrapTextExact(ctx, empName, textMaxW, ml);
          if (exact) {
            chosenSize = fs;
            nameLines = exact;
            break;
          }
        }

        if (!nameLines) {
          chosenSize = 14;
          ctx.font = `600 ${chosenSize}px ${FONT_SANS}`;
          const lh = chosenSize + 1;
          const ml = Math.max(1, Math.min(3, Math.floor(availableForText / lh)));
          nameLines = wrapTextLines(ctx, empName, textMaxW, ml);
        }

        const lineHeight = chosenSize + 1;
        ctx.font = `600 ${chosenSize}px ${FONT_SANS}`;
        ctx.fillStyle = '#0f172a';
        nameLines.forEach((line, idx) => {
          ctx.fillText(line, cx + innerPadX, bodyTopY + idx * lineHeight);
        });

        const subInfo = slot.employeeCode || slot.department || '';
        const subY = bodyTopY + nameLines.length * lineHeight + 1;
        if (subInfo && subY + subFontSize <= cy + cellH - 2) {
          ctx.font = `500 ${subFontSize}px ${FONT_SANS}`;
          ctx.fillStyle = '#047857';
          ctx.fillText(fitTextSingleLine(ctx, subInfo, textMaxW), cx + innerPadX, subY);
        }
      } else if (isMaint) {
        ctx.font = `600 18px ${FONT_SANS}`;
        ctx.fillStyle = '#be123c';
        ctx.fillText('Bảo trì', cx + innerPadX, bodyTopY + 3);
      } else {
        ctx.font = `500 18px ${FONT_SANS}`;
        ctx.fillStyle = '#a16207';
        ctx.fillText('Trống', cx + innerPadX, bodyTopY + 3);
      }
    }
  }
}

function renderPageCanvas(
  plan: PdfPagePlan,
  pageIndex: number,
  totalPages: number,
  allSlots: LockerSlot[],
  exportTimeDisplay: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể khởi tạo Canvas để tạo PDF');
  }

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Header Block
  ctx.textBaseline = 'top';
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.fillStyle = '#b45309';
  ctx.fillText('QUẢN LÝ TỦ ĐỒ NHÂN VIÊN  ·  SƠ ĐỒ BỐ TRÍ THEO KHU VỰC', MARGIN_X, MARGIN_TOP);

  ctx.font = `800 38px ${FONT_SANS}`;
  ctx.fillStyle = '#0f172a';
  ctx.fillText(`SƠ ĐỒ TỦ ĐỒ — ${plan.zone.name.toUpperCase()}`, MARGIN_X, MARGIN_TOP + 27);

  const zoneSummary = [
    plan.zone.description?.trim(),
    `${plan.zoneStats.cabinetCount} tủ`,
    `Tổng ${plan.zoneStats.totalSlots} ô`,
    `Đang dùng: ${plan.zoneStats.occupied}`,
    `Ô trống: ${plan.zoneStats.empty}`,
    plan.zoneStats.maintenance > 0 ? `Bảo trì: ${plan.zoneStats.maintenance}` : null,
  ]
    .filter(Boolean)
    .join('  ·  ');

  ctx.font = `500 21px ${FONT_SANS}`;
  ctx.fillStyle = '#475569';
  ctx.fillText(fitTextSingleLine(ctx, zoneSummary, 1400), MARGIN_X, MARGIN_TOP + 76);

  // Top-right timestamp & page number
  ctx.font = `500 19px ${FONT_SANS}`;
  ctx.fillStyle = '#475569';
  const timeText = `Ngày xuất: ${exportTimeDisplay}`;
  const timeW = ctx.measureText(timeText).width;
  ctx.fillText(timeText, CANVAS_W - MARGIN_X - timeW, MARGIN_TOP + 4);

  ctx.font = `700 23px ${FONT_MONO}`;
  ctx.fillStyle = '#0f172a';
  const pageBadge = `Trang ${pageIndex + 1} / ${totalPages}`;
  const pageBadgeW = ctx.measureText(pageBadge).width;
  ctx.fillText(pageBadge, CANVAS_W - MARGIN_X - pageBadgeW, MARGIN_TOP + 34);

  // Legend row
  let legendX = MARGIN_X;
  const legendY = MARGIN_TOP + 120;
  legendX = drawLegendItem(ctx, legendX, legendY, '#ecfdf5', '#10b981', 'Đang sử dụng');
  legendX = drawLegendItem(ctx, legendX, legendY, '#fefce8', '#eab308', 'Ô trống');
  drawLegendItem(ctx, legendX, legendY, '#fff1f2', '#f43f5e', 'Bảo trì / Hỏng khóa');

  // Header divider line
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, MARGIN_TOP + HEADER_H);
  ctx.lineTo(CANVAS_W - MARGIN_X, MARGIN_TOP + HEADER_H);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Body: 2 cabinets side-by-side per row, stacked cleanly by compact row height
  if (plan.rows.length === 0) {
    drawRoundedRect(ctx, MARGIN_X, CONTENT_TOP + 40, CONTENT_W, 240, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.font = `600 26px ${FONT_SANS}`;
    ctx.fillStyle = '#64748b';
    ctx.textBaseline = 'middle';
    const emptyMsg = `${plan.zone.name} hiện chưa có tủ đồ nào.`;
    const emptyW = ctx.measureText(emptyMsg).width;
    ctx.fillText(emptyMsg, MARGIN_X + (CONTENT_W - emptyW) / 2, CONTENT_TOP + 160);
  } else {
    const cardW = (CONTENT_W - COL_GAP) / CABINETS_PER_ROW;
    let currentY = CONTENT_TOP;

    plan.rows.forEach((row) => {
      row.cabinets.forEach((cab, colIdx) => {
        const cabSlots = allSlots.filter((s) => s.cabinetId === cab.id);
        const cardX = MARGIN_X + colIdx * (cardW + COL_GAP);
        drawCabinetCard(ctx, cab, cabSlots, cardX, currentY, cardW, row.height);
      });
      currentY += row.height + ROW_GAP;
    });
  }

  // Footer
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, CANVAS_H - FOOTER_H);
  ctx.lineTo(CANVAS_W - MARGIN_X, CANVAS_H - FOOTER_H);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = `500 19px ${FONT_SANS}`;
  ctx.fillStyle = '#64748b';
  const footerCenterY = CANVAS_H - FOOTER_H / 2;
  ctx.fillText('Hệ thống Quản lý Tủ Đồ Nhân Viên — Tài liệu sơ đồ in ấn', MARGIN_X, footerCenterY);

  const rightFooter = `${plan.zone.name}  ·  Trang ${pageIndex + 1}/${totalPages}`;
  const rightFooterW = ctx.measureText(rightFooter).width;
  ctx.fillText(rightFooter, CANVAS_W - MARGIN_X - rightFooterW, footerCenterY);

  return canvas;
}

export async function exportLockersByZoneToPdf(options: {
  zones: LockerZone[];
  cabinets: LockerCabinet[];
  slots: LockerSlot[];
  fileLabel?: string;
}): Promise<{ fileName: string; pageCount: number }> {
  const { zones, cabinets, slots, fileLabel } = options;
  if (!zones || zones.length === 0) {
    throw new Error('Không có khu vực tủ đồ nào để xuất PDF.');
  }

  const plans = buildPagePlans(zones, cabinets, slots);
  if (plans.length === 0) {
    throw new Error('Không có dữ liệu sơ đồ tủ để xuất PDF.');
  }

  const { display: exportTimeDisplay, fileDate } = formatDateTimeNowVN();
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  for (let i = 0; i < plans.length; i++) {
    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }
    const canvas = renderPageCanvas(plans[i], i, plans.length, slots, exportTimeDisplay);
    const imgData = canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, PAGE_W_MM, PAGE_H_MM, undefined, 'FAST');
  }

  const slugSource =
    fileLabel ||
    (zones.length === 1 ? zones[0].name : 'tat-ca-khu-vuc');
  const slug = removeAccentsForSlug(slugSource) || 'khu-vuc';
  const fileName = `so-do-tu-${slug}-${fileDate}.pdf`;
  pdf.save(fileName);

  return { fileName, pageCount: plans.length };
}
