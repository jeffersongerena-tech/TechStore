import type {
  AlertaStock,
  AuditoriaItem,
  Compra,
  ResumenComercial,
  Usuario,
  Venta,
} from "../types/api";

/**
 * Generador nativo de documentos PDF 1.4 vectoriales (A4) sin dependencias externas.
 * Soporta acentos en español (WinAnsiEncoding), tablas corporativas, tarjetas KPI,
 * barras visuales y paginación automática.
 */

function toWinAnsiPdfString(text: string): string {
  // Normalizar caracteres fuera de WinAnsi a equivalentes seguros
  const normalized = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, "--")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "\xb7");

  let out = "(";
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      // Escapar ( ) \
      out += "\\" + normalized[i];
    } else if (code >= 32 && code <= 126) {
      out += normalized[i];
    } else if (code >= 160 && code <= 255) {
      // Caracteres latinos ISO-8859-1 / WinAnsi (á, é, í, ó, ú, ñ, Á, É, Í, Ó, Ú, Ñ, ·, $, etc.)
      out += "\\" + code.toString(8).padStart(3, "0");
    } else {
      out += "?";
    }
  }
  out += ")";
  return out;
}

function money(val: string | number): string {
  const num = typeof val === "string" ? Number(val) : val;
  if (Number.isNaN(num)) return "$ 0";
  return "$ " + Math.round(num).toLocaleString("es-CO");
}

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function truncate(str: string, maxChars: number): string {
  const clean = (str || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return clean.slice(0, Math.max(1, maxChars - 3)) + "...";
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxCharsPerLine) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

type RGB = [number, number, number];

class PdfCanvasBuilder {
  private pages: string[][] = [[]];
  private y = 780;
  readonly width = 595.28; // A4 pt
  readonly height = 841.89;
  readonly marginX = 38;
  private docTitle: string;

  constructor(docTitle: string) {
    this.docTitle = docTitle;
  }

  private get cmds(): string[] {
    return this.pages[this.pages.length - 1];
  }

  get currentY(): number {
    return this.y;
  }

  setY(newY: number): void {
    this.y = newY;
  }

  moveDown(dy: number): void {
    this.y -= dy;
  }

  ensureSpace(neededHeight: number): void {
    if (this.y - neededHeight < 54) {
      this.newPage();
    }
  }

  newPage(): void {
    this.pages.push([]);
    // Cabecera compacta para páginas siguientes
    this.rect(0, this.height - 42, this.width, 42, [15, 23, 42]);
    this.text(this.marginX, this.height - 26, "TECHSTORE ERP  |  " + this.docTitle, {
      bold: true,
      size: 9.5,
      color: [255, 255, 255],
    });
    this.y = this.height - 64;
  }

  rect(x: number, yBottom: number, w: number, h: number, fill: RGB, stroke?: RGB): void {
    const [fr, fg, fb] = fill.map((c) => (c / 255).toFixed(3));
    if (stroke) {
      const [sr, sg, sb] = stroke.map((c) => (c / 255).toFixed(3));
      this.cmds.push(
        `q ${fr} ${fg} ${fb} rg ${sr} ${sg} ${sb} RG 0.7 w ${x.toFixed(2)} ${yBottom.toFixed(
          2
        )} ${w.toFixed(2)} ${h.toFixed(2)} re B Q`
      );
    } else {
      this.cmds.push(
        `q ${fr} ${fg} ${fb} rg ${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(
          2
        )} ${h.toFixed(2)} re f Q`
      );
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, color: RGB, width = 0.7): void {
    const [r, g, b] = color.map((c) => (c / 255).toFixed(3));
    this.cmds.push(
      `q ${r} ${g} ${b} RG ${width.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(
        2
      )} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`
    );
  }

  text(
    x: number,
    yBaseline: number,
    str: string,
    opts?: { bold?: boolean; size?: number; color?: RGB }
  ): void {
    const font = opts?.bold ? "/F2" : "/F1";
    const size = opts?.size ?? 10;
    const color = opts?.color ?? [15, 23, 42];
    const [r, g, b] = color.map((c) => (c / 255).toFixed(3));
    const encoded = toWinAnsiPdfString(str);
    this.cmds.push(
      `BT ${font} ${size.toFixed(1)} Tf ${r} ${g} ${b} rg 1 0 0 1 ${x.toFixed(
        2
      )} ${yBaseline.toFixed(2)} Tm ${encoded} Tj ET`
    );
  }

  sectionHeader(title: string, subtitle?: string): void {
    this.ensureSpace(48);
    this.moveDown(8);
    this.rect(this.marginX, this.y - 16, 4, 18, [37, 99, 235]);
    this.text(this.marginX + 11, this.y - 11, title, {
      bold: true,
      size: 12,
      color: [15, 23, 42],
    });
    this.y -= 18;
    if (subtitle) {
      this.text(this.marginX + 11, this.y - 9, subtitle, {
        size: 8.8,
        color: [100, 116, 139],
      });
      this.y -= 14;
    }
    this.y -= 6;
  }

  drawTable(
    headers: { label: string; width: number }[],
    rows: string[][],
    emptyMessage: string
  ): void {
    this.ensureSpace(46);
    const totalW = headers.reduce((acc, h) => acc + h.width, 0);
    const rowH = 20;

    const renderHeader = () => {
      this.rect(this.marginX, this.y - rowH, totalW, rowH, [30, 58, 138]);
      let cx = this.marginX + 7;
      for (const h of headers) {
        this.text(cx, this.y - 13.5, h.label, {
          bold: true,
          size: 8.5,
          color: [255, 255, 255],
        });
        cx += h.width;
      }
      this.y -= rowH;
    };

    renderHeader();

    if (rows.length === 0) {
      this.rect(this.marginX, this.y - 24, totalW, 24, [248, 250, 252], [226, 232, 240]);
      this.text(this.marginX + 12, this.y - 15, emptyMessage, {
        size: 9,
        color: [100, 116, 139],
      });
      this.y -= 30;
      return;
    }

    rows.forEach((r, idx) => {
      if (this.y - rowH < 52) {
        this.newPage();
        renderHeader();
      }
      const bg: RGB = idx % 2 === 1 ? [248, 250, 252] : [255, 255, 255];
      this.rect(this.marginX, this.y - rowH, totalW, rowH, bg, [226, 232, 240]);
      let cx = this.marginX + 7;
      r.forEach((cellVal, cIdx) => {
        const maxChars = Math.max(5, Math.floor((headers[cIdx].width - 12) / 5.1));
        this.text(cx, this.y - 13.5, truncate(cellVal, maxChars), {
          bold: cIdx === 0,
          size: 8.6,
          color: [30, 41, 59],
        });
        cx += headers[cIdx].width;
      });
      this.y -= rowH;
    });

    this.y -= 10;
  }

  buildBytes(): Uint8Array {
    // Agregar pie de página en todas las páginas
    const totalPages = this.pages.length;
    const fechaGen = shortDate(new Date().toISOString());
    this.pages.forEach((pCmds, idx) => {
      const [r, g, b] = [148 / 255, 163 / 255, 184 / 255].map((n) => n.toFixed(3));
      pCmds.push(`q ${r} ${g} ${b} RG 0.6 w 38 36 m 557.28 36 l S Q`);
      const leftTxt = toWinAnsiPdfString(
        `TechStore ERP · Documento Ejecutivo Confidencial · Emitido: ${fechaGen}`
      );
      const rightTxt = toWinAnsiPdfString(`Página ${idx + 1} de ${totalPages}`);
      pCmds.push(`BT /F1 8.0 Tf 0.40 0.45 0.54 rg 1 0 0 1 38 23 Tm ${leftTxt} Tj ET`);
      pCmds.push(`BT /F2 8.0 Tf 0.15 0.23 0.42 rg 1 0 0 1 495 23 Tm ${rightTxt} Tj ET`);
    });

    // Ensamblar objetos PDF 1.4
    // Obj 1: Catalog, Obj 2: Pages, Obj 3: Helvetica, Obj 4: Helvetica-Bold
    // Páginas: por cada página i -> Page obj (5 + i*2) y Stream obj (6 + i*2)
    const objects: string[] = [];
    objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;

    const kidsRefs = this.pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ");
    objects[2] = `2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${totalPages} >>\nendobj\n`;
    objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
    objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

    this.pages.forEach((pCmds, i) => {
      const pageObjNum = 5 + i * 2;
      const streamObjNum = 6 + i * 2;
      const streamContent = pCmds.join("\n") + "\n";

      objects[pageObjNum] =
        `${pageObjNum} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjNum} 0 R >>\n` +
        `endobj\n`;

      objects[streamObjNum] =
        `${streamObjNum} 0 obj\n` +
        `<< /Length ${streamContent.length} >>\n` +
        `stream\n${streamContent}endstream\nendobj\n`;
    });

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [0];
    for (let i = 1; i < objects.length; i++) {
      offsets[i] = pdf.length;
      pdf += objects[i];
    }

    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length}\n`;
    pdf += `0000000000 65535 f \n`;
    for (let i = 1; i < objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

    // Convertir string Latin-1 (1 byte exacto por char) a Uint8Array
    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) {
      bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
}

export function generarBytesReporteDecisionesPDF(params: {
  resumen: ResumenComercial;
  alertas: AlertaStock[];
  ventas: Venta[];
  compras: Compra[];
  generadoPor?: Usuario | null;
}): Uint8Array {
  const { resumen, alertas, ventas, compras, generadoPor } = params;
  const pdf = new PdfCanvasBuilder("INFORME EJECUTIVO PARA TOMA DE DECISIONES");

  // Banner Superior Corporativo
  pdf.rect(0, 841.89 - 92, 595.28, 92, [15, 23, 42]);
  pdf.rect(0, 841.89 - 95, 595.28, 3.5, [37, 99, 235]);

  pdf.text(38, 841.89 - 34, "TECHSTORE ERP  ·  DIRECCIÓN GENERAL", {
    bold: true,
    size: 9.5,
    color: [147, 197, 253],
  });
  pdf.text(38, 841.89 - 54, "Informe Gerencial para Toma de Decisiones", {
    bold: true,
    size: 17,
    color: [255, 255, 255],
  });
  const autor = generadoPor ? `${generadoPor.nombre} (${generadoPor.correo})` : "Administrador";
  pdf.text(
    38,
    841.89 - 73,
    `Fecha de corte: ${shortDate(new Date().toISOString())}   |   Generado por: ${autor}`,
    { size: 9, color: [203, 213, 225] }
  );

  pdf.setY(841.89 - 112);

  // Cálculos ejecutivos para toma de decisiones
  const ingresos = Number(resumen.ingresos_totales_ventas || 0);
  const comprasTot = Number(resumen.valor_total_compras || 0);
  const cmv = Number(resumen.costo_productos_vendidos || 0);
  const utilidad = Number(resumen.utilidad_bruta || 0);
  const margenPct = ingresos > 0 ? ((utilidad / ingresos) * 100).toFixed(1) : "0.0";
  const ticketProm = resumen.cantidad_ventas > 0 ? ingresos / resumen.cantidad_ventas : 0;

  // 1. Tarjetas KPI (4 columnas)
  pdf.sectionHeader(
    "1. Indicadores Financieros y Operativos Clave (KPIs)",
    "Resumen consolidado de ingresos comerciales, abastecimiento, costos y utilidad bruta."
  );

  const cardW = 123.5;
  const cardH = 58;
  const gap = 8.4;
  const kpis: { label: string; val: string; sub: string; accent: RGB }[] = [
    {
      label: "INGRESOS VENTAS",
      val: money(ingresos),
      sub: `${resumen.cantidad_ventas} factura(s) emitida(s)`,
      accent: [5, 150, 105],
    },
    {
      label: "COMPRAS BODEGA",
      val: money(comprasTot),
      sub: `${resumen.cantidad_compras} orden(es) proveedor`,
      accent: [37, 99, 235],
    },
    {
      label: "UTILIDAD BRUTA",
      val: money(utilidad),
      sub: `Margen comercial: ${margenPct}%`,
      accent: [124, 58, 237],
    },
    {
      label: "TICKET PROMEDIO",
      val: money(ticketProm),
      sub: `${resumen.productos_con_stock_bajo} alerta(s) de stock`,
      accent: resumen.productos_con_stock_bajo > 0 ? [220, 38, 38] : [217, 119, 6],
    },
  ];

  kpis.forEach((k, idx) => {
    const x = 38 + idx * (cardW + gap);
    const yBottom = pdf.currentY - cardH;
    pdf.rect(x, yBottom, cardW, cardH, [248, 250, 252], [203, 213, 225]);
    pdf.rect(x, pdf.currentY - 3.5, cardW, 3.5, k.accent);
    pdf.text(x + 9, pdf.currentY - 17, k.label, {
      bold: true,
      size: 7.6,
      color: [100, 116, 139],
    });
    pdf.text(x + 9, pdf.currentY - 34, truncate(k.val, 16), {
      bold: true,
      size: 11.5,
      color: [15, 23, 42],
    });
    pdf.text(x + 9, pdf.currentY - 48, truncate(k.sub, 23), {
      size: 7.8,
      color: [71, 85, 105],
    });
  });

  pdf.moveDown(cardH + 16);

  // 2. Diagnóstico Ejecutivo y Recomendaciones para Toma de Decisiones
  pdf.sectionHeader(
    "2. Diagnóstico Ejecutivo y Recomendaciones Gerenciales",
    "Conclusiones automáticas generadas a partir del comportamiento real de ventas, márgenes e inventario."
  );

  const prodLider = resumen.productos_mas_vendidos[0];
  const deficitTotal = alertas.reduce((acc, a) => acc + a.deficit, 0);

  const insights: string[] = [
    `Rentabilidad Comercial: El negocio registra una utilidad bruta acumulada de ${money(
      utilidad
    )} sobre ventas de ${money(ingresos)} (margen bruto del ${margenPct}% y costo vendido de ${money(
      cmv
    )}). ${
      Number(margenPct) >= 18
        ? "El margen supera el umbral saludable para retail tecnológico; se recomienda mantener la política actual de descuentos."
        : "Se recomienda revisar costos de compra con proveedores o moderar descuentos en mostrador para fortalecer el margen."
    }`,
    prodLider
      ? `Rotación y Producto Estrella: La referencia líder es '${prodLider.codigo} - ${prodLider.nombre}' con ${prodLider.unidades_vendidas} unidades vendidas e ingresos por ${money(
          prodLider.ingresos_generados
        )}. Decisión sugerida: garantizar disponibilidad permanente y negociar compras por volumen con el proveedor.`
      : "Rotación de Catálogo: Aún no se registran suficientes facturas para determinar concentración Pareto por producto.",
    alertas.length > 0
      ? `Alerta de Abastecimiento Inmediato: Existen ${alertas.length} producto(s) activos en nivel crítico de inventario (déficit acumulado de ${deficitTotal} unidades frente al mínimo). Decisión sugerida: autorizar orden de compra prioritaria al área de Inventario para evitar pérdida de ventas.`
      : `Salud de Inventario: El 100% de las ${resumen.total_productos_activos} referencias activas cumplen su stock mínimo de seguridad. No se requieren compras de emergencia.`,
  ];

  for (const item of insights) {
    const wrapped = wrapText(item, 94);
    const boxH = wrapped.length * 12.5 + 12;
    pdf.ensureSpace(boxH + 8);
    pdf.rect(38, pdf.currentY - boxH, 519, boxH, [239, 246, 255], [191, 219, 254]);
    pdf.rect(38, pdf.currentY - boxH, 3.5, boxH, [37, 99, 235]);
    wrapped.forEach((line, lIdx) => {
      pdf.text(49, pdf.currentY - 14 - lIdx * 12.5, line, {
        bold: lIdx === 0,
        size: 8.8,
        color: [30, 58, 138],
      });
    });
    pdf.moveDown(boxH + 7);
  }

  // 3. Tabla Ranking de Productos Más Vendidos
  pdf.sectionHeader(
    "3. Ranking de Productos Más Vendidos (Análisis de Demanda)",
    "Referencias con mayor aporte a la facturación e impacto directo en el flujo de caja."
  );

  const topRows = resumen.productos_mas_vendidos.map((p, i) => {
    const share =
      ingresos > 0 ? ((Number(p.ingresos_generados) / ingresos) * 100).toFixed(1) + "%" : "0%";
    return [
      `#${i + 1}`,
      p.codigo,
      p.nombre,
      `${p.unidades_vendidas} uds.`,
      share,
      money(p.ingresos_generados),
    ];
  });

  pdf.drawTable(
    [
      { label: "POS.", width: 42 },
      { label: "CÓDIGO", width: 82 },
      { label: "PRODUCTO TECNOLÓGICO", width: 185 },
      { label: "UNIDADES", width: 65 },
      { label: "PARTICIP.", width: 60 },
      { label: "INGRESOS", width: 85 },
    ],
    topRows,
    "No se registran productos vendidos en el período actual."
  );

  // 4. Tabla de Alertas Críticas de Reabastecimiento
  pdf.sectionHeader(
    "4. Plan Prioritario de Reposición (Productos con Stock Bajo)",
    "Artículos cuyo inventario actual es igual o inferior al umbral mínimo permitido."
  );

  const alertRows = alertas.map((a) => [
    a.codigo,
    a.nombre,
    `${a.stock_actual} uds.`,
    `${a.stock_minimo} uds.`,
    `+${a.deficit} uds.`,
    "COMPRAR URGENTE",
  ]);

  pdf.drawTable(
    [
      { label: "CÓDIGO", width: 76 },
      { label: "PRODUCTO", width: 165 },
      { label: "ACTUAL", width: 54 },
      { label: "MÍNIMO", width: 54 },
      { label: "FALTANTE", width: 60 },
      { label: "ACCIÓN SUGERIDA", width: 110 },
    ],
    alertRows,
    "Inventario saludable: ningún producto activo se encuentra en alerta de stock mínimo."
  );

  // 5. Últimas Operaciones Comerciales (Ventas y Compras)
  pdf.sectionHeader(
    "5. Resumen Reciente de Facturación y Abastecimiento",
    "Últimas facturas de venta y órdenes de compra contabilizadas en el sistema."
  );

  const opRows: string[][] = [
    ...ventas.slice(0, 5).map((v) => [
      `FAC-${String(v.id_venta).padStart(4, "0")}`,
      "VENTA POS",
      shortDate(v.fecha),
      `${v.detalles.length} ítem(s)`,
      v.estado || "CONFIRMADA",
      money(v.total),
    ]),
    ...compras.slice(0, 5).map((c) => [
      `OC-${String(c.id_compra).padStart(4, "0")}`,
      "COMPRA BODEGA",
      shortDate(c.fecha),
      `${c.detalles.length} ítem(s)`,
      c.estado || "CONFIRMADA",
      money(c.total),
    ]),
  ];

  pdf.drawTable(
    [
      { label: "DOCUMENTO", width: 78 },
      { label: "OPERACIÓN", width: 88 },
      { label: "FECHA Y HORA", width: 118 },
      { label: "DETALLE", width: 65 },
      { label: "ESTADO", width: 80 },
      { label: "VALOR TOTAL", width: 90 },
    ],
    opRows,
    "No hay operaciones recientes registradas."
  );

  return pdf.buildBytes();
}

