import { useCallback } from 'react';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import { getNodesBounds, type Node, type Edge } from 'reactflow';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Frame the whole flow, not just the part on screen at the current zoom, pan and panel width.
function wholeFlow(nodes: Node[]) {
  const pad = 40;
  const b = getNodesBounds(nodes);
  // Keep the picture under browser canvas size limits on very large flows.
  const scale = Math.min(1, 4096 / Math.max(b.width + pad * 2, b.height + pad * 2));
  const width = Math.ceil((b.width + pad * 2) * scale);
  const height = Math.ceil((b.height + pad * 2) * scale);
  return {
    width,
    height,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${(pad - b.x) * scale}px, ${(pad - b.y) * scale}px) scale(${scale})`,
    },
  };
}

export function useFlowExport() {
  const exportAsPng = useCallback(
    async (element: HTMLElement, filename: string, nodes: Node[]): Promise<void> => {
      const dataUrl = await toPng(element, {
        ...wholeFlow(nodes),
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        filter: (node) => {
          // Exclude React Flow controls/minimap from export
          const classList = (node as HTMLElement).classList;
          if (!classList) return true;
          return (
            !classList.contains('react-flow__minimap') &&
            !classList.contains('react-flow__controls') &&
            !classList.contains('react-flow__panel') &&
            !classList.contains('flow-export-skip')
          );
        },
      });

      downloadDataUrl(dataUrl, filename.endsWith('.png') ? filename : `${filename}.png`);
    },
    []
  );

  const exportAsPdf = useCallback(
    async (element: HTMLElement, filename: string, nodes: Node[]): Promise<void> => {
      const dataUrl = await toPng(element, {
        ...wholeFlow(nodes),
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        filter: (node) => {
          const classList = (node as HTMLElement).classList;
          if (!classList) return true;
          return (
            !classList.contains('react-flow__minimap') &&
            !classList.contains('react-flow__controls') &&
            !classList.contains('react-flow__panel') &&
            !classList.contains('flow-export-skip')
          );
        },
      });

      // Create an image to get dimensions
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = dataUrl;
      });

      const imgWidth = img.width;
      const imgHeight = img.height;

      // Determine PDF orientation based on aspect ratio
      const isLandscape = imgWidth > imgHeight;
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'px',
        format: [imgWidth, imgHeight],
      });

      // FAST = lossless Flate; without it jspdf stores raw pixels (~10 MB a page)
      pdf.addImage(dataUrl, 'PNG', 0, 0, imgWidth, imgHeight, undefined, 'FAST');
      pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
    },
    []
  );

  const exportAsJson = useCallback(
    async (nodes: Node[], edges: Edge[], title: string): Promise<void> => {
      const data = {
        title,
        exportedAt: new Date().toISOString(),
        nodes: nodes.map((n) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: n.data,
        })),
        edges: edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          type: e.type,
          data: e.data,
        })),
      };

      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const safeTitle = title.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
      downloadBlob(blob, `${safeTitle}.json`);
    },
    []
  );

  const generateThumbnail = useCallback(
    async (element: HTMLElement): Promise<string> => {
      const dataUrl = await toPng(element, {
        backgroundColor: '#ffffff',
        pixelRatio: 0.5,
        quality: 0.6,
        filter: (node) => {
          const classList = (node as HTMLElement).classList;
          if (!classList) return true;
          return (
            !classList.contains('react-flow__minimap') &&
            !classList.contains('react-flow__controls') &&
            !classList.contains('react-flow__panel') &&
            !classList.contains('flow-export-skip')
          );
        },
      });

      return dataUrl;
    },
    []
  );

  return {
    exportAsPng,
    exportAsPdf,
    exportAsJson,
    generateThumbnail,
  };
}
