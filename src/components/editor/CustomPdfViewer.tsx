"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Printer,
  Download,
  PanelLeftClose,
  PanelLeft,
  RotateCw,
  Loader2,
  FileText,
  RefreshCw,
} from "lucide-react";

interface CustomPdfViewerProps {
  pdfUrl: string;
  paperTitle?: string;
  isCompiling?: boolean;
  onCompile?: () => void;
}

// Dynamically load PDF.js from CDN (cdnjs or unpkg) with fallback
function loadPdfJs(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject();
  if ((window as any).pdfjsLib) {
    return Promise.resolve((window as any).pdfjsLib);
  }

  return new Promise((resolve, reject) => {
    const existing = document.getElementById("pdfjs-script") as HTMLScriptElement | null;
    if (existing) {
      if ((window as any).pdfjsLib) {
        return resolve((window as any).pdfjsLib);
      }
      existing.addEventListener("load", () => resolve((window as any).pdfjsLib));
      existing.addEventListener("error", reject);
      return;
    }

    const script = document.createElement("script");
    script.id = "pdfjs-script";
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.async = true;

    script.onload = () => {
      const pdfjs = (window as any).pdfjsLib;
      if (pdfjs) {
        pdfjs.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(pdfjs);
      } else {
        reject(new Error("pdfjsLib not defined on window"));
      }
    };

    script.onerror = () => {
      // Fallback to unpkg
      const fallback = document.createElement("script");
      fallback.src = "https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js";
      fallback.onload = () => {
        const pdfjs = (window as any).pdfjsLib;
        if (pdfjs) {
          pdfjs.GlobalWorkerOptions.workerSrc =
            "https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
          resolve(pdfjs);
        } else {
          reject(new Error("Failed to load PDF.js fallback"));
        }
      };
      fallback.onerror = reject;
      document.head.appendChild(fallback);
    };

    document.head.appendChild(script);
  });
}

