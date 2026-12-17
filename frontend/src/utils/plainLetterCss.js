/**
 * Plain black-on-white print styling, matching the laboratory result letter.
 * Append LAST inside a popup document's <style> so it overrides colors and boxes
 * (including inline styles). Tables keep a black grid; signatures keep a line.
 */
export const plainLetterCss = () => `
    *, *::before, *::after { font-family: Arial, Helvetica, sans-serif !important; color: #000 !important;
        background: transparent !important; border: none !important; border-radius: 0 !important;
        box-shadow: none !important; }
    html, body { background: #fff !important; }
    .header { text-align: center; border-bottom: 2px solid #000 !important; padding-bottom: 10px; margin-bottom: 12px; }
    .header img { display: block; width: 84px; height: 84px; object-fit: contain; margin: 0 auto 4px;
        padding: 0; filter: grayscale(1) contrast(1.3); }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr, .sign-line { break-inside: avoid; page-break-inside: avoid; }
    th, td { border: 1px solid #000 !important; padding: 5px 8px !important; }
    .sign-line { border-top: 1px solid #000 !important; }
    .powered { display: none; }
`;
