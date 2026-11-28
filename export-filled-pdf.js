/**
 * Download PDF from HTML A4 pages (original form layout recreation).
 * Does NOT stamp the circular PDF file — exports the on-screen form pages.
 */
(function (global) {
  "use strict";

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load " + src));
      document.head.appendChild(s);
    });
  }

  async function ensureLibs() {
    if (!global.html2canvas) {
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
    }
    if (!global.jspdf || !global.jspdf.jsPDF) {
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
    }
  }

  /**
   * @param {object} opts
   * @param {HTMLFormElement} opts.form
   * @param {'home'|'topup'|'corporate'} opts.scheme
   * @param {function} [opts.onStatus]
   */
  async function exportFilledPdf(opts) {
    const { form, scheme, onStatus } = opts;
    const status = (m) => onStatus && onStatus(m);
    const names = {
      home: "UCO_Home_Loan_Application.pdf",
      topup: "UCO_TopUp_Home_Loan_Application.pdf",
      corporate: "UCO_Corporate_Home_Loan_Application.pdf",
    };

    status("Loading PDF libraries…");
    await ensureLibs();

    const pages = [...form.querySelectorAll(".a4-page")];
    if (!pages.length) {
      throw new Error("No A4 form pages found to export.");
    }

    const { jsPDF } = global.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();

    // Ensure selected-only is off for complete export, or keep current mode
    for (let i = 0; i < pages.length; i++) {
      status(`Rendering page ${i + 1} of ${pages.length}…`);
      const canvas = await global.html2canvas(pages[i], {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        windowWidth: pages[i].scrollWidth,
      });
      const img = canvas.toDataURL("image/jpeg", 0.92);
      if (i > 0) pdf.addPage();
      pdf.addImage(img, "JPEG", 0, 0, pageW, pageH);
    }

    status("Saving PDF…");
    pdf.save(names[scheme] || "UCO_Application.pdf");
    status("PDF downloaded.");
  }

  global.UcoExportFilledPdf = { exportFilledPdf };
})(window);