export function CustomPdfViewer({
  pdfUrl,
  paperTitle = "Document",
  isCompiling = false,
  onCompile,
}: CustomPdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const thumbCanvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const renderTasksRef = useRef<Map<number, any>>(new Map());

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<"custom" | "width" | "page">("width");
  const [showThumbnails, setShowThumbnails] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const isHtml = Boolean(
    pdfUrl &&
      (pdfUrl.toLowerCase().includes(".html") ||
        pdfUrl.toLowerCase().includes("_preview.html"))
  );

  // 1. Load PDF Document via PDF.js (only for real binary PDFs!)
  useEffect(() => {
    let isCancelled = false;

    if (isHtml) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    loadPdfJs()
      .then((pdfjs) => {
        if (isCancelled) return;
        const loadingTask = pdfjs.getDocument({
          url: pdfUrl,
          cMapUrl: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/",
          cMapPacked: true,
        });

        return loadingTask.promise;
      })
      .then((pdf) => {
        if (isCancelled || !pdf) return;
        setPdfDoc(pdf);
        setNumPages(pdf.numPages);
        setCurrentPage(1);
        setIsLoading(false);
      })
      .catch((err) => {
        if (isCancelled) return;
        console.warn("PDF load notice (fallback active):", err?.message || err);
        setLoadError(err?.message || "Failed to load PDF structure");
        setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [pdfUrl, isHtml]);

  // Compute Auto Fit Scale
  const calculateFitScale = useCallback(
    (mode: "width" | "page", firstPageViewport?: any) => {
      if (!scrollContainerRef.current) return 1.0;
      const containerWidth = scrollContainerRef.current.clientWidth - (showThumbnails ? 180 : 0) - 64;
      const containerHeight = scrollContainerRef.current.clientHeight - 64;

      if (!firstPageViewport || containerWidth <= 100) return 1.0;

      const pageWidth = firstPageViewport.width;
      const pageHeight = firstPageViewport.height;

      if (mode === "width") {
        return Math.min(Math.max(containerWidth / pageWidth, 0.4), 2.5);
      } else {
        const scaleW = containerWidth / pageWidth;
        const scaleH = containerHeight / pageHeight;
        return Math.min(Math.max(Math.min(scaleW, scaleH), 0.4), 2.0);
      }
    },
    [showThumbnails]
  );

  // Handle Fit Mode Changes or Window Resize
  useEffect(() => {
    if (!pdfDoc || fitMode === "custom") return;

    pdfDoc.getPage(1).then((firstPage: any) => {
      const baseViewport = firstPage.getViewport({ scale: 1.0 });
      const newScale = calculateFitScale(fitMode, baseViewport);
      setScale(Number(newScale.toFixed(2)));
    });
  }, [pdfDoc, fitMode, calculateFitScale]);

  // Render individual page canvas with Retina High-DPI support
  const renderPage = useCallback(
    async (pageNumber: number, targetScale: number) => {
      if (!pdfDoc) return;

      try {
        const page = await pdfDoc.getPage(pageNumber);
        const canvas = canvasRefs.current.get(pageNumber);
        if (!canvas) return;

        // Cancel any pending render task for this page
        const existingTask = renderTasksRef.current.get(pageNumber);
        if (existingTask) {
          try {
            existingTask.cancel();
          } catch {}
        }

        const dpr = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: targetScale });
        const scaledViewport = page.getViewport({ scale: targetScale * dpr });

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.floor(scaledViewport.width);
        canvas.height = Math.floor(scaledViewport.height);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        const renderContext = {
          canvasContext: ctx,
          viewport: scaledViewport,
        };

        const renderTask = page.render(renderContext);
        renderTasksRef.current.set(pageNumber, renderTask);

        await renderTask.promise;
        renderTasksRef.current.delete(pageNumber);
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          console.error(`Page ${pageNumber} render error:`, err);
        }
      }
    },
    [pdfDoc]
  );

  // Render Thumbnail Page
  const renderThumbnail = useCallback(
    async (pageNumber: number) => {
      if (!pdfDoc) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const thumbCanvas = thumbCanvasRefs.current.get(pageNumber);
        if (!thumbCanvas) return;

        const viewport = page.getViewport({ scale: 0.18 });
        const ctx = thumbCanvas.getContext("2d");
        if (!ctx) return;

        thumbCanvas.width = viewport.width;
        thumbCanvas.height = viewport.height;
        thumbCanvas.style.width = `${viewport.width}px`;
        thumbCanvas.style.height = `${viewport.height}px`;

        const renderContext = {
          canvasContext: ctx,
          viewport: viewport,
        };

        await page.render(renderContext).promise;
      } catch (err) {}
    },
    [pdfDoc]
  );

  // Re-render visible pages when scale or document changes
  useEffect(() => {
    if (!pdfDoc || numPages === 0) return;

    for (let p = 1; p <= numPages; p++) {
      renderPage(p, scale);
      if (showThumbnails) {
        renderThumbnail(p);
      }
    }
  }, [pdfDoc, numPages, scale, renderPage, renderThumbnail, showThumbnails]);

  // Track current page based on scroll position
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    const handleScroll = () => {
      const containerTop = scrollContainer.getBoundingClientRect().top;
      let closestPage = 1;
      let minDistance = Infinity;

      pageRefs.current.forEach((el, pNum) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const dist = Math.abs(rect.top - containerTop - 120);
        if (dist < minDistance) {
          minDistance = dist;
          closestPage = pNum;
        }
      });

      setCurrentPage(closestPage);
    };

    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener("scroll", handleScroll);
  }, [numPages]);

  // Scroll to a specific page
  const scrollToPage = (pageNum: number) => {
    const el = pageRefs.current.get(pageNum);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setCurrentPage(pageNum);
    }
  };

  // Zoom Helpers
  const handleZoomIn = () => {
    setFitMode("custom");
    setScale((prev) => Math.min(Number((prev + 0.15).toFixed(2)), 3.0));
  };

  const handleZoomOut = () => {
    setFitMode("custom");
    setScale((prev) => Math.max(Number((prev - 0.15).toFixed(2)), 0.35));
  };

  const handleZoomSelect = (val: string) => {
    if (val === "width") {
      setFitMode("width");
    } else if (val === "page") {
      setFitMode("page");
    } else {
      setFitMode("custom");
      setScale(parseFloat(val));
    }
  };

  // Print PDF natively
  const handlePrint = () => {
    const printWindow = window.open(pdfUrl, "_blank");
    if (printWindow) {
      printWindow.focus();
      printWindow.print();
    }
  };

  // Download PDF
  const handleDownload = () => {
    const a = document.createElement("a");
    a.href = pdfUrl;
    a.download = `${paperTitle.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Toggle Fullscreen
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  if (isHtml) {
    return (
      <div className="w-full h-full bg-[#0c0c0e] relative overflow-hidden">
        <iframe
          src={pdfUrl}
          className="w-full h-full border-none bg-[#0c0c0e]"
          title="Academic Document Preview"
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-full w-full bg-[#0a0a0c] select-none text-zinc-300 font-sans overflow-hidden"
    >
      {/* 1. OVERLEAF-STYLE SLICK TOOLBAR */}
      <div className="h-10 px-3 bg-[#111114] border-b border-[#202024] flex items-center justify-between shrink-0 z-20 text-xs">
        {/* Left: Thumbnail Drawer Toggle & Page Nav */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowThumbnails(!showThumbnails)}
            className={`p-1.5 rounded transition cursor-pointer ${
              showThumbnails
                ? "bg-[#222228] text-white"
                : "text-zinc-400 hover:text-white hover:bg-[#1a1a1e]"
            }`}
            title={showThumbnails ? "Hide Thumbnails" : "Show Thumbnails"}
          >
            {showThumbnails ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeft className="h-4 w-4" />
            )}
          </button>

          <div className="h-3.5 w-[1px] bg-[#27272c] mx-1" />

          {/* Page Jumper */}
          <button
            onClick={() => scrollToPage(Math.max(currentPage - 1, 1))}
            disabled={currentPage <= 1}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1e] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            title="Previous Page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#18181c] border border-[#27272c] text-xs font-mono text-zinc-200">
            <span>{currentPage}</span>
            <span className="text-zinc-500">/</span>
            <span className="text-zinc-400">{numPages || 1}</span>
          </div>

          <button
            onClick={() => scrollToPage(Math.min(currentPage + 1, numPages))}
            disabled={currentPage >= numPages}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1e] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
            title="Next Page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Center: Sleek Zoom Controls */}
        <div className="flex items-center gap-1 bg-[#18181c] p-0.5 rounded-md border border-[#27272c]">
          <button
            onClick={handleZoomOut}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-[#222228] transition cursor-pointer"
            title="Zoom Out (-)"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>

          <select
            value={fitMode === "custom" ? scale.toString() : fitMode}
            onChange={(e) => handleZoomSelect(e.target.value)}
            className="bg-transparent text-xs text-zinc-200 font-mono px-1 py-0.5 outline-none cursor-pointer border-none"
          >
            <option value="width" className="bg-[#18181c] text-white">
              Fit Width
            </option>
            <option value="page" className="bg-[#18181c] text-white">
              Fit Page
            </option>
            <option value="0.5" className="bg-[#18181c] text-white">
              50%
            </option>
            <option value="0.75" className="bg-[#18181c] text-white">
              75%
            </option>
            <option value="1.0" className="bg-[#18181c] text-white">
              100%
            </option>
            <option value="1.25" className="bg-[#18181c] text-white">
              125%
            </option>
            <option value="1.5" className="bg-[#18181c] text-white">
              150%
            </option>
            <option value="2.0" className="bg-[#18181c] text-white">
              200%
            </option>
          </select>

          <button
            onClick={handleZoomIn}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-[#222228] transition cursor-pointer"
            title="Zoom In (+)"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right: Actions (Print, Download, Fullscreen) */}
        <div className="flex items-center gap-1.5">
          {onCompile && (
            <button
              onClick={onCompile}
              disabled={isCompiling}
              className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1e] transition cursor-pointer disabled:opacity-50"
              title="Recompile Document"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isCompiling ? "animate-spin text-indigo-400" : ""}`} />
            </button>
          )}

          <button
            onClick={handlePrint}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1e] transition cursor-pointer"
            title="Print PDF"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={handleDownload}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1e] transition cursor-pointer"
            title="Download PDF"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          <div className="h-3.5 w-[1px] bg-[#27272c] mx-0.5" />

          <button
            onClick={toggleFullscreen}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1e] transition cursor-pointer"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* 2. BODY CONTENT: THUMBNAILS DRAWER + CONTINUOUS CANVAS VIEW */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* COLLAPSIBLE THUMBNAIL SIDEBAR */}
        {showThumbnails && numPages > 0 && (
          <aside className="w-44 bg-[#0d0d10] border-r border-[#1f1f23] flex flex-col shrink-0 select-none overflow-y-auto p-3 gap-3.5 scrollbar-thin">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 px-1">
              Pages ({numPages})
            </div>
            {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => scrollToPage(pageNum)}
                className={`group flex flex-col items-center gap-1.5 p-1.5 rounded-md transition cursor-pointer text-left ${
                  currentPage === pageNum
                    ? "bg-indigo-600/15 ring-2 ring-indigo-500 shadow-md"
                    : "hover:bg-[#16161a]"
                }`}
              >
                <div className="bg-white rounded-[2px] shadow-sm overflow-hidden border border-zinc-300">
                  <canvas
                    ref={(el) => {
                      if (el) thumbCanvasRefs.current.set(pageNum, el);
                      else thumbCanvasRefs.current.delete(pageNum);
                    }}
                    className="block"
                  />
                </div>
                <span
                  className={`text-[11px] font-mono ${
                    currentPage === pageNum
                      ? "text-indigo-400 font-semibold"
                      : "text-zinc-400 group-hover:text-zinc-200"
                  }`}
                >
                  Page {pageNum}
                </span>
              </button>
            ))}
          </aside>
        )}

        {/* MAIN CONTINUOUS PAGES VIEWPORT */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-auto bg-[#141418] flex flex-col items-center py-8 px-4 gap-8 scroll-smooth"
        >
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-zinc-400">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
              <div className="text-xs font-medium">Rendering publication pages...</div>
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-zinc-400 max-w-md text-center p-6 bg-[#16161a] rounded-lg border border-[#27272c] my-auto">
              <FileText className="h-10 w-10 text-rose-400" />
              <div className="text-sm font-semibold text-white">Preview Rendering Error</div>
              <div className="text-xs text-zinc-400">{loadError}</div>
              <button
                onClick={handleDownload}
                className="mt-2 px-3 py-1.5 text-xs rounded bg-white text-zinc-950 font-medium hover:bg-zinc-200 cursor-pointer"
              >
                Download PDF Direct
              </button>
            </div>
          ) : (
            Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
              <div
                key={pageNum}
                ref={(el) => {
                  if (el) pageRefs.current.set(pageNum, el);
                  else pageRefs.current.delete(pageNum);
                }}
                id={`pdf-page-${pageNum}`}
                className="relative bg-white shadow-[0_12px_40px_rgba(0,0,0,0.65)] rounded-[2px] transition-transform duration-150 border border-zinc-200/40"
              >
                {/* Page Number Corner Badge */}
                <div className="absolute -top-3.5 right-0 text-[10px] font-mono text-zinc-400 bg-[#0e0e12] border border-[#24242a] px-2 py-0.5 rounded-full select-none shadow">
                  Page {pageNum} of {numPages}
                </div>

                {/* Vector Canvas */}
                <canvas
                  ref={(el) => {
                    if (el) canvasRefs.current.set(pageNum, el);
                    else canvasRefs.current.delete(pageNum);
                  }}
                  className="block rounded-[2px]"
                />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
