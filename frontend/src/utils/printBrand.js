/**
 * Shared branded print styling appended to every popup print document.
 * Adds an accent band, softer cards/tables, repeat headers, and a footer line.
 */
export const brandPrintCss = (color = '#1d4ed8') => `
    body { border-top: 6px solid ${color}; }
    body::after { content: 'Powered by SODMAS Dental Management'; display: block; text-align: center;
                  font-size: 8px; color: #cbd5e1; letter-spacing: .12em; text-transform: uppercase;
                  margin-top: 14px; padding-top: 8px; border-top: 1px dashed #e2e8f0; }
    thead { display: table-header-group; }
    tr, .info-box, .card, .box { break-inside: avoid; page-break-inside: avoid; }
    thead th { background: #f1f5f9; }
    tbody tr:nth-child(even) td { background: #fafbfd; }
    .info-box, .card, .box { box-shadow: 0 2px 6px rgba(15,23,42,.06); }
`;
