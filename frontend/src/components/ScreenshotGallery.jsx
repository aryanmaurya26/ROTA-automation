import { useState } from 'react';
import { Image, X, ChevronLeft, ChevronRight } from 'lucide-react';

export default function ScreenshotGallery({ screenshots }) {
  const [lightbox, setLightbox] = useState(null);

  if (!screenshots || screenshots.length === 0) {
    return (
      <div className="flex items-center gap-2 py-2 text-slate-400">
        <Image size={14} />
        <span className="text-xs">No screenshots attached</span>
      </div>
    );
  }

  const prev = () => setLightbox(i => (i - 1 + screenshots.length) % screenshots.length);
  const next = () => setLightbox(i => (i + 1) % screenshots.length);

  return (
    <>
      <div className="flex gap-2 flex-wrap">
        {screenshots.map((url, i) => (
          <button
            key={i}
            onClick={() => setLightbox(i)}
            className="relative group w-20 h-16 rounded-md overflow-hidden border border-slate-200 hover:border-indigo-300 transition-colors bg-slate-100"
          >
            <img src={url} alt={`Screenshot ${i + 1}`} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
              <Image size={14} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox */}
      {lightbox !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-w-4xl w-full" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setLightbox(null)}
              className="absolute -top-10 right-0 text-white hover:text-slate-300"
            >
              <X size={20} />
            </button>
            <img
              src={screenshots[lightbox]}
              alt={`Screenshot ${lightbox + 1}`}
              className="w-full rounded-lg"
            />
            {screenshots.length > 1 && (
              <div className="absolute inset-y-0 flex items-center justify-between w-full px-2 pointer-events-none">
                <button onClick={prev} className="p-1 bg-black/50 rounded-full text-white hover:bg-black/70 pointer-events-auto">
                  <ChevronLeft size={18} />
                </button>
                <button onClick={next} className="p-1 bg-black/50 rounded-full text-white hover:bg-black/70 pointer-events-auto">
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
            <p className="text-center text-white text-xs mt-2 opacity-60">{lightbox + 1} / {screenshots.length}</p>
          </div>
        </div>
      )}
    </>
  );
}
