/**
 * Unified file / text / URL input for the landing page. Calls `onAnalyze` with a payload
 * consumed by `AnalysisContext` and `detectMediaType`. No server upload in MVP.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';

const ACCEPTED_TYPES =
  'image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.rtf';

function humanFileSizeMb(file) {
  if (!file) return '';
  return (file.size / (1024 * 1024)).toFixed(1);
}

function getLucideIconForFile(file) {
  if (!file) return 'file-text';
  if (file.type?.startsWith('image/')) return 'image';
  if (file.type?.startsWith('video/')) return 'video';
  if (file.type?.startsWith('audio/')) return 'file-text';
  if (file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf')) return 'file-text';
  return 'file-text';
}

export default function MediaInput({ onAnalyze }) {
  const [activeTab, setActiveTab] = useState('file'); // file | text | url
  const [isDragging, setIsDragging] = useState(false);
  const [revealMode, setRevealMode] = useState('guided');

  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);

  const [textValue, setTextValue] = useState('');
  const [urlValue, setUrlValue] = useState('');

  useEffect(() => {
    // Render icons from `data-lucide` attributes.
    window?.lucide?.createIcons?.();
  }, []);

  useEffect(() => {
    // Refresh icon after file preview icon changes.
    window?.lucide?.createIcons?.();
  }, [selectedFile]);

  const filePreview = useMemo(() => {
    if (!selectedFile) return null;
    const size = humanFileSizeMb(selectedFile);
    const iconName = getLucideIconForFile(selectedFile);

    let metaPrefix = 'Document';
    if (selectedFile.type?.startsWith('image/')) metaPrefix = 'Image';
    else if (selectedFile.type?.startsWith('video/')) metaPrefix = 'Video';
    else if (selectedFile.type?.startsWith('audio/')) metaPrefix = 'Audio';
    else if (selectedFile.type === 'application/pdf') metaPrefix = 'PDF';

    return {
      iconName,
      fileName: selectedFile.name,
      fileMeta: `${metaPrefix} · ${size} MB`,
    };
  }, [selectedFile]);

  function handleFileSelect(file) {
    if (!file) return;
    setSelectedFile(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelect(file);
  }

  function clearFile() {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const hasAnyInput =
    selectedFile instanceof File || (textValue || '').trim().length > 0 || (urlValue || '').trim().length > 0;

  function handleAnalyseClick() {
    if (!hasAnyInput) return;
    onAnalyze?.({
      inputType: activeTab,
      file: selectedFile,
      text: textValue,
      url: urlValue,
      revealMode,
    });
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className="rounded-large p-1 input-glow transition-all duration-300"
        style={{
          background: 'rgba(15,23,42,0.72)',
          border: '1px solid rgba(148,163,184,0.24)',
          boxShadow: '0 10px 40px rgba(2,6,23,0.35)',
        }}
      >
        <div
          className="flex items-center gap-1 px-3 py-2 rounded-large"
          style={{ background: 'rgba(2,6,23,0.45)' }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('file')}
            className="flex-1 py-2 rounded-small text-xs font-medium transition-all duration-200"
            style={{
              background: activeTab === 'file' ? 'rgba(59,130,246,0.24)' : 'rgba(15,23,42,0.72)',
              border: activeTab === 'file' ? '1px solid rgba(96,165,250,0.55)' : '1px solid rgba(148,163,184,0.2)',
              color: activeTab === 'file' ? '#bfdbfe' : '#cbd5e1',
            }}
          >
            File
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('text')}
            className="flex-1 py-2 rounded-small text-xs font-medium transition-all duration-200"
            style={{
              background: activeTab === 'text' ? 'rgba(59,130,246,0.24)' : 'rgba(15,23,42,0.72)',
              border: activeTab === 'text' ? '1px solid rgba(96,165,250,0.55)' : '1px solid rgba(148,163,184,0.2)',
              color: activeTab === 'text' ? '#bfdbfe' : '#cbd5e1',
            }}
          >
            Text
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className="flex-1 py-2 rounded-small text-xs font-medium transition-all duration-200"
            style={{
              background: activeTab === 'url' ? 'rgba(59,130,246,0.24)' : 'rgba(15,23,42,0.72)',
              border: activeTab === 'url' ? '1px solid rgba(96,165,250,0.55)' : '1px solid rgba(148,163,184,0.2)',
              color: activeTab === 'url' ? '#bfdbfe' : '#cbd5e1',
            }}
          >
            URL
          </button>
        </div>

        {activeTab === 'url' && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-large">
            <i data-lucide="link-2" className="w-4 h-4 flex-shrink-0" style={{ color: '#475569' }} />
            <input
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              type="text"
              className="flex-1 bg-transparent outline-none text-sm font-normal placeholder-slate-600 text-white"
              placeholder="Paste a link — article, YouTube video, or image link..."
            />
          </div>
        )}

        {activeTab === 'text' && (
          <div className="px-4 py-3 rounded-large">
            <i data-lucide="file-text" className="w-4 h-4 mb-2" style={{ color: '#475569' }} />
            <textarea
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              rows={5}
              className="w-full bg-transparent outline-none text-sm font-normal placeholder-slate-600 text-white resize-none"
              placeholder="Paste a claim or article text..."
              style={{ lineHeight: 1.5 }}
            />
          </div>
        )}

        {activeTab === 'file' && (
          <>
            {/* Drop Zone */}
            <div
              id="drop-zone"
              className={[
                'mx-1 mb-1 rounded-large flex flex-col items-center justify-center gap-2 py-8 cursor-pointer transition-all duration-200',
                isDragging ? 'drag-active' : '',
              ].join(' ')}
              style={{
                border: '1.5px dashed rgba(148,163,184,0.35)',
                background: 'rgba(15,23,42,0.58)',
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
            >
              <div
                className="w-10 h-10 rounded-large flex items-center justify-center"
                style={{ background: 'rgba(15,23,42,0.82)', border: '1px solid rgba(148,163,184,0.28)' }}
              >
                <i data-lucide="upload-cloud" className="w-5 h-5" style={{ color: '#94a3b8' }} />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium" style={{ color: '#cbd5e1' }}>
                  Drop a file here
                </p>
                <p className="text-xs mt-0.5" style={{ color: '#94a3b8' }}>
                  Images, videos, audio, PDF, documents
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept={ACCEPTED_TYPES}
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
            </div>

            {/* File Preview */}
            {filePreview && (
              <div
                id="file-preview"
                className="mx-1 mb-1 px-4 py-3 rounded-large items-center gap-3 flex"
                style={{
                  background: 'rgba(59,130,246,0.06)',
                  border: '1px solid rgba(59,130,246,0.15)',
                }}
              >
                <div
                  className="w-8 h-8 rounded-small flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(59,130,246,0.12)' }}
                >
                  <i data-lucide={filePreview.iconName} className="w-4 h-4 text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{filePreview.fileName}</p>
                  <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
                    {filePreview.fileMeta}
                  </p>
                </div>
                <button
                  type="button"
                  className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-colors"
                  style={{ color: '#64748b' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    clearFile();
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#e2e8f0';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#64748b';
                  }}
                >
                  <i data-lucide="x" className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div
        className="mt-3 px-1 py-2 rounded-large space-y-2"
        style={{ background: 'rgba(2,6,23,0.35)', border: '1px solid rgba(148,163,184,0.12)' }}
      >
        <div className="text-[10px] uppercase tracking-wider px-1" style={{ color: '#64748b' }}>
          Results layout
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setRevealMode('guided')}
            className="flex-1 py-2 rounded-small text-xs font-medium transition-all duration-200 text-left px-2"
            style={{
              background: revealMode === 'guided' ? 'rgba(59,130,246,0.22)' : 'rgba(15,23,42,0.72)',
              border: revealMode === 'guided' ? '1px solid rgba(96,165,250,0.5)' : '1px solid rgba(148,163,184,0.18)',
              color: revealMode === 'guided' ? '#bfdbfe' : '#94a3b8',
            }}
          >
            Step-by-step
            <span className="block text-[10px] font-normal mt-0.5 opacity-80">One panel + short explanation</span>
          </button>
          <button
            type="button"
            onClick={() => setRevealMode('allAtOnce')}
            className="flex-1 py-2 rounded-small text-xs font-medium transition-all duration-200 text-left px-2"
            style={{
              background: revealMode === 'allAtOnce' ? 'rgba(59,130,246,0.22)' : 'rgba(15,23,42,0.72)',
              border: revealMode === 'allAtOnce' ? '1px solid rgba(96,165,250,0.5)' : '1px solid rgba(148,163,184,0.18)',
              color: revealMode === 'allAtOnce' ? '#bfdbfe' : '#94a3b8',
            }}
          >
            All at once
            <span className="block text-[10px] font-normal mt-0.5 opacity-80">Dashboard fills in as data arrives</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        className="w-full mt-3 py-3.5 rounded-large font-heading font-semibold text-sm text-white transition-all duration-200 flex items-center justify-center gap-2"
        style={{
          background: hasAnyInput ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'rgba(59,130,246,0.18)',
          boxShadow: hasAnyInput ? '0 4px 24px rgba(37,99,235,0.3)' : 'none',
          opacity: hasAnyInput ? 1 : 0.65,
          cursor: hasAnyInput ? 'pointer' : 'not-allowed',
        }}
        disabled={!hasAnyInput}
        onClick={handleAnalyseClick}
        onMouseOver={(e) => {
          if (!hasAnyInput) return;
          e.currentTarget.style.boxShadow = '0 8px 32px rgba(37,99,235,0.45)';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }}
        onMouseOut={(e) => {
          if (!hasAnyInput) return;
          e.currentTarget.style.boxShadow = '0 4px 24px rgba(37,99,235,0.3)';
          e.currentTarget.style.transform = 'translateY(0)';
        }}
      >
        <i data-lucide="scan" className="w-4 h-4" /> Analyse
      </button>
    </div>
  );
}