export function generarBytesAuditoriaPDF(params: {
  auditoria: AuditoriaItem[];
  mapaUsuarios: Map<number, string>;
  moduloFiltro?: string;
  generadoPor?: Usuario | null;
}): Uint8Array {
  const { auditoria, mapaUsuarios, moduloFiltro, generadoPor } = params;
  const pdf = new PdfCanvasBuilder("REPORTE DE AUDITORÍA Y SEGURIDAD RBAC");

  pdf.rect(0, 841.89 - 90, 595.28, 90, [15, 23, 42]);
  pdf.rect(0, 841.89 - 93.5, 595.28, 3.5, [5, 150, 105]);

  pdf.text(38, 841.89 - 33, "TECHSTORE ERP  ·  SEGURIDAD Y CONTROL INTERNO", {
    bold: true,
    size: 9.5,
    color: [110, 231, 183],
  });
  pdf.text(38, 841.89 - 53, "Bitácora Oficial de Auditoría del Sistema", {
    bold: true,
    size: 17,
    color: [255, 255, 255],
  });
  const autor = generadoPor ? `${generadoPor.nombre} (${generadoPor.correo})` : "Administrador";
  pdf.text(
    38,
    841.89 - 72,
    `Filtro módulo: ${moduloFiltro || "TODOS"}   |   Eventos: ${auditoria.length}   |   Emitido por: ${autor}`,
    { size: 9, color: [203, 213, 225] }
  );

  pdf.setY(841.89 - 110);

  pdf.sectionHeader(
    "Registro Cronológico de Operaciones Auditadas",
    "Evidencia inmutable de accesos, ventas, compras, inventario y bloqueos de seguridad."
  );

  const rows = auditoria.slice(0, 80).map((a) => [
    `#${a.id_auditoria}`,
    shortDate(a.fecha),
    a.id_usuario ? mapaUsuarios.get(a.id_usuario) || `ID #${a.id_usuario}` : "Sistema",
    a.modulo,
    a.accion,
    a.detalle || "-",
  ]);

  pdf.drawTable(
    [
      { label: "ID", width: 38 },
      { label: "FECHA Y HORA", width: 96 },
      { label: "USUARIO", width: 105 },
      { label: "MÓDULO", width: 68 },
      { label: "ACCIÓN", width: 92 },
      { label: "DETALLE", width: 120 },
    ],
    rows,
    "No existen eventos registrados para el filtro seleccionado."
  );

  return pdf.buildBytes();
}

export function descargarArchivoPDF(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
